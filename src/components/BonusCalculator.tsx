import { Switch, NumberSliderInput, BreakdownList, BreakdownRow } from '@pocroianu/blood-ui/preact';
import type { Translations, Language } from '../i18n/translations';
import type { BonusBreakdown } from '../types';
import { MAX_SALARY } from '../lib/tax';

interface Props {
  locale: string;
  t: Translations[Language];
  netSalary: number;
  isYearly: boolean;
  bonusAmount: number;
  bonusBreakdown: BonusBreakdown;
  showBonusCalculator: boolean;
  setShowBonusCalculator: (open: boolean) => void;
  setBonusAmount: (n: number) => void;
  money: (n: number) => string;
}
export default function BonusCalculator({
  locale,
  t,
  netSalary,
  isYearly,
  bonusAmount,
  bonusBreakdown: bonus,
  showBonusCalculator: open,
  setShowBonusCalculator,
  setBonusAmount,
  money,
}: Props) {
  return (
    <div className="stack">
      <div data-testid="toggle-bonus-calculator">
        <Switch label={t.bonusCalculator} checked={open} onCheckedChange={setShowBonusCalculator} />
      </div>
      {open && (
        <>
          <div data-testid="bonus-amount-input">
            <NumberSliderInput
              key={locale}
              label={t.bonusAmount}
              locale={locale}
              min={0}
              max={MAX_SALARY}
              step={0.01}
              presets={[500, 1000, 2500, 5000]}
              value={bonusAmount}
              onChange={setBonusAmount}
            />
          </div>
          <p>{t.bonusTaxNote}</p>
          {bonusAmount > 0 && (
            <BreakdownList>
              <BreakdownRow label={t.grossBonus} value={money(bonusAmount)} />
              <BreakdownRow label="CAS (25%)" value={'−' + money(bonus.socialInsurance)} />
              <BreakdownRow label="CASS (10%)" value={'−' + money(bonus.healthInsurance)} />
              <BreakdownRow label={t.bonusIncomeTax} value={'−' + money(bonus.incomeTax)} />
              <BreakdownRow
                emphasis="subtotal"
                label={t.netBonus}
                value={<span data-testid="net-bonus-result">{money(bonus.netBonus)}</span>}
              />
              {!isYearly && (
                <BreakdownRow
                  label={t.monthlyWithBonus}
                  value={<span data-testid="total-with-bonus">{money(netSalary + bonus.netBonus)}</span>}
                />
              )}
              <BreakdownRow
                emphasis="total"
                label={t.annualWithBonus}
                value={
                  <span data-testid={isYearly ? 'total-with-bonus' : undefined}>
                    {money(netSalary * (isYearly ? 1 : 12) + bonus.netBonus)}
                  </span>
                }
              />
            </BreakdownList>
          )}
        </>
      )}
    </div>
  );
}
