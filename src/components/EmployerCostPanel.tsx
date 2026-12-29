import { Building2, ChevronDown } from 'lucide-react';
import type { Translations, Language } from '../i18n/translations';

interface Props {
  t: Translations[Language];
  base: number;
  tickets: number;
  employerCAM: number;
  netSalary: number;
  totalCostToEmployer: number;
  money: (n: number) => string;
  format: (n: number) => string;
}
export default function EmployerCostPanel({
  t,
  base,
  tickets,
  employerCAM,
  netSalary,
  totalCostToEmployer,
  money,
  format,
}: Props) {
  const ratio = (100 * netSalary) / (totalCostToEmployer + tickets);
  return (
    <details>
      <summary className="disclosure" data-testid="toggle-employer-cost">
        <Building2 />
        {t.employerContributions}
        <ChevronDown />
      </summary>
      <div className="row">
        {t.gross}
        <b>{money(base)}</b>
      </div>
      <div className="row">
        <span>
          {t.employerCAM}
          <small>{t.employerCAMRate}</small>
        </span>
        <b>+{money(employerCAM)}</b>
      </div>
      <div className="row subtotal">
        {t.totalCostToEmployer}
        <b data-testid="total-employer-cost">{money(totalCostToEmployer)}</b>
      </div>
      {tickets > 0 && (
        <div className="row">
          {t.mealTicketsLabel}
          <b>+{money(tickets)}</b>
        </div>
      )}
      <div className="row">
        {t.employerPays}
        <b data-testid="employer-pays">{money(totalCostToEmployer + tickets)}</b>
      </div>
      <div className="row">
        {t.employeeReceives}
        <b data-testid="employee-receives">{money(netSalary)}</b>
      </div>
      <div className="track">
        <div style={{ width: ratio + '%' }} />
      </div>
      <div className="between">
        <small>
          {t.net} {format(ratio)}%
        </small>
        <small>
          {t.taxes} + CAM {format(100 - ratio)}%
        </small>
      </div>
    </details>
  );
}
