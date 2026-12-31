import { describe, expect, it } from 'vitest';
import {
  calculateBonusBreakdown,
  calculateEmployerCostBreakdown,
  calculatePersonalDeduction,
  calculateSalaryBreakdown,
  maxMealTickets,
} from './tax';
import { rulesAt } from './rates';

const rules = rulesAt('2027-01-01');
const employee = { mealTickets: 0, dependents: 0, minimumWageContract: false, under26: false, schoolChildren: 0 };

describe('calculateSalaryBreakdown', () => {
  it('calculates standard gross-to-net salary deductions', () => {
    const result = calculateSalaryBreakdown(10_000, employee, rules);

    expect(result.healthInsurance).toBe(1_000);
    expect(result.socialInsurance).toBe(2_500);
    expect(result.personalDeduction).toBe(0);
    expect(result.incomeTax).toBe(650);
    expect(result.netSalary).toBe(5_850);
  });

  it('caps meal tickets at the monthly legal maximum', () => {
    const result = calculateSalaryBreakdown(5_000, { ...employee, mealTickets: maxMealTickets(rules) + 100 }, rules);

    expect(result.mealTickets).toBe(990);
    expect(result.healthInsurance).toBeCloseTo(599);
    expect(result.socialInsurance).toBe(1_250);
    expect(result.personalDeduction).toBe(129.75);
    expect(result.netSalary).toBeCloseTo(3_739.875);
  });
});

describe('published payroll examples', () => {
  it.each([
    [4_325, false, 2_616],
    [4_325, true, 2_699],
    [5_000, false, 2_981],
  ])('gross %d with minimum wage contract %s nets about %d', (gross, contract, net) => {
    expect(Math.abs(calculateSalaryBreakdown(gross, { ...employee, minimumWageContract: contract }, rules).netSalary - net)).toBeLessThan(1);
  });

  it('limits the tax-free amount to the eligible gross range', () => {
    const amount = (gross: number) => calculateSalaryBreakdown(gross, { ...employee, minimumWageContract: true }, rules).taxFreeAmount;
    expect([4_324, 4_325, 4_600, 4_601].map(amount)).toEqual([0, 200, 200, 0]);
  });

  it('uses the lower tax-free amount and higher cap from July 2027', () => {
    const july = rulesAt('2027-07-01');
    const amount = (gross: number) => calculateSalaryBreakdown(gross, { ...employee, minimumWageContract: true }, july).taxFreeAmount;
    expect([4_325, 4_800, 4_801].map(amount)).toEqual([100, 100, 0]);
  });

  it('counts meal tickets towards the deduction but not the tax-free cap', () => {
    const result = (gross: number, tickets: number) => calculateSalaryBreakdown(gross, { ...employee, mealTickets: tickets, minimumWageContract: true }, rules);
    expect(result(5_825, 500).personalDeduction).toBe(0);
    expect(result(5_825, 501).personalDeduction).toBe(0);
    expect(calculateSalaryBreakdown(5_825, { ...employee, mealTickets: 500, dependents: 1 }, rules).personalDeduction).toBe(216.25);
    expect(calculateSalaryBreakdown(5_825, { ...employee, mealTickets: 501, dependents: 1 }, rules).personalDeduction).toBe(0);
    expect(result(4_600, 990).taxFreeAmount).toBe(200);
  });
});

describe('calculatePersonalDeduction', () => {
  it('uses dependent thresholds at and above the minimum wage', () => {
    expect(calculatePersonalDeduction(4_325, 0, 4_325)).toBe(865);
    expect(calculatePersonalDeduction(4_325, 4, 4_325)).toBe(1_946.25);
    expect(calculatePersonalDeduction(6_325, 2, 4_325)).toBe(432.5);
  });

  it('returns no deduction above the eligible salary range', () => {
    expect(calculatePersonalDeduction(6_326, 4, 4_325)).toBe(0);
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

describe('supplementary deductions', () => {
  const extra = (gross: number, situation: object, date = '2027-01-01') =>
    calculateSalaryBreakdown(gross, { ...employee, ...situation }, rulesAt(date)).supplementaryDeduction;

  it('gives employees under 26 15% of the minimum wage up to the income limit', () => {
    expect(extra(6_325, { under26: true })).toBeCloseTo(648.75);
    expect(extra(6_325.01, { under26: true })).toBe(0);
    expect(extra(5_825, { under26: true, mealTickets: 501 })).toBe(0);
    expect(extra(6_050, { under26: true }, '2026-06-30')).toBeCloseTo(607.5);
    expect(extra(6_051, { under26: true }, '2026-06-30')).toBe(0);
  });

  it('gives 100 RON for each child in education at any salary', () => {
    expect(extra(50_000, { schoolChildren: 2 })).toBe(200);
    expect(calculateSalaryBreakdown(10_000, { ...employee, schoolChildren: 2 }, rules).netSalary).toBeCloseTo(5_870);
  });

  it('adds both to the basic deduction', () => {
    const result = calculateSalaryBreakdown(4_325, { ...employee, dependents: 1, under26: true, schoolChildren: 1 }, rules);
    expect(result.personalDeduction + result.supplementaryDeduction).toBeCloseTo(1_081.25 + 748.75);
    expect(result.incomeTax).toBeCloseTo(98.125);
  });

  it('never makes the tax negative', () => {
    expect(calculateSalaryBreakdown(1_000, { ...employee, under26: true, schoolChildren: 3 }, rules).incomeTax).toBe(0);
  });
});
