import { useRef, useState } from "react";
import { PageHero, Section, SectionHead } from "../components/ui.jsx";

const CITIES = [
  {
    id: "moscow",
    city: "Москва",
    address: "127273, г. Москва, Отрадная ул., 2Б строение 1",
    note: "почтовый адрес для отправки корреспонденции",
    phone: { label: "+7 (495) 737-6192", href: "tel:+74957376192" },
  },
  {
    id: "spb",
    city: "Санкт-Петербург",
    address:
      "191014, г. Санкт-Петербург, ул. Артиллерийская, д. 1, литер А, БЦ «Европа Хаус», офис 548",
    note: "приём по предварительной договорённости",
    phone: { label: "+7 (812) 383-14-28", href: "tel:+78123831428" },
  },
  {
    id: "tomsk",
    city: "Томск",
    address: "634041, г. Томск, проспект Кирова, 51Б",
    note: "БЦ «Дипломат», 3 этаж",
    phone: { label: "+7 (3822) 91-04-41", href: "tel:+73822910441" },
  },
  {
    id: "penza",
    city: "Пенза",
    address: "440000, г. Пенза, ул. Кирова, д. 56, БЦ «Атриум»",
    note: "5 этаж, по пропуску",
    phone: { label: "+7 (8412) 23-53-13", href: "tel:+78412235313" },
  },
  {
    id: "ufa",
    city: "Уфа",
    address: "450015, г. Уфа, ул. Карла Маркса, 37/3, офис 502",
    note: "БЦ «Капитал», 5 этаж",
    phone: null,
  },
];

const EMAILS = [
  { label: "Стажировочная площадка", href: "mailto:practice@infotecs.ru", email: "practice@infotecs.ru" },
  { label: "Взаимодействие с вузами", href: "mailto:academy@infotecs.ru", email: "academy@infotecs.ru" },
  { label: "Гранты и акселератор", href: "mailto:grants@infotecs.ru", email: "grants@infotecs.ru" },
];

function ContactCard({ city }) {
  return (
    <div className="contact-card">
      <div className="contact-card__head">
        <h3 className="contact-card__city">{city.city}</h3>
        <address className="contact-card__address">
          {city.address}
          <br />
          <span className="mono-xs">{city.note}</span>
        </address>
      </div>
      <dl className="contact-rows">
        <div className="contact-row">
          <dt>Телефон офиса</dt>
          <dd>{city.phone ? <a href={city.phone.href}>{city.phone.label}</a> : "—"}</dd>
        </div>
        <div className="contact-row">
          <dt>Единый контакт-центр</dt>
          <dd>
            <a href="tel:+74957376192">+7 (495) 737-6192</a>,{" "}
            <a href="tel:88002500260">8 800 250-0-260</a>
          </dd>
        </div>
        {EMAILS.map((email) => (
          <div className="contact-row contact-row--small" key={email.email}>
            <dt>{email.label}</dt>
            <dd>
              <a href={email.href}>{email.email}</a>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CityTabs() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef([]);

  const select = (index, focus) => {
    setActive(index);
    if (focus && tabRefs.current[index]) tabRefs.current[index].focus();
  };

  const onKeyDown = (event, index) => {
    const last = CITIES.length - 1;
    let next = null;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next !== null) {
      event.preventDefault();
      select(next, true);
    }
  };

  return (
    <div className="contact-layout">
      <div>
        <div className="tabs" role="tablist" aria-label="Города присутствия">
          {CITIES.map((city, index) => (
            <button
              key={city.id}
              className="tab"
              type="button"
              role="tab"
              id={`tab-${city.id}`}
              aria-selected={index === active}
              aria-controls={`panel-${city.id}`}
              tabIndex={index === active ? 0 : -1}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              onClick={() => select(index, false)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {city.city}
            </button>
          ))}
        </div>
        {CITIES.map((city, index) => (
          <div
            key={city.id}
            className="tab-panel"
            role="tabpanel"
            id={`panel-${city.id}`}
            aria-labelledby={`tab-${city.id}`}
            hidden={index !== active}
          >
            <ContactCard city={city} />
          </div>
        ))}
      </div>

      <aside className="contact-aside reveal">
        <h3>Единый контакт-центр</h3>
        <p>С 8:00 до 18:00 по рабочим дням, звонок по России бесплатный.</p>
        <div className="contact-aside__list">
          <a href="tel:+74957376192">+7 (495) 737-6192</a>
          <a href="tel:88002500260">8 800 250-0-260</a>
          <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>
        </div>
        <hr className="hr-dark" />
        <p>
          Для визита в московский офис заранее закажите пропуск: письмо с ФИО и телефоном на
          academy@infotecs.ru, тема — «Пропуск». При себе нужно иметь паспорт.
        </p>
        <a className="btn btn--brand" href="mailto:academy@infotecs.ru">
          Написать в Академию
        </a>
      </aside>
    </div>
  );
}

export default function ContactsPage() {
  return (
    <>
      <PageHero
        variant="contacts"
        breadcrumb="Контакты"
        num="06"
        eyebrow="Контакты"
        title="Свяжитесь с Академией"
        lead="Офисы «ИнфоТеКС» работают в пяти городах. По общим вопросам программы звоните в единый контакт-центр или пишите на почту Академии."
        solo
        artIcon="mail"
        features={[
          { icon: "mail", label: "Почта Академии" },
          { icon: "clock", label: "Пн–Пт, 8:00–18:00" },
          { icon: "people", label: "Пять городов" },
          { icon: "shield", label: "Пропуск по заявке" },
        ]}
      />

      <Section label="cities-title">
        <SectionHead num="01" eyebrow="Офисы" title="Выберите город" titleId="cities-title" />
        <CityTabs />
      </Section>

      <Section soft narrow label="route-title">
        <SectionHead
          num="02"
          eyebrow="Как добраться"
          title="Москва, Технопарк «Отрадное»"
          titleId="route-title"
          lead="Корпус с оранжевыми колоннами, 9 этаж, ресепшн."
        />
        <div className="accordion">
          <details className="accordion__item reveal" open>
            <summary className="accordion__summary">На общественном транспорте</summary>
            <div className="accordion__body">
              <p>
                Выйдите на станции метро «Отрадное», выход № 6 (последний вагон из центра). Пройдите
                300 метров по улице Хачатуряна, поверните на улицу Отрадная и идите ещё 150 метров. За
                шлагбаумом «Технопарк Отрадное» через 100 метров будет бюро пропусков — предъявите
                паспорт и получите гостевой пропуск.
              </p>
            </div>
          </details>
          <details className="accordion__item reveal">
            <summary className="accordion__summary">На автомобиле</summary>
            <div className="accordion__body">
              <p>
                На такси машина остановится у шлагбаума перед въездом в Технопарк. Если вы за рулём,
                заранее закажите пропуск и укажите в письме номер автомобиля в формате а111аа777 —
                тогда можно заехать на гостевую парковку. Парковка — справа после стены с граффити.
              </p>
            </div>
          </details>
          <details className="accordion__item reveal">
            <summary className="accordion__summary">Пропуск и документы</summary>
            <div className="accordion__body">
              <p>
                Перед визитом напишите на academy@infotecs.ru письмо с указанием ФИО и контактного
                телефона, в теме письма укажите «Пропуск». На территории Технопарка обязательно иметь
                при себе паспорт или другой документ, удостоверяющий личность.
              </p>
            </div>
          </details>
        </div>
      </Section>

      <div data-cms-custom="" />
    </>
  );
}

