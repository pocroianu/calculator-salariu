import { expect, it } from 'vitest';
import { MEAL_TICKET_LIMITS, MINIMUM_WAGES, romanianDate, RULES_START, rulesAt, TAX_FREE_AMOUNTS } from './rates';

it.each([
  ['2026-06-30', 4050, 300, 4300],
  ['2026-07-01', 4325, 200, 4600],
  ['2026-12-31', 4325, 200, 4600],
  ['2027-01-01', 4325, 200, 4600],
  ['2027-06-30', 4325, 200, 4600],
  ['2027-07-01', 4325, 100, 4800],
  ['2027-12-31', 4325, 100, 4800],
])('applies the enacted figures on %s', (date, wage, amount, cap) => {
  expect(rulesAt(date)).toMatchObject({ minimumWage: wage, taxFreeAmount: amount, taxFreeMaxGross: cap });
});

it('withholds the tax-free amount once the law expires', () => {
  expect(rulesAt('2028-01-01').taxFreeAmount).toBe(0);
});

it.each([
  ['2026-12-31', []],
  ['2027-03-31', []],
  ['2027-04-01', ['mealTickets']],
  ['2027-06-30', ['mealTickets']],
  ['2027-07-01', ['minimumWage', 'mealTickets']],
  ['2028-01-01', ['minimumWage', 'taxFree', 'mealTickets']],
])('reports figures without official coverage on %s', (date, names) => {
  expect(rulesAt(date).outdated.map(({ rule }) => rule)).toEqual(names);
});

it('keeps every table newest first', () => {
  for (const table of [MINIMUM_WAGES, TAX_FREE_AMOUNTS, MEAL_TICKET_LIMITS]) {
    const dates = table.map((rate) => rate.effectiveDate);
    expect(dates).toEqual([...dates].sort().reverse());
  }
});

it('changes rules at midnight in Romania', () => {
  expect(romanianDate(new Date('2027-06-30T20:59:59Z'))).toBe('2027-06-30');
  expect(romanianDate(new Date('2027-06-30T21:00:00Z'))).toBe('2027-07-01');
});

it.each([
  ['2025-01-01', 4050, 300, 40.04, []],
  ['2025-03-31', 4050, 300, 40.04, []],
  ['2025-04-01', 4050, 300, 40.18, []],
  ['2025-09-30', 4050, 300, 40.18, []],
  ['2025-10-01', 4050, 300, 40.18, ['mealTickets']],
  ['2025-11-01', 4050, 300, 45, []],
  ['2025-12-31', 4050, 300, 45, []],
  ['2026-09-30', 4325, 200, 45, []],
  ['2026-10-01', 4325, 200, 45, []],
])('covers saved months back to %s', (date, wage, amount, ticket, outdated) => {
  const rules = rulesAt(date);
  expect(rules).toMatchObject({ minimumWage: wage, taxFreeAmount: amount, mealTicketDailyLimit: ticket });
  expect(rules.outdated.map(({ rule }) => rule)).toEqual(outdated);
});

it('has figures for every rule from the first supported month', () => {
  for (const table of [MINIMUM_WAGES, TAX_FREE_AMOUNTS, MEAL_TICKET_LIMITS]) {
    expect(table[table.length - 1].effectiveDate <= RULES_START).toBe(true);
  }
});
