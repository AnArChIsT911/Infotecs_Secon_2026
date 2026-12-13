import { Icon } from "@/shared/ui/icons";
import { SkillBars } from "@/widgets/skills-radar/SkillsRadar";
import { ROLES, SKILL_BY_ID, type Role, type RoleId } from "@/entities/career/model/career";

export function RoleCard({
  role,
  index,
  active,
  onChoose,
}: {
  role: Role;
  index: number;
  active: boolean;
  onChoose: (id: RoleId) => void;
}) {
  return (
    <article
      className={`career-role reveal${index % 4 ? ` reveal--d${index % 4}` : ""}${active ? " is-active" : ""}`}
      id={`role-${role.id}`}
    >
      <div className="career-role__top">
        <span className="career-role__num">{role.num}</span>
        <span className="career-role__icon" aria-hidden="true">
          <Icon name={role.icon} />
        </span>
      </div>
      <h3 className="career-role__title">{role.title}</h3>
      <p className="career-role__tagline">{role.tagline}</p>
      <SkillBars role={role} />
      <p className="career-role__focus">
        <span>Сильные стороны</span>
        {role.strengths.map((id) => SKILL_BY_ID[id].short.toLowerCase()).join(" · ")}
      </p>
      <button
        type="button"
        className={`career-role__choose${active ? " is-active" : ""}`}
        onClick={() => onChoose(role.id)}
        aria-pressed={active}
      >
        {active ? "Роль выбрана" : "Сверить с этой ролью"} <Icon name="arrow" />
      </button>
    </article>
  );
}

export function RoleMap({
  activeRole,
  onChoose,
  onStart,
}: {
  activeRole: RoleId | "auto";
  onChoose: (id: RoleId) => void;
  onStart: () => void;
}) {
  return (
    <section className="section section--soft career-roles" id="roles" aria-labelledby="roles-title">
      <div className="container">
        <div className="section-head career-section-head">
          <p className="eyebrow">
            <span className="eyebrow__num">02</span> Карта ролей
          </p>
          <h2 id="roles-title">Пять профессий — пять разных способов быть в ИБ</h2>
          <p className="section-head__lead">
            Роли отличаются не только инструментами, но и типом ежедневных задач. Сравните профили и
            выберите тот, с которым хотите сверить свои навыки.
          </p>
          <button type="button" className="btn btn--accent" onClick={onStart}>
            Пройти чек-ап <Icon name="arrow" />
          </button>
        </div>

        <div className="career-roles__grid">
          {ROLES.map((role, index) => (
            <RoleCard
              key={role.id}
              role={role}
              index={index}
              active={activeRole === role.id}
              onChoose={onChoose}
            />
          ))}
        </div>

        <p className="career-note">
          Профиль роли — ориентир для старта, а не формальный список требований. В каждой роли
          сильные стороны могут сочетаться по-разному.
        </p>
      </div>
    </section>
  );
}
