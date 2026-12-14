/**
 * Английский словарь экранов авторизации: вход, регистрация,
 * восстановление доступа, личный кабинет, второй фактор и общий каркас
 * auth-страниц. Ключ — русская строка из разметки, значение — английский
 * перевод.
 */

const en: Record<string, string> = {
  /* ---------- Вход: шаг 1 ---------- */
  "Продолжите работу над заявкой": "Continue working on your application",
  "Черновики, статусы рассмотрения и документы по вашим проектам — в личном кабинете участника.":
    "Drafts, review statuses and documents for your projects — in your participant personal account.",
  "Программы Академии": "Academy programs",
  "Черновик заявки сохраняется и доступен с любого устройства":
    "Your application draft is saved and available from any device",
  "Статус рассмотрения и замечания экспертов": "Review status and expert feedback",
  "Документы и договоры по гранту или стажировке":
    "Documents and agreements for your grant or internship",
  "Киберполигон": "Cyberpolygon",
  "заявок рассмотрено": "applications reviewed",
  "полученных патентов": "patents received",
  "городов присутствия": "cities of presence",
  "Забыли почту от аккаунта?": "Forgot your account email?",
  "Вход": "Sign in",
  "Войдите в личный кабинет": "Sign in to your personal account",
  "Используйте почту, указанную при регистрации.": "Use the email you registered with.",
  "Вход или регистрация": "Sign in or register",
  "Электронная почта": "Email",
  "Пароль": "Password",
  "Запомнить меня на этом устройстве": "Remember me on this device",
  "Забыли пароль?": "Forgot your password?",
  "Нет аккаунта?": "No account yet?",
  "Зарегистрироваться": "Sign up",
  "Открыть личный кабинет": "Open personal account",
  "На главную": "Home",
  "Вы вошли в личный кабинет": "You are signed in to your personal account",
  "Выйти можно в личном кабинете. Если пароль забыт —":
    "You can sign out in your personal account. Forgot your password? —",
  "восстановите доступ": "restore access",
  "Вы вошли. Сессия хранится в защищённой cookie этого браузера — личный кабинет уже открыт.":
    "You are signed in. The session is stored in a secure cookie in this browser — your personal account is already open.",
  "Неверная почта или пароль.": "Incorrect email or password.",
  "Неверная почта или пароль. Если аккаунта ещё нет — зарегистрируйтесь.":
    "Incorrect email or password. If you do not have an account yet, sign up.",
  "Слишком много попыток. Попробуйте через несколько минут.":
    "Too many attempts. Try again in a few minutes.",
  "Слишком много попыток. Попробуйте позже.": "Too many attempts. Try again later.",
  "Не удалось выполнить запрос. Попробуйте ещё раз.": "The request failed. Please try again.",
  "Запрос отклонён. Обновите страницу и попробуйте ещё раз.":
    "The request was rejected. Refresh the page and try again.",
  "Сервер авторизации недоступен. Проверьте соединение и попробуйте ещё раз.":
    "The sign-in server is unavailable. Check your connection and try again.",
  "Сервер не вернул параметры подтверждения. Попробуйте ещё раз.":
    "The server did not return confirmation details. Please try again.",

  /* ---------- Вход: шаг 2 (код) ---------- */
  "Подтвердите вход": "Confirm sign-in",
  "Введите код из 6 цифр, который мы отправили. Так мы убедимся, что это вы.":
    "Enter the 6-digit code we sent. This confirms it is you.",
  "Получить код": "Get the code",
  "Изменить почту или пароль": "Change email or password",
  "Шаг 2 из 2": "Step 2 of 2",
  "Подтвердить": "Confirm",
  "Код подтверждения": "Confirmation code",
  "Код отправлен на": "Code sent to",
  "Отправить ещё раз": "Send again",
  "Отправляем…": "Sending…",
  "Код отправлен повторно.": "The code has been sent again.",
  "Неверный код подтверждения.": "Incorrect confirmation code.",
  "Осталось попыток:": "Attempts left:",
  "Код истёк. Запросите новый.": "The code has expired. Request a new one.",
  "Не удалось подтвердить код. Попробуйте ещё раз.":
    "Could not confirm the code. Please try again.",
  "Куда отправить код": "Where to send the code",
  "На почту": "To email",
  "Звонком на телефон": "Call my phone",

  /* ---------- Регистрация ---------- */
  "Аккаунт участника": "Participant account",
  "Один аккаунт — все программы Академии": "One account — all Academy programs",
  "Стажировки, гранты до 1 000 000 ₽ и акселератор: заявки, статусы и документы — в одном личном кабинете.":
    "Internships, grants of up to 1,000,000 ₽ and the accelerator: applications, statuses and documents — in one personal account.",
  "Подача заявок на гранты и в акселератор онлайн": "Apply for grants and the accelerator online",
  "Документы и договоры по проекту в одном месте": "Project documents and agreements in one place",
  "Выберите направление и соберите команду до 3 человек":
    "Choose a track and build a team of up to 3 people",
  "Заполните заявку в кабинете — черновик сохраняется":
    "Fill in the application in your account — the draft is saved",
  "Эксперты оценивают заявку до 4 недель": "Experts review the application within 4 weeks",
  "При поддержке куратор помогает с договором и планом работ":
    "If supported, a curator helps with the agreement and work plan",
  "год основания программы": "year the program was founded",
  "проектов реализовано": "projects delivered",
  "до 4 нед.": "up to 4 weeks",
  "оценка заявки": "application review",
  "Студент": "Student",
  "Аспирант": "Postgraduate",
  "Сотрудник вуза": "University staff",
  "Сотрудник компании": "Company employee",
  "Другое": "Other",
  "Как проходит заявка": "How the application process works",
  "Нужна помощь?": "Need help?",
  "Создайте аккаунт участника": "Create a participant account",
  "Заполните профиль — он понадобится для заявок на гранты, в акселератор и на стажировку.":
    "Fill in your profile — you will need it to apply for grants, the accelerator and internships.",
  "Заявка из навигатора ролей": "Application from the role navigator",
  "Роль:": "Role:",
  "Личные данные": "Personal details",
  "Учёба или работа": "Study or work",
  "Имя": "First name",
  "Фамилия": "Last name",
  "Анна": "Anna",
  "Иванова": "Ivanova",
  "Телефон": "Phone",
  "Вуз или организация": "University or organization",
  "МГТУ им. Н. Э. Баумана": "Bauman Moscow State Technical University",
  "Статус участника": "Participant status",
  "Выберите статус": "Select a status",
  "Повторите пароль": "Confirm password",
  "Подтверждение аккаунта": "Account confirmation",
  "Код придёт на выбранный канал. Изменить его можно до отправки кода.":
    "The code will be sent to the selected channel. You can change it before sending the code.",
  "Код придёт на адрес аккаунта": "The code will be sent to the account email",
  "Звонок на телефон": "Phone call",
  "Код продиктуют голосом": "The code will be read out loud",
  "Сначала укажите номер телефона": "Enter your phone number first",
  "Для звонка нужен номер телефона.": "A phone number is required for a call.",
  "Согласен на": "I agree to",
  "обработку персональных данных": "the processing of personal data",
  "и принимаю условия участия в программах Академии.":
    "and accept the terms of participation in Academy programs.",
  "Хочу получать новости Академии — не чаще раза в месяц.":
    "I want to receive Academy news — no more than once a month.",
  "Продолжить": "Continue",
  "Создать аккаунт": "Create account",
  "Уже есть аккаунт?": "Already have an account?",
  "Подтвердите аккаунт": "Confirm your account",
  "Введите код из 6 цифр, который мы отправили. Аккаунт создаётся после подтверждения.":
    "Enter the 6-digit code we sent. Your account is created after confirmation.",
  "Изменить данные": "Change details",
  "Аккаунт создан": "Account created",
  "Канал подтверждён, профиль сохранён. Вы вошли — личный кабинет откроется автоматически.":
    "The channel is confirmed and your profile is saved. You are signed in — your personal account will open automatically.",
  "Выйти можно в личном кабинете. Вопросы —":
    "You can sign out in your personal account. Questions —",
  "Этот адрес уже зарегистрирован.": "This address is already registered.",
  "Аккаунт с этим адресом уже существует. Войдите или восстановите пароль.":
    "An account with this address already exists. Sign in or recover your password.",
  "Проверьте поле.": "Check this field.",
  "Проверьте поля формы.": "Check the form fields.",

  /* ---------- Восстановление доступа ---------- */
  "К входу": "Back to sign in",
  "Восстановление": "Recovery",
  "Код и новый пароль": "Code and new password",
  "Укажите почту аккаунта — отправим код для смены пароля.":
    "Enter your account email — we will send a password reset code.",
  "Почта, на которую зарегистрирован аккаунт участника.":
    "The email your participant account is registered to.",
  "Если аккаунт с таким адресом существует, код отправлен на его почту.":
    "If an account with this address exists, a code has been sent to its email.",
  "Введите код из письма и придумайте новый пароль.":
    "Enter the code from the email and choose a new password.",
  "Вспомнили пароль?": "Remembered your password?",
  "Указать другую почту": "Use another email",
  "Новый пароль": "New password",
  "Повторите новый пароль": "Confirm new password",
  "Повторите новый пароль.": "Confirm the new password.",
  "Сохранить новый пароль": "Save new password",
  "Пароль изменён": "Password changed",
  "Войти с новым паролем": "Sign in with the new password",
  "Пароль обновлён. Войдите в личный кабинет с новым паролем.":
    "Your password has been updated. Sign in to your personal account with the new password.",
  "Все прежние сессии завершены. Если это были не вы — напишите на":
    "All previous sessions have been ended. If this was not you, write to",
  "Как работает восстановление доступа": "How access recovery works",
  "Код приходит на почту аккаунта": "The code is sent to the account email",
  "Новый пароль — только после верного кода":
    "A new password only after the correct code",
  "После смены пароля все сессии завершаются":
    "All sessions end after the password is changed",

  /* ---------- Личный кабинет ---------- */
  "Вы не вошли в аккаунт": "You are not signed in",
  "Чтобы открыть личный кабинет, зарегистрируйтесь или войдите — регистрация займёт полминуты.":
    "To open your personal account, sign up or sign in — registration takes half a minute.",
  "Загружаем профиль…": "Loading profile…",
  "участник": "participant",
  "Здравствуйте,": "Hello,",
  "Вы вошли как": "You are signed in as",
  "вашу почту": "your email",
  "Вход сохранён в этом браузере — возвращаться к форме регистрации не нужно.":
    "You are signed in in this browser — no need to return to the registration form.",
  "Данные сессии": "Session data",
  "В Академии с": "In the Academy since",
  "Сессия активна": "Session active",
  "участник Академии": "Academy participant",
  "Профиль": "Profile",
  "Имя и фамилия": "Name",
  "Почта": "Email",
  "Дата регистрации": "Registration date",
  "Заявка": "Application",
  "Черновик · не подана": "Draft · not submitted",
  "Выберите программу — черновик заявки сохранится за вашим аккаунтом.":
    "Choose a program — the application draft will be saved to your account.",
  "Заявка на грант": "Grant application",
  "Карьерный профиль": "Career profile",
  "готовность к роли": "role readiness",
  "Уровень": "Level",
  "Сильная сторона —": "Strength —",
  "профиль формируется": "profile in progress",
  "зона роста —": "growth area —",
  "ключевые навыки закрыты": "key skills covered",
  "Открыть радар": "Open radar",
  "Пройти заново": "Take again",
  "Удаляем…": "Deleting…",
  "Удалить радар": "Delete radar",
  "Результат от": "Result from",
  "хранится в аккаунте и в этом браузере.":
    "stored in your account and in this browser.",
  "Пройдите чек-ап — увидите радар навыков, сильные стороны, пробелы и подходящие курсы, программы вузов и стажировки.":
    "Take the check-up — you will see your skills radar, strengths, gaps and matching courses, university programs and internships.",
  "Вы указали роль": "You selected the role",
  "при регистрации.": "during registration.",
  "Пройти чек-ап": "Take the check-up",
  "Аккаунт": "Account",
  "Вход сохраняется на этом устройстве, пока вы не выйдете. Выйдите, если работаете за общим компьютером.":
    "You stay signed in on this device until you sign out. Sign out if you are using a shared computer.",
  "Выйти из аккаунта": "Sign out",
  "Безопасность": "Security",
  "Подтверждённые каналы": "Confirmed channels",
  "Подтверждённые каналы защищают вход: код для входа приходит на почту или звонком на телефон.":
    "Confirmed channels protect sign-in: the code is sent to your email or read out by phone call.",
  "Подтверждена": "Confirmed",
  "Не подтверждена": "Not confirmed",
  "Подтверждён": "Confirmed",
  "Не подтверждён": "Not confirmed",
  "не указан": "not specified",
  "Подтвердите телефон — на него придёт звонок с кодом.":
    "Confirm your phone — you will receive a call with a code.",
  "Номер телефона": "Phone number",
  "Подтвердить телефон": "Confirm phone",
  "Проверяем…": "Checking…",
  "Сессия истекла. Войдите снова.": "Your session has expired. Sign in again.",
  "Телефон подтверждён. Теперь код для входа можно получать звонком.":
    "The phone is confirmed. You can now receive the sign-in code by phone call.",
  "Сервер кабинета временно недоступен. Повторите позже.":
    "The account server is temporarily unavailable. Try again later.",
  "Сервер кабинета временно недоступен. Обновите страницу или повторите позже.":
    "The account server is temporarily unavailable. Refresh the page or try again later.",
  "Не удалось отправить код. Попробуйте ещё раз.":
    "Could not send the code. Please try again.",
  "Удалить радар из аккаунта и этого браузера? Отменить это действие нельзя.":
    "Delete the radar from your account and this browser? This action cannot be undone.",
  "Радар удалён из аккаунта и браузера.":
    "The radar was deleted from your account and browser.",
  "Сессия истекла. Войдите снова, чтобы удалить серверную копию.":
    "Your session has expired. Sign in again to delete the server copy.",
  "Не удалось удалить серверную копию. Попробуйте позже.":
    "Could not delete the server copy. Try again later.",

  /* ---------- Каркас auth-страниц ---------- */
  "Выходим…": "Signing out…",
  "Выйти": "Sign out",
  "Вернуться на главную страницу": "Back to the home page",

  /* Общие подписи шапки и подвала; значения совпадают с shell-словарём. */
  "© 2011–": "© 2011–",
  "ИнфоТеКС Академия": "Infotecs Academy",
  "ИнфоТеКС Академия — на главную": "Infotecs Academy — go to home page",
  "Личный кабинет": "Personal account",
  "Войти": "Sign in",
  "Регистрация": "Registration",
  "Перейти к содержанию": "Skip to content",
  "Контакты": "Contacts",
  "Персональные данные": "Personal data",
  "Акселератор": "Accelerator",
  "Гранты": "Grants",
  "Стажировки": "Internships",

  /* ---------- Поля и сообщения валидации ---------- */
  "Заполните поле.": "Fill in this field.",
  "Только буквы, пробел или дефис — не меньше 2 символов.":
    "Letters, spaces or hyphens only — at least 2 characters.",
  "Проверьте адрес: например, name@university.ru":
    "Check the address, e.g. name@university.ru",
  "Телефон в формате +7 (900) 000-00-00.": "Phone number in the format +7 (900) 000-00-00.",
  "Укажите вуз или организацию — не меньше 2 символов.":
    "Enter your university or organization — at least 2 characters.",
  "Выберите вариант из списка.": "Select an option from the list.",
  "Минимум 8 символов, хотя бы одна буква и одна цифра.":
    "At least 8 characters, including a letter and a digit.",
  "Пароли не совпадают.": "Passwords do not match.",
  "Отметьте это поле, чтобы продолжить.": "Check this box to continue.",
  "Введите код из 6 цифр.": "Enter the 6-digit code.",
  "Выберите вариант": "Select an option",
  "Минимум 8 символов, буквы и цифры": "At least 8 characters, letters and digits",
  "Слабый пароль": "Weak password",
  "Средний пароль": "Medium password",
  "Хороший пароль": "Good password",
  "Надёжный пароль": "Strong password",
  "Скрыть пароль": "Hide password",
  "Показать пароль": "Show password",
  "Проверьте поля, отмеченные красным.": "Check the fields marked in red.",
  "Локальный режим": "Local mode",
  "Письма и звонки не отправляются. Введите код ниже.":
    "Emails and calls are not sent. Enter the code below.",
  "Приложение-аутентификатор": "Authenticator app",
  "Код в приложении — без почты и звонков": "Code in the app — no email or calls",
  "Подключите приложение-аутентификатор": "Connect an authenticator app",
  "QR-код для подключения приложения-аутентификатора":
    "QR code for connecting the authenticator app",
  "Отсканируйте QR-код камерой приложения-аутентификатора.":
    "Scan the QR code with your authenticator app camera.",
  "Нажмите «Сканировать QR-код» и наведите камеру на код выше.":
    "Tap “Scan QR code” and point the camera at the code above.",
  "Если камера недоступна — введите ключ вручную:":
    "If the camera is unavailable, enter the setup key manually:",
  "Откройте Google Authenticator, Яндекс Ключ, Aegis или другое TOTP-приложение.":
    "Open Google Authenticator, Yandex Key, Aegis or another TOTP app.",
  "Нажмите «Ввести ключ вручную» и укажите секрет:":
    "Choose “Enter a setup key manually” and type the secret:",
  "Введите 6-значный код из приложения ниже.": "Enter the 6-digit code from the app below.",
  "Аккаунт:": "Account:",
  "Резервные коды": "Recovery codes",
  "Сохраните коды в надёжном месте. Каждый код одноразовый: он заменит код из приложения, если телефон потеряется. Больше вы их не увидите.":
    "Keep the codes in a safe place. Each code is single-use and replaces the app code if the phone is lost. You will not see them again.",
  "Скопировать коды": "Copy codes",
  "Я сохранил коды": "I saved the codes",
  "Скопировать": "Copy",
  "Скопировано": "Copied",
  "123456 или XXXX-XXXX": "123456 or XXXX-XXXX",
  "6 цифр из приложения или один из резервных кодов.":
    "6 digits from the app, or one of the recovery codes.",
  "Код из приложения-аутентификатора": "Code from the authenticator app",
  "Код меняется каждые 30 секунд. Если телефон потерян — используйте резервный код.":
    "The code changes every 30 seconds. If the phone is lost, use a recovery code.",
  "Код меняется каждые 30 секунд. Если приложение недоступно — используйте резервный код.":
    "The code changes every 30 seconds. If the app is unavailable, use a recovery code.",
  "Введите 6-значный код из приложения-аутентификатора. Если телефон недоступен — введите резервный код.":
    "Enter the 6-digit code from the authenticator app. If the phone is unavailable, enter a recovery code.",
  "Резервных кодов осталось:": "Recovery codes left:",
  "Подключено": "Connected",
  "Не подключено": "Not connected",
  "Подключить приложение": "Connect app",
  "Готовим…": "Preparing…",
  "Подключить": "Connect",
  "Отмена": "Cancel",
  "Отключаем…": "Disconnecting…",
  "Отключить второй фактор": "Disconnect second factor",
  "Отключить приложение": "Disconnect app",
  "Приложение-аутентификатор подключено.": "Authenticator app connected.",
  "Приложение-аутентификатор отключено.": "Authenticator app disconnected.",
  "Введите код из приложения.": "Enter the code from the app.",
  "Введите пароль.": "Enter the password.",
  "Введите код из приложения или резервный код.":
    "Enter the code from the app or a recovery code.",
  "Не удалось начать подключение. Попробуйте ещё раз.":
    "Could not start setup. Please try again.",
  "Не удалось подключить приложение. Попробуйте ещё раз.":
    "Could not connect the app. Please try again.",
  "Не удалось отключить приложение. Проверьте данные.":
    "Could not disconnect the app. Check the data.",
  "Подтверждённые каналы и приложение-аутентификатор защищают вход: код приходит на почту, звонком или из приложения.":
    "Verified channels and the authenticator app protect sign-in: codes are delivered by email, phone call or from the app.",
  "После входа подключите приложение-аутентификатор в кабинете — код будет в телефоне.":
    "After signing in, connect the authenticator app in your account — codes will be on your phone.",
  "Вход по приложению-аутентификатору включается в кабинете после входа — тогда код будет на телефоне.":
    "Sign-in with the authenticator app is enabled in your account after signing in — then codes live on your phone.",
  "Код уже отправлен. Повторите через": "The code has already been sent. Try again in",
  "с.": "s.",
  "Код придёт на выбранный канал. Для приложения-аутентификатора секрет и код появятся на следующем шаге.":
    "The code will be delivered via the selected channel. For the authenticator app the secret and code appear in the next step.",
};

export default en;
