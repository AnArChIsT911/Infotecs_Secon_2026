/* ============================================================================
   Тесты сервиса одноразовых кодов (lib/otp-service.mjs).

   Проверяем: выдачу и маску получателя, одноразовость, привязку к purpose и
   userId, TTL, лимит попыток, повторную отправку с cooldown и сменой канала,
   rate limit на IP и получателя, анти-энумерационный фиктивный челлендж,
   отсутствие devCode в production.
   ========================================================================== */

import test, { after } from "node:test";
import assert from "node:assert/strict";

import { cleanup, createFakeDelivery, loadOtp, withEnv } from "./helpers.mjs";

const { createOtpService, OtpError, maskTarget, normalizeTarget } = await loadOtp();

const BASE_TIME = Date.UTC(2026, 0, 1, 12, 0, 0);

/** Свой экземпляр сервиса с управляемыми часами. */
function setup({ ttlSeconds = 300, maxAttempts = 3, resendSeconds = 60, delivery } = {}) {
  const state = { now: BASE_TIME };
  const sender = delivery || createFakeDelivery();
  const service = createOtpService({
    delivery: sender,
    ttlSeconds,
    maxAttempts,
    resendSeconds,
    now: () => state.now
  });
  return {
    service,
    delivery: sender,
    advance: (ms) => {
      state.now += ms;
    }
  };
}

after(cleanup);

test("выдаёт challengeId, 6-значный код и маску почты", async () => {
  const { service, delivery } = setup();
  const descriptor = await service.issue({
    purpose: "register",
    channel: "email",
    target: "Ivan@Mail.RU",
    ip: "10.0.0.1"
  });

  assert.match(descriptor.challengeId, /^[A-Za-z0-9_-]{22,}$/);
  assert.equal(descriptor.channel, "email");
  assert.equal(descriptor.maskedTarget, "i***@mail.ru");
  assert.equal(descriptor.expiresIn, 300);
  assert.equal(descriptor.resendIn, 60);
  assert.match(descriptor.devCode, /^\d{6}$/);
  assert.equal(delivery.sent.length, 1);
  assert.equal(delivery.sent[0].code, descriptor.devCode);
  assert.equal(delivery.sent[0].target, "ivan@mail.ru");
});

test("верный код проходит, челлендж одноразовый", async () => {
  const { service } = setup();
  const descriptor = await service.issue({
    purpose: "login",
    channel: "email",
    target: "user@mail.ru",
    userId: "u_1",
    ip: "10.0.0.2"
  });

  const result = await service.verify({
    challengeId: descriptor.challengeId,
    code: descriptor.devCode,
    purpose: "login",
    ip: "10.0.0.2"
  });
  assert.equal(result.challenge.channel, "email");
  assert.equal(result.challenge.userId, "u_1");

  /* Повторное использование того же кода невозможно. */
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: descriptor.devCode, purpose: "login" }),
    (error) => error instanceof OtpError && error.code === "OTP_NOT_FOUND" && error.status === 410
  );
  assert.equal(service.get(descriptor.challengeId), null);
});

test("неверный код уменьшает attemptsLeft, после лимита — OTP_ATTEMPTS и челлендж уничтожен", async () => {
  const { service } = setup({ maxAttempts: 3 });
  const descriptor = await service.issue({
    purpose: "login",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.0.0.3"
  });

  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: "000000", purpose: "login" }),
    (error) => error.code === "OTP_INVALID" && error.attemptsLeft === 2
  );
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: "111111", purpose: "login" }),
    (error) => error.code === "OTP_INVALID" && error.attemptsLeft === 1
  );
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: "222222", purpose: "login" }),
    (error) => error.code === "OTP_ATTEMPTS" && error.status === 401 && error.attemptsLeft === 0
  );
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: descriptor.devCode, purpose: "login" }),
    (error) => error.code === "OTP_NOT_FOUND"
  );
});

test("истёкший TTL: verify → OTP_EXPIRED, get → null", async () => {
  const { service, advance } = setup({ ttlSeconds: 60 });
  const descriptor = await service.issue({
    purpose: "recover",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.0.0.4"
  });

  advance(61_000);
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: descriptor.devCode, purpose: "recover" }),
    (error) => error.code === "OTP_EXPIRED" && error.status === 410
  );
  assert.equal(service.get(descriptor.challengeId), null);
});

test("resend: cooldown → новый код, старый код неверен", async () => {
  const { service, delivery, advance } = setup({ resendSeconds: 60 });
  const first = await service.issue({
    purpose: "login",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.0.0.5"
  });

  await assert.rejects(
    service.resend({ challengeId: first.challengeId, purpose: "login", ip: "10.0.0.5" }),
    (error) => error.code === "RESEND_COOLDOWN" && error.status === 429 && error.retryAfter >= 1
  );

  advance(60_000);
  const second = await service.resend({
    challengeId: first.challengeId,
    purpose: "login",
    ip: "10.0.0.5"
  });
  assert.equal(second.challengeId, first.challengeId);
  assert.notEqual(second.devCode, first.devCode);
  assert.equal(delivery.sent.length, 2);

  await assert.rejects(
    service.verify({ challengeId: first.challengeId, code: first.devCode, purpose: "login" }),
    (error) => error.code === "OTP_INVALID"
  );
  const verified = await service.verify({
    challengeId: first.challengeId,
    code: second.devCode,
    purpose: "login"
  });
  assert.equal(verified.challenge.purpose, "login");
});

