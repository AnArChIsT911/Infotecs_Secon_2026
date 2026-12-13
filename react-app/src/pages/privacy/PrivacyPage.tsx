import { useT } from "@/shared/i18n";
import { Icon } from "@/shared/ui/icons";
import { PageHero, Section } from "@/shared/ui/index";

const CONTENT = [
  { id: "privacy-collect", title: "Какие данные собираем" },
  { id: "privacy-purpose", title: "Зачем они нужны" },
  { id: "privacy-storage", title: "Где и как хранятся" },
  { id: "privacy-share", title: "Кому передаём" },
  { id: "privacy-rights", title: "Ваши права" },
  { id: "privacy-cookies", title: "Cookies" },
  { id: "privacy-radar", title: "Радар навыков" },
];

export default function PrivacyPage() {
  const t = useT();
  return (
    <>
      <PageHero
        variant="privacy"
        breadcrumb={t("Персональные данные")}
        num="01"
        eyebrow={t("Документы")}
        title={t("Персональные данные")}
        lead={t("Как Академия обрабатывает данные, которые вы оставляете при регистрации, и что с ними происходит дальше.")}
        solo
        artIcon="shield"
        features={[
          { icon: "shield", label: "AES-256-GCM" },
          { icon: "doc", label: t("Только по заявке") },
          { icon: "people", label: t("Доступ у сотрудников") },
          { icon: "mail", label: "academy@infotecs.ru" },
        ]}
      />

      <Section label="privacy-collect" className="doc-section">
        <div className="doc-layout">
          <nav className="doc-nav reveal" aria-label={t("Содержание документа")}>
            <p className="doc-nav__title">{t("Содержание")}</p>
            {CONTENT.map((section) => (
              <a key={section.id} href={`#${section.id}`}>
                {t(section.title)}
              </a>
            ))}
          </nav>

          <article className="doc">
            <div className="doc-callout reveal">
              <span className="doc-callout__icon" aria-hidden="true">
                <Icon name="shield" />
              </span>
              <p>
                <strong>{t("Коротко:")}</strong>{" "}
                {t("профиль хранится только на сервере Академии в зашифрованном виде, а доступ к данным есть только у сотрудников, которые рассматривают заявку.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-collect">{t("Какие данные собираем")}</h2>
              <p>
                {t("Имя, фамилия, почта, телефон, вуз или организация, статус участника. Отдельно — согласие на обработку персональных данных и, по желанию, подписка на новости.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-purpose">{t("Зачем они нужны")}</h2>
              <p>
                {t("Чтобы создать аккаунт, рассмотреть заявки на гранты, в акселератор и на стажировку, связаться с вами по заявке и отправить документы.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-storage">{t("Где и как хранятся")}</h2>
              <p>
                {t("Профиль сохраняется только на сервере Академии в зашифрованном виде (AES-256-GCM), пароль хранится как scrypt-хеш. В браузере нет ни профиля, ни пароля: остаётся только служебная HttpOnly-cookie сессии со случайным токеном — без персональных данных. Введённая почта не подставляется обратно на страницу.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-share">{t("Кому передаём")}</h2>
              <p>
                {t("Данные не продаются и не передаются третьим лицам, кроме случаев, предусмотренных законом. Доступ к ним есть только у сотрудников, которые рассматривают заявку.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-rights">{t("Ваши права")}</h2>
              <p>
                {t("Вы можете запросить сведения о своих данных, исправить их или отозвать согласие — напишите на")}{" "}
                <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-cookies">Cookies</h2>
              <p>
                {t("Сайт использует только техническую cookie сессии (HttpOnly, SameSite=Lax): в ней случайный токен, а не персональные данные. Рекламных и аналитических cookie нет.")}
              </p>
            </div>

            <div className="doc__block reveal">
              <h2 id="privacy-radar">{t("Радар навыков")}</h2>
              <p>
                {t("Без входа результат чек-апа «Навигатор ролей» хранится только в вашем браузере (localStorage). Если вы вошли в аккаунт и сохраняете радар, ответы записываются в зашифрованный профиль на сервере (AES-256-GCM), чтобы открыть результат на другом устройстве. Локальную и серверную копию можно удалить кнопкой «Удалить радар» в личном кабинете; также можно написать на")}{" "}
                <a href="mailto:academy@infotecs.ru">academy@infotecs.ru</a>.
              </p>
            </div>

            <div className="doc-cta reveal">
              <div>
                <h2>{t("Остались вопросы?")}</h2>
                <p>{t("Напишите нам — ответим по обработке, исправлению и удалению данных.")}</p>
              </div>
              <a className="btn btn--outline" href="mailto:academy@infotecs.ru">
                {t("Написать в Академию")}
              </a>
            </div>
          </article>
        </div>
      </Section>
    </>
  );
}
