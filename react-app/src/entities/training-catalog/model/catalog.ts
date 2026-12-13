import type {
  Course,
  Industry,
  IndustryId,
  Regulation,
  RegulationId,
  Role,
  RoleId,
} from "./types";

/**
 * Каталог конструктора: отрасли, регуляторы, роли и программы.
 *
 * Все цены и часы — витринные ориентиры Академии для предварительного
 * расчёта. Финальная смета фиксируется в договоре, поэтому в интерфейсе
 * расчёт всегда подписан как «предварительный».
 */

export const INDUSTRIES: Industry[] = [
  {
    id: "cii",
    title: "КИИ",
    short: "Энергетика, транспорт, промышленность, связь",
    description:
      "Субъекты критической информационной инфраструктуры: значимые объекты, АСУ ТП и системы безопасности.",
    icon: "shield",
    presetRegulations: ["187fz", "fstec235", "fsb378", "152fz", "fstec21"],
    riskNote:
      "Для значимых объектов КИИ обучение ответственных за безопасность — часть обязательных мероприятий. Проверка ФСТЭК России начинается с документов о квалификации команды.",
  },
  {
    id: "finance",
    title: "Финансы",
    short: "Банки, страховые и платёжные компании",
    description:
      "Кредитные и некредитные финансовые организации: защита информации, ГОСТ Р 57580 и требования Банка России.",
    icon: "chart",
    presetRegulations: ["152fz", "cbr757", "gost57580", "fstec21"],
    riskNote:
      "Банк России оценивает не только средства защиты, но и зрелость процессов. Обучение команды — самый быстрый способ закрыть организационные меры ГОСТ Р 57580.",
  },
  {
    id: "gov",
    title: "Госсектор",
    short: "ГИС, госуслуги, бюджетные учреждения",
    description:
      "Государственные информационные системы, операторы ПДн и учреждения с аттестованными объектами.",
    icon: "flag",
    presetRegulations: ["152fz", "149fz", "fstec17", "63fz"],
    riskNote:
      "Для ГИС приказ ФСТЭК №17 требует не только мер защиты, но и подготовленного персонала. Отсутствие обучения — типичное замечание при аттестации.",
  },
  {
    id: "it",
    title: "ИТ и телеком",
    short: "Разработка, SaaS, операторы связи",
    description:
      "Продуктовые команды и сервисы: защита ПДн пользователей, безопасная разработка и требования к инфраструктуре.",
    icon: "code",
    presetRegulations: ["152fz", "fstec21", "149fz"],
    riskNote:
      "Быстрый рост продукта обгоняет процессы ИБ. Обучение разработчиков и поддержки дешевле, чем устранение последствий утечки и предписаний регулятора.",
  },
];