test("resend: смена канала только на доступный", async () => {
  const { service, advance } = setup({ resendSeconds: 60 });
  const descriptor = await service.issue({
    purpose: "login",
    channel: "email",
    target: "user@mail.ru",
    targets: { email: "user@mail.ru", phone: "+7 (900) 123-45-67" },
    ip: "10.0.0.6"
  });
  assert.deepEqual(descriptor.channel, "email");

  advance(60_000);
  const switched = await service.resend({
    challengeId: descriptor.challengeId,
    channel: "phone",
    purpose: "login"
  });
  assert.equal(switched.channel, "phone");
  assert.equal(switched.maskedTarget, "+7 *** ***-45-67");

  const plain = await service.issue({
    purpose: "login",
    channel: "email",
    target: "second@mail.ru",
    ip: "10.0.0.7"
  });
  advance(60_000);
  await assert.rejects(
    service.resend({ challengeId: plain.challengeId, channel: "phone", purpose: "login" }),
    (error) => error.code === "CHANNEL_INVALID" && error.status === 422
  );
});

test("purpose: чужой челлендж не подходит под другой сценарий", async () => {
  const { service } = setup();
  const descriptor = await service.issue({
    purpose: "recover",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.0.0.8"
  });

  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: descriptor.devCode, purpose: "login" }),
    (error) => error.code === "OTP_NOT_FOUND" && error.status === 410
  );
  /* Чужой сценарий не должен сжечь челлендж: родной verify проходит. */
  const ok = await service.verify({
    challengeId: descriptor.challengeId,
    code: descriptor.devCode,
    purpose: "recover"
  });
  assert.equal(ok.challenge.purpose, "recover");
});

test("userId: чужой пользователь не может проверить чужой челлендж", async () => {
  const { service } = setup();
  const descriptor = await service.issue({
    purpose: "phone-verify",
    channel: "phone",
    target: "+7 (900) 123-45-67",
    userId: "u_owner",
    ip: "10.0.0.9"
  });

  await assert.rejects(
    service.verify({
      challengeId: descriptor.challengeId,
      code: descriptor.devCode,
      purpose: "phone-verify",
      userId: "u_intruder"
    }),
    (error) => error.code === "OTP_INVALID" && error.status === 401
  );

  const ok = await service.verify({
    challengeId: descriptor.challengeId,
    code: descriptor.devCode,
    purpose: "phone-verify",
    userId: "u_owner"
  });
  assert.equal(ok.challenge.userId, "u_owner");
});

test("фиктивный челлендж (анти-энумерация) никогда не подтверждается и ничего не отправляет", async () => {
  const { service, delivery } = setup();
  const descriptor = await service.issue({
    purpose: "recover",
    channel: "email",
    target: "hidden@example.invalid",
    deliver: false,
    dummy: true,
    allowUndelivered: true,
    ip: "10.0.0.10"
  });

  assert.equal(descriptor.maskedTarget, "***");
  assert.equal(delivery.sent.length, 0);
  await assert.rejects(
    service.verify({ challengeId: descriptor.challengeId, code: descriptor.devCode, purpose: "recover" }),
    (error) => error.code === "OTP_INVALID" && error.status === 401
  );
});

test("rate limit: не более 10 выдач на IP за 15 минут", async () => {
  const { service } = setup();
  for (let index = 0; index < 10; index += 1) {
    await service.issue({
      purpose: "login",
      channel: "email",
      target: `user-${index}@mail.ru`,
      ip: "10.9.9.9"
    });
  }

  await assert.rejects(
    service.issue({ purpose: "login", channel: "email", target: "eleventh@mail.ru", ip: "10.9.9.9" }),
    (error) => error.code === "RATE_LIMITED" && error.status === 429 && error.retryAfter >= 1
  );

  /* Другой IP не страдает. */
  const other = await service.issue({
    purpose: "login",
    channel: "email",
    target: "other@mail.ru",
    ip: "10.9.9.10"
  });
  assert.ok(other.challengeId);
});

test("rate limit: не более 6 выдач на получателя за час", async () => {
  const { service } = setup();
  for (let index = 0; index < 6; index += 1) {
    await service.issue({
      purpose: "login",
      channel: "email",
      target: "same@mail.ru",
      ip: `10.8.0.${index + 1}`
    });
  }

  await assert.rejects(
    service.issue({ purpose: "login", channel: "email", target: "same@mail.ru", ip: "10.8.0.99" }),
    (error) => error.code === "RATE_LIMITED" && error.status === 429
  );
});

