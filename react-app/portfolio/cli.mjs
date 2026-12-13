#!/usr/bin/env node
/* ============================================================================
   ИнфоТеКС Академия — модуль «Крипто-верифицируемое портфолио»
   Серверная утилита: ключи, проверка, отзыв, локальная демонстрация.

   Примеры:
     node portfolio/cli.mjs keygen
     node portfolio/cli.mjs public-key
     node portfolio/cli.mjs status
     node portfolio/cli.mjs verify 8f3a9c2e...
     node portfolio/cli.mjs issue --email graduate@example.ru
     node portfolio/cli.mjs revoke 8f3a9c2e... --reason "ошибка в данных"
     node portfolio/cli.mjs demo

   Команда `demo` создаёт локальный демонстрационный аккаунт, реально
   прогоняет практикум через серверную проверку ответов и выдаёт сертификат.
   Это инструмент разработчика: он пишет данные в storage/ (в git не попадает)
   и не должен запускаться на продакшене.
   ========================================================================== */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPublicKeyInfo, getSigningKey } from "./keys.mjs";
import {
  findUserByEmail,
  getPortfolioStats,
  getPublicPortfolio,
  issueCertificate,
  getOwnerPortfolio,
  revokeCertificate,
  submitLab
} from "./service.mjs";
import { LABS, PROGRAM } from "./catalog.mjs";
import { getStoreInfo } from "./store.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "..", "..");

const DEMO_EMAIL = "demo.graduate@academy.local";
const DEMO_PASSWORD = "Demo-Portfolio-2026";

function arg(name, fallback = "") {
  const index = process.argv.indexOf(name);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  const prefixed = process.argv.find((value) => value.startsWith(name + "="));
  return prefixed ? prefixed.slice(name.length + 1) : fallback;
}

function line(label, value) {
  console.log(`  ${label.padEnd(24)} ${value}`);
}

function fail(message) {
  console.error(`\n  ✗ ${message}\n`);
  process.exitCode = 1;
}

async function commandKeygen() {
  const key = await getSigningKey();
  const info = await getPublicKeyInfo();

  console.log("\n  Ключ подписи Академии (Ed25519)");
  line("Источник:", info.source === "env" ? "переменная окружения" : key.keyFile || "файл");
  line("keyId:", info.keyId);
  line("Отпечаток SHA-256:", info.fingerprint);
  line("Публичный ключ:", `${info.publicKeyHex.slice(0, 32)}…`);
  console.log("");
  console.log("  Приватный ключ в вывод не попадает. Для продакшена задайте");
  console.log("  PORTFOLIO_SIGNING_KEY (PKCS8 PEM в секрет-менеджере).\n");
}

async function commandPublicKey() {
  console.log(JSON.stringify(await getPublicKeyInfo(), null, 2));
}

async function commandStatus() {
  const stats = await getPortfolioStats();
  const info = await getPublicKeyInfo();
  const store = getStoreInfo();

  console.log("\n  Портфолио: состояние модуля");
  line("Программа:", PROGRAM.title);
  line("Лабораторных работ:", String(stats.labs));
  line("Сертификатов:", String(stats.certificates));
  line("Действующих:", String(stats.active));
  line("Отозванных:", String(stats.revoked));
  line("Записей прогресса:", String(stats.progressRecords));
  line("Ключ подписи:", `${info.keyId} (${info.source})`);
  line("Хранилище:", store.file);
  line("Ключ хранилища:", store.keyFromEnv ? "переменная окружения" : store.keyFile);
  console.log("");
}

async function commandVerify(publicId) {
  if (!publicId) return fail("Укажите публичный идентификатор: verify <publicId>");
  const result = await getPublicPortfolio(publicId);

  console.log("");
  line("Документ:", result.certificate.number);
  line("Выпускник:", result.certificate.graduate.fullName);
  line("Программа:", result.certificate.program.title);
  line("Статус:", result.verification.status);
  line("Подпись:", result.verification.valid ? "верна" : "не подтверждена");
  line("Хэш документа:", result.certificate.crypto.payloadHash);
  line("Ключ:", result.certificate.crypto.keyId);
  console.log("\n  Проверки:");
  for (const check of result.verification.checks) {
    console.log(`   ${check.ok ? "✓" : "✗"} ${check.label}${check.detail ? ` — ${check.detail}` : ""}`);
  }
  console.log("");
}

async function commandIssue(email) {
  if (!email) return fail("Укажите --email выпускника.");
  const user = await findUserByEmail(email);
  if (!user) return fail(`Аккаунт ${email} не найден в хранилище.`);

  try {
    const result = await issueCertificate(user.id);
    console.log("");
    line("Сертификат:", result.certificate.number);
    line("Статус:", result.verification.status);
    line("Ссылка:", `/verify/${result.certificate.publicId}`);
    console.log("");
  } catch (error) {
    fail(`${error.code || "ERROR"}: ${error.message}`);
  }
}