export const REGULATIONS: Regulation[] = [
  {
    id: "152fz",
    code: "152-ФЗ",
    title: "О персональных данных",
    authority: "Роскомнадзор",
    summary:
      "Обучение ответственного за обработку ПДн и сотрудников, допущенных к персональным данным.",
    roles: ["ciso", "engineer", "admin", "dev", "hr", "staff"],
    mandatoryFor: ["cii", "finance", "gov", "it"],
    severity: "high",
    scope: "Обработка ПДн, ИСПДн, согласия и уведомления",
  },
  {
    id: "187fz",
    code: "187-ФЗ",
    title: "О безопасности критической информационной инфраструктуры",
    authority: "ФСТЭК России",
    summary:
      "Категорирование значимых объектов и подготовка ответственных за безопасность КИИ.",
    roles: ["ciso", "engineer", "admin", "soc", "hr", "staff"],
    mandatoryFor: ["cii"],
    severity: "high",
    scope: "Категорирование объектов КИИ, безопасность значимых объектов",
  },
  {
    id: "fstec17",
    code: "Приказ ФСТЭК №17",
    title: "Требования к защите информации в государственных информационных системах",
    authority: "ФСТЭК России",
    summary:
      "Меры защиты, аттестация ГИС и подготовка администраторов и разработчиков.",
    roles: ["ciso", "engineer", "admin", "dev"],
    mandatoryFor: ["gov"],
    severity: "high",
    scope: "Меры защиты и аттестация ГИС",
  },
  {
    id: "fstec21",
    code: "Приказ ФСТЭК №21",
    title: "Состав и содержание мер защиты персональных данных",
    authority: "ФСТЭК России",
    summary:
      "Модель угроз, оценка вреда и организационно-технические меры в ИСПДн.",
    roles: ["ciso", "engineer", "admin"],
    mandatoryFor: ["cii", "finance", "gov", "it"],
    severity: "high",
    scope: "ИСПДн: модель угроз и меры защиты",
  },
  {
    id: "fstec235",
    code: "Приказ ФСТЭК №235",
    title: "Требования к системам безопасности значимых объектов КИИ",
    authority: "ФСТЭК России",
    summary:
      "Состав систем безопасности, категории объектов и оценка соответствия.",
    roles: ["ciso", "engineer", "admin", "soc"],
    mandatoryFor: ["cii"],
    severity: "high",
    scope: "Системы безопасности значимых объектов КИИ",
  },
  {
    id: "fsb378",
    code: "Приказ ФСБ №378",
    title: "Требования к обеспечению безопасности значимых объектов КИИ",
    authority: "ФСБ России",
    summary:
      "Применение криптографических средств и защита каналов на значимых объектах.",
    roles: ["ciso", "engineer", "soc"],
    mandatoryFor: ["cii"],
    severity: "high",
    scope: "Криптография и защита на значимых объектах",
  },
  {
    id: "fsb66",
    code: "Приказ ФСБ №66",
    title: "ПКЗ-2005: разработка, производство и эксплуатация шифровальных средств",
    authority: "ФСБ России",
    summary:
      "Правила работы с криптографическими средствами, ключами и ключевыми системами.",
    roles: ["engineer", "admin", "dev"],
    mandatoryFor: [],
    severity: "medium",
    scope: "Шифровальные средства и ключевые системы",
  },
  {
    id: "cbr757",
    code: "Положение ЦБ №757-П",
    title: "Требования к защите информации в кредитных организациях",
    authority: "Банк России",
    summary:
      "Защита информации, оценка соответствия и процессы управления ИБ в финансовых организациях.",
    roles: ["ciso", "engineer", "admin", "soc"],
    mandatoryFor: ["finance"],
    severity: "high",
    scope: "Защита информации в кредитных организациях",
  },
  {
    id: "gost57580",
    code: "ГОСТ Р 57580.1",
    title: "Безопасность финансовых операций",
    authority: "Банк России",
    summary:
      "Уровни защиты, оценка соответствия и организационные меры для финансового сектора.",
    roles: ["ciso", "engineer", "soc"],
    mandatoryFor: ["finance"],
    severity: "high",
    scope: "Уровни защиты финансовых операций",
  },
  {
    id: "149fz",
    code: "149-ФЗ",
    title: "Об информации, информационных технологиях и защите информации",
    authority: "Роскомнадзор",
    summary:
      "Ограничение доступа к информации, требования к информационным ресурсам и ГИС.",
    roles: ["ciso", "engineer", "hr"],
    mandatoryFor: ["gov"],
    severity: "medium",
    scope: "Информационные ресурсы и ограничение доступа",
  },
  {
    id: "63fz",
    code: "63-ФЗ",
    title: "Об электронной подписи",
    authority: "Минцифры России",
    summary:
      "Использование ЭП, обязанности удостоверяющих центров и работа с СКЗИ.",
    roles: ["ciso", "admin", "dev"],
    mandatoryFor: ["gov"],
    severity: "medium",
    scope: "Электронная подпись и удостоверяющие центры",
  },
];

