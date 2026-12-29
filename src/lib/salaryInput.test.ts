import { expect, it } from 'vitest';
import { calculateSalaryBreakdown, MAX_SALARY } from './tax';
import { grossForNet, parseAmount } from './salaryInput';

it('round trips net targets including stepped deductions and capped tickets', () => {
  for (const gross of [1, 1500, 4050, 4050.01, 5800, 6050, 6051, 10000, MAX_SALARY]) {
    for (const tickets of [0, 500, 900]) {
      for (const count of [0, 2, 5]) {
        const net = (g: number) => calculateSalaryBreakdown(g, tickets, count).netSalary;
        expect(net(grossForNet(net(gross), tickets, count)!)).toBeCloseTo(net(gross), 7);
      }
    }
  }
});

it('rejects unreachable net amounts', () => {
  expect(grossForNet(100, 500, 0)).toBeNull();
  expect(grossForNet(MAX_SALARY, 0, 0)).toBeNull();
});

it('accepts localized salaries and rejects malformed values', () => {
  expect(parseAmount('5.800,25', true)).toBe(5800.25);
  expect(parseAmount('5,800.25', false)).toBe(5800.25);
  expect(parseAmount('5800.25', true)).toBe(5800.25);
  expect(parseAmount('5.8.0', true)).toBeNaN();
  expect(parseAmount('-10', false)).toBeNaN();
});

it('preserves the original gross when switching modes at a deduction boundary', () => {
  const net = calculateSalaryBreakdown(6050, 0, 4).netSalary;
  expect(grossForNet(net, 0, 4, 6050)).toBe(6050);
});