async function commandRevoke(publicId) {
  if (!publicId) return fail("Укажите публичный идентификатор: revoke <publicId>");
  const reason = arg("--reason", "отозван Академией");
  const result = await revokeCertificate({ publicId, reason });
  console.log("");
  line("Документ:", result.certificate.number);
  line("Новый статус:", result.verification.status);
  line("Причина:", reason);
  console.log("");
}

async function commandProgress(email) {
  if (!email) return fail("Укажите --email выпускника.");
  const user = await findUserByEmail(email);
  if (!user) return fail(`Аккаунт ${email} не найден.`);

  const summary = await getOwnerPortfolio(user.id);
  console.log(`\n  ${summary.graduate.fullName} — ${summary.program.title}`);
  console.log(`  Прогресс: ${summary.progress.passed}/${summary.progress.required} (${summary.progress.percent}%)`);
  for (const lab of summary.labs) {
    const mark = lab.status === "passed" ? "✓" : lab.status === "attempted" ? "·" : " ";
    console.log(`   ${mark} ${lab.title} — ${lab.status}${lab.completedAt ? `, ${lab.completedAt.slice(0, 10)}` : ""}`);
  }
  if (summary.certificate) {
    console.log(`\n  Сертификат: ${summary.certificate.number} (${summary.certificate.status})`);
    console.log(`  Ссылка: /verify/${summary.certificate.publicId}`);
  } else {
    console.log("\n  Сертификат ещё не выдан.");
  }
  console.log("");
}

/**
 * Локальная демонстрация полного цикла.
 * Пароль и учётные данные печатаются, потому что аккаунт тестовый.
 */
async function commandDemo() {
  console.log("\n  Демонстрация: локальный аккаунт выпускника\n");

  let user = await findUserByEmail(DEMO_EMAIL);

  if (!user) {
    const { registerUser } = await import("../lib/auth-vault.mjs");
    const { id } = await registerUser({
      firstName: "Демьян",
      lastName: "Верифицированный",
      email: DEMO_EMAIL,
      phone: "",
      organization: "Демонстрационный вуз",
      status: "student",
      password: DEMO_PASSWORD,
      news: false
    });
    user = await findUserByEmail(DEMO_EMAIL);
    line("Создан аккаунт:", `${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
    line("Внутренний id:", id);
  } else {
    line("Аккаунт:", DEMO_EMAIL);
  }

  const summary = await getOwnerPortfolio(user.id);
  if (summary.certificate) {
    console.log("\n  Сертификат уже выдан:");
    line("Номер:", summary.certificate.number);
    line("Статус:", summary.certificate.status);
    line("Ссылка:", summary.certificate.publicPath);
    console.log("");
    return;
  }

  /* Проходим практикум так же, как это делает пользователь: отправляем
     ответы, сервер проверяет их по своему ключу и фиксирует результат. */
  for (const lab of LABS) {
    const answers = lab.questions.map((question) => question.answer);
    const result = await submitLab({ userId: user.id, labId: lab.id, answers });
    line(result.passed ? "Работа зачтена:" : "Работа не зачтена:", `${lab.title} (${result.score}/${result.maxScore})`);
  }

  const issued = await issueCertificate(user.id);
  console.log("");
  line("Сертификат:", issued.certificate.number);
  line("Статус:", issued.verification.status);
  line("Подпись:", issued.certificate.crypto.signature.slice(0, 24) + "…");
  line("Хэш документа:", issued.certificate.crypto.payloadHash);
  line("Публичная ссылка:", `/verify/${issued.certificate.publicId}`);
  console.log("");
  console.log("  Откройте ссылку на запущенном сайте (npm start) — страница");
  console.log("  проверит подпись заново на сервере и покажет документ.\n");
}

async function main() {
  const command = process.argv[2] || "help";

  if (command === "help" || command === "--help" || command === "-h") {
    console.log(`
  ИнфоТеКС Академия — портфолио (Killer Feature №4)

    keygen                     создать/показать ключ подписи (без приватной части)
    public-key                 напечатать публичный ключ (JSON)
    status                     состояние хранилища и ключей
    verify <publicId>          проверить сертификат как внешний работодатель
    issue --email <email>      выдать сертификат (если все работы пройдены)
    revoke <publicId> [--reason]
    progress --email <email>   прогресс выпускника
    demo                       локальная демонстрация полного цикла

  Данные: ${path.join(REPO_ROOT, "storage", "portfolio")} (в git не попадает)
`);
    return;
  }

  if (command === "keygen") return commandKeygen();
  if (command === "public-key") return commandPublicKey();
  if (command === "status") return commandStatus();
  if (command === "verify") return commandVerify(process.argv[3]);
  if (command === "issue") return commandIssue(arg("--email"));
  if (command === "revoke") return commandRevoke(process.argv[3]);
  if (command === "progress") return commandProgress(arg("--email"));
  if (command === "demo") return commandDemo();

  fail(`Неизвестная команда: ${command}. Запустите без аргументов для справки.`);
}

main().catch((error) => {
  console.error(`\n  ✗ ${error.code || error.name || "Ошибка"}: ${error.message}\n`);
  process.exitCode = 1;
});