export const ROLES: Role[] = [
  {
    id: "ciso",
    title: "CISO / руководитель ИБ",
    short: "Руководитель ИБ",
    description: "Стратегия, модель угроз, взаимодействие с регуляторами и бюджетом.",
    icon: "shield",
    defaultSeats: 1,
  },
  {
    id: "engineer",
    title: "Инженер по защите информации",
    short: "Инженер ЗИ",
    description: "Проектирование и внедрение мер защиты, техническая документация.",
    icon: "stack",
    defaultSeats: 3,
  },
  {
    id: "admin",
    title: "Администратор ИБ / системный администратор",
    short: "Администратор",
    description: "Эксплуатация средств защиты, доступы, обновления и регламенты.",
    icon: "briefcase",
    defaultSeats: 2,
  },
  {
    id: "soc",
    title: "SOC-аналитик",
    short: "SOC-аналитик",
    description: "Мониторинг, детектирование и реагирование на инциденты.",
    icon: "eye",
    defaultSeats: 2,
  },
  {
    id: "dev",
    title: "Разработчик / DevSecOps",
    short: "Разработчик",
    description: "Безопасный код, защита приложений и CI/CD.",
    icon: "code",
    defaultSeats: 5,
  },
  {
    id: "hr",
    title: "HR и руководители подразделений",
    short: "HR",
    description: "Онбординг, допуск к ПДн, обучение и проверка знаний.",
    icon: "people",
    defaultSeats: 1,
  },
  {
    id: "staff",
    title: "Все сотрудники",
    short: "Сотрудники",
    description: "Базовая осведомлённость, фишинг и работа с ПДн в повседневных задачах.",
    icon: "graduation",
    defaultSeats: 50,
  },
];

