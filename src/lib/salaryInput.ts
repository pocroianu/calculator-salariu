import type { SalaryRules } from './rates';
import { calculateSalaryBreakdown, MAX_SALARY } from './tax';

// Keep the forward calculation authoritative, including its stepped deduction table.
// Where brackets overlap, return one matching gross amount.
export function grossForNet(
  target: number,
  tickets: number,
  dependents: number,
  minimumWageContract: boolean,
  rules: SalaryRules,
  preferredGross?: number,
) {
  const net = (gross: number) => calculateSalaryBreakdown(gross, tickets, dependents, minimumWageContract, rules).netSalary;
  let low = 0;
  let high = MAX_SALARY;
  if (!Number.isFinite(target) || target <= net(low) || target > net(high)) return null;
  // A mode switch should retain the original salary even at a bracket boundary.
  if (preferredGross !== undefined && net(preferredGross) === target) return preferredGross;
  // Payslips round to whole lei, so a rounded minimum wage net should find the minimum wage itself.
  if (minimumWageContract && Math.abs(net(rules.minimumWage) - target) < 1) return rules.minimumWage;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (net(mid) < target) low = mid;
    else high = mid;
  }
  // The tax-free amount makes net pay jump up at the minimum wage. No gross salary gives a net inside the jump.
  return net(high) - target < 0.01 ? high : null;
}

export function parseAmount(value: string, romanian: boolean) {
  const trimmed = value.trim().replace(/\s/g, '');
  const grouping = romanian ? /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/ : /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
  const raw = grouping.test(trimmed) ? trimmed.split(romanian ? '.' : ',').join('') : trimmed;
  return /^\d+([.,]\d{0,2})?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
}
