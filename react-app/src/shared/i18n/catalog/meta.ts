/**
 * Английский словарь метаданных страниц (`routes-meta.js`), названий ролей,
 * подписей навыков и коротких ярлыков каталога (`career.ts`, `catalog.ts`).
 * Ключ — точная русская строка из источника (пробелы нормализуются слоем
 * перевода), значение — английский перевод.
 */

const en: Record<string, string> = {
  /* ---------- Метаданные маршрутов: заголовки страниц ---------- */
  "ИнфоТеКС Академия — стажировки, гранты и акселератор в области ИБ":
    "Infotecs Academy — internships, grants and an accelerator in information security",
  "Гранты ИнфоТеКС Академии — поддержка научных исследований в области ИБ":
    "Infotecs Academy grants — support for research in information security",
  "Акселератор заявок на конкурс грантов — ИнфоТеКС Академия":
    "Grant application accelerator — Infotecs Academy",
  "Навигатор ролей и радар навыков — ИнфоТеКС Академия":
    "Role navigator and skills radar — Infotecs Academy",
  "Новости ИнфоТеКС Академии": "Infotecs Academy news",
  "Об ИнфоТеКС Академии — центр экспертизы в области человеческого капитала":
    "About Infotecs Academy — a centre of expertise in human capital",
  "Контакты ИнфоТеКС Академии — Москва, Санкт-Петербург, Томск, Пенза, Уфа":
    "Infotecs Academy contacts — Moscow, Saint Petersburg, Tomsk, Penza, Ufa",
  "Персональные данные — ИнфоТеКС Академия": "Personal data — Infotecs Academy",
  "Конструктор обучения — ИнфоТеКС Академия": "Training constructor — Infotecs Academy",
  "Проверка сертификата выпускника — ИнфоТеКС Академия":
    "Graduate certificate verification — Infotecs Academy",
  "Вход в личный кабинет — ИнфоТеКС Академия": "Sign in to your account — Infotecs Academy",
  "Регистрация участника — ИнфоТеКС Академия": "Participant registration — Infotecs Academy",
  "Восстановление пароля — ИнфоТеКС Академия": "Password recovery — Infotecs Academy",
  "Личный кабинет — ИнфоТеКС Академия": "Your account — Infotecs Academy",

  /* ---------- Метаданные маршрутов: описания ---------- */
  "Программа поддержки молодых специалистов и инновационных разработок: оплачиваемые стажировки в АО «ИнфоТеКС», гранты до 1 000 000 ₽ и акселератор для команд вузов.":
    "A programme supporting young professionals and innovative development: paid internships at Infotecs, grants of up to 1,000,000 ₽ and an accelerator for university teams.",
  "Грантовая программа: до 1 000 000 ₽ на проект сроком до 6 месяцев, кураторы из числа экспертов компании, подача заявок в любое время.":
    "A grant programme: up to 1,000,000 ₽ per project for up to 6 months, mentors from among the company's experts, and applications accepted at any time.",
  "Программа для проектных команд вузов: вебинары по ИБ и ИТ, работа с менторами, конкурс заявок на финансирование.":
    "A programme for university project teams: webinars on information security and IT, work with mentors, and a funding application contest.",
  "Интерактивная карта профессий в ИБ: инженер ViPNet, аналитик SOC, пентестер, специалист по защите КИИ и криптограф. Пройдите чек-ап, увидите радар навыков, пробелы и маршрут — курсы Академии, программы вузов и стажировки ИнфоТеКС.":
    "An interactive map of information security careers: ViPNet engineer, SOC analyst, penetration tester, critical information infrastructure protection specialist and cryptographer. Take the check-up to see your skills radar, gaps and a route — Academy courses, university programmes and Infotecs internships.",
  "Конференции, чемпионаты, научные проекты и партнёрства с вузами — новости программы «ИнфоТеКС Академия».":
    "Conferences, championships, research projects and partnerships with universities — news from the Infotecs Academy programme.",
  "«ИнфоТеКС Академия» с 2011 года развивает компетенции сотрудников и сообщества ИБ: стажировки, гранты, акселератор и работа с вузами.":
    "Since 2011, Infotecs Academy has been developing the competencies of employees and the information security community: internships, grants, an accelerator and work with universities.",
  "Адреса офисов, телефоны единого контакт-центра и почты Академии: стажировки, гранты, акселератор, взаимодействие с вузами.":
    "Office addresses, single contact centre phone numbers and Academy emails: internships, grants, the accelerator and university relations.",
  "Как «ИнфоТеКС Академия» обрабатывает и защищает персональные данные участников.":
    "How Infotecs Academy processes and protects participants' personal data.",
  "Соберите программу обучения под штат и требования 152-ФЗ, 187-ФЗ, приказов ФСТЭК и ФСБ: дорожная карта на 12 месяцев, предварительная смета, матрица соответствия и PDF-бриф для защиты бюджета.":
    "Build a training programme tailored to your staff and to the requirements of Federal Laws No. 152-FZ and No. 187-FZ and FSTEC and FSB orders: a 12-month roadmap, a preliminary budget, a compliance matrix and a PDF brief to defend your budget.",
  "Публичная проверка цифрового сертификата выпускника ИнфоТеКС Академии: подпись Ed25519, подтверждённые практические работы и актуальный статус документа.":
    "Public verification of an Infotecs Academy graduate's digital certificate: Ed25519 signature, confirmed practical assignments and the document's current status.",
  "Вход в личный кабинет участника ИнфоТеКС Академии: черновики заявок, статус рассмотрения и документы по проектам.":
    "Sign in to your Infotecs Academy participant account: application drafts, review status and project documents.",
  "Создайте аккаунт участника ИнфоТеКС Академии: заявки на гранты и в акселератор, статус рассмотрения и документы в одном личном кабинете.":
    "Create an Infotecs Academy participant account: grant and accelerator applications, review status and documents in a single account.",
  "Восстановите доступ к личному кабинету участника ИнфоТеКС Академии: пришлём ссылку для смены пароля на почту, указанную при регистрации.":
    "Restore access to your Infotecs Academy participant account: we will email a password reset link to the address you used at registration.",
  "Личный кабинет участника ИнфоТеКС Академии: профиль, статус заявки и вход в аккаунт без повторной регистрации.":
    "Your Infotecs Academy participant account: profile, application status and sign-in without registering again.",

  /* ---------- Структурированные данные страницы /professions ---------- */
  "Роли в информационной безопасности — ИнфоТеКС Академия":
    "Information security roles — Infotecs Academy",
  "Информационная безопасность": "Information security",

  /* ---------- Названия ролей (routes-meta.js jsonLd + career.ts title) ---------- */
  "Инженер ViPNet": "ViPNet engineer",
  "Аналитик SOC": "SOC analyst",
  "Пентестер": "Penetration tester",
  "Специалист по защите КИИ": "Critical infrastructure protection specialist",
  "Криптограф": "Cryptographer",

  /* ---------- Короткие ярлыки ролей (career.ts chipLabel) ---------- */
  ViPNet: "ViPNet",
  SOC: "SOC",
  Пентест: "Pentest",
  КИИ: "CII",

  /* ---------- Слоганы ролей (career.ts tagline) ---------- */
  "Строит защищённые сети и криптошлюзы, которые работают не только на стенде, но и в эксплуатации.":
    "Builds secure networks and crypto gateways that work not only in a lab but in production.",
  "Читает сигналы в логах и превращает их в решения до того, как ущерб станет необратимым.":
    "Reads signals in logs and turns them into decisions before the damage becomes irreversible.",
  "Проверяет защиту атакой — легально, по правилам и с понятным отчётом для команды.":
    "Tests defences by attacking them — legally, by the rules and with a clear report for the team.",
  "Соединяет инженерию, регуляторику и эксплуатацию, чтобы критическая инфраструктура работала без сюрпризов.":
    "Brings engineering, regulation and operations together so that critical infrastructure runs without surprises.",
  "Разбирается в математике зашифрованных данных и делает криптографию применимой в продукте.":
    "Understands the mathematics of encrypted data and makes cryptography usable in a product.",

  /* ---------- Навыки: полные названия и оси радара (career.ts SKILLS) ---------- */
  "Сети и протоколы": "Networks and protocols",
  Сети: "Networks",
  "Сети и": "Networks",
  протоколы: "and protocols",
  Криптография: "Cryptography",
  Крипто: "Crypto",
  "Крипто-": "Crypto-",
  графия: "graphy",
  "ОС и инфраструктура": "OS and infrastructure",
  ОС: "OS",
  "ОС и": "OS and",
  инфраструктура: "infrastructure",
  "Код и автоматизация": "Code and automation",
  Код: "Code",
  "Код и": "Code and",
  автоматизация: "automation",
  "Мониторинг и реагирование": "Monitoring and response",
  Мониторинг: "Monitoring",
  "и реагирование": "and response",
  "Требования и документы": "Requirements and documents",
  Требования: "Requirements",
  "и документы": "and documents",
  "Архитектура и проектирование": "Architecture and design",
  Архитектура: "Architecture",
  "и проектирование": "and design",
  "Коммуникация и внедрение": "Communication and adoption",
  Коммуникация: "Communication",
  "и внедрение": "and adoption",

  /* ---------- Компактные подписи гистограммы (career.ts bar) ---------- */
  "Треб.": "Req.",
  "Арх.": "Arch.",
  "Комм.": "Comm.",

  /* ---------- Радар навыков и карта ролей (виджеты) ---------- */
  "Радар навыков": "Skills radar",
  "Цель роли": "Role target",
  "Ваш профиль": "Your profile",
  Навык: "Skill",
  "Ваш уровень": "Your level",
  готовность: "readiness",
  "из 100": "out of 100",
  "ваш профиль по восьми навыкам": "your profile across eight skills",
  "ваш профиль и": "your profile and",
  "по восьми навыкам": "across eight skills",
  "Сильные стороны": "Strengths",
  "Роль выбрана": "Role selected",
  "Сверить с этой ролью": "Compare with this role",
  "Карта ролей": "Role map",
  "Пять профессий — пять разных способов быть в ИБ":
    "Five professions — five different ways to work in information security",
  "Роли отличаются не только инструментами, но и типом ежедневных задач. Сравните профили и выберите тот, с которым хотите сверить свои навыки.":
    "Roles differ not only in their tools but also in the type of day-to-day tasks. Compare the profiles and choose the one you want to check your skills against.",
  "Пройти чек-ап": "Take the check-up",
  "Профиль роли — ориентир для старта, а не формальный список требований. В каждой роли сильные стороны могут сочетаться по-разному.":
    "A role profile is a starting reference, not a formal list of requirements. Strengths can combine differently in each role.",

  /* ---------- Каталог: уровни курсов ---------- */
  База: "Foundation",
  Практика: "Practice",
  Продвинутый: "Advanced",

  /* ---------- Каталог: форматы обучения ---------- */
  Смешанный: "Blended",
  Онлайн: "Online",
  Гибрид: "Hybrid",
  Офис: "On-site",
  Очно: "Full-time",

  /* ---------- Каталог: названия курсов ---------- */
  "Администрирование ViPNet Coordinator": "Administering ViPNet Coordinator",
  "Проектирование защищённых сетей ViPNet": "Designing secure ViPNet networks",
  "SOC: от алерта до инцидента": "SOC: from alert to incident",
  "ViPNet IDS: мониторинг и threat hunting": "ViPNet IDS: monitoring and threat hunting",
  "Пентест веб-приложений": "Web application penetration testing",
  "Пентест инфраструктуры и Active Directory":
    "Infrastructure and Active Directory penetration testing",
  "Python для задач ИБ": "Python for information security tasks",
  "Криптография и ГОСТ: от теории к применению": "Cryptography and GOST: from theory to practice",
  "Прикладная криптография: код и протоколы": "Applied cryptography: code and protocols",
  "Защита КИИ: требования и практика": "Critical infrastructure protection: requirements and practice",
  "Linux: защищённая инфраструктура": "Linux: secure infrastructure",
  "Документы ИБ: модель угроз и аттестация":
    "Information security documents: threat model and certification",
  "Коммуникация в ИБ: отчёт для бизнеса": "Communication in information security: reporting to the business",

  /* ---------- Каталог: длительность курсов ---------- */
  "6 недель · 40 ак. ч.": "6 weeks · 40 academic hours",
  "5 недель · 32 ак. ч.": "5 weeks · 32 academic hours",
  "8 недель · 48 ак. ч.": "8 weeks · 48 academic hours",
  "6 недель · 36 ак. ч.": "6 weeks · 36 academic hours",
  "10 недель · 60 ак. ч.": "10 weeks · 60 academic hours",
  "12 недель · 72 ак. ч.": "12 weeks · 72 academic hours",
  "5 недель · 30 ак. ч.": "5 weeks · 30 academic hours",
  "3 недели · 18 ак. ч.": "3 weeks · 18 academic hours",

  /* ---------- Каталог: университеты и города ---------- */
  "МГТУ им. Н. Э. Баумана": "Bauman Moscow State Technical University",
  МГТУ: "BMSTU",
  "НИЯУ МИФИ": "MEPhI",
  МИФИ: "MEPhI",
  ИТМО: "ITMO",
  "Томский государственный университет": "Tomsk State University",
  ТГУ: "TSU",
  "Пензенский государственный университет": "Penza State University",
  ПГУ: "PSU",
  "Уфимский университет науки и технологий": "Ufa University of Science and Technology",
  УУНиТ: "UUST",
  Москва: "Moscow",
  "Санкт-Петербург": "Saint Petersburg",
  Томск: "Tomsk",
  Пенза: "Penza",
  Уфа: "Ufa",

  /* ---------- Каталог: программы вузов ---------- */
  "Информационная безопасность автоматизированных систем":
    "Information security of automated systems",
  "Криптография и кибербезопасность": "Cryptography and cybersecurity",
  "Безопасность компьютерных систем": "Computer system security",

  /* ---------- Каталог: уровни программ и сроки обучения ---------- */
  Специалитет: "Specialist degree",
  Магистратура: "Master's degree",
  Бакалавриат: "Bachelor's degree",
  "5,5 года": "5.5 years",
  "2 года": "2 years",
  "4 года": "4 years",

  /* ---------- Каталог: стажировки ---------- */
  "Инженер ViPNet (стажёр)": "ViPNet engineer (intern)",
  "Аналитик SOC (стажёр)": "SOC analyst (intern)",
  "Пентестер (стажёр)": "Penetration tester (intern)",
  "Специалист по защите КИИ (стажёр)":
    "Critical infrastructure protection specialist (intern)",
  "Исследователь криптографии (стажёр)": "Cryptography researcher (intern)",
  "Защищённые сети": "Secure networks",
  "Центр мониторинга": "Monitoring centre",
  "Лаборатория тестирования на проникновение": "Penetration testing lab",
  "Проекты КИИ": "Critical infrastructure projects",
  "Криптографический центр": "Cryptography centre",
  "Москва · Санкт-Петербург": "Moscow · Saint Petersburg",
  "Томск · Пенза": "Tomsk · Penza",
  "6 месяцев": "6 months",
  "Февраль 2027": "February 2027",
  "Март 2027": "March 2027",
  "Набор открыт": "Applications open",
};

export default en;