export const COURSES: Course[] = [
  {
    id: "pd-basics",
    title: "Персональные данные: обязанности оператора",
    summary:
      "Правовые основания обработки, согласия, права субъектов и типовые ошибки оператора.",
    hours: 8,
    pricePerSeat: 12900,
    roles: ["ciso", "admin", "hr"],
    regulations: ["152fz"],
    level: "base",
    phase: 1,
    format: "Онлайн, видеолекции + практикум",
    competency: "Правовые основы обработки ПДн",
  },
  {
    id: "pd-operator",
    title: "Организация обработки ПДн и документация",
    summary:
      "Политика оператора, приказ о назначении ответственного, журналы и внутренний контроль.",
    hours: 12,
    pricePerSeat: 16900,
    roles: ["ciso", "hr"],
    regulations: ["152fz"],
    level: "base",
    phase: 1,
    format: "Онлайн + шаблоны документов",
    competency: "Документационное обеспечение 152-ФЗ",
  },
  {
    id: "ispdn-21",
    title: "ИСПДн: меры защиты по приказу ФСТЭК №21",
    summary:
      "Определение уровня защищённости, модель угроз и подбор организационно-технических мер.",
    hours: 20,
    pricePerSeat: 27900,
    roles: ["engineer", "admin"],
    regulations: ["152fz", "fstec21"],
    level: "base",
    phase: 2,
    format: "Онлайн + разбор проекта",
    competency: "Проектирование защиты ИСПДн",
  },
  {
    id: "risk-model",
    title: "Модель угроз и оценка рисков ИБ",
    summary:
      "Методики оценки рисков, построение модели нарушителя и обоснование мер для регулятора.",
    hours: 16,
    pricePerSeat: 24900,
    roles: ["ciso", "engineer", "soc"],
    regulations: ["152fz", "fstec17", "fstec21", "fstec235"],
    level: "base",
    phase: 2,
    format: "Онлайн + воркшоп",
    competency: "Анализ рисков и модель угроз",
  },
  {
    id: "kii-187",
    title: "Безопасность значимых объектов КИИ: 187-ФЗ",
    summary:
      "Категорирование, требования к субъектам КИИ и организация работ на значимых объектах.",
    hours: 16,
    pricePerSeat: 23900,
    roles: ["ciso", "engineer", "admin", "soc", "hr"],
    regulations: ["187fz"],
    level: "base",
    phase: 1,
    format: "Онлайн, видеолекции + практикум",
    competency: "Требования 187-ФЗ и категорирование",
  },
  {
    id: "fstec-235",
    title: "Системы безопасности значимых объектов КИИ",
    summary:
      "Состав СЗИ по приказу №235, этапы создания и оценка соответствия требованиям.",
    hours: 24,
    pricePerSeat: 34900,
    roles: ["engineer", "admin", "soc"],
    regulations: ["fstec235", "187fz"],
    level: "base",
    phase: 2,
    format: "Онлайн + проектная работа",
    competency: "Построение СЗИ значимого объекта",
  },
  {
    id: "fsb-378",
    title: "Требования ФСБ России №378: практика применения",
    summary:
      "Защита значимых объектов, применение СКЗИ и взаимодействие с регулятором.",
    hours: 16,
    pricePerSeat: 26900,
    roles: ["ciso", "engineer", "soc"],
    regulations: ["fsb378", "187fz"],
    level: "base",
    phase: 2,
    format: "Онлайн + разбор кейсов",
    competency: "Выполнение требований приказа ФСБ №378",
  },
  {
    id: "crypto-66",
    title: "Криптографическая защита и ПКЗ-2005",
    summary:
      "Работа с шифровальными средствами, ключевые системы и требования приказа ФСБ №66.",
    hours: 16,
    pricePerSeat: 25900,
    roles: ["engineer", "admin", "dev"],
    regulations: ["fsb66"],
    level: "base",
    phase: 3,
    format: "Онлайн + практикум",
    competency: "Эксплуатация СКЗИ",
  },
  {
    id: "gis-17",
    title: "Защита государственных информационных систем",
    summary:
      "Приказ ФСТЭК №17: классы защищённости, меры защиты и подготовка к аттестации ГИС.",
    hours: 24,
    pricePerSeat: 32900,
    roles: ["ciso", "engineer", "admin", "dev"],
    regulations: ["fstec17"],
    level: "base",
    phase: 2,
    format: "Онлайн + проектная работа",
    competency: "Защита и аттестация ГИС",
  },
  {
    id: "gost-57580",
    title: "ГОСТ Р 57580.1: уровень защиты финансовых операций",
    summary:
      "Целевой уровень защиты, организационные и технические меры, подготовка к оценке.",
    hours: 16,
    pricePerSeat: 29900,
    roles: ["ciso", "engineer", "soc"],
    regulations: ["gost57580"],
    level: "base",
    phase: 2,
    format: "Онлайн + разбор оценки",
    competency: "Соответствие ГОСТ Р 57580",
  },
  {
    id: "cbr-757",
    title: "Положение Банка России №757-П: практика соответствия",
    summary:
      "Требования к защите информации, процессы ИБ и доказательства для регулятора.",
    hours: 12,
    pricePerSeat: 22900,
    roles: ["ciso", "engineer", "admin", "soc"],
    regulations: ["cbr757"],
    level: "base",
    phase: 2,
    format: "Онлайн + шаблоны",
    competency: "Соответствие 757-П",
  },
  {
    id: "soc-monitoring",
    title: "Мониторинг и реагирование в SOC",
    summary:
      "Источники событий, правила детектирования, triage и эскалация инцидентов.",
    hours: 24,
    pricePerSeat: 39900,
    roles: ["soc", "engineer"],
    regulations: ["fstec235", "fsb378", "cbr757", "gost57580"],
    level: "base",
    phase: 3,
    format: "Онлайн + киберполигон",
    competency: "Мониторинг и реагирование",
  },
  {
    id: "incident-response",
    title: "Расследование инцидентов и цифровая криминалистика",
    summary:
      "Сбор доказательств, анализ артефактов и подготовка отчёта об инциденте.",
    hours: 20,
    pricePerSeat: 36900,
    roles: ["soc", "engineer"],
    regulations: ["fstec235", "fsb378", "cbr757", "152fz"],
    level: "pro",
    phase: 3,
    format: "Онлайн + киберполигон",
    competency: "Форензика и разбор инцидентов",
  },
  {
    id: "devsecops",
    title: "Безопасная разработка и DevSecOps",
    summary:
      "Угрозы приложений, статический анализ, защита CI/CD и управление уязвимостями.",
    hours: 24,
    pricePerSeat: 34900,
    roles: ["dev"],
    regulations: ["152fz", "fstec17", "fstec21"],
    level: "pro",
    phase: 3,
    format: "Онлайн + лаборатории",
    competency: "Безопасный SDLC",
  },
  {
    id: "appsec",
    title: "Безопасность веб-приложений и API",
    summary:
      "OWASP Top 10, тестирование на проникновение и защита внешних интеграций.",
    hours: 20,
    pricePerSeat: 31900,
    roles: ["dev"],
    regulations: ["152fz", "fstec21"],
    level: "pro",
    phase: 3,
    format: "Онлайн + лаборатории",
    competency: "Защита приложений и API",
  },
  {
    id: "admins-zsi",
    title: "Администрирование средств защиты информации",
    summary:
      "Настройка СЗИ, журналирование, обновления и типовые ошибки эксплуатации.",
    hours: 20,
    pricePerSeat: 29900,
    roles: ["admin"],
    regulations: ["fstec21", "fstec17"],
    level: "base",
    phase: 2,
    format: "Онлайн + практикум",
    competency: "Эксплуатация СЗИ",
  },
  {
    id: "pam",
    title: "Управление доступом и привилегированными учётными записями",
    summary:
      "Ролевая модель, PAM, контроль действий администраторов и аудит доступов.",
    hours: 12,
    pricePerSeat: 19900,
    roles: ["admin", "engineer"],
    regulations: ["fstec17", "fstec21", "fstec235"],
    level: "pro",
    phase: 3,
    format: "Онлайн + воркшоп",
    competency: "Управление доступами",
  },
  {
    id: "awareness",
    title: "Осведомлённость сотрудников: фишинг и внутренние угрозы",
    summary:
      "Практические правила, разбор реальных фишинговых писем и действия при инциденте.",
    hours: 4,
    pricePerSeat: 4900,
    roles: ["staff", "hr", "ciso"],
    regulations: ["152fz", "187fz"],
    level: "base",
    phase: 1,
    format: "Онлайн, короткие модули",
    competency: "Базовая кибергигиена",
  },
  {
    id: "hr-process",
    title: "Обучение и проверка знаний по ИБ: процесс для HR",
    summary:
      "Онбординг, допуск к ПДн, периодичность обучения и фиксация результатов.",
    hours: 8,
    pricePerSeat: 14900,
    roles: ["hr"],
    regulations: ["152fz"],
    level: "base",
    phase: 1,
    format: "Онлайн + чек-листы",
    competency: "Процесс обучения персонала",
  },
  {
    id: "e-sign",
    title: "Электронная подпись и 63-ФЗ",
    summary:
      "Виды ЭП, обязанности удостоверяющих центров и безопасная работа с СКЗИ.",
    hours: 8,
    pricePerSeat: 17900,
    roles: ["ciso", "admin", "dev"],
    regulations: ["63fz"],
    level: "base",
    phase: 2,
    format: "Онлайн",
    competency: "Электронная подпись",
  },
  {
    id: "info-149",
    title: "149-ФЗ: информация, ИТ и защита информации",
    summary:
      "Правовой режим информации, ограничение доступа и требования к информационным ресурсам.",
    hours: 8,
    pricePerSeat: 15900,
    roles: ["ciso", "engineer", "hr"],
    regulations: ["149fz"],
    level: "base",
    phase: 1,
    format: "Онлайн",
    competency: "Правовые основы защиты информации",
  },
  {
    id: "audit",
    title: "Аудит и оценка соответствия требованиям регуляторов",
    summary:
      "Подготовка доказательств, внутренний аудит и устранение замечаний до проверки.",
    hours: 16,
    pricePerSeat: 28900,
    roles: ["ciso", "engineer"],
    regulations: ["fstec17", "fstec21", "fstec235", "gost57580"],
    level: "pro",
    phase: 4,
    format: "Онлайн + аудит-практикум",
    competency: "Аудит и доказательная база",
  },
  {
    id: "cyberrange",
    title: "Киберучения и отработка сценариев реагирования",
    summary:
      "Командные учения на полигоне: атака, детект, локализация и разбор действий.",
    hours: 12,
    pricePerSeat: 24900,
    roles: ["ciso", "soc", "engineer", "admin"],
    regulations: ["187fz", "fstec235", "fsb378"],
    level: "pro",
    phase: 4,
    format: "Киберполигон, команда",
    competency: "Командное реагирование",
  },
  {
    id: "annual-update",
    title: "Актуальные угрозы ИБ: ежегодное повышение квалификации",
    summary:
      "Новые техники атак, изменения требований и обновление внутренних регламентов.",
    hours: 8,
    pricePerSeat: 13900,
    roles: ["ciso", "engineer", "admin", "soc", "dev", "hr"],
    regulations: ["152fz", "187fz", "fstec21"],
    level: "base",
    phase: 4,
    format: "Онлайн, ежегодно",
    competency: "Актуальные угрозы и практика",
  },
  {
    id: "staff-refresh",
    title: "Кибергигиена: ежегодное обновление для сотрудников",
    summary:
      "Короткие модули о новых схемах фишинга, работе с ПДн и действиях при инциденте.",
    hours: 2,
    pricePerSeat: 1900,
    roles: ["staff"],
    regulations: ["152fz", "187fz"],
    level: "base",
    phase: 4,
    format: "Онлайн, микрообучение",
    competency: "Базовая кибергигиена",
  },
  {
    id: "ics-security",
    title: "Безопасность АСУ ТП и промышленных сетей",
    summary:
      "Сегментирование, мониторинг технологических сетей и реагирование без остановки производства.",
    hours: 20,
    pricePerSeat: 39900,
    roles: ["engineer", "soc", "admin"],
    regulations: ["fstec235", "187fz", "fsb378"],
    industries: ["cii"],
    level: "pro",
    phase: 3,
    format: "Онлайн + разбор архитектур",
    competency: "Защита АСУ ТП",
  },
];

