/**
 * Английский словарь редакционного контента: форматы участия,
 * направления, цифры, шаги, условия акселератора, FAQ, новости, карточки
 * программ и промо-модулей. Ключ — русская строка из файла контента,
 * значение — английский перевод.
 */

const en: Record<string, string> = {
  // ─── newsCategories ────────────────────────────────────────────────────
  "Мероприятия": "Events",
  "Наука": "Science",
  "Партнёрства": "Partnerships",

  // ─── news ──────────────────────────────────────────────────────────────
  "ИнфоТеКС Академия": "Infotecs Academy",
  "ИнфоТеКС Академия на конференции «Электронные средства и системы управления»":
    "Infotecs Academy at the “Electronic Means and Control Systems” conference",
  "ГК «ИнфоТеКС» на чемпионате «Хайтек: навыки будущего»":
    "Infotecs Group at the “Hi-Tech: Skills of the Future” championship",
  "КемГУ и Минцифры Кузбасса протестировали защищённую связь с использованием квантовых технологий":
    "KemSU and the Kuzbass Ministry of Digital Development tested secure communications using quantum technologies",
  "ИнфоТеКС на СЕКОН’2026": "Infotecs at SECON’2026",
  "ИнфоТеКС на Технопром-2026": "Infotecs at Technoprom-2026",
  "ИнфоТеКС на открытии образовательного кластера «Профессионалитет» в Саранске":
    "Infotecs at the opening of the “Professionalitet” education cluster in Saransk",
  "ИнфоТеКС на Летней школе CTF": "Infotecs at the CTF Summer School",
  "От Москвы до Новосибирска: эксперты ИнфоТеКС вошли в состав ГЭК ведущих учебных заведений":
    "From Moscow to Novosibirsk: Infotecs experts joined the state examination boards of leading universities",

  // ─── groups.formats ────────────────────────────────────────────────────
  "Форматы участия": "Participation formats",
  "Три способа войти в Академию — карточки на главной странице.":
    "Three ways to join the Academy — cards on the home page.",
  "Для студентов": "For students",
  "Стажировочная площадка": "Internship program",
  "Оплачиваемая стажировка в АО «ИнфоТеКС»: задачи уровня коммерческой разработки в области защиты информации и наставник из продуктовой команды.":
    "A paid internship at Infotecs JSC: commercial-level development tasks in information security and a mentor from a product team.",
  "Реальные проекты, а не учебные задания": "Real projects instead of training assignments",
  "Опыт работы в топовой ИБ-компании": "Experience at a leading information security company",
  "Старт карьеры до выпуска из вуза": "A career start before university graduation",
  "Подать заявку": "Submit an application",
  "До 1 000 000 ₽": "Up to 1,000,000 ₽",
  "Грантовая программа": "Grant program",
  "Финансирование исследований на договорной основе сроком до 6 месяцев. С авторами проекта работают кураторы — эксперты АО «ИнфоТеКС».":
    "Contract-based research funding for up to 6 months. Project authors work with supervisors — experts from Infotecs JSC.",
  "Подача заявок в любое время": "Applications accepted at any time",
  "Оценка заявки — до 4 недель": "Application review takes up to 4 weeks",
  "Отдельные авторы и команды до 3 человек": "Individual authors and teams of up to 3 people",
  "Условия и направления": "Terms and research areas",
  "Для команд вузов": "For university teams",
  "Акселератор": "Accelerator",
  "Три месяца работы над заявкой на конкурс грантов вместе с менторами компании: вебинары по ИБ и ИТ, разбор проектов и защита перед экспертами.":
    "Three months of work on a grant competition application with company mentors: information security and IT webinars, project reviews and a pitch to experts.",
  "Команды до 4 человек": "Teams of up to 4 people",
  "Руководитель — сотрудник вуза": "Team lead — a university employee",
  "Сертификаты и кейс в портфолио": "Certificates and a portfolio case study",
  "Этапы и условия": "Stages and terms",

  // ─── groups.directions ─────────────────────────────────────────────────
  "Направления исследований": "Research areas",
  "Одни и те же направления показываются на главной и на странице грантов.":
    "The same research areas appear on the home page and on the grants page.",
  "Прикладные исследования и разработки": "Applied research and development",
  "Прикладные внедрения продуктов и технологий ViPNet":
    "Applied deployments of ViPNet products and technologies",
  "Моделирование и оптимизация обработки сетевого трафика":
    "Modeling and optimization of network traffic processing",
  "Информационная безопасность киберфизических систем":
    "Information security of cyber-physical systems",
  "Эффективные реализации криптографических операций":
    "Efficient implementations of cryptographic operations",
  "Виртуальные шаблоны для киберполигона Ampire":
    "Virtual templates for the Ampire cyber range",
  "Передовые технологии информационной безопасности":
    "Advanced information security technologies",
  "Обнаружение и предотвращение компьютерных атак":
    "Detection and prevention of computer attacks",
  "Аппаратное ускорение технологий защиты информации":
    "Hardware acceleration of information protection technologies",
  "Методы машинного обучения в задачах ИБ":
    "Machine learning methods for information security tasks",
  "Блокчейн и смарт-контракты": "Blockchain and smart contracts",
  "Фундаментальные исследования": "Fundamental research",
  "Новые криптографические алгоритмы, их исследование и реализация":
    "New cryptographic algorithms: research and implementation",
  "Формальные методы верификации программ": "Formal methods for program verification",
  "Квантовые технологии": "Quantum technologies",

  // ─── groups.stats ──────────────────────────────────────────────────────
  "Академия в цифрах": "Academy in numbers",
  "Показатели на тёмной секции главной страницы.":
    "Key figures in the dark section of the home page.",
  "год основания программы": "year the program was founded",
  "проектов реализовано": "projects delivered",
  "заявок рассмотрено": "applications reviewed",
  "полученных патентов": "patents received",

  // ─── groups.grantSteps ─────────────────────────────────────────────────
  "Шаги подачи заявки на грант": "Steps to apply for a grant",
  "Блок «Четыре шага до гранта» на странице грантов.":
    "The “Four steps to a grant” block on the grants page.",
  "Выберите направление": "Choose a research area",
  "Сверьте тему с перечнем направлений: заявки вне направлений не рассматриваются.":
    "Check your topic against the list of research areas: applications outside these areas are not considered.",
  "Соберите команду": "Build your team",
  "Можно подаваться одному или командой до 3 человек. Заявку подаёт лидер команды — одна на проект.":
    "You can apply alone or as a team of up to 3 people. The team lead submits the application — one per project.",
  "Заполните заявку": "Fill in the application",
  "Опишите цели, ожидаемые результаты и план работ в личном кабинете участника.":
    "Describe your goals, expected results and work plan in your participant account.",
  "Дождитесь оценки": "Wait for the review",
  "Эксперты рассматривают заявку до 4 недель. При положительном решении с вами свяжется куратор.":
    "Experts review the application for up to 4 weeks. If the decision is positive, a supervisor will contact you.",

  // ─── groups.accelConditions ────────────────────────────────────────────
  "Кто может участвовать в акселераторе": "Who can take part in the accelerator",
  "Шесть карточек с условиями участия.": "Six cards with participation conditions.",
  "Команда до 4 человек": "A team of up to 4 people",
  "Проектная команда от вуза: студенты любого курса или выпускники не старше 4 лет после окончания.":
    "A project team from a university: students of any year or graduates within 4 years of graduation.",
  "Руководитель из вуза": "A team lead from the university",
  "На момент старта проекта руководитель должен быть действующим преподавателем или сотрудником вуза.":
    "At the project start, the team lead must be a current lecturer or university employee.",
  "3 месяца работы": "3 months of work",
  "Интенсив с вебинарами, менторами и защитой проектов перед экспертной комиссией.":
    "An intensive with webinars, mentors and project pitches before an expert panel.",
  "18+ и гражданство РФ": "18+ and Russian citizenship",
  "Возраст участников — от 18 лет, гражданство Российской Федерации.":
    "Participants must be at least 18 years old and hold Russian citizenship.",
  "Проект должен соответствовать одному из направлений грантовой программы Академии.":
    "The project must match one of the research areas of the Academy's grant program.",
  "Конкурс финансирования": "Funding competition",
  "Лучшие заявки получают финансирование по правилам грантовой программы.":
    "The best applications receive funding under the rules of the grant program.",

  // ─── groups.accelGains ─────────────────────────────────────────────────
  "Что получают участники": "What participants get",
  "Четыре тёмные карточки в секции «Не только конкурс».":
    "Four dark cards in the “More than a competition” section.",
  "Менторы компании": "Company mentors",
  "Специалисты ГК «ИнфоТеКС» сопровождают команду на протяжении всего проекта.":
    "Infotecs Group specialists support the team throughout the project.",
  "Кейс в портфолио": "A case study for your portfolio",
  "Подтверждение участия в проекте от компании-разработчика.":
    "Confirmation of project participation from the developing company.",
  "Вебинары по ИБ и ИТ": "Information security and IT webinars",
  "Реальные проекты и технологии из практики экспертов компании.":
    "Real projects and technologies from the practice of the company's experts.",
  "Конкурс проектов": "Project competition",
  "Возможность получить финансирование на реализацию заявки.":
    "A chance to receive funding to implement your application.",

  // ─── groups.accelSteps ─────────────────────────────────────────────────
  "Этапы акселератора": "Accelerator stages",
  "Пять шагов в блоке «Как устроен акселератор».":
    "Five steps in the “How the accelerator works” block.",
  "Подача заявки": "Application submission",
  "Команда заполняет анкету и отправляет её на grants@infotecs.ru.":
    "The team fills in the form and sends it to grants@infotecs.ru.",
  "Знакомство": "Introduction",
  "Встреча команд с организаторами и презентации-визитки проектов.":
    "Teams meet the organizers and give short project presentations.",
  "Вебинары": "Webinars",
  "Серия лекций от специалистов компании по темам ИБ и ИТ.":
    "A series of lectures by company specialists on information security and IT topics.",
  "Работа с менторами": "Working with mentors",
  "Команды дорабатывают заявки вместе с наставниками из «ИнфоТеКС».":
    "Teams refine their applications together with Infotecs mentors.",
  "Конкурс заявок": "Application competition",
  "Очная или заочная защита проектов перед экспертной комиссией.":
    "In-person or remote project pitches before an expert panel.",

  // ─── groups.accelApply ─────────────────────────────────────────────────
  "Как подать заявку": "How to apply",
  "Две пронумерованные карточки на странице акселератора.":
    "Two numbered cards on the accelerator page.",
  "Скачайте и заполните анкету": "Download and fill in the form",
  "Форма анкеты участника акселератора доступна в разделе документов Академии.":
    "The accelerator participant form is available in the Academy's documents section.",
  "Документы": "Documents",
  "Отправьте её на почту": "Send it by email",
  "Письмо с заполненной анкетой направьте на grants@infotecs.ru — организаторы свяжутся с командой.":
    "Send the completed form to grants@infotecs.ru — the organizers will contact the team.",
  "Написать": "Write to us",

  // ─── groups.faq ────────────────────────────────────────────────────────
  "Частые вопросы": "Frequently asked questions",
  "Аккордеон на странице акселератора.": "An accordion on the accelerator page.",
  "Чем акселератор отличается от грантов Академии?":
    "How is the accelerator different from Academy grants?",
  "Для гранта нужна заявка по проекту, который вы готовы реализовать самостоятельно или в команде, — заявки проходят отбор по представленным материалам. В акселераторе участвуют только проектные команды, соответствующие условиям: им доступны вебинары, работа с менторами и конкурс проектов.":
    "A grant requires an application for a project you are ready to carry out on your own or in a team — applications are selected based on the submitted materials. Only project teams that meet the requirements take part in the accelerator: they get webinars, work with mentors and a project competition.",
  "Могут ли в команде быть выпускники вузов?":
    "Can university graduates be part of the team?",
  "Да. Руководитель команды должен быть действующим преподавателем или сотрудником вуза, а участники — студентами любого курса или выпускниками не старше 4 лет после окончания вуза.":
    "Yes. The team lead must be a current lecturer or university employee, and members must be students of any year or graduates within 4 years of graduation.",
  "Какие мероприятия ждут команду?": "What events await the team?",
  "Подача заявки, встреча и презентация команд, просмотр вебинаров по темам ИБ и ИТ, работа с менторами над заявками и конкурс заявок на грант в очно-заочном формате. На всех этапах с командами поддерживают связь менеджеры и менторы.":
    "Application submission, a team meeting and presentations, information security and IT webinars, working with mentors on applications and a grant application competition in a mixed in-person and remote format. Managers and mentors stay in touch with the teams at every stage.",
  "Сколько победителей может быть в конкурсе?":
    "How many winners can the competition have?",
  "Количество победителей не ограничено заранее: ключевые критерии — польза, актуальность и достижимость результатов проекта. В зависимости от уровня заявок комиссия может выбрать одного или нескольких победителей.":
    "The number of winners is not limited in advance: the key criteria are the usefulness, relevance and feasibility of the project results. Depending on the quality of the applications, the panel may choose one or several winners.",
  "Что получают команды, не ставшие победителями?":
    "What do teams that do not win receive?",
  "Сертификаты об участии, доступ к библиотеке вебинаров, памятные призы и опыт взаимодействия с крупным индустриальным партнёром — это усиливает резюме и портфолио.":
    "Participation certificates, access to the webinar library, commemorative prizes and experience working with a major industrial partner — this strengthens your CV and portfolio.",
  "Что ждёт победителей?": "What awaits the winners?",
  "Команде предлагается заключить договор с АО «ИнфоТеКС» на выполнение работ по проекту из заявки. Техническое задание и условия определяются документами программы грантов.":
    "The team is offered a contract with Infotecs JSC for the work described in the application. The technical specification and terms are set by the grant program documents.",

  // ─── groups.aboutWhat ──────────────────────────────────────────────────
  "Чем занимается Академия": "What the Academy does",
  "Четыре направления работы на странице «Об академии».":
    "Four areas of work on the About the Academy page.",
  "Стажировки": "Internships",
  "Оплачиваемые стажировки для студентов в командах разработки АО «ИнфоТеКС».":
    "Paid internships for students in Infotecs JSC development teams.",
  "Гранты": "Grants",
  "Финансирование научно-технических исследований сроком до 6 месяцев.":
    "Funding for scientific and technical research for up to 6 months.",
  "Программа для команд вузов: вебинары, менторы и конкурс заявок.":
    "A program for university teams: webinars, mentors and an application competition.",
  "Работа с вузами": "Working with universities",
  "Площадки обмена опытом, участие экспертов в учебных программах и ГЭК.":
    "Platforms for sharing experience, experts taking part in academic programs and state examination boards.",

  // ─── groups.aboutAudience ──────────────────────────────────────────────
  "Кому помогает Академия": "Who the Academy helps",
  "Четыре карточки аудиторий на странице «Об академии».":
    "Four audience cards on the About the Academy page.",
  "Студентам": "Students",
  "Стажировка, реальные задачи и наставник из продуктовой команды.":
    "An internship, real tasks and a mentor from a product team.",
  "Аспирантам": "PhD students",
  "Грант на исследование и куратор из числа экспертов компании.":
    "A research grant and a supervisor from the company's experts.",
  "Исследователям": "Researchers",
  "Поддержка прикладных и фундаментальных работ в области ИБ.":
    "Support for applied and fundamental research in information security.",
  "Командам вузов": "University teams",
  "Акселератор с менторами и защитой заявки перед экспертами.":
    "An accelerator with mentors and an application pitch to experts.",

  // ─── groups.sandboxCourses ─────────────────────────────────────────────
  "Программы на карточках": "Program cards",
  "Две карточки курсов под практикумом «60 секунд в роли инженера ИБ» на главной.":
    "Two course cards below the “60 seconds as an information security engineer” workshop on the home page.",
  "Курс": "Course",
  "Защищённые каналы связи на ViPNet": "Secure communication channels on ViPNet",
  "Криптографические протоколы, построение VPN и разбор реальных схем защиты каналов.":
    "Cryptographic protocols, VPN setup and analysis of real channel protection schemes.",
  "32 ак. часа · онлайн": "32 academic hours · online",
  "Практикум": "Workshop",
  "Анализ логов и реагирование на инциденты": "Log analysis and incident response",
  "SSH, веб-логи, DNS и Windows Event Log: как находить атаку в шуме событий.":
    "SSH, web logs, DNS and Windows Event Log: how to spot an attack in the noise of events.",
  "16 ак. часов · практика": "16 academic hours · hands-on",

  // ─── groups.constructorFaq ─────────────────────────────────────────────
  "Вопросы и ответы конструктора": "Training constructor FAQ",
  "Аккордеон внизу страницы «Конструктор обучения».":
    "An accordion at the bottom of the Training constructor page.",
  "Как формируется дорожная карта?": "How is the roadmap built?",
  "Конструктор сопоставляет выбранные регуляторы с ролями и подбирает программы Академии, которые закрывают требования. Каждая программа получает квартал, число мест и стоимость — получается план на 12 месяцев из четырёх этапов.":
    "The builder maps the selected regulators to roles and selects Academy programs that cover the requirements. Each program is assigned a quarter, a number of seats and a cost — the result is a 12-month plan with four stages.",
  "Насколько точен предварительный расчёт?": "How accurate is the preliminary estimate?",
  "Цены и часы — витринные ориентиры Академии на 2026 год. Итоговая смета фиксируется в договоре после согласования состава групп, формата и дат. Скидка за объём уже учтена в расчёте.":
    "Prices and hours are the Academy's indicative 2026 figures. The final budget estimate is fixed in the contract after the group composition, format and dates are agreed. The volume discount is already included in the estimate.",
  "Можно ли оплатить обучение по кварталам?": "Can the training be paid for quarterly?",
  "Да. Бюджет делится на четыре платежа по 25% — по одному на каждый квартал. Это удобно, если бюджет закладывается на год и требует защиты перед финансовым блоком.":
    "Yes. The budget is split into four payments of 25% — one per quarter. This is convenient when the budget is planned for a year and needs approval from the finance department.",
  "Что делать, если сотрудников больше, чем в расчёте?":
    "What if there are more employees than in the current estimate?",
  "Измените численность на шаге «Команда»: смета пересчитается мгновенно. При штате от 25 человек действует скидка 3%, от 50 — 7%, от 100 — 12%. Дополнительные роли добавляются в один клик.":
    "Change the headcount in the “Team” step: the budget estimate recalculates instantly. A 3% discount applies from 25 employees, 7% from 50 and 12% from 100. Additional roles can be added in one click.",
  "Куда попадает заявка и что будет с данными?":
    "Where does the application go and what happens to the data?",
  "Заявка уходит в Академию вместе с конфигурацией и идентификатором брифа. Персональные данные обрабатываются по 152-ФЗ и не публикуются. PDF-бриф можно скачать сразу, не отправляя заявку.":
    "The application is sent to the Academy together with the configuration and the brief ID. Personal data is processed in accordance with 152-FZ and is not published. You can download the PDF brief immediately without submitting an application.",

  // ─── modules.sandbox ───────────────────────────────────────────────────
  "Практика": "Practice",
  "60 секунд в роли инженера ИБ": "60 seconds as an information security engineer",
  "Сравните открытый канал с криптотуннелем, найдите дыру в правилах межсетевого экрана и получите оценку навыков. Без установки и регистрации — прямо в браузере.":
    "Compare an open channel with a crypto tunnel, find a hole in the firewall rules and get a skills assessment. No installation or sign-up — right in your browser.",

  // ─── modules.constructor ───────────────────────────────────────────────
  "Конструктор обучения": "Training constructor",
  "Соберите программу под штат и регуляторов":
    "Build a program for your staff and regulators",
  "Отрасль, требования 152-ФЗ и 187-ФЗ, приказы ФСТЭК и ФСБ, роли и численность — и через две минуты готовы дорожная карта на год, смета и PDF-бриф для защиты бюджета.":
    "Industry, 152-FZ and 187-FZ requirements, FSTEC and FSB orders, roles and headcount — and in two minutes you have a one-year roadmap, a budget estimate and a PDF brief to defend your budget.",
  "152-ФЗ": "152-FZ",
  "187-ФЗ": "187-FZ",
  "ФСТЭК №17/21/235": "FSTEC No. 17/21/235",
  "ФСБ №378/66": "FSB No. 378/66",
  "Собрать план за 2 минуты": "Build a plan in 2 minutes",
  "Дорожная карта и смета": "Roadmap and budget estimate",

  // ─── modules.portfolio ─────────────────────────────────────────────────
  "Цифровое портфолио": "Digital portfolio",
  "Моё цифровое портфолио": "My digital portfolio",

  // ─── pages ─────────────────────────────────────────────────────────────
  "Главная": "Home",
  "Новости": "News",
  "Об академии": "About the Academy",
  "Контакты": "Contacts",
};

export default en;
