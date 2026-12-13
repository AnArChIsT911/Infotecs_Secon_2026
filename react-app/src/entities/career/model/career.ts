/**
 * Навигатор ролей и «Радар навыков».
 *
 * Данные намеренно живут одним модулем: профили ролей, сценарии чек-апа и
 * целевые уровни навыков можно править без изменения интерфейса. Оценки — это
 * ориентир для выбора трека, а не формальные требования работодателя.
 */

export type SkillId =
  | "networks"
  | "crypto"
  | "systems"
  | "code"
  | "soc"
  | "compliance"
  | "architecture"
  | "communication";

export type RoleId = "vipnet" | "soc" | "pentest" | "kii" | "crypto";

export interface Skill {
  id: SkillId;
  label: string;
  short: string;
  /** Компактная подпись для мини-профиля роли (узкие колонки гистограммы). */
  bar: string;
  /** Подписи для радара: две строки, чтобы длинные названия не выходили за круг. */
  radar: [string, string?];
  description: string;
  icon: string;
}

export const SKILLS: Skill[] = [
  {
    id: "networks",
    label: "Сети и протоколы",
    short: "Сети",
    bar: "Сети",
    radar: ["Сети и", "протоколы"],
    description: "TCP/IP, маршрутизация, сегментация, VPN и защищённые каналы.",
    icon: "network",
  },
  {
    id: "crypto",
    label: "Криптография",
    short: "Крипто",
    bar: "Крипто",
    radar: ["Крипто-", "графия"],
    description: "Алгоритмы, ключи, сертификаты, ГОСТ и криптографические протоколы.",
    icon: "key",
  },
  {
    id: "systems",
    label: "ОС и инфраструктура",
    short: "ОС",
    bar: "ОС",
    radar: ["ОС и", "инфраструктура"],
    description: "Linux и Windows, серверы, службы каталогов, конфигурации и эксплуатация.",
    icon: "server",
  },
  {
    id: "code",
    label: "Код и автоматизация",
    short: "Код",
    bar: "Код",
    radar: ["Код и", "автоматизация"],
    description: "Python, скрипты, инструменты, тесты и автоматизация рутины.",
    icon: "code",
  },
  {
    id: "soc",
    label: "Мониторинг и реагирование",
    short: "SOC",
    bar: "SOC",
    radar: ["Мониторинг", "и реагирование"],
    description: "Логи, SIEM, детекты, триаж алертов и разбор инцидентов.",
    icon: "radar",
  },
  {
    id: "compliance",
    label: "Требования и документы",
    short: "Требования",
    bar: "Треб.",
    radar: ["Требования", "и документы"],
    description: "ФСТЭК, ГОСТ, модели угроз, аттестация и доказательства соответствия.",
    icon: "shield",
  },
  {
    id: "architecture",
    label: "Архитектура и проектирование",
    short: "Архитектура",
    bar: "Арх.",
    radar: ["Архитектура", "и проектирование"],
    description: "Модель угроз, схемы сети, сегментация и решения под задачу.",
    icon: "blueprint",
  },
  {
    id: "communication",
    label: "Коммуникация и внедрение",
    short: "Коммуникация",
    bar: "Комм.",
    radar: ["Коммуникация", "и внедрение"],
    description: "Интервью, отчёты, приоритеты, обучение команды и внедрение изменений.",
    icon: "speech",
  },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((skill) => [skill.id, skill])) as Record<
  SkillId,
  Skill
>;

export interface Role {
  id: RoleId;
  num: string;
  title: string;
  chipLabel: string;
  tagline: string;
  icon: string;
  what: string;
  entry: string;
  tasks: string[];
  strengths: SkillId[];
  target: Record<SkillId, number>;
  tools: string[];
  growth: string;
}

