import { BreakdownList, BreakdownRow, Meter } from '@pocroianu/ui/preact';
import { Building2, ChevronDown } from 'lucide-preact';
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

      <BreakdownList>
        <BreakdownRow label={t.gross} value={money(base)} />
        <BreakdownRow label={t.employerCAM} note={t.employerCAMRate} value={'+' + money(employerCAM)} />
        <BreakdownRow
          emphasis="subtotal"
          label={t.totalCostToEmployer}
          value={<span data-testid="total-employer-cost">{money(totalCostToEmployer)}</span>}
        />
        {tickets > 0 && <BreakdownRow label={t.mealTicketsLabel} value={'+' + money(tickets)} />}
        <BreakdownRow
          label={t.employerPays}
          value={<span data-testid="employer-pays">{money(totalCostToEmployer + tickets)}</span>}
        />
        <BreakdownRow
          emphasis="total"
          label={t.employeeReceives}
          value={<span data-testid="employee-receives">{money(netSalary)}</span>}
        />
      </BreakdownList>
      <Meter
        className="gauge-meter"
        label={t.employeeReceives}
        value={ratio}
        max={100}
        valueText={format(ratio) + '%'}
        color="var(--pui-accent)"
      />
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
