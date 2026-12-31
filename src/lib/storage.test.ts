import { afterEach, expect, it, vi } from 'vitest';
import { loadSalaryHistory } from './storage';

const entry = {
  id: 'a', month: 0, year: 2027, grossSalary: 5000, mealTickets: 0, dependents: 0, taxRegime: 'standard',
  netSalary: 2981, healthInsurance: 500, socialInsurance: 1250, incomeTax: 269, personalDeduction: 562.25,
  createdAt: '2027-01-01T00:00:00.000Z',
};
const load = (data: string | null) => {
  vi.stubGlobal('window', { localStorage: { getItem: () => data } });
  return loadSalaryHistory();
};
afterEach(() => vi.unstubAllGlobals());

it.each([null, 'null', '{}', '"text"', '[null]', '[{}]', 'broken'])('ignores unusable saved data: %s', (data) => {
  expect(load(data)).toEqual([]);
});

it('keeps valid entries beside damaged ones', () => {
  expect(load(JSON.stringify([null, entry, { ...entry, month: 12 }]))).toEqual([entry]);
});
