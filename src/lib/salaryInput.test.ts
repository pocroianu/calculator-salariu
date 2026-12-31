import { expect, it } from 'vitest';
import { calculateSalaryBreakdown, MAX_SALARY } from './tax';
import { rulesAt } from './rates';
import { grossForNet, parseAmount } from './salaryInput';

const rules = rulesAt('2027-01-01');
const employee = { mealTickets: 0, dependents: 0, minimumWageContract: false, under26: false, schoolChildren: 0 };

it('round trips net targets including stepped deductions and capped tickets', () => {
  for (const gross of [1, 1500, 4325, 4325.01, 5800, 6325, 6326, 10000, MAX_SALARY]) {
    for (const tickets of [0, 500, 900]) {
      for (const count of [0, 2, 5]) {
        const net = (g: number) => calculateSalaryBreakdown(g, { ...employee, mealTickets: tickets, dependents: count }, rules).netSalary;
        expect(net(grossForNet(net(gross), { ...employee, mealTickets: tickets, dependents: count }, rules)!)).toBeCloseTo(net(gross), 7);
      }
    }
  }
});

it('rejects unreachable net amounts', () => {
  expect(grossForNet(100, { ...employee, mealTickets: 500 }, rules)).toBeNull();
  expect(grossForNet(MAX_SALARY, employee, rules)).toBeNull();
});

it('accepts localized salaries and rejects malformed values', () => {
  expect(parseAmount('5.800,25', true)).toBe(5800.25);
  expect(parseAmount('5,800.25', false)).toBe(5800.25);
  expect(parseAmount('5800.25', true)).toBe(5800.25);
  expect(parseAmount('5.8.0', true)).toBeNaN();
  expect(parseAmount('-10', false)).toBeNaN();
});

it('preserves the original gross when switching modes at a deduction boundary', () => {
  const net = calculateSalaryBreakdown(6325, { ...employee, dependents: 4 }, rules).netSalary;
  expect(grossForNet(net, { ...employee, dependents: 4 }, rules, 6325)).toBe(6325);
});

it('finds the minimum wage from its net amount and rejects the gap below it', () => {
  expect(grossForNet(2699, { ...employee, minimumWageContract: true }, rules)).toBe(4325);
  expect(grossForNet(2650, { ...employee, minimumWageContract: true }, rules)).toBeNull();
  for (const gross of [3000, 4325, 4450, 4600, 4601, 8000]) {
    const net = (g: number) => calculateSalaryBreakdown(g, { ...employee, minimumWageContract: true }, rules).netSalary;
    expect(net(grossForNet(net(gross), { ...employee, minimumWageContract: true }, rules)!)).toBeCloseTo(net(gross), 7);
  }
});

it('round trips net targets with supplementary deductions', () => {
  const situation = { ...employee, under26: true, schoolChildren: 2 };
  const net = (g: number) => calculateSalaryBreakdown(g, situation, rules).netSalary;
  for (const gross of [500, 4325, 6325, 6326, 6500, 20000]) {
    expect(net(grossForNet(net(gross), situation, rules)!)).toBeCloseTo(net(gross), 7);
  }
});
