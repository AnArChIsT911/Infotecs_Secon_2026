#!/usr/bin/env node
/* ============================================================================
   Выгрузка аккаунтов из зашифрованного хранилища.

   Нужна для локальной поддержки и ответов на запросы субъектов ПДн.
   Работает только при наличии мастер-ключа, печатает расшифрованные профили
   (без хешей паролей). Обычному посетителю сайта этот путь недоступен:
   файл лежит в /lib/, статический сервер его не отдаёт.

     node build/scripts/auth-export.mjs
     node build/scripts/auth-export.mjs --json > users.json
   ========================================================================== */

import { getVaultInfo, listUsers } from "../lib/auth-vault.mjs";

const asJson = process.argv.includes("--json");
const info = getVaultInfo();

let users;
try {
  users = await listUsers();
} catch (error) {
  console.error("Не удалось прочитать хранилище:", error.message);
  console.error("Данные:", info.dataFile);
  console.error("Ключ:  ", info.keyFromEnv ? "переменная AUTH_MASTER_KEY" : info.keyFile);
  process.exit(1);
}

if (asJson) {
  console.log(JSON.stringify(users, null, 2));
} else {
  console.error(`Хранилище: ${info.dataFile}`);
  console.error(`Аккаунтов: ${users.length}`);
  if (!users.length) console.log("Пусто.");

  for (const user of users) {
    console.log(
      [
        user.id,
        user.createdAt,
        [user.firstName, user.lastName].filter(Boolean).join(" "),
        user.email,
        user.phone || "—",
        user.organization,
        user.status
      ].join(" | ")
    );
  }
}