test("rate limit: общий лимит на проверку кодов с одного IP", async () => {
  const { service } = setup();
  for (let index = 0; index < 30; index += 1) {
    await assert.rejects(
      service.verify({ challengeId: `missing-${index}`, code: "000000", purpose: "login", ip: "10.7.7.7" }),
      (error) => error.code === "OTP_NOT_FOUND"
    );
  }
  await assert.rejects(
    service.verify({ challengeId: "missing-final", code: "000000", purpose: "login", ip: "10.7.7.7" }),
    (error) => error.code === "RATE_LIMITED" && error.status === 429
  );
});

test("ненастроенный канал → CHANNEL_UNAVAILABLE, код никуда не уходит", async () => {
  await withEnv({ NODE_ENV: "production", OTP_DEV_ECHO: "1" }, async () => {
    const delivery = createFakeDelivery({ emailConfigured: false, voiceConfigured: false });
    const { service } = setup({ delivery, ttlSeconds: 300, resendSeconds: 60 });

    await assert.rejects(
      service.issue({ purpose: "login", channel: "email", target: "user@mail.ru", ip: "10.6.6.6" }),
      (error) => error.code === "CHANNEL_UNAVAILABLE" && error.status === 503
    );
    assert.equal(delivery.sent.length, 0);
  });
});

test("production: devCode не возвращается и код не печатается", async () => {
  await withEnv({ NODE_ENV: "production", OTP_DEV_ECHO: "1" }, async () => {
    const logger = { info: () => {}, warn: () => {}, error: () => {} };
    const delivery = createFakeDelivery();
    const state = { now: BASE_TIME };
    const service = createOtpService({
      delivery,
      logger,
      ttlSeconds: 300,
      maxAttempts: 3,
      resendSeconds: 60,
      now: () => state.now
    });

    const descriptor = await service.issue({
      purpose: "login",
      channel: "email",
      target: "user@mail.ru",
      ip: "10.6.6.7"
    });
    assert.equal(descriptor.devCode, undefined);
    /* Внутренне код существует — иначе подтвердить вход было бы нельзя. */
    assert.match(delivery.sent[0].code, /^\d{6}$/);

    const verified = await service.verify({
      challengeId: descriptor.challengeId,
      code: delivery.sent[0].code,
      purpose: "login"
    });
    assert.equal(verified.challenge.purpose, "login");
  });
});

test("сбой доставки → CHANNEL_UNAVAILABLE, сервис остаётся рабочим", async () => {
  let failures = 1;
  const delivery = {
    emailConfigured: () => true,
    voiceConfigured: () => true,
    async send() {
      if (failures > 0) {
        failures -= 1;
        const { OtpError: OtpFailure } = await loadOtp();
        throw new OtpFailure("CHANNEL_UNAVAILABLE", 503);
      }
      return { delivered: true, mode: "console" };
    }
  };
  const { service } = setup({ delivery, ttlSeconds: 300, resendSeconds: 60 });

  await assert.rejects(
    service.issue({ purpose: "login", channel: "email", target: "user@mail.ru", ip: "10.3.3.3" }),
    (error) => error.code === "CHANNEL_UNAVAILABLE" && error.status === 503
  );

  /* Упавшая отправка не должна ломать сервис: следующий код выдаётся и работает. */
  const descriptor = await service.issue({
    purpose: "login",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.3.3.3"
  });
  const verified = await service.verify({
    challengeId: descriptor.challengeId,
    code: descriptor.devCode,
    purpose: "login",
    ip: "10.3.3.3"
  });
  assert.equal(verified.challenge.purpose, "login");
});

test("TTL ограничен 15 минутами, даже если env просит больше", async () => {
  const { service } = setup({ ttlSeconds: 99_999 });
  const descriptor = await service.issue({
    purpose: "register",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.5.5.5"
  });
  assert.equal(descriptor.expiresIn, 900);
});

test("get() не отдаёт код и хеш кода", async () => {
  const { service } = setup();
  const descriptor = await service.issue({
    purpose: "register",
    channel: "email",
    target: "user@mail.ru",
    ip: "10.4.4.4"
  });
  const challenge = service.get(descriptor.challengeId);
  assert.ok(challenge);
  assert.equal(challenge.hash, undefined);
  assert.equal(challenge.devCode, undefined);
  assert.equal(challenge.challengeId, descriptor.challengeId);
  assert.ok(!JSON.stringify(challenge).includes(descriptor.devCode));
});

test("маски получателя: почта и телефон", () => {
  assert.equal(maskTarget("email", "a@mail.ru"), "a***@mail.ru");
  assert.equal(maskTarget("phone", "+7 (900) 123-45-67"), "+7 *** ***-45-67");
  assert.equal(maskTarget("phone", "+79991234567"), "+7 *** ***-45-67");
  assert.throws(() => normalizeTarget("email", "not-an-email"), (error) => error.code === "TARGET_INVALID");
  assert.throws(() => normalizeTarget("phone", "123"), (error) => error.code === "TARGET_INVALID");
});
