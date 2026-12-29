import { calculateSalaryBreakdown, MAX_SALARY } from './tax';

// Keep the forward calculation authoritative, including its stepped deduction table.
// Where brackets overlap, return one matching gross amount.
export function grossForNet(target: number, tickets: number, dependents: number, preferredGross?: number) {
  const net = (gross: number) => calculateSalaryBreakdown(gross, tickets, dependents).netSalary;
  let low = 0;
  let high = MAX_SALARY;
  if (!Number.isFinite(target) || target <= net(low) || target > net(high)) return null;
  // A mode switch should retain the original salary even at a bracket boundary.
  if (preferredGross !== undefined && net(preferredGross) === target) return preferredGross;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (net(mid) < target) low = mid;
    else high = mid;
  }
  return high;
}

export function parseAmount(value: string, romanian: boolean) {
  const trimmed = value.trim().replace(/\s/g, '');
  const grouping = romanian ? /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/ : /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/;
  const raw = grouping.test(trimmed) ? trimmed.split(romanian ? '.' : ',').join('') : trimmed;
  return /^\d+([.,]\d{0,2})?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
}
