# Выкладка «ИнфоТеКС Академия» на сервер

Документ описывает развёртывание сайта и API на собственном сервере: Node.js +
nginx (TLS) либо Docker Compose. Для статической выкладки на GitHub Pages
достаточно `npm run build` и публикации `build-react/`.

Что разворачивается:

| Часть | Что делает |
| --- | --- |
| `react-app/server.mjs` | Node.js-сервер без зависимостей: статика из `build-react/`, API контента, CMS, 2FA-аккаунты, админка, конструктор обучения, портфолио |
| `build-react/` | статическая сборка: страницы, ассеты, `sitemap.xml`, `robots.txt`, `csp.json` |
| `storage/` | зашифрованные данные: аккаунты участников, админ, портфолио |
| `react-app/.data/` | резервные копии `content.json`, заявки конструктора |
| `deploy/` | nginx, systemd |
| `docs/DEPLOY.md` | этот документ |

---

## 1. Требования

- Linux-сервер (Debian 12/Ubuntu 22.04+ или совместимый), 1–2 vCPU, 1–2 ГБ RAM.
- Node.js **22 LTS** (`node -v`), npm 10+.
- nginx 1.24+, домен `academy.example.ru`, указывающий A/AAAA-запись на сервер.
- Открытые порты: 80/443 (сайт), 22 (SSH). Порт приложения **8080 наружу не
  открывается**: nginx проксирует на `127.0.0.1:8080`.
- Права root/sudo, `git`, `certbot`.

Проверка окружения:

```bash
node -v            # v22.x
npm -v             # 10.x
nginx -v           # 1.24+
sudo ufw status
```

---

## 2. Первичная установка (без Docker)

