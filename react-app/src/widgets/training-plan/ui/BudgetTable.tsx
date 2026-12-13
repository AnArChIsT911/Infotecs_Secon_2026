import { budgetLines } from "@/entities/training-catalog/model/build-plan";
import { formatMoney, plural } from "@/entities/training-catalog/model/format";
import type { TrainingPlan } from "@/entities/training-catalog/model/types";

interface Props {
  plan: TrainingPlan;
}

export function BudgetTable({ plan }: Props) {
  const lines = budgetLines(plan);
  const { totals, phases } = plan;

  if (!lines.length) {
    return (
      <div className="cnstr-budget cnstr-budget--empty">
        <p>Смета появится, когда в плане будут программы.</p>
      </div>
    );
  }

  return (
    <div className="cnstr-budget">
      <div className="cnstr-budget__head">
        <h3 className="cnstr-budget__title">Смета и оплата по кварталам</h3>
        <p className="cnstr-budget__note">
          Цены за место, НДС не облагается. Скидка за объём применяется к итогу.
        </p>
      </div>

      <div className="cnstr-table-wrap">
        <table className="cnstr-table">
          <caption className="visually-hidden">
            Предварительная смета по программам и кварталам
          </caption>
          <thead>
            <tr>
              <th scope="col">Программа</th>
              <th scope="col">Квартал</th>
              <th scope="col">Роли</th>
              <th scope="col" className="cnstr-table__num">
                Мест
              </th>
              <th scope="col" className="cnstr-table__num">
                Часов
              </th>
              <th scope="col" className="cnstr-table__num">
                Цена места
              </th>
              <th scope="col" className="cnstr-table__num">
                Сумма
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.courseId}>
                <th scope="row">{line.title}</th>
                <td data-label="Квартал">
                  <span className="cnstr-table__phase">Q{line.phase}</span>
                </td>
                <td className="cnstr-table__roles" data-label="Роли">
                  {line.roles.join(", ")}
                </td>
                <td className="cnstr-table__num" data-label="Мест">
                  {line.seats}
                </td>
                <td className="cnstr-table__num" data-label="Часов">
                  {line.hours}
                </td>
                <td className="cnstr-table__num" data-label="Цена места">
                  {formatMoney(line.pricePerSeat)}
                </td>
                <td className="cnstr-table__num cnstr-table__sum" data-label="Сумма">
                  {formatMoney(line.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={6}>
                Итого до скидки
              </th>
              <td className="cnstr-table__num">{formatMoney(totals.subtotal)}</td>
            </tr>
            {totals.discountRate > 0 ? (
              <tr className="cnstr-table__discount">
                <th scope="row" colSpan={6}>
                  Скидка за объём {Math.round(totals.discountRate * 100)}% ({totals.headcount}{" "}
                  {plural(totals.headcount, "сотрудник", "сотрудника", "сотрудников")})
                </th>
                <td className="cnstr-table__num">−{formatMoney(totals.discount)}</td>
              </tr>
            ) : null}
            <tr className="cnstr-table__total">
              <th scope="row" colSpan={6}>
                Бюджет программы на 12 месяцев
              </th>
              <td className="cnstr-table__num">{formatMoney(totals.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="cnstr-payments">
        <p className="cnstr-payments__title">График платежей</p>
        <ul className="cnstr-payments__list">
          {phases.map((phase) => (
            <li key={phase.index}>
              <span className="cnstr-payments__q">Q{phase.index}</span>
              <span className="cnstr-payments__window">{phase.window}</span>
              <strong>{formatMoney(phase.cost)}</strong>
            </li>
          ))}
        </ul>
        <p className="cnstr-payments__note">
          Можно платить четырьмя равными частями по {formatMoney(totals.quarterlyPayment)} — так
          проще защитить бюджет и растянуть нагрузку на год.
        </p>
      </div>
    </div>
  );
}