export const ROLES: Role[] = [
  {
    id: "vipnet",
    num: "01",
    title: "Инженер ViPNet",
    chipLabel: "ViPNet",
    tagline:
      "Строит защищённые сети и криптошлюзы, которые работают не только на стенде, но и в эксплуатации.",
    icon: "network",
    what: "Проектирует и сопровождает защищённые сети на ViPNet: координаторы, клиенты, криптошлюзы и сертификаты. Отвечает за то, чтобы связь была защищённой, управляемой и восстанавливаемой.",
    entry: "С базой по сетям и ОС; вход — стажировка в инфраструктурном или продуктовом подразделении.",
    tasks: [
      "Схемы сети и матрицы доступа",
      "Настройка ViPNet Coordinator и клиентов",
      "PKI, сертификаты и криптополитика",
      "Диагностика связности и инцидентов",
    ],
    strengths: ["networks", "crypto", "systems", "architecture"],
    target: {
      networks: 85,
      crypto: 70,
      systems: 80,
      code: 45,
      soc: 40,
      compliance: 60,
      architecture: 75,
      communication: 65,
    },
    tools: ["ViPNet Coordinator", "ViPNet Client", "ViPNet PKI", "Linux", "Wireshark"],
    growth: "От настройки узлов — к проектированию сетей и экспертизе по защищённым инфраструктурам.",
  },
  {
    id: "soc",
    num: "02",
    title: "Аналитик SOC",
    chipLabel: "SOC",
    tagline:
      "Читает сигналы в логах и превращает их в решения до того, как ущерб станет необратимым.",
    icon: "radar",
    what: "Мониторит события, разбирает алерты, восстанавливает хронологию инцидента и предлагает меры. Работает на стыке инфраструктуры, атак и коммуникации с бизнесом.",
    entry: "С базой по ОС и сетям; вход — стажировка в SOC или центре мониторинга.",
    tasks: [
      "Триаж алертов и таймлайн",
      "Проверка гипотез по логам",
      "Плейбуки реагирования",
      "Отчёт и передача на следующую линию",
    ],
    strengths: ["soc", "systems", "networks", "communication"],
    target: {
      networks: 65,
      crypto: 30,
      systems: 65,
      code: 55,
      soc: 90,
      compliance: 55,
      architecture: 40,
      communication: 65,
    },
    tools: ["SIEM", "EDR", "ViPNet IDS", "MITRE ATT&CK", "Linux"],
    growth: "От первой линии — к threat hunting и инженерии детектов.",
  },
  {
    id: "pentest",
    num: "03",
    title: "Пентестер",
    chipLabel: "Пентест",
    tagline:
      "Проверяет защиту атакой — легально, по правилам и с понятным отчётом для команды.",
    icon: "target",
    what: "Моделирует действия атакующего, ищет уязвимости в веб-приложениях и инфраструктуре, помогает командам закрыть их до реального инцидента.",
    entry: "С сильной базой по вебу, сетям и Linux; вход — стажировка в лаборатории или команде безопасности.",
    tasks: [
      "Разведка и анализ поверхности атаки",
      "Ручное тестирование и инструменты",
      "Эксплуатация и подтверждение риска",
      "Отчёт с приоритетами исправлений",
    ],
    strengths: ["code", "networks", "systems", "crypto"],
    target: {
      networks: 80,
      crypto: 50,
      systems: 70,
      code: 85,
      soc: 45,
      compliance: 50,
      architecture: 55,
      communication: 65,
    },
    tools: ["Burp Suite", "nmap", "Metasploit", "Python", "Linux"],
    growth: "От веб-приложений — к внутренним сетям, Active Directory и red team.",
  },
  {
    id: "kii",
    num: "04",
    title: "Специалист по защите КИИ",
    chipLabel: "КИИ",
    tagline:
      "Соединяет инженерию, регуляторику и эксплуатацию, чтобы критическая инфраструктура работала без сюрпризов.",
    icon: "factory",
    what: "Проектирует и проверяет защиту значимых объектов КИИ: модель угроз, сегментация, требования ФСТЭК, аттестация и контроль изменений.",
    entry: "С пониманием АСУ ТП, сетей и нормативной базы; вход — стажировка в проектах защиты КИИ.",
    tasks: [
      "Модель угроз и требования",
      "Сегментация и защита АСУ ТП",
      "Аттестация и доказательства",
      "Контроль изменений и инциденты",
    ],
    strengths: ["compliance", "systems", "networks", "architecture"],
    target: {
      networks: 75,
      crypto: 55,
      systems: 85,
      code: 45,
      soc: 65,
      compliance: 90,
      architecture: 80,
      communication: 60,
    },
    tools: ["ФСТЭК", "ГОСТ", "ViPNet", "АСУ ТП", "Модель угроз"],
    growth: "От аналитика — к архитектору защищённых объектов КИИ.",
  },
  {
    id: "crypto",
    num: "05",
    title: "Криптограф",
    chipLabel: "Крипто",
    tagline:
      "Разбирается в математике зашифрованных данных и делает криптографию применимой в продукте.",
    icon: "key",
    what: "Исследует и применяет криптографические алгоритмы и протоколы, проверяет реализацию, работает с ГОСТ и криптопровайдерами.",
    entry: "С сильной математикой и программированием; вход — стажировка в исследовательской или продуктовой команде.",
    tasks: [
      "Анализ алгоритмов и протоколов",
      "Реализация и тест-векторы",
      "ГОСТ и сертификация",
      "Криптоанализ и оценка стойкости",
    ],
    strengths: ["crypto", "code", "architecture", "compliance"],
    target: {
      networks: 35,
      crypto: 95,
      systems: 40,
      code: 80,
      soc: 25,
      compliance: 65,
      architecture: 55,
      communication: 40,
    },
    tools: ["ГОСТ Р 34.10/34.11", "ViPNet PKI", "C/C++", "Python", "SageMath"],
    growth: "От исследования — к архитектуре криптографических решений.",
  },
];

