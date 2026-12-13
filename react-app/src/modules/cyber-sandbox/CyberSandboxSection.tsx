import { SectionHead } from "@/shared/ui/index";
import { SmartLink } from "@/shared/lib/links";
import {
  featureEnabled,
  groupItems,
  moduleContent,
  useContent,
} from "@/entities/content/model/content";
import { COURSES } from "./data.js";
import CyberSandbox from "./CyberSandbox";
import SandboxCourseCard from "./SandboxCourseCard";
import { useT } from "@/shared/i18n";
import { usePreferences } from "@/shared/preferences";

type Props = {
  /** Номер секции на главной, чтобы не ломать нумерацию при включении/выключении. */
  num?: string;
  id?: string;
  /** Флаг функции из контента. Не передан — берём content.features (или конфиг). */
  enabled?: boolean;
  /** Редакционные тексты: из content.modules.sandbox, с запасными строками. */
  eyebrow?: string;
  title?: string;
  lead?: string;
  /** Записи коллекции sandboxCourses; пусто — карточки из data.js. */
  courses?: any[];
};

const FALLBACK = {
  eyebrow: "Практика",
  title: "60 секунд в роли инженера ИБ",
  lead: "Сравните открытый канал с криптотуннелем, найдите дыру в правилах межсетевого экрана и получите оценку навыков. Без установки и регистрации — прямо в браузере.",
};

/**
 * Главная обёртка фичи.
 * Проверка флага — первая строка рендера: при enabled: false не монтируется
 * ни разметка, ни движок, ни карточки курсов.
 * Тексты и программы приходят из контента админки (modules.sandbox +
 * коллекция sandboxCourses), в коде остаются только запасные строки.
 */
export default function CyberSandboxSection({
  num = "05",
  id = "cyber-sandbox",
  enabled,
  eyebrow,
  title,
  lead,
  courses,
}: Props) {
  const { content } = useContent();
  const t = useT();
  const { locale, setLocale } = usePreferences();

  const isEnabled = enabled === undefined ? featureEnabled(content, "cyberSandbox") : enabled;
  if (!isEnabled) return null;

  const module = moduleContent(content, "sandbox");
  const collection = groupItems(content, "sandboxCourses");
  const passed = Array.isArray(courses) ? courses.filter(Boolean) : [];
  const list = passed.length ? passed : collection.length ? collection : COURSES;

  return (
    <section className="section cs-section" id={id} aria-labelledby={`${id}-title`}>
      <div className="container">
        <SectionHead
          num={num}
          eyebrow={t(eyebrow || module.eyebrow || FALLBACK.eyebrow)}
          title={t(title || module.title || FALLBACK.title)}
          titleId={`${id}-title`}
          lead={t(lead || module.lead || FALLBACK.lead)}
        />

        {locale === "en" ? (
          /* Интерактивный движок практикума пока существует только на русском:
             в английской версии честно показываем локализованное сообщение,
             а не смесь языков. */
          <div className="cs-locale-fallback" role="note">
            <p className="cs-locale-fallback__title">{t("Интерактивный практикум")}</p>
            <p className="cs-locale-fallback__text">
              {t(
                "Сравнение открытого канала и криптотуннеля, мини-CTF и разбор ошибок пока доступны только в русской версии сайта. Переключитесь на русский, чтобы пройти практикум."
              )}
            </p>
            <button
              type="button"
              className="btn btn--accent btn--lg"
              onClick={() => setLocale("ru")}
            >
              {t("Открыть русскую версию")}
            </button>
          </div>
        ) : (
          <CyberSandbox />
        )}

        <div className="cs-courses-head">
          <p className="cs-courses-head__title">{t("Программы по теме практикума")}</p>
          <SmartLink className="cs-courses-head__link" href="/grants">
            {t("Все программы →")}
          </SmartLink>
        </div>

        <div className="cs-courses" aria-label={t("Программы по теме практикума")}>
          {list.map((course, index) => (
            <SandboxCourseCard
              key={course.id || index}
              course={course}
              index={index}
              enabled={isEnabled}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
