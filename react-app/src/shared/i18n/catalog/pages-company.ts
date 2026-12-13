/**
 * Английский словарь страниц «Об академии», «Контакты» и «Персональные
 * данные». Ключ — русская строка из разметки, значение — английский перевод.
 */

const en: Record<string, string> = {
  // ── Об академии ──────────────────────────────────────────────────────────
  "Об академии": "About the Academy",
  "Центр экспертизы": "Center of expertise",
  "«ИнфоТеКС Академия» — это программа развития компетенций сотрудников компании и сообщества информационной безопасности, основанная в 2011 году.":
    "Infotecs Academy is a program for developing the competencies of the company's employees and the information security community, founded in 2011.",
  "Стать стажёром": "Become an intern",
  "Подать заявку на грант": "Apply for a grant",
  "год основания программы": "program founded",
  "городов присутствия": "cities of presence",
  "формата участия": "formats of participation",
  "Образование и практика": "Education and practice",
  "Поддержка разработок": "R&D support",
  "Развитие карьеры": "Career development",
  "Сообщество ИБ": "Information security community",
  "Миссия": "Mission",
  "Помогаем получать и применять знания": "Helping people gain and apply knowledge",
  "Главная задача Академии — помогать разработчикам и научным коллективам получать и эффективно использовать знания и навыки, необходимые для успешной работы в сфере информационной безопасности.":
    "The Academy's main goal is to help developers and research teams gain and effectively apply the knowledge and skills they need to succeed in information security.",
  "В рамках программы обучения Академия организует площадки для обмена опытом, взаимодействует с вузами страны, проводит стажировки для студентов и оказывает грантовую и экспертную поддержку разработок.":
    "As part of its educational program, the Academy provides platforms for exchanging experience, works with universities across the country, runs internships for students, and offers grant and expert support for research.",
  "Академия соединяет академическую науку и задачи реальной разработки: студенты получают опыт коммерческих проектов, а исследователи — кураторов из индустрии.":
    "The Academy connects academic science with real-world development challenges: students gain experience on commercial projects, while researchers get mentors from industry.",
  "Прикладные и фундаментальные исследования, патенты и опытные образцы — от идеи на бумаге до решения, которое можно внедрять.":
    "Applied and fundamental research, patents, and prototypes — from an idea on paper to a solution ready to be deployed.",
  "Чем занимается Академия": "What the Academy does",
  "Четыре направления работы": "Four areas of work",
  "Кому мы помогаем": "Who we help",
  "Сообщество информационной безопасности": "Information security community",
  "Мы ждём тех, кто хочет повышать квалификацию, делиться опытом и развивать технологии защиты информации — от первого курса до научной школы.":
    "We welcome those who want to advance their qualifications, share experience, and develop information protection technologies — from their first year of study to a research school.",
  "Задать вопрос Академии": "Ask the Academy a question",
  "Хотите стать частью сообщества?": "Want to join the community?",
  "Выберите формат участия: заполните заявку на стажировку или подайте проект на грант.":
    "Choose how to take part: apply for an internship or submit a project for a grant.",
  "Стажировочная площадка": "Internship program",
  "Грантовая программа": "Grant program",

  // ── Контакты ─────────────────────────────────────────────────────────────
  "Контакты": "Contacts",
  "Свяжитесь с Академией": "Contact the Academy",
  "Офисы «ИнфоТеКС» работают в пяти городах. По общим вопросам программы звоните в единый контакт-центр или пишите на почту Академии.":
    "Infotecs offices operate in five cities. For general questions about the program, call the single contact center or email the Academy.",
  "Почта Академии": "Academy email",
  "Пн–Пт, 8:00–18:00": "Mon–Fri, 8:00–18:00",
  "Пять городов": "Five cities",
  "Пропуск по заявке": "Pass on request",
  "Офисы": "Offices",
  "Выберите город": "Choose a city",
  "Города присутствия": "Cities of presence",
  "Москва": "Moscow",
  "Санкт-Петербург": "Saint Petersburg",
  "Томск": "Tomsk",
  "Пенза": "Penza",
  "Уфа": "Ufa",
  "127273, г. Москва, Отрадная ул., 2Б строение 1":
    "127273, Moscow, Otradnaya St., 2B, bldg 1",
  "191014, г. Санкт-Петербург, ул. Артиллерийская, д. 1, литер А, БЦ «Европа Хаус», офис 548":
    "191014, Saint Petersburg, Artilleriyskaya St., 1, letter A, Europe House Business Center, office 548",
  "634041, г. Томск, проспект Кирова, 51Б": "634041, Tomsk, Kirova Avenue, 51B",
  "440000, г. Пенза, ул. Кирова, д. 56, БЦ «Атриум»": "440000, Penza, Kirova St., 56, Atrium Business Center",
  "450015, г. Уфа, ул. Карла Маркса, 37/3, офис 502":
    "450015, Ufa, Karla Marksa St., 37/3, office 502",
  "почтовый адрес для отправки корреспонденции": "postal address for correspondence",
  "приём по предварительной договорённости": "visits by prior arrangement",
  "БЦ «Дипломат», 3 этаж": "Diplomat Business Center, 3rd floor",
  "5 этаж, по пропуску": "5th floor, with a pass",
  "БЦ «Капитал», 5 этаж": "Capital Business Center, 5th floor",
  "Офис": "Office",
  "Телефон офиса": "Office phone",
  "Единый контакт-центр": "Single contact center",
  "Написать в Академию": "Write to the Academy",
  "Пропуск в офис": "Office pass",
  "Для визита в московский офис заранее закажите пропуск: письмо с ФИО и телефоном на academy@infotecs.ru, тема — «Пропуск». При себе нужно иметь паспорт.":
    "To visit the Moscow office, order a pass in advance: send an email with your full name and phone number to academy@infotecs.ru, subject \"Pass\". You must carry your passport.",
  "Заказать пропуск": "Order a pass",
  "На связи": "Get in touch",
  "С 8:00 до 18:00 по рабочим дням, звонок по России бесплатный.":
    "Weekdays 8:00–18:00, calls within Russia are free.",
  "Взаимодействие с вузами": "Cooperation with universities",
  "Гранты и акселератор": "Grants and accelerator",
  "Как добраться": "How to get here",
  "Москва, Технопарк «Отрадное»": "Moscow, Otradnoye Technopark",
  "Корпус с оранжевыми колоннами, 9 этаж, ресепшн.":
    "The building with orange columns, 9th floor, reception.",
  "На общественном транспорте": "By public transport",
  "Выйдите на станции метро «Отрадное», выход № 6 (последний вагон из центра). Пройдите 300 метров по улице Хачатуряна, поверните на улицу Отрадная и идите ещё 150 метров. За шлагбаумом «Технопарк Отрадное» через 100 метров будет бюро пропусков — предъявите паспорт и получите гостевой пропуск.":
    "Get off at Otradnoye metro station, exit No. 6 (last car from the center). Walk 300 meters along Khachaturyana Street, turn onto Otradnaya Street, and continue another 150 meters. Past the Otradnoye Technopark barrier, 100 meters ahead, is the pass office — show your passport and collect a guest pass.",
  "На автомобиле": "By car",
  "На такси машина остановится у шлагбаума перед въездом в Технопарк. Если вы за рулём, заранее закажите пропуск и укажите в письме номер автомобиля в формате а111аа777 — тогда можно заехать на гостевую парковку. Парковка — справа после стены с граффити.":
    "By taxi, the car will stop at the barrier before the Technopark entrance. If you are driving, order a pass in advance and include your vehicle's plate number in the letter in the format a111aa777 — then you can drive to the guest parking lot. Parking is on the right after the graffiti wall.",
  "Пропуск и документы": "Pass and documents",
  "Перед визитом напишите на academy@infotecs.ru письмо с указанием ФИО и контактного телефона, в теме письма укажите «Пропуск». На территории Технопарка обязательно иметь при себе паспорт или другой документ, удостоверяющий личность.":
    "Before your visit, email academy@infotecs.ru with your full name and contact phone number, and put \"Pass\" in the subject line. A passport or other identity document must be carried at all times on Technopark grounds.",

  // ── Персональные данные ──────────────────────────────────────────────────
  "Персональные данные": "Personal data",
  "Документы": "Documents",
  "Как Академия обрабатывает данные, которые вы оставляете при регистрации, и что с ними происходит дальше.":
    "How the Academy processes the data you provide during registration and what happens to it next.",
  "Только по заявке": "Only on request",
  "Доступ у сотрудников": "Staff access",
  "Содержание документа": "Document contents",
  "Содержание": "Contents",
  "Какие данные собираем": "What data we collect",
  "Зачем они нужны": "Why we need it",
  "Где и как хранятся": "Where and how data is stored",
  "Кому передаём": "Who we share it with",
  "Ваши права": "Your rights",
  "Радар навыков": "Skills radar",
  "Коротко:": "In short:",
  "профиль хранится только на сервере Академии в зашифрованном виде, а доступ к данным есть только у сотрудников, которые рассматривают заявку.":
    "the profile is stored only on the Academy's server in encrypted form, and only the staff reviewing your application have access to the data.",
  "Имя, фамилия, почта, телефон, вуз или организация, статус участника. Отдельно — согласие на обработку персональных данных и, по желанию, подписка на новости.":
    "First name, last name, email, phone, university or organization, participant status. Separately, consent to the processing of personal data and, optionally, a subscription to news.",
  "Чтобы создать аккаунт, рассмотреть заявки на гранты, в акселератор и на стажировку, связаться с вами по заявке и отправить документы.":
    "To create an account, review applications for grants, the accelerator, and internships, contact you about your application, and send documents.",
  "Профиль сохраняется только на сервере Академии в зашифрованном виде (AES-256-GCM), пароль хранится как scrypt-хеш. В браузере нет ни профиля, ни пароля: остаётся только служебная HttpOnly-cookie сессии со случайным токеном — без персональных данных. Введённая почта не подставляется обратно на страницу.":
    "The profile is stored only on the Academy's server in encrypted form (AES-256-GCM); the password is stored as a scrypt hash. Neither the profile nor the password is kept in the browser: only a service HttpOnly session cookie with a random token remains — no personal data. The email you enter is not filled back into the page.",
  "Данные не продаются и не передаются третьим лицам, кроме случаев, предусмотренных законом. Доступ к ним есть только у сотрудников, которые рассматривают заявку.":
    "Data is not sold or transferred to third parties except in cases provided for by law. Only the staff reviewing your application have access to it.",
  "Вы можете запросить сведения о своих данных, исправить их или отозвать согласие — напишите на":
    "You can request information about your data, correct it, or withdraw your consent — write to",
  "Сайт использует только техническую cookie сессии (HttpOnly, SameSite=Lax): в ней случайный токен, а не персональные данные. Рекламных и аналитических cookie нет.":
    "The site uses only a technical session cookie (HttpOnly, SameSite=Lax): it contains a random token, not personal data. There are no advertising or analytics cookies.",
  "Без входа результат чек-апа «Навигатор ролей» хранится только в вашем браузере (localStorage). Если вы вошли в аккаунт и сохраняете радар, ответы записываются в зашифрованный профиль на сервере (AES-256-GCM), чтобы открыть результат на другом устройстве. Локальную и серверную копию можно удалить кнопкой «Удалить радар» в личном кабинете; также можно написать на":
    "Without signing in, the results of the \"Role Navigator\" check-up are stored only in your browser (localStorage). If you are signed in and save the radar, your answers are written to the encrypted profile on the server (AES-256-GCM) so that you can open the results on another device. You can delete both the local and server copies with the \"Delete radar\" button in your account; you can also write to",
  "Остались вопросы?": "Still have questions?",
  "Напишите нам — ответим по обработке, исправлению и удалению данных.":
    "Write to us — we will answer questions about processing, correcting, and deleting data.",
};

export default en;
