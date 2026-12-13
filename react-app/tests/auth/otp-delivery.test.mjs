/* ============================================================================
   Тесты доставки кодов (lib/otp-delivery.mjs).

   SMTP проверяется против локального фейкового SMTP-сервера (node:net),
   голосовые каналы — с подменой глобального fetch. Реальная сеть не нужна.
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";

import { cleanup, createFakeLogger, loadDelivery, withEnv } from "./helpers.mjs";

const { createDelivery, describeDelivery } = await loadDelivery();

after(cleanup);

/* ------------------------------------------------------- фейковый SMTP */

function startFakeSmtp({ advertiseStartTls = false, rejectRcpt = false } = {}) {
  const messages = [];
  const commands = [];

  const server = net.createServer((socket) => {
    let buffer = "";
    let inData = false;
    let dataLines = [];

    socket.write("220 fake-smtp ЕSMTP ready\r\n");

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      let index;
      while ((index = buffer.indexOf("\r\n")) !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);

        if (inData) {
          if (line === ".") {
            inData = false;
            messages.push(dataLines.join("\r\n"));
            dataLines = [];
            socket.write("250 2.0.0 queued\r\n");
          } else {
            dataLines.push(line);
          }
          continue;
        }

        commands.push(line);
        const upper = line.toUpperCase();

        if (upper.startsWith("EHLO")) {
          const capabilities = ["250-fake-smtp"];
          if (advertiseStartTls) capabilities.push("250-STARTTLS");
          capabilities.push("250 SIZE 10485760");
          socket.write(capabilities.join("\r\n") + "\r\n");
        } else if (upper.startsWith("HELO")) {
          socket.write("250 fake-smtp\r\n");
        } else if (upper.startsWith("STARTTLS")) {
          socket.write("454 TLS not available in fake server\r\n");
        } else if (upper.startsWith("AUTH")) {
          socket.write("503 5.5.1 AUTH not enabled\r\n");
        } else if (upper.startsWith("MAIL FROM")) {
          socket.write("250 2.1.0 ok\r\n");
        } else if (upper.startsWith("RCPT TO")) {
          socket.write(rejectRcpt ? "550 5.1.1 no such user\r\n" : "250 2.1.5 ok\r\n");
        } else if (upper === "DATA") {
          inData = true;
          socket.write("354 end with .\r\n");
        } else if (upper === "QUIT") {
          socket.write("221 bye\r\n");
          socket.end();
        } else {
          socket.write("250 ok\r\n");
        }
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        port: server.address().port,
        messages,
        commands,
        close: () =>
          new Promise((done) => {
            server.close(() => done());
          })
      });
    });
  });
}

/** Разбирает письмо: заголовки (с разворотом RFC 2047) и base64-тело. */
function parseMessage(raw) {
  const separator = raw.indexOf("\r\n\r\n");
  const headerPart = separator === -1 ? raw : raw.slice(0, separator);
  const bodyPart = separator === -1 ? "" : raw.slice(separator + 4);

  const headers = {};
  for (const line of headerPart.replace(/\r\n[ \t]+/g, " ").split("\r\n")) {
    const index = line.indexOf(":");
    if (index === -1) continue;
    const name = line.slice(0, index).trim().toLowerCase();
    const value = line.slice(index + 1).trim();
    headers[name] = headers[name] ? `${headers[name]} ${value}` : value;
  }

  const body = Buffer.from(bodyPart.replace(/\s+/g, ""), "base64").toString("utf8");
  return { headers, body };
}

function decodeMimeWords(value) {
  /* Соседние encoded-word по RFC 2047 склеиваются без разделителя. */
  const joined = String(value || "").replace(/\?=\s+=\?/g, "?==?");
  return joined.replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_match, base64) =>
    Buffer.from(base64, "base64").toString("utf8")
  );
}

/** Подмена глобального fetch: голосовые каналы ходят через него. */
async function withMockFetch(responder, task) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    return responder(url, options);
  };
  try {
    return await task(calls);
  } finally {
    globalThis.fetch = original;
  }
}

function jsonResponse(status = 200, body = { ok: true }) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

/* ----------------------------------------------------------------- тесты */

