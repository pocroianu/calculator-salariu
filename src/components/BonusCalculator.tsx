import { Gift, ChevronDown } from 'lucide-react';
import type { Translations, Language } from '../i18n/translations';
import type { BonusBreakdown } from '../types';
import { MAX_SALARY } from '../lib/tax';

interface Props {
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
    <div className="bonus">
      <button
        className="disclosure"
        aria-expanded={open}
        data-testid="toggle-bonus-calculator"
        onClick={() => setShowBonusCalculator(!open)}
      >
        <Gift />
        {t.bonusCalculator}
        <ChevronDown />
      </button>
      {open && (
        <>
          <label>
            {t.bonusAmount}
            <input
              type="number"
              min="0"
              max={MAX_SALARY}
              value={bonusAmount || ''}
              placeholder="0"
              data-testid="bonus-amount-input"
              onChange={(e) => setBonusAmount(Math.min(MAX_SALARY, Math.max(0, +e.target.value)))}
            />
          </label>
          <p>{t.bonusTaxNote}</p>
          {bonusAmount > 0 && (
            <>
              <div className="row">
                {t.grossBonus}
                <b>{money(bonusAmount)}</b>
              </div>
              <div className="row">
                CAS · 25%<b>−{money(bonus.socialInsurance)}</b>
              </div>
              <div className="row">
                CASS · 10%<b>−{money(bonus.healthInsurance)}</b>
              </div>
              <div className="row">
                {t.bonusIncomeTax}
                <b>−{money(bonus.incomeTax)}</b>
              </div>
              <div className="row subtotal">
                {t.netBonus}
                <b data-testid="net-bonus-result">{money(bonus.netBonus)}</b>
              </div>
              {!isYearly && (
                <div className="row">
                  {t.monthlyWithBonus}
                  <b data-testid="total-with-bonus">{money(netSalary + bonus.netBonus)}</b>
                </div>
              )}
              <div className="row">
                {t.annualWithBonus}
                <b data-testid={isYearly ? 'total-with-bonus' : undefined}>
                  {money(netSalary * (isYearly ? 1 : 12) + bonus.netBonus)}
                </b>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