export const ROLE_BY_ID = Object.fromEntries(ROLES.map((role) => [role.id, role])) as Record<
  RoleId,
  Role
>;

export interface AnswerOption {
  /** Короткое действие — то, что человек реально сделает первым. */
  label: string;
  /** Пояснение, чтобы выбор был осознанным. */
  detail: string;
  points: Partial<Record<SkillId, number>>;
  /** Интерес к ролям: используется как небольшой бонус при подборе. */
  rolePoints?: Partial<Record<RoleId, number>>;
}

export interface CareerQuestion {
  id: string;
  focus: SkillId;
  scenario: string;
  question: string;
  options: AnswerOption[];
}

/**
 * 12 ситуаций из практики. Это не экзамен: все варианты рабочие, баллы
 * показывают, какой тип задач человек выбирает и где у него уже есть опыт.
 */
export const QUESTIONS: CareerQuestion[] = [
  {
    id: "q1",
    focus: "networks",
    scenario: "Новый проект",
    question:
      "Нужно защитить сеть из 200 филиалов. С чего начнёте, чтобы решение не развалилось на этапе внедрения?",
    options: [
      {
        label: "Нарисую топологию и матрицу доступа",
        detail: "Сегменты, точки выхода, кто с кем и зачем должен общаться.",
        points: { networks: 3, architecture: 2 },
      },
      {
        label: "Разверну изолированный стенд",
        detail: "Проверю связность и поведение узлов на реальной конфигурации.",
        points: { systems: 3, networks: 1 },
      },
      {
        label: "Разберусь с ключами и сертификатами",
        detail: "Кто выпускает, где хранит, как отзывает и что будет при компрометации.",
        points: { crypto: 3 },
      },
      {
        label: "Открою требования регулятора",
        detail: "Начну с чек-листа и того, какие доказательства придётся собрать.",
        points: { compliance: 3 },
      },
    ],
  },
  {
    id: "q2",
    focus: "soc",
    scenario: "Ночная смена",
    question:
      "SIEM выдал 40 алертов за час, и половина выглядит как шум. Какое действие будет первым?",
    options: [
      {
        label: "Построю таймлайн по хостам",
        detail: "Сопоставлю события между собой и найду общий источник.",
        points: { soc: 4, systems: 1 },
      },
      {
        label: "Запущу playbook реагирования",
        detail: "Изолирую узел, соберу артефакты, зафиксирую состояние.",
        points: { soc: 3, systems: 2 },
      },
      {
        label: "Напишу скрипт нормализации",
        detail: "Приведу логи к одному виду, чтобы убрать ручную рутину.",
        points: { code: 3, soc: 2 },
      },
      {
        label: "Уточню критичность активов",
        detail: "Спрошу владельца системы, что для бизнеса действительно важно.",
        points: { communication: 3, compliance: 1 },
      },
    ],
  },
  {
    id: "q3",
    focus: "crypto",
    scenario: "Аудит хранения секретов",
    question:
      "Нужно доказать, что пароли и ключи в сервисе хранятся безопасно. Что вы сделаете?",
    options: [
      {
        label: "Разберу схему и примитивы",
        detail: "Проверю, какие алгоритмы и режимы используются и как устроены ключи.",
        points: { crypto: 3 },
      },
      {
        label: "Напишу тест-векторы",
        detail: "Проверю реализацию на известных наборах данных и граничных случаях.",
        points: { code: 3, crypto: 1 },
      },
      {
        label: "Сверюсь с ГОСТ и требованиями",
        detail: "Проверю, какие алгоритмы и процедуры обязательны в этом контуре.",
        points: { compliance: 3, crypto: 1 },
      },
      {
        label: "Покажу риск через атаку",
        detail: "Объясню, как именно злоумышленник воспользуется слабым местом.",
        points: { soc: 2, crypto: 1 },
      },
    ],
  },
  {
    id: "q4",
    focus: "code",
    scenario: "Релиз через неделю",
    question:
      "Заказчик просит проверить веб-приложение перед релизом. С чего начнётся ваша работа?",
    options: [
      {
        label: "Составлю план по OWASP",
        detail: "Определю границы теста, сценарии и критерии доказательства уязвимости.",
        points: { code: 2, architecture: 2, compliance: 1 },
      },
      {
        label: "Начну с разведки и ручного анализа",
        detail: "Посмотрю запросы, параметры, поведение приложения и точки входа.",
        points: { networks: 2, code: 2 },
      },
      {
        label: "Проверю сессии и секреты",
        detail: "Посмотрю, как приложение хранит токены, ключи и пароли.",
        points: { crypto: 2, code: 2, systems: 1 },
      },
      {
        label: "Согласую правила тестирования",
        detail: "Зафиксирую, что можно делать, а что — нет, и формат отчёта.",
        points: { communication: 3, compliance: 2 },
      },
    ],
  },
  {
    id: "q5",
    focus: "compliance",
    scenario: "Объект КИИ",
    question:
      "В сети АСУ ТП появился незнакомый протокол. Как вы будете разбираться?",
    options: [
      {
        label: "Сверю с моделью угроз",
        detail: "Пойму, укладывается ли это в требования и допустимые сценарии.",
        points: { compliance: 3, architecture: 1 },
      },
      {
        label: "Проанализирую трафик и узлы",
        detail: "Посмотрю, кто инициирует соединения и что происходит на хостах.",
        points: { networks: 2, systems: 2 },
      },
      {
        label: "Уточню у подрядчика",
        detail: "Проверю, не является ли это штатной функцией оборудования.",
        points: { systems: 1 },
      },
      {
        label: "Опишу инцидент и меры",
        detail: "Зафиксирую последствия и предложу компенсирующие меры.",
        points: { compliance: 2, architecture: 2 },
      },
    ],
  },
  {
    id: "q6",
    focus: "code",
    scenario: "Масштаб",
    question:
      "Нужно проверить одинаковые настройки на 300 серверах. Как вы подойдёте к задаче?",
    options: [
      {
        label: "Автоматизирую через Ansible или Python",
        detail: "Сделаю инвентарь, роли и идемпотентную проверку конфигураций.",
        points: { code: 3, systems: 2 },
      },
      {
        label: "Опишу целевые конфигурации",
        detail: "Сначала зафиксирую эталон и исключения, потом автоматизирую.",
        points: { architecture: 2, compliance: 2 },
      },
      {
        label: "Согласую окна изменений",
        detail: "Продумаю коммуникацию, окна и отчётность для владельцев сервисов.",
        points: { compliance: 1 },
      },
      {
        label: "Проверю доступность и каналы управления",
        detail: "Начну с сети и того, как вообще доставляются изменения.",
        points: { networks: 3 },
      },
    ],
  },
  {
    id: "q7",
    focus: "soc",
    scenario: "Стажировка, день третий",
    question:
      "Вам дали подозрительный вход в систему. Какой шаг покажет, что вы разобрались в инциденте?",
    options: [
      {
        label: "Зафиксирую хронологию и артефакты",
        detail: "Кто, когда, откуда, что произошло дальше и что сохранилось.",
        points: { soc: 4, systems: 1 },
      },
      {
        label: "Проверю гипотезы по логам",
        detail: "Сопоставлю входы, соединения и изменения на хосте.",
        points: { networks: 2, soc: 3 },
      },
      {
        label: "Напишу скрипт корреляции",
        detail: "Быстро соберу события из разных источников в одну картину.",
        points: { code: 2, soc: 2 },
      },
      {
        label: "Подготовлю резюме для руководителя",
        detail: "Объясню последствия и следующий шаг без лишних деталей.",
        points: { communication: 3 },
      },
    ],
  },
  {
    id: "q8",
    focus: "architecture",
    scenario: "Новый филиал",
    question:
      "Нужно спроектировать защищённый сегмент для филиала. С чего начнёте?",
    options: [
      {
        label: "С модели угроз и требований",
        detail: "Определю активы, сценарии атак и обязательные меры.",
        points: { architecture: 3, compliance: 1 },
      },
      {
        label: "С криптошлюзов и сертификатов",
        detail: "Выберу схему защиты каналов и управления ключами.",
        points: { crypto: 3, networks: 1 },
      },
      {
        label: "С сегментации и маршрутизации",
        detail: "Разделю потоки и продумаю, что с чем должно сообщаться.",
        points: { networks: 3, architecture: 1 },
      },
      {
        label: "С эксплуатации и поддержки",
        detail: "Пойму, кто и как будет это сопровождать после запуска.",
        points: { systems: 2 },
      },
    ],
  },
  {
    id: "q9",
    focus: "crypto",
    scenario: "Математика",
    question:
      "Криптография — это про математику, реализацию и применение. Что вам ближе?",
    options: [
      {
        label: "Доказывать свойства алгоритмов",
        detail: "Разбираться, почему схема стойкая и где её границы.",
        points: { crypto: 3, architecture: 1 },
      },
      {
        label: "Реализовывать и оптимизировать",
        detail: "Писать код, тестировать и ускорять криптографические операции.",
        points: { code: 3, crypto: 1 },
      },
      {
        label: "Применять в продукте",
        detail: "Понимать, какую задачу решает криптография и как её встроить.",
        points: { architecture: 2 },
      },
      {
        label: "Начать с основ",
        detail: "Готов разбираться постепенно, без сложной математики сразу.",
        points: { crypto: 1 },
      },
    ],
  },
  {
    id: "q10",
    focus: "communication",
    scenario: "Неопределённость",
    question:
      "Для решения не хватает данных, а сроки поджимают. Что вы сделаете?",
    options: [
      {
        label: "Соберу данные из систем",
        detail: "Логи, метрики, CMDB — всё, что можно проверить самостоятельно.",
        points: { soc: 3, systems: 1 },
      },
      {
        label: "Задам вопросы владельцам",
        detail: "Зафиксирую допущения и то, как их будем проверять.",
        points: { communication: 3, compliance: 1 },
      },
      {
        label: "Соберу быстрый макет",
        detail: "Проверю гипотезу на минимальном наборе данных и покажу результат.",
        points: { code: 2, architecture: 1 },
      },
      {
        label: "Опишу неопределённость и риски",
        detail: "Честно зафиксирую, какие выводы делать пока нельзя.",
        points: { compliance: 2, communication: 1 },
      },
    ],
  },
  {
    id: "q11",
    focus: "compliance",
    scenario: "Аттестация",
    question:
      "К аттестации нужно собрать доказательства соответствия. Как вы организуете работу?",
    options: [
      {
        label: "Составлю матрицу требований",
        detail: "Свяжу каждый пункт с документом или техническим доказательством.",
        points: { compliance: 3, architecture: 1 },
      },
      {
        label: "Опишу архитектуру и потоки",
        detail: "Покажу, как устроена система и где реализованы меры защиты.",
        points: { architecture: 2, compliance: 1 },
      },
      {
        label: "Проверю эксплуатацию",
        detail: "Посмотрю, как меры работают в реальной жизни, а не на бумаге.",
        points: { systems: 2, communication: 1 },
      },
      {
        label: "Проведу воркшоп с владельцами",
        detail: "Соберу доказательства вместе с теми, кто отвечает за системы.",
        points: { communication: 3 },
      },
    ],
  },
  {
    id: "q12",
    focus: "soc",
    scenario: "Каждый день",
    question:
      "Что из этого вам действительно интересно делать изо дня в день?",
    options: [
      {
        label: "Настраивать и защищать системы",
        detail: "Конкретная инфраструктура, узлы, сервисы и их устойчивость.",
        points: { systems: 2, networks: 1 },
        rolePoints: { vipnet: 2, kii: 1 },
      },
      {
        label: "Ловить атаки и разбирать инциденты",
        detail: "Сигналы, гипотезы, хронология и решения под давлением.",
        points: { soc: 3 },
        rolePoints: { soc: 2, pentest: 1 },
      },
      {
        label: "Искать уязвимости и обходить защиту",
        detail: "Проверять гипотезы атакой и доводить находку до отчёта.",
        points: { code: 1, networks: 1 },
        rolePoints: { pentest: 2, soc: 1 },
      },
      {
        label: "Исследовать криптографию",
        detail: "Алгоритмы, протоколы, математика и аккуратная реализация.",
        points: { crypto: 2 },
        rolePoints: { crypto: 2, vipnet: 1 },
      },
    ],
  },
];