test("SMTP: письмо с кодом уходит на сервер, заголовки и тело корректны", async () => {
  const smtp = await startFakeSmtp();

  try {
    await withEnv(
      {
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(smtp.port),
        SMTP_SECURE: "0",
        SMTP_USER: "",
        SMTP_PASS: "",
        SMTP_FROM: "ИнфоТеКС Академия <no-reply@academy.local>",
        OTP_DEV_ECHO: "0"
      },
      async () => {
        const logger = createFakeLogger();
        const delivery = createDelivery({ logger });
        assert.equal(delivery.emailConfigured(), true);

        const result = await delivery.send({
          channel: "email",
          target: "student@mail.ru",
          code: "123456",
          purpose: "register",
          ttlSeconds: 300
        });

        assert.deepEqual(result, { delivered: true, mode: "smtp" });
        assert.equal(smtp.messages.length, 1);

        const message = parseMessage(smtp.messages[0]);
        assert.equal(message.headers["to"], "<student@mail.ru>");
        assert.match(message.headers["from"], /<no-reply@academy\.local>$/);
        assert.equal(decodeMimeWords(message.headers["subject"]), "Код подтверждения ИнфоТеКС Академия");
        assert.equal(message.headers["mime-version"], "1.0");
        assert.match(message.headers["content-type"], /text\/plain; charset=utf-8/);
        assert.equal(message.headers["content-transfer-encoding"], "base64");
        assert.match(message.headers["message-id"], /^<[0-9a-f]+@academy\.local>$/);
        assert.match(message.body, /123456/);
        assert.match(message.body, /5 минут/);

        /* Письмо действительно отправляется командами MAIL/RCPT/DATA. */
        const joined = smtp.commands.join("\n");
        assert.match(joined, /^MAIL FROM:<no-reply@academy\.local>/m);
        assert.match(joined, /^RCPT TO:<student@mail\.ru>/m);
        assert.match(joined, /^DATA$/m);
        /* Без TLS и без пароля AUTH не нужен. */
        assert.doesNotMatch(joined, /^AUTH/m);
        /* В логи не попадают адресат и код. */
        assert.ok(!logger.lines.join("\n").includes("student@mail.ru"));
        assert.ok(!logger.lines.join("\n").includes("123456"));
      }
    );
  } finally {
    await smtp.close();
  }
});

test("SMTP: пароль не отправляется по открытому каналу", async () => {
  const smtp = await startFakeSmtp();

  try {
    await withEnv(
      {
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(smtp.port),
        SMTP_SECURE: "0",
        SMTP_USER: "postmaster",
        SMTP_PASS: "s3cret-pass",
        SMTP_FROM: "no-reply@academy.local",
        OTP_DEV_ECHO: "0"
      },
      async () => {
        const delivery = createDelivery({ logger: createFakeLogger() });
        await assert.rejects(
          delivery.send({
            channel: "email",
            target: "student@mail.ru",
            code: "654321",
            purpose: "login",
            ttlSeconds: 300
          })
        );

        const joined = smtp.commands.join("\n");
        assert.doesNotMatch(joined, /^AUTH/m);
        assert.doesNotMatch(joined, new RegExp(Buffer.from("s3cret-pass").toString("base64")));
        assert.equal(smtp.messages.length, 0);
      }
    );
  } finally {
    await smtp.close();
  }
});

test("voice webhook: POST JSON с кодом и Bearer-токеном", async () => {
  await withEnv(
    {
      VOICE_PROVIDER: "webhook",
      VOICE_WEBHOOK_URL: "https://voice.example.org/call",
      VOICE_WEBHOOK_TOKEN: "voice-token",
      VOICE_WEBHOOK_TEMPLATE: "Код: {code}. Действует {minutes} минут.",
      OTP_DEV_ECHO: "0"
    },
    async () => {
      await withMockFetch(
        () => jsonResponse(200),
        async (calls) => {
          const delivery = createDelivery({ logger: createFakeLogger() });
          assert.equal(delivery.voiceConfigured(), true);

          const result = await delivery.send({
            channel: "phone",
            target: "+7 (900) 123-45-67",
            code: "246810",
            purpose: "login",
            ttlSeconds: 300
          });

          assert.deepEqual(result, { delivered: true, mode: "voice-webhook" });
          assert.equal(calls.length, 1);
          assert.equal(calls[0].url, "https://voice.example.org/call");
          assert.equal(calls[0].options.method, "POST");
          assert.equal(calls[0].options.headers.Authorization, "Bearer voice-token");

          const body = JSON.parse(calls[0].options.body);
          assert.equal(body.to, "+7 (900) 123-45-67");
          assert.equal(body.code, "246810");
          assert.equal(body.purpose, "login");
          assert.equal(body.ttlSeconds, 300);
          assert.match(body.text, /246810/);
        }
      );
    }
  );
});

test("voice webhook: не-2xx считается ошибкой доставки", async () => {
  await withEnv(
    {
      VOICE_PROVIDER: "webhook",
      VOICE_WEBHOOK_URL: "https://voice.example.org/call",
      OTP_DEV_ECHO: "0"
    },
    async () => {
      await withMockFetch(
        () => jsonResponse(503, { ok: false }),
        async () => {
          const delivery = createDelivery({ logger: createFakeLogger() });
          await assert.rejects(
            delivery.send({
              channel: "phone",
              target: "+7 (900) 123-45-67",
              code: "111222",
              purpose: "login",
              ttlSeconds: 300
            })
          );
        }
      );
    }
  );
});

