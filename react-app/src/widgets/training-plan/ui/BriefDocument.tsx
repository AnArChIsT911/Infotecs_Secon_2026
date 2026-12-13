import { budgetLines, phaseGroups } from "@/entities/training-catalog/model/build-plan";
import {
  INDUSTRY_BY_ID,
  REGULATION_BY_ID,
  ROLES,
} from "@/entities/training-catalog/model/catalog";
import {
  formatMoney,
  formatPercent,
  hoursLabel,
  plural,
} from "@/entities/training-catalog/model/format";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";
import { LOGO_MARK, Icon } from "@/shared/ui/icons";

interface Props {
  plan: TrainingPlan;
  planId: string;
  company?: string;
  createdAt: Date;
}

const LEVEL_LABEL = { base: "База", pro: "Практика" } as const;

function QuarterTable({
  plan,
  phaseIndex,
}: {
  plan: TrainingPlan;
  phaseIndex: 1 | 2 | 3 | 4;
}) {
  const phase = plan.phases.find((item) => item.index === phaseIndex);
  if (!phase) return null;
  const groups = phaseGroups(phase);

  return (
    <div className="brief-quarter">
      <div className="brief-quarter__head">
        <span className="brief-quarter__q">Q{phase.index}</span>
        <div>
          <h3>{phase.title}</h3>
          <p>{phase.goal}</p>
        </div>
        <span className="brief-quarter__window">{phase.window}</span>
      </div>
      {groups.length ? (
        <table className="brief-table">
          <thead>
            <tr>
              <th>Программа</th>
              <th>Роли и места</th>
              <th className="brief-table__num">Мест</th>
              <th className="brief-table__num">Часов</th>
              <th className="brief-table__num">Сумма</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.courseId}>
                <td>{group.title}</td>
                <td>
                  {group.members
                    .map(
                      (member) =>
                        `${ROLES.find((role) => role.id === member.roleId)?.short} ×${member.seats}`
                    )
                    .join(", ")}
                </td>
                <td className="brief-table__num">{group.seats}</td>
                <td className="brief-table__num">{group.hours}</td>
                <td className="brief-table__num">{formatMoney(group.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>Итого за квартал · {hoursLabel(phase.hours)}</td>
              <td className="brief-table__num">{formatMoney(phase.cost)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <p className="brief-empty">В квартале нет программ под выбранные требования.</p>
      )}
    </div>
  );
}

export function BriefDocument({ plan, planId, company, createdAt }: Props) {
  const { totals, coverage, phases } = plan;
  const industry = INDUSTRY_BY_ID[plan.input.industry];
  const lines = budgetLines(plan);
  const team = ROLES.filter((role) => (plan.input.team[role.id]?.seats || 0) > 0);
  const dateLabel = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(createdAt);

  return (
    <article className="brief-doc">
      <section className="brief-page brief-page--cover">
        <header className="brief-brand">
          <span className="brief-brand__mark" aria-hidden="true">
            {LOGO_MARK}
          </span>
          <span className="brief-brand__name">
            <strong>ИнфоТеКС Академия</strong>
            <span>Центр экспертизы ГК «ИнфоТеКС»</span>
          </span>
          <span className="brief-brand__doc">
            <span>Бриф на обучение</span>
            <strong>{planId}</strong>
          </span>
        </header>

        <div className="brief-cover">
          <p className="brief-kicker">Для защиты бюджета · {dateLabel}</p>
          <h1>Обучение команды под требования регуляторов</h1>
          <p className="brief-lead">
            {industry.title} ·{" "}
            {coverage.map((item) => REGULATION_BY_ID[item.regulationId].code).join(" · ")}
          </p>
          {company ? <p className="brief-company">Компания: {company}</p> : null}
        </div>

        <div className="brief-stats">
          <div>
            <span>{formatMoney(totals.total)}</span>
            <small>бюджет на 12 месяцев</small>
          </div>
          <div>
            <span>{totals.headcount}</span>
            <small>{plural(totals.headcount, "сотрудник", "сотрудника", "сотрудников")}</small>
          </div>
          <div>
            <span>{totals.modules}</span>
            <small>{plural(totals.modules, "программа", "программы", "программ")}</small>
          </div>
          <div>
            <span>{formatPercent(plan.score)}</span>
            <small>готовность к проверке</small>
          </div>
        </div>

        <section className="brief-block">
          <h2>Исходные данные</h2>
          <div className="brief-cols">
            <dl className="brief-facts">
              <div>
                <dt>Отрасль</dt>
                <dd>{industry.title}</dd>
              </div>
              <div>
                <dt>Регуляторы</dt>
                <dd>
                  {coverage.length}{" "}
                  {plural(coverage.length, "требование", "требования", "требований")}
                </dd>
              </div>
              <div>
                <dt>Срок программы</dt>
                <dd>12 месяцев · 4 квартала</dd>
              </div>
              <div>
                <dt>Формат</dt>
                <dd>Онлайн + практикумы и киберполигон</dd>
              </div>
              <div>
                <dt>Нагрузка</dt>
                <dd>
                  {hoursLabel(totals.hours)} суммарно · {totals.hoursPerSeat} ч на сотрудника
                </dd>
              </div>
              <div>
                <dt>Стоимость места</dt>
                <dd>{formatMoney(totals.perSeat)} в среднем</dd>
              </div>
            </dl>
            <table className="brief-table brief-table--team">
              <thead>
                <tr>
                  <th>Роль</th>
                  <th className="brief-table__num">Мест</th>
                  <th>Уровень</th>
                </tr>
              </thead>
              <tbody>
                {team.map((role) => (
                  <tr key={role.id}>
                    <td>{role.title}</td>
                    <td className="brief-table__num">{plan.input.team[role.id]?.seats}</td>
                    <td>{LEVEL_LABEL[plan.input.team[role.id]?.level || "base"]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="brief-block brief-block--why">
          <h2>Почему это нужно сделать сейчас</h2>
          <ul className="brief-reasons">
            <li>
              <Icon name="shield" />
              <span>
                <strong>Соответствие требованиям.</strong> План закрывает{" "}
                {formatPercent(plan.score)} обязательных ролей по выбранным регуляторам, а разрывы
                видны заранее — их можно устранить до проверки.
              </span>
            </li>
            <li>
              <Icon name="chart" />
              <span>
                <strong>Прозрачный бюджет.</strong> {formatMoney(totals.total)} на год, из них{" "}
                {formatMoney(totals.firstPhaseCost)} в первом квартале. Скидка за объём —{" "}
                {formatMoney(totals.discount)}.
              </span>
            </li>
            <li>
              <Icon name="clock" />
              <span>
                <strong>Быстрый старт.</strong> Первые группы выходят на обучение в течение двух
                недель после согласования, без остановки текущих проектов.
              </span>
            </li>
          </ul>
        </section>

        <section className="brief-block brief-block--included">
          <h2>Что входит в программу</h2>
          <div className="brief-included">
            <div>
              <strong>
                {totals.modules}{" "}
                {plural(totals.modules, "программа", "программы", "программ")}
              </strong>
              <span>
                под {team.length} {plural(team.length, "роль", "роли", "ролей")} и{" "}
                {coverage.length}{" "}
                {plural(coverage.length, "требование", "требования", "требований")}
              </span>
            </div>
            <div>
              <strong>4 квартала</strong>
              <span>с графиком платежей и планом запуска</span>
            </div>
            <div>
              <strong>Отчётность</strong>
              <span>подтверждение обучения по каждому сотруднику</span>
            </div>
            <div>
              <strong>Эксперты</strong>
              <span>практики ИнфоТеКС, практикумы и киберполигон</span>
            </div>
          </div>
          <p className="brief-note">
            Бриф можно приложить к служебной записке или включить в заявку на бюджет: расчёт,
            состав групп и охват требований уже сведены в один документ.
          </p>
        </section>

        <footer className="brief-footer">
          <span>Предварительный расчёт. Финальная смета — после согласования состава групп.</span>
          <span>academy@infotecs.ru · +7 (495) 737-6192</span>
          <span>Стр. 1 из 5</span>
        </footer>
      </section>

      <section className="brief-page">
        <header className="brief-page__head">
          <p className="brief-kicker">Дорожная карта · часть 1</p>
          <h2>Кварталы 1–2: фундамент и отраслевые требования</h2>
        </header>
        <QuarterTable plan={plan} phaseIndex={1} />
        <QuarterTable plan={plan} phaseIndex={2} />
        <footer className="brief-footer">
          <span>
            {planId} · {industry.title}
          </span>
          <span>План на 12 месяцев</span>
          <span>Стр. 2 из 5</span>
        </footer>
      </section>

      <section className="brief-page">
        <header className="brief-page__head">
          <p className="brief-kicker">Дорожная карта · часть 2</p>
          <h2>Кварталы 3–4: практика, аудит и поддержка</h2>
        </header>
        <QuarterTable plan={plan} phaseIndex={3} />
        <QuarterTable plan={plan} phaseIndex={4} />

        <section className="brief-block brief-block--payments">
          <h2>График платежей</h2>
          <div className="brief-payments">
            {phases.map((phase) => (
              <div key={phase.index}>
                <span>Q{phase.index}</span>
                <small>{phase.window}</small>
                <strong>{formatMoney(phase.cost)}</strong>
              </div>
            ))}
          </div>
          <p className="brief-note">
            Возможна оплата четырьмя равными частями по {formatMoney(totals.quarterlyPayment)}.
            Скидка за объём {Math.round(totals.discountRate * 100)}% уже учтена в сумме.
          </p>
        </section>

        <footer className="brief-footer">
          <span>
            {planId} · {industry.title}
          </span>
          <span>Бюджет: {formatMoney(totals.total)}</span>
          <span>Стр. 3 из 5</span>
        </footer>
      </section>

      <section className="brief-page">
        <header className="brief-page__head">
          <p className="brief-kicker">Смета</p>
          <h2>Бюджет программы и условия расчёта</h2>
        </header>

        <section className="brief-block">
          <h2>Смета программы</h2>
          <table className="brief-table brief-table--budget">
            <thead>
              <tr>
                <th>Программа</th>
                <th className="brief-table__num">Мест</th>
                <th className="brief-table__num">Часов</th>
                <th className="brief-table__num">Сумма</th>
              </tr>
            </thead>
            <tbody>
              {lines.slice(0, 18).map((line) => (
                <tr key={line.courseId}>
                  <td>{line.title}</td>
                  <td className="brief-table__num">{line.seats}</td>
                  <td className="brief-table__num">{line.hours}</td>
                  <td className="brief-table__num">{formatMoney(line.subtotal)}</td>
                </tr>
              ))}
              {lines.length > 18 ? (
                <tr>
                  <td colSpan={3}>
                    Ещё {lines.length - 18}{" "}
                    {plural(lines.length - 18, "программа", "программы", "программ")} в детальной
                    смете
                  </td>
                  <td className="brief-table__num">
                    {formatMoney(lines.slice(18).reduce((sum, line) => sum + line.subtotal, 0))}
                  </td>
                </tr>
              ) : null}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Итого до скидки</td>
                <td className="brief-table__num">{formatMoney(totals.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={3}>Скидка за объём {Math.round(totals.discountRate * 100)}%</td>
                <td className="brief-table__num">−{formatMoney(totals.discount)}</td>
              </tr>
              <tr className="brief-table__total">
                <td colSpan={3}>Бюджет на 12 месяцев</td>
                <td className="brief-table__num">{formatMoney(totals.total)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <section className="brief-block brief-block--terms">
          <h2>Условия расчёта</h2>
          <ul className="brief-terms">
            <li>
              <strong>Цены.</strong> Витринные ориентиры Академии на 2026 год, указаны за одно
              место. НДС не облагается.
            </li>
            <li>
              <strong>Скидка за объём.</strong> {Math.round(totals.discountRate * 100)}% при штате{" "}
              {totals.headcount} человек. Экономия — {formatMoney(totals.discount)}.
            </li>
            <li>
              <strong>Оплата.</strong> Четыре платежа по {formatMoney(totals.quarterlyPayment)} или
              по факту запуска квартала.
            </li>
            <li>
              <strong>Документы.</strong> Договор, счёт, акты и отчётность по каждому сотруднику для
              подтверждения обучения.
            </li>
          </ul>
        </section>

        <footer className="brief-footer">
          <span>
            {planId} · {industry.title}
          </span>
          <span>Бюджет: {formatMoney(totals.total)}</span>
          <span>Стр. 4 из 5</span>
        </footer>
      </section>

      <section className="brief-page">
        <header className="brief-page__head">
          <p className="brief-kicker">Соответствие и следующие шаги</p>
          <h2>Матрица требований и план запуска</h2>
        </header>

        <section className="brief-block">
          <h2>Матрица соответствия</h2>
          <table className="brief-table brief-table--coverage">
            <thead>
              <tr>
                <th>Требование</th>
                <th className="brief-table__num">Охват</th>
                <th>Закрытые роли</th>
                <th>Разрывы</th>
              </tr>
            </thead>
            <tbody>
              {coverage.map((item) => {
                const regulation = REGULATION_BY_ID[item.regulationId];
                return (
                  <tr key={item.regulationId}>
                    <td>
                      <strong>{regulation.code}</strong>
                      <br />
                      <span>{regulation.title}</span>
                    </td>
                    <td className="brief-table__num">{formatPercent(item.coverage)}</td>
                    <td>
                      {item.coveredRoles
                        .map((roleId) => ROLES.find((role) => role.id === roleId)?.short)
                        .join(", ") || "—"}
                    </td>
                    <td>
                      {item.missingRoles
                        .map((roleId) => ROLES.find((role) => role.id === roleId)?.short)
                        .join(", ") || "нет"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="brief-note">
            Охват считается по обязательным ролям регулятора: {formatPercent(plan.score)} требований
            закрыто в текущей конфигурации. Разрывы можно устранить дополнительными группами.
          </p>
        </section>

        <section className="brief-block brief-block--next">
          <h2>Следующие шаги</h2>
          <ol className="brief-steps">
            <li>Согласовать состав групп и уровень обучения с руководителями подразделений.</li>
            <li>Зафиксировать график и формат: онлайн-модули, практикумы, киберполигон.</li>
            <li>Подписать договор и запустить первые группы в течение двух недель.</li>
            <li>Получать отчётность по каждому сотруднику для подтверждения обучения регулятору.</li>
          </ol>
          <div className="brief-sign">
            <span>Согласовано: ____________________ / ____________________</span>
            <span>Дата: ______________</span>
          </div>
          <p className="brief-contacts">
            ИнфоТеКС Академия · academy@infotecs.ru · +7 (495) 737-6192 · 127273, Москва, Отрадная
            ул., 2Б стр. 1
          </p>
        </section>

        <footer className="brief-footer">
          <span>
            Сформировано автоматически в конструкторе обучения · {planId} · {dateLabel}
          </span>
          <span>Предварительный расчёт</span>
          <span>Стр. 5 из 5</span>
        </footer>
      </section>
    </article>
  );
}