export const INDUSTRY_BY_ID: Record<IndustryId, Industry> = Object.fromEntries(
  INDUSTRIES.map((item) => [item.id, item])
) as Record<IndustryId, Industry>;

export const REGULATION_BY_ID: Record<RegulationId, Regulation> = Object.fromEntries(
  REGULATIONS.map((item) => [item.id, item])
) as Record<RegulationId, Regulation>;

export const ROLE_BY_ID: Record<RoleId, Role> = Object.fromEntries(
  ROLES.map((item) => [item.id, item])
) as Record<RoleId, Role>;

export const COURSE_BY_ID: Record<string, Course> = Object.fromEntries(
  COURSES.map((item) => [item.id, item])
);

/** Обязательные для отрасли регуляторы — они идут отдельной группой. */
export function mandatoryRegulations(industry: IndustryId): Regulation[] {
  return REGULATIONS.filter((item) => item.mandatoryFor.includes(industry));
}

export function optionalRegulations(industry: IndustryId): Regulation[] {
  return REGULATIONS.filter((item) => !item.mandatoryFor.includes(industry));
}

/** Есть ли у роли «продвинутые» программы в выбранной отрасли. */
export function hasProCourses(roleId: RoleId, industry: IndustryId): boolean {
  return COURSES.some(
    (course) =>
      course.level === "pro" &&
      course.roles.includes(roleId) &&
      (!course.industries || course.industries.includes(industry))
  );
}
