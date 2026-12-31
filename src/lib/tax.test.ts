import { describe, expect, it } from 'vitest';
import {
  MAX_MEAL_TICKET_VALUE,
  calculateBonusBreakdown,
  calculateEmployerCostBreakdown,
  calculatePersonalDeduction,
  calculateSalaryBreakdown,
} from './tax';

describe('calculateSalaryBreakdown', () => {
  it('calculates standard gross-to-net salary deductions', () => {
    const result = calculateSalaryBreakdown(10_000, 0, 0);

    expect(result.healthInsurance).toBe(1_000);
    expect(result.socialInsurance).toBe(2_500);
    expect(result.personalDeduction).toBe(0);
    expect(result.incomeTax).toBe(650);
    expect(result.netSalary).toBe(5_850);
  });

  it('caps meal tickets at the monthly legal maximum', () => {
    const result = calculateSalaryBreakdown(5_000, MAX_MEAL_TICKET_VALUE + 100, 0);

    expect(result.mealTickets).toBe(MAX_MEAL_TICKET_VALUE);
    expect(result.healthInsurance).toBeCloseTo(599);
    expect(result.socialInsurance).toBe(1_250);
    expect(result.personalDeduction).toBe(562.25);
    expect(result.netSalary).toBeCloseTo(3_783.125);
  });
});

describe('published payroll examples', () => {
  it.each([
    [4_325, false, 2_616],
    [4_325, true, 2_699],
    [5_000, false, 2_981],
  ])('gross %d with minimum wage contract %s nets about %d', (gross, contract, net) => {
    expect(Math.abs(calculateSalaryBreakdown(gross, 0, 0, contract).netSalary - net)).toBeLessThan(1);
  });

  it('limits the tax-free amount to the eligible gross range', () => {
    const amount = (gross: number) => calculateSalaryBreakdown(gross, 0, 0, true).taxFreeAmount;
    expect([4_324, 4_325, 4_600, 4_601].map(amount)).toEqual([0, 200, 200, 0]);
  });
});

describe('calculatePersonalDeduction', () => {
  it('uses dependent thresholds at and above the minimum wage', () => {
    expect(calculatePersonalDeduction(4_325, 0)).toBe(865);
    expect(calculatePersonalDeduction(4_325, 4)).toBe(1_946.25);
    expect(calculatePersonalDeduction(6_325, 2)).toBe(432.5);
  });

  it('returns no deduction above the eligible salary range', () => {
    expect(calculatePersonalDeduction(6_326, 4)).toBe(0);
  });
});

describe('calculateBonusBreakdown', () => {
  it('returns zero values for zero or negative bonuses', () => {
    expect(calculateBonusBreakdown(0)).toEqual({
      grossBonus: 0,
      healthInsurance: 0,
      socialInsurance: 0,
      incomeTax: 0,
      netBonus: 0,
    });
    expect(calculateBonusBreakdown(-500)).toEqual({
      grossBonus: 0,
      healthInsurance: 0,
      socialInsurance: 0,
      incomeTax: 0,
      netBonus: 0,
    });
  });
});

describe('calculateEmployerCostBreakdown', () => {
  it('calculates CAM and total employer cost', () => {
    expect(calculateEmployerCostBreakdown(10_000)).toEqual({
      grossSalary: 10_000,
      employerCAM: 225,
      totalEmployerContributions: 225,
      totalCostToEmployer: 10_225,
    });
  });

  it('includes meal tickets without CAM and exempts the tax-free amount', () => {
    expect(calculateEmployerCostBreakdown(5_000, 500).totalCostToEmployer).toBe(5_612.5);
    expect(calculateEmployerCostBreakdown(4_325, 0, 200).totalCostToEmployer).toBeCloseTo(4_417.8125);
  });
});
