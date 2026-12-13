/* ============================================================================
   Общая настройка тестов модуля портфолио.

   ВАЖНО: переменные окружения задаются ДО импорта модулей, потому что
   auth-vault, keys.mjs и store.mjs читают пути/ключи при инициализации.
   Каждый тестовый файл запускается Node в отдельном процессе, поэтому у
   каждого свой временный каталог и свой сгенерированный ключ подписи.
   ========================================================================== */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = await fsp.mkdtemp(path.join(os.tmpdir(), "ita-portfolio-test-"));

const { privateKey } = crypto.generateKeyPairSync("ed25519");
const signingPem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

process.env.PORTFOLIO_SIGNING_KEY = signingPem;
process.env.PORTFOLIO_DATA_DIR = path.join(root, "portfolio");
process.env.PORTFOLIO_STORE_KEY_FILE = path.join(root, "portfolio-store.key");
process.env.AUTH_DATA_DIR = path.join(root, "auth");
process.env.AUTH_KEY_FILE = path.join(root, "auth-master.key");
process.env.PORTFOLIO_ADMIN_TOKEN = "test-admin-token";

export const TEST_ROOT = root;
export const TEST_SIGNING_PEM = signingPem;
export const TEST_ADMIN_TOKEN = process.env.PORTFOLIO_ADMIN_TOKEN;

let counter = 0;

/** Создаёт реальный аккаунт в зашифрованном хранилище проекта. */
export async function createUser(overrides = {}) {
  const { registerUser } = await import("../../lib/auth-vault.mjs");
  counter += 1;

  const email = overrides.email || `graduate-${counter}-${crypto.randomUUID()}@academy.local`;
  const { id } = await registerUser({
    firstName: "Иван",
    lastName: `Тестов-${counter}`,
    email,
    phone: "",
    organization: "Тестовый вуз",
    status: "student",
    password: "Test-Password-26",
    news: false,
    ...overrides,
  });

  return { id, email };
}

/** Отправляет верные ответы по всем (или указанным) работам. */
export async function completeLabs(userId, labIds) {
  const { LABS } = await import("../catalog.mjs");
  const { submitLab } = await import("../service.mjs");

  const targets = labIds ? LABS.filter((lab) => labIds.includes(lab.id)) : LABS;
  const results = [];

  for (const lab of targets) {
    const answers = lab.questions.map((question) => question.answer);
    results.push(await submitLab({ userId, labId: lab.id, answers }));
  }

  return results;
}

export async function cleanup() {
  await fsp.rm(root, { recursive: true, force: true });
}