test("Twilio: Calls.json с Basic Auth и TwiML на ru-RU", async () => {
  await withEnv(
    {
      VOICE_PROVIDER: "twilio",
      TWILIO_ACCOUNT_SID: "AC123",
      TWILIO_AUTH_TOKEN: "token-456",
      TWILIO_FROM: "+70000000000",
      OTP_DEV_ECHO: "0"
    },
    async () => {
      await withMockFetch(
        () => jsonResponse(201, { sid: "CA1" }),
        async (calls) => {
          const delivery = createDelivery({ logger: createFakeLogger() });
          const result = await delivery.send({
            channel: "phone",
            target: "+7 (900) 123-45-67",
            code: "135790",
            purpose: "phone-verify",
            ttlSeconds: 300
          });

          assert.deepEqual(result, { delivered: true, mode: "voice-twilio" });
          assert.equal(calls.length, 1);
          assert.equal(calls[0].url, "https://api.twilio.com/2010-04-01/Accounts/AC123/Calls.json");
          assert.equal(calls[0].options.method, "POST");
          assert.match(calls[0].options.headers["Content-Type"], /x-www-form-urlencoded/);
          assert.equal(
            calls[0].options.headers.Authorization,
            "Basic " + Buffer.from("AC123:token-456").toString("base64")
          );

          const form = new URLSearchParams(calls[0].options.body);
          assert.equal(form.get("To"), "+7 (900) 123-45-67");
          assert.equal(form.get("From"), "+70000000000");
          assert.match(form.get("Twiml"), /<Response><Say language="ru-RU">/);
          assert.match(form.get("Twiml"), /1 3 5 7 9 0/);
        }
      );
    }
  );
});

test("консольный режим разрешён только при OTP_DEV_ECHO=1 вне production", async () => {
  await withEnv({ NODE_ENV: "development", OTP_DEV_ECHO: "1" }, async () => {
    const logger = createFakeLogger();
    const delivery = createDelivery({ logger });

    const result = await delivery.send({
      channel: "email",
      target: "student@mail.ru",
      code: "909090",
      purpose: "register",
      ttlSeconds: 300
    });
    assert.equal(result.mode, "console");
    assert.ok(logger.lines.join("\n").includes("909090"));
    assert.ok(logger.lines.join("\n").includes("s***@mail.ru"));
    assert.deepEqual(describeDelivery(), { email: "console", voice: "console" });
  });

  await withEnv({ NODE_ENV: "production", OTP_DEV_ECHO: "1" }, async () => {
    const logger = createFakeLogger();
    const delivery = createDelivery({ logger });

    /* В production флаг игнорируется: console-режима нет. */
    await assert.rejects(
      delivery.send({
        channel: "email",
        target: "student@mail.ru",
        code: "909090",
        purpose: "register",
        ttlSeconds: 300
      }),
      (error) => error.code === "CHANNEL_UNAVAILABLE" && error.status === 503
    );
    assert.ok(!logger.lines.join("\n").includes("909090"));
    assert.deepEqual(describeDelivery(), { email: "none", voice: "none" });
  });
});

test("describeDelivery различает smtp / webhook / twilio / none", async () => {
  await withEnv({ SMTP_HOST: "smtp.example.org", OTP_DEV_ECHO: "0", VOICE_PROVIDER: "none" }, async () => {
    assert.deepEqual(describeDelivery(), { email: "smtp", voice: "none" });
  });

  await withEnv(
    {
      VOICE_PROVIDER: "webhook",
      VOICE_WEBHOOK_URL: "https://voice.example.org/call",
      OTP_DEV_ECHO: "0"
    },
    async () => {
      assert.deepEqual(describeDelivery(), { email: "none", voice: "webhook" });
    }
  );

  await withEnv(
    {
      VOICE_PROVIDER: "twilio",
      TWILIO_ACCOUNT_SID: "AC1",
      TWILIO_AUTH_TOKEN: "t",
      TWILIO_FROM: "+70000000000",
      OTP_DEV_ECHO: "0"
    },
    async () => {
      assert.deepEqual(describeDelivery(), { email: "none", voice: "twilio" });
    }
  );

  await withEnv({ VOICE_PROVIDER: "none", OTP_DEV_ECHO: "0", SMTP_HOST: "" }, async () => {
    const delivery = createDelivery({ logger: createFakeLogger() });
    assert.equal(delivery.emailConfigured(), false);
    assert.equal(delivery.voiceConfigured(), false);
    assert.deepEqual(describeDelivery(), { email: "none", voice: "none" });
  });
});
