/**
 * Английский словарь главной страницы и её виджетов (hero, преимущества,
 * промо-блоки, кибер-песочница). Ключ — русская строка из разметки.
 */

const en: Record<string, string> = {
  /* Hero */
  "Образование. Развитие. Карьера.": "Education. Growth. Career.",
  "Академия": "Academy",
  "ИнфоТеКС": "Infotecs",
  "Наука, практика и карьера в информационной безопасности. Оплачиваемые стажировки в АО «ИнфоТеКС», гранты до 1 000 000 ₽ на прикладные и фундаментальные работы, акселератор для команд вузов.":
    "Science, practice and a career in information security. Paid internships at Infotecs JSC, grants of up to 1,000,000 ₽ for applied and fundamental research, and an accelerator for university teams.",
  "Начать обучение": "Start learning",
  "Как устроен акселератор": "How the accelerator works",
  "Не знаете, с чего начать? Пройдите радар навыков": "Not sure where to start? Take the skills radar",
  "год основания программы": "year the program was founded",
  "городов присутствия": "cities of presence",
  "реализованных проектов": "projects delivered",

  /* Hero-графика */
  "Программа 2026": "Program 2026",
  "Академия ИнфоТеКС": "Infotecs Academy",
  "Стажировки, гранты и акселератор в одном месте": "Internships, grants and an accelerator in one place",
  "Гранты на исследования": "Research grants",
  "до 1 млн ₽": "up to 1M ₽",
  "Акселератор команд вузов": "Accelerator for university teams",
  "3 месяца": "3 months",
  "Стажировки в АО «ИнфоТеКС»": "Internships at Infotecs JSC",
  "5 городов": "5 cities",

  /* Преимущества */
  "Наши": "Our",
  "преимущества": "advantages",
  "Актуальные программы": "Relevant programs",
  "Стажировки, гранты и акселератор": "Internships, grants and the accelerator",
  "Эксперты отрасли": "Industry experts",
  "Наставники и кураторы из ИнфоТеКС": "Mentors and supervisors from Infotecs",
  "Гибкий формат": "Flexible format",
  "Онлайн-вебинары и работа с менторами": "Online webinars and work with mentors",
  "Практические навыки": "Hands-on skills",
  "Реальные проекты и кейсы в портфолио": "Real projects and portfolio case studies",

  /* Форматы участия */
  "Форматы участия": "Participation formats",
  "Три способа войти в Академию": "Three ways to join the Academy",
  "Начать можно со стажировки, прийти со своей исследовательской идеей на грант или собрать команду вуза и пройти путь акселератора до финансирования.":
    "You can start with an internship, bring your own research idea to a grant, or put together a university team and go through the accelerator path to funding.",
  "Все программы и условия": "All programs and terms",

  /* Направления исследований */
  "Направления исследований": "Research areas",
  "Где Академия ждёт вашу идею": "Where the Academy is waiting for your idea",
  "Тема работы должна попадать в одно из направлений программы — так заявку оценивают профильные эксперты компании.":
    "Your topic must fall within one of the program's research areas — that is how the company's expert reviewers assess your application.",
  "Подробнее о направлениях и правилах": "More about research areas and rules",

  /* Академия в цифрах */
  "Академия в цифрах": "Academy in numbers",
  "Поддерживаем исследования с 2011 года": "Supporting research since 2011",
  "Программа развивает человеческий капитал и научные разработки в области информационной безопасности вместе с ведущими вузами страны.":
    "The program develops human capital and research in information security together with the country's leading universities.",

  /* Навигатор ролей */
  "Не знаете, какая роль в ИБ ваша?": "Not sure which information security role is yours?",
  "Инженер ViPNet, аналитик SOC, пентестер, специалист по защите КИИ или криптограф — пять разных профессий и пять разных профилей навыков. Пройдите чек-ап и увидьте свой радар: сильные стороны, пробелы и маршрут до первой стажировки.":
    "ViPNet engineer, SOC analyst, pentester, critical infrastructure security specialist or cryptographer — five different professions and five different skill profiles. Take the check-up and see your radar: strengths, gaps and the route to your first internship.",
  "Роли в навигаторе": "Roles in the navigator",
  "Пройти радар навыков": "Take the skills radar",
  "Смотреть карту ролей": "View the role map",
  "2 минуты · без регистрации · результат остаётся в браузере": "2 minutes · no sign-up · results stay in your browser",
  "Аналитик SOC": "SOC analyst",
  "радар": "radar",
  "Радар навыков аналитика SOC": "SOC analyst skills radar",
  "профиль": "profile",
  "цель роли": "role target",
  "Пентест": "Pentest",
  "КИИ": "CII",

  /* Конструктор обучения */
  "Соберите программу под штат и регуляторов": "Build a program for your staff and regulators",
  "Отрасль, требования 152-ФЗ и 187-ФЗ, приказы ФСТЭК и ФСБ, роли и численность — и через две минуты готовы дорожная карта на год, смета и PDF-бриф для защиты бюджета.":
    "Industry, 152-FZ and 187-FZ requirements, FSTEC and FSB orders, roles and headcount — and in two minutes you have a one-year roadmap, a budget estimate and a PDF brief to defend your budget.",
  "152-ФЗ": "152-FZ",
  "187-ФЗ": "187-FZ",
  "ФСТЭК №17/21/235": "FSTEC No. 17/21/235",
  "ФСБ №378/66": "FSB No. 378/66",
  "Собрать план за 2 минуты": "Build a plan in 2 minutes",
  "Дорожная карта и смета": "Roadmap and budget estimate",
  "Черновик плана": "Draft plan",
  "Смета на 12 месяцев": "12-month budget",
  "4 260 000 ₽": "4,260,000 ₽",
  "11 регуляторов · 7 ролей · PDF-бриф": "11 regulators · 7 roles · PDF brief",

  /* Новости */
  "Что происходит в Академии": "What's happening at the Academy",
  "Конференции, чемпионаты и партнёрства с вузами — коротко о главном.":
    "Conferences, championships and partnerships with universities — the highlights.",
  "Все новости": "All news",

  /* Финальный CTA */
  "Как стать участником программы?": "How do I join the program?",
  "Заполните заявку на сайте, выбрав формат участия. Если сомневаетесь, с чего начать, — напишите нам, подскажем подходящий трек.":
    "Fill in the application on the website and choose a participation format. If you are not sure where to start, write to us and we will suggest the right track.",
  "Стажировочная площадка": "Internship program",
  "Грантовая программа": "Grant program",

  /* Кибер-песочница: секция и карточки курсов */
  "Практика": "Practice",
  "60 секунд в роли инженера ИБ": "60 seconds as an information security engineer",
  "Сравните открытый канал с криптотуннелем, найдите дыру в правилах межсетевого экрана и получите оценку навыков. Без установки и регистрации — прямо в браузере.":
    "Compare an open channel with a crypto tunnel, find a hole in the firewall rules and get a skills assessment. No installation or sign-up — right in your browser.",
  "Программы по теме практикума": "Programs on the workshop topic",
  "Все программы →": "All programs →",
  "Подробнее →": "Learn more →",
  "Курс": "Course",
  "Практикум": "Workshop",
  "Защищённые каналы связи на ViPNet": "Secure communication channels on ViPNet",
  "Криптографические протоколы, построение VPN и разбор реальных схем защиты каналов.":
    "Cryptographic protocols, VPN setup and analysis of real channel protection schemes.",
  "32 ак. часа · онлайн": "32 academic hours · online",
  "Анализ логов и реагирование на инциденты": "Log analysis and incident response",
  "SSH, веб-логи, DNS и Windows Event Log: как находить атаку в шуме событий.":
    "SSH, web logs, DNS and Windows Event Log: how to spot an attack in the noise of events.",
  "16 ак. часов · практика": "16 academic hours · hands-on",

  /* Радар навыков */
  "Радар навыков": "Skills radar",
  "Цель роли": "Role target",
  "Ваш профиль": "Your profile",
  "Навык": "Skill",
  "Ваш уровень": "Your level",
  "из 100": "out of 100",
  "готовность": "readiness",
  "Сети и": "Networks",
  "протоколы": "and protocols",
  "Крипто-": "Crypto-",
  "графия": "graphy",
  "ОС и": "OS and",
  "инфраструктура": "infrastructure",
  "Код и": "Code and",
  "автоматизация": "automation",
  "Мониторинг": "Monitoring",
  "и реагирование": "and response",
  "Требования": "Requirements",
  "и документы": "and documents",
  "Архитектура": "Architecture",
  "и проектирование": "and design",
  "Коммуникация": "Communication",
  "и внедрение": "and adoption",
  "Сети и протоколы": "Networks and protocols",
  "Криптография": "Cryptography",
  "ОС и инфраструктура": "OS and infrastructure",
  "Код и автоматизация": "Code and automation",
  "Мониторинг и реагирование": "Monitoring and response",
  "Требования и документы": "Requirements and documents",
  "Архитектура и проектирование": "Architecture and design",
  "Коммуникация и внедрение": "Communication and adoption",
  "Сети": "Networks",
  "Крипто": "Crypto",
  "ОС": "OS",
  "Код": "Code",
  "Треб.": "Req.",
  "Арх.": "Arch.",
  "Комм.": "Comm.",
};

export default en;