/** Максимально возможный балл по каждому навыку — база для шкалы 0–100. */
export const MAX_BY_SKILL = Object.fromEntries(
  SKILLS.map((skill) => [
    skill.id,
    QUESTIONS.reduce(
      (total, question) =>
        total + Math.max(...question.options.map((option) => option.points[skill.id] || 0)),
      0
    ),
  ])
) as Record<SkillId, number>;

/** Максимальный интерес по каждой роли (для нормализации бонуса). */
export const MAX_ROLE_INTEREST = Object.fromEntries(
  ROLES.map((role) => [
    role.id,
    QUESTIONS.reduce(
      (total, question) =>
        total + Math.max(...question.options.map((option) => option.rolePoints?.[role.id] || 0)),
      0
    ),
  ])
) as Record<RoleId, number>;

/**
 * Эталонный профиль для главной страницы и hero: показывает, как выглядит
 * радар, пока пользователь ещё не прошёл чек-ап.
 */
export const DEMO_PROFILE: Record<SkillId, number> = {
  networks: 68,
  crypto: 42,
  systems: 74,
  code: 58,
  soc: 86,
  compliance: 48,
  architecture: 52,
  communication: 66,
};

export const DEMO_ROLE_ID: RoleId = "soc";

export const TOTAL_QUESTIONS = QUESTIONS.length;
export const TOTAL_SKILLS = SKILLS.length;
export const TOTAL_ROLES = ROLES.length;
