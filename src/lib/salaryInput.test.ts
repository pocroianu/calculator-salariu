import { expect, it } from 'vitest';
import { calculateSalaryBreakdown, MAX_SALARY } from './tax';
import { rulesAt } from './rates';
import { grossForNet, parseAmount } from './salaryInput';

const rules = rulesAt('2027-01-01');

it('round trips net targets including stepped deductions and capped tickets', () => {
  for (const gross of [1, 1500, 4325, 4325.01, 5800, 6325, 6326, 10000, MAX_SALARY]) {
    for (const tickets of [0, 500, 900]) {
      for (const count of [0, 2, 5]) {
        const net = (g: number) => calculateSalaryBreakdown(g, tickets, count, false, rules).netSalary;
        expect(net(grossForNet(net(gross), tickets, count, false, rules)!)).toBeCloseTo(net(gross), 7);
      }
    }
  }
});

it('rejects unreachable net amounts', () => {
  expect(grossForNet(100, 500, 0, false, rules)).toBeNull();
  expect(grossForNet(MAX_SALARY, 0, 0, false, rules)).toBeNull();
});

it('accepts localized salaries and rejects malformed values', () => {
  expect(parseAmount('5.800,25', true)).toBe(5800.25);
  expect(parseAmount('5,800.25', false)).toBe(5800.25);
  expect(parseAmount('5800.25', true)).toBe(5800.25);
  expect(parseAmount('5.8.0', true)).toBeNaN();
  expect(parseAmount('-10', false)).toBeNaN();
});

it('preserves the original gross when switching modes at a deduction boundary', () => {
  const net = calculateSalaryBreakdown(6325, 0, 4, false, rules).netSalary;
  expect(grossForNet(net, 0, 4, false, rules, 6325)).toBe(6325);
});

it('finds the minimum wage from its net amount and rejects the gap below it', () => {
  expect(grossForNet(2699, 0, 0, true, rules)).toBe(4325);
  expect(grossForNet(2650, 0, 0, true, rules)).toBeNull();
  for (const gross of [3000, 4325, 4450, 4600, 4601, 8000]) {
    const net = (g: number) => calculateSalaryBreakdown(g, 0, 0, true, rules).netSalary;
    expect(net(grossForNet(net(gross), 0, 0, true, rules)!)).toBeCloseTo(net(gross), 7);
  }
});