### 2.1. Код и пользователь

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin infotecs
sudo mkdir -p /opt/infotecs-academy
sudo chown infotecs:infotecs /opt/infotecs-academy
sudo -u infotecs git clone https://github.com/anarchist911/Infotecs_Secon_2026 /opt/infotecs-academy
cd /opt/infotecs-academy
sudo -u infotecs npm --prefix react-app ci
```

### 2.2. Переменные окружения

```bash
sudo cp .env.example /etc/infotecs-academy.env
sudo chmod 600 /etc/infotecs-academy.env
sudo chown root:root /etc/infotecs-academy.env
sudo nano /etc/infotecs-academy.env
```

Минимум для прода:

```dotenv
NODE_ENV=production
PORT=8080
HOST=127.0.0.1
SITE_URL=https://academy.example.ru
PUBLIC_BASE=/
HTTPS=1
TRUST_PROXY=1
COOKIE_SECURE=1
```

Сервер читает `.env` из корня репозитория (`react-app/lib/load-env.mjs`), но
в уже запущенном окружении переменные имеют приоритет: в systemd они приходят
из `EnvironmentFile=/etc/infotecs-academy.env`, в Docker — из `env_file: .env`.
Поэтому локально достаточно `cp .env.example .env && npm start`, а на сервере
конфигурацию удобнее держать в `/etc/infotecs-academy.env` с правами 0600.
Полный список переменных с комментариями — в `.env.example`.

### 2.3. Мастер-ключ шифрования

Ключ защищает аккаунты, админское хранилище, заявки конструктора и портфолио
(AES-256-GCM). Сгенерируйте **один раз**:

```bash
node -e "console.log('hex:' + require('node:crypto').randomBytes(32).toString('hex'))"
```

Запишите результат в `/etc/infotecs-academy.env`:

```dotenv
AUTH_MASTER_KEY=hex:0123...64-hex-символа
```

Правила, которые нельзя нарушать:

- Ключ должен быть одинаковым для всех перезапусков и миграций сервера.
- **Резервная копия ключа хранится отдельно от бэкапов данных** (например, в
  менеджере секретов). Без ключа `storage/*.enc` не расшифровать.
- Не коммитьте ключ в git и не дублируйте его в `.env.example`.
- Если переносите уже существующее хранилище (`storage/`), нужен **тот же**
  ключ, которым оно шифровалось; смена ключа без перешифровки данных = потеря
  данных.

Без `AUTH_MASTER_KEY` сервер создаст файл ключа по пути `AUTH_KEY_FILE` (0600).
Юнит из `deploy/infotecs-academy.service` задаёт его как
`/opt/infotecs-academy/storage/auth-master.key`, Docker-образ —
`/app/storage/auth-master.key`: так ключ лежит на постоянном каталоге данных.

### 2.4. Сборка

`SITE_URL` и `PUBLIC_BASE` подставляются в canonical, `sitemap.xml`,
`robots.txt` и JSON-LD **на этапе сборки**, поэтому пересобирайте сайт после их
смены:

```bash
cd /opt/infotecs-academy
SITE_URL="$(grep -E '^SITE_URL=' /etc/infotecs-academy.env | cut -d= -f2- | tr -d '"')"
PUBLIC_BASE="$(grep -E '^PUBLIC_BASE=' /etc/infotecs-academy.env | cut -d= -f2- | tr -d '"')"
sudo -u infotecs env SITE_URL="$SITE_URL" PUBLIC_BASE="$PUBLIC_BASE" npm run build
sudo -u infotecs npm run check
```

`npm run check` проверяет страницы, `content.json`, CSP-манифест и отсутствие
исходников/dev-строк в сборке.

### 2.5. systemd

```bash
sudo cp deploy/infotecs-academy.service /etc/systemd/system/
sudo mkdir -p /opt/infotecs-academy/storage /opt/infotecs-academy/react-app/.data
sudo chown -R infotecs:infotecs /opt/infotecs-academy/storage /opt/infotecs-academy/react-app/.data
sudo chmod 700 /opt/infotecs-academy/storage /opt/infotecs-academy/react-app/.data
sudo systemctl daemon-reload
sudo systemctl enable --now infotecs-academy
sudo systemctl status infotecs-academy --no-pager
curl -fsS http://127.0.0.1:8080/api/health && echo
```

Ожидаемый ответ: `{"ok":true,"name":"infotecs-academy","version":...,"updatedAt":...}`
без путей и переменных окружения.

### 2.6. nginx и TLS

Сначала получите сертификат: конфиг из `deploy/nginx.conf` уже содержит TLS-блок,
поэтому nginx не запустится, пока файлов сертификата нет.

```bash
# 1. Сертификат. Если nginx ещё не запущен — standalone проще всего.
sudo systemctl stop nginx 2>/dev/null || true
sudo certbot certonly --standalone -d academy.example.ru

# 2. Конфиг сайта и запуск nginx.
sudo cp deploy/nginx.conf /etc/nginx/conf.d/infotecs-academy.conf
sudo nano /etc/nginx/conf.d/infotecs-academy.conf     # server_name и пути сертификатов
sudo nginx -t && sudo systemctl restart nginx
```

Продление сертификата: `certbot renew` (systemd-таймер certbot), затем
`systemctl reload nginx`. Проверьте `certbot renew --dry-run`.

Проверка:

```bash
curl -I https://academy.example.ru/
# 200, Strict-Transport-Security, Content-Security-Policy, X-Content-Type-Options: nosniff
curl -I http://academy.example.ru/            # 301 на https
```

HSTS (`max-age=31536000`) уже включён в `deploy/nginx.conf`; включайте его
только когда сайт стабильно работает по HTTPS — браузеры запоминают это на год.

---

## 3. Первый запуск и администратор

1. Задайте в `/etc/infotecs-academy.env`:

   ```dotenv
   ADMIN_EMAIL=admin@example.org
   ADMIN_PASSWORD=СложныйПароль123
   ```

   Требования к паролю: **не короче 12 символов, есть буквы и цифры**. Пароль
   из примера не используйте.

2. Перезапустите сервис: `sudo systemctl restart infotecs-academy`.

3. **Сразу** после создания админского хранилища удалите строку
   `ADMIN_PASSWORD` из файла окружения и перезапустите сервис:

   ```bash
   sudo sed -i '/^ADMIN_PASSWORD=/d' /etc/infotecs-academy.env
   sudo systemctl restart infotecs-academy
   ```

   Bootstrap работает только пока хранилища админа нет: повторно создать или
   сбросить пароль через env нельзя. Дальше пароль меняется в админке
   («Настройки» → смена пароля, старый пароль обязателен).

4. Вход в админку: `https://academy.example.ru/admin/` → e-mail + пароль. При
   **первом** входе сервер предложит подключить приложение-аутентификатор:
   перенесите секрет в Google Authenticator / Яндекс Ключ / Aegis (вручную) и
   введите первый код. Сервер покажет 8 резервных кодов — сохраните их.
   Дальше вход — только по коду из приложения (или резервному коду); почта и
   звонки для кодов не используются, SMTP настраивать не нужно.

   Если `ADMIN_EMAIL` изначально был условным (например,
   `admin@infotecs-academy.local`), его можно заменить на рабочий адрес в
   админке: «Настройки» → «Аккаунт администратора» → «Новая почта для входа»
   (нужен текущий пароль). Это только логин.

Проверка, что защищённые ручки закрыты (без cookie должен быть 401):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X PUT https://academy.example.ru/api/content \
     -H 'Content-Type: application/json' -H 'Origin: https://academy.example.ru' -d '{}'
curl -s -o /dev/null -w '%{http_code}\n' https://academy.example.ru/api/backups
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://academy.example.ru/api/restore \
     -H 'Content-Type: application/json' -H 'Origin: https://academy.example.ru' -d '{"name":"x"}'
```

---

## 4. Второй фактор: приложение-аутентификатор (TOTP)

Второй фактор — **только приложение-аутентификатор** (TOTP, RFC 6238):
Google Authenticator, Яндекс Ключ, Aegis, Microsoft Authenticator и другие.
Коды на почту и звонком не отправляются: SMTP, Twilio и голосовые шлюзы для
входа не нужны, интернет на телефоне тоже не требуется — код вычисляется локально.

Схема:

- регистрация участника: анкета → показывается секрет приложения → первый код →
  аккаунт, 8 резервных кодов и сессия;
- вход: почта + пароль → код из приложения (или резервный код) → сессия;
- старый аккаунт без подключённого приложения: при первом входе сервер сам
  предлагает подключить приложение и подтвердить код;
- восстановление пароля: почта + код приложения/резервный код + новый пароль;
- админка: почта + пароль → код приложения; при первом входе — подключение
  приложения и резервные коды;
- резервные коды одноразовые; перевыпуск — в кабинете («Безопасность») и в
  админке («Настройки» → «Второй фактор входа»), нужны пароль и текущий код.

Настройки в `.env` не требуются: второй фактор работает без внешних сервисов.
Секрет TOTP хранится только в зашифрованном профиле (AES-256-GCM), резервные
коды — только SHA-256-хешами; успешный шаг записывается, поэтому повторное
использование кода отклоняется.

### 4.1. Локальная проверка

Ничего дополнительно настраивать не нужно: при первом входе в админку и при
регистрации сайт покажет секрет. Введите его в приложение («Ввести ключ
вручную»), затем 6-значный код. Для локальной проверки по http:

```dotenv
NODE_ENV=development
COOKIE_SECURE=0
ADMIN_EMAIL=admin@infotecs-academy.local
ADMIN_PASSWORD=ЛокальныйПароль123
```

### 4.2. Если потеряны телефон и резервные коды

- участник: самостоятельного сброса второго фактора нет — обратитесь к
  администратору (сброс возможен только пересозданием записи аккаунта в
  `storage/auth/users.enc`; данные участника при этом теряются);
- администратор: остановите сервис, сохраните копию `storage/admin/admin.enc`,
  удалите файл, задайте `ADMIN_EMAIL` и `ADMIN_PASSWORD` в окружении и запустите
  сервис снова — учётка администратора будет создана заново, при первом входе
  подключите приложение. Данные участников в `storage/auth/` не затрагиваются.
  Сразу после входа удалите `ADMIN_PASSWORD` из окружения.

---

## 6. Обновление

```bash
cd /opt/infotecs-academy
sudo -u infotecs git pull
sudo -u infotecs npm --prefix react-app ci
SITE_URL="$(grep -E '^SITE_URL=' /etc/infotecs-academy.env | cut -d= -f2- | tr -d '"')"
PUBLIC_BASE="$(grep -E '^PUBLIC_BASE=' /etc/infotecs-academy.env | cut -d= -f2- | tr -d '"')"
sudo -u infotecs env SITE_URL="$SITE_URL" PUBLIC_BASE="$PUBLIC_BASE" npm run build
sudo -u infotecs npm run check
sudo systemctl restart infotecs-academy
sudo journalctl -u infotecs-academy -n 50 --no-pager
curl -fsS https://academy.example.ru/api/health && echo
```

Порядок важен: сборка и проверка — до рестарта. Не пересобирайте сайт без
`SITE_URL` из окружения, иначе canonical/sitemap уедут на адрес GitHub Pages.

Перед обновлением сделайте бэкап (раздел 8). Данные в `storage/` и
`react-app/.data/` обновление не перезаписывает.

---

## 7. Docker Compose (альтернатива systemd)

```bash
cd /opt/infotecs-academy
cp .env.example .env
chmod 600 .env
sudo nano .env                          # SITE_URL, AUTH_MASTER_KEY, ADMIN_*
sudo mkdir -p storage react-app/.data
sudo chown -R 1000:1000 storage react-app/.data   # uid пользователя node в образе
docker compose build                    # SITE_URL/PUBLIC_BASE из .env
docker compose up -d
docker compose ps
docker compose logs -f app
curl -fsS http://127.0.0.1:8080/api/health && echo
```

- Сайт доступен только на `127.0.0.1:8080`; TLS — nginx на хосте (раздел 2.6).
- Тома: `./storage` и `./react-app/.data` — данные переживают пересоздание
  контейнера. Ключ задавайте через `AUTH_MASTER_KEY` в `.env`.
- Обновление: `git pull && docker compose build && docker compose up -d`.
- Контейнер работает не от root (`USER node`), с `no-new-privileges`.

---

## 8. Бэкапы

Что сохранять:

| Путь | Содержимое | Обязательность |
| --- | --- | --- |
| `storage/` | зашифрованные аккаунты, админ, портфолио | да |
| `react-app/.data/backups/` | резервные копии `content.json` | да |
| `react-app/content.json` | исходный контент сайта | да |
| `AUTH_MASTER_KEY` / `auth-master.key` | ключ расшифровки | **да, отдельно** |
| `/etc/infotecs-academy.env` | конфигурация | да |

Ежедневный скрипт (root):

```bash
#!/bin/sh
set -eu
STAMP=$(date +%Y%m%d-%H%M%S)
DEST=/var/backups/infotecs-academy
mkdir -p "$DEST"
tar -czf "$DEST/data-$STAMP.tar.gz" \
  -C /opt/infotecs-academy storage react-app/.data react-app/content.json
# Конфигурацию и ключ храните отдельно (менеджер секретов), не в этом архиве.
find "$DEST" -name 'data-*.tar.gz' -mtime +30 -delete
```

Cron: `15 3 * * * /usr/local/sbin/infotecs-backup.sh`.

Восстановление:

```bash
sudo systemctl stop infotecs-academy
sudo tar -xzf /var/backups/infotecs-academy/data-YYYYMMDD-HHMMSS.tar.gz -C /opt/infotecs-academy
sudo chown -R infotecs:infotecs /opt/infotecs-academy/storage /opt/infotecs-academy/react-app/.data
sudo systemctl start infotecs-academy
```

Восстановить отдельный `content.json` можно и из админки: «Резервные копии» →
выбрать копию → «Восстановить».

---

## 9. Мониторинг и логи

- Health: `curl -fsS https://academy.example.ru/api/health`. Ответ без путей,
  версий Node и переменных окружения — его можно отдавать внешнему монитору.
- systemd: `systemctl status infotecs-academy`, `journalctl -u infotecs-academy -f`.
- nginx: `/var/log/nginx/infotecs-academy.{access,error}.log`.
- Диск: `df -h /opt/infotecs-academy` (бэкапы + рост `content.json`).
- Сертификат: `systemctl list-timers | grep certbot`, `certbot renew --dry-run`.
- Проверка деплоя после каждого обновления (локально):

  ```bash
  npm run verify      # clean → build → check → typecheck → тесты → smoke
  ```

  `smoke` поднимает собранный сервер на свободном порту с временными данными и
  проверяет страницы, CSP, закрытые API, полный вход админа с 2FA и cookie-флаги.

Логи приложения не содержат персональных данных, кодов и паролей: только метод,
путь, статус и время ответа.

---

## 10. Чек-лист безопасности

Перед публикацией убедитесь, что все пункты выполнены:

- [ ] `NODE_ENV=production`.
- [ ] `HTTPS=1`, `COOKIE_SECURE=1`, `TRUST_PROXY=1` (сервер за nginx).
- [ ] nginx перезаписывает `X-Forwarded-For` (в `deploy/nginx.conf` так и есть):
      иначе клиент подделает IP и обойдёт rate limit.
- [ ] TLS-сертификат валиден, HTTP редиректит на HTTPS, HSTS включён.
- [ ] Firewall: открыты только 22/80/443; порт 8080 доступен только локально.
- [ ] `SITE_URL` совпадает с реальным доменом; сайт пересобран после смены.
- [ ] `/etc/infotecs-academy.env` — права 0600, владелец root; `.env` нет в git.
- [ ] `AUTH_MASTER_KEY` задан, резервная копия ключа лежит отдельно от данных.
- [ ] `ADMIN_PASSWORD` удалён из окружения после первого запуска; пароль ≥ 12
      символов, уникальный.
- [ ] Вход в админку проверен полным циклом «пароль → подключение приложения →
      код → cookie»; резервные коды администратора сохранены в надёжном месте.
- [ ] `ADMIN_EMAIL` — рабочий адрес администратора (логин, коды на него не
      приходят); при необходимости заменён в админке.
- [ ] Созданы каталоги `storage/` (0700) и `react-app/.data/` (0700), владелец
      — пользователь сервиса.
- [ ] Данные не отдаются статикой: `/storage/`, `/.data/`, `*.enc`, `.env`,
      `/lib/` → 403/404 (в nginx и в сервере).
- [ ] `PORTFOLIO_ADMIN_TOKEN` и `CONSTRUCTOR_IP_SALT` — случайные значения,
      не переиспользуются с других сервисов.
- [ ] Настроены бэкапы данных и проверено восстановление на тестовой копии.
- [ ] Доступ к серверу — по SSH-ключам, root-логин и пароли отключены.
- [ ] Обновления ОС и Node.js ставятся регулярно, зависимости — `npm ci` по
      `package-lock.json`.

---

## 11. Ротация секретов

- **Пароль администратора**: в админке «Настройки» → смена пароля (требуется
  старый пароль). Все прочие админ-сессии после смены становятся недействительны.
- **Секрет/резервные коды приложения-аутентификатора администратора**:
  «Настройки» → «Второй фактор входа» → «Перевыпустить резервные коды» (нужны
  пароль и текущий код). При потере телефона и кодов — пересоздание
  `storage/admin/admin.enc` по инструкции 4.2.
- **`AUTH_MASTER_KEY`**: менять только вместе с перешифровкой данных. Автоматики
  нет: потребуется остановка сервиса, выгрузка данных старым ключом и повторная
  загрузка новым. Не меняйте ключ «на всякий случай» — потеря ключа означает
  потерю аккаунтов.
- Раз в год проверяйте, что резервная копия ключа читается, а бэкапы данных —
  восстанавливаются.

---

## 12. Частые проблемы

| Симптом | Причина и решение |
| --- | --- |
| `Сборка не найдена: build-react` | не выполнен `npm run build`; проверьте `REACT_DIST` |
| `503 ADMIN_NOT_CONFIGURED` на входе в админку | не задан/не создан админский аккаунт: проверьте `ADMIN_EMAIL`/`ADMIN_PASSWORD` и `storage/admin/admin.enc` |
| 401 на `PUT /api/content` | нет cookie `academy_admin` или истекла сессия — войдите заново |
| 403 «Запрос с чужого источника» | неверный `Origin`; проверьте `SITE_URL`, домен и прокси |
| Cookie не сохраняется | нет HTTPS, но `COOKIE_SECURE=1`; либо прокси не передаёт `X-Forwarded-Proto` |
| «Неверный код» из приложения | проверьте время на телефоне (автосинхронизация), правильный секрет и шаг 30 с; резервный код должен быть неиспользованным |
| Забыт пароль, а приложение потеряно | войдите по резервному коду и смените пароль; если кодов нет — восстановление только администратором/через сервер (см. 4.2) |
| После смены `SITE_URL` старые URL в sitemap | сайт не пересобран: `npm run build` → рестарт |
| «Данные не расшифровываются» после перезапуска | ключ `AUTH_MASTER_KEY` отличается от исходного |
