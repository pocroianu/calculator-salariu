// Newest first. Only enacted figures with official sources belong here; drafts do not.
// Past verifiedThrough, the last known figure is an estimate and the page says so.
interface EnactedRate {
  effectiveDate: string;
  verifiedThrough: string;
  provision: string;
  source: `https://${string}`;
}

// Checked against these sources on 2026-12-31.
// HG 146/2026 has no end date. A draft would replace it from 2027-07-01.
export const MINIMUM_WAGES = [
  { effectiveDate: '2026-07-01', verifiedThrough: '2027-06-30', value: 4325,
    provision: 'HG nr. 146/2026, M.O. nr. 196/13.03.2026',
    source: 'https://mmuncii.gov.ro/wp-content/uploads/2026/07/salariul_minim_2026.pdf' },
  { effectiveDate: '2025-01-01', verifiedThrough: '2026-06-30', value: 4050,
    provision: 'HG nr. 1506/2024',
    source: 'https://mmuncii.gov.ro/wp-content/uploads/2026/07/salariul_minim_2026.pdf' },
] satisfies (EnactedRate & { value: number })[];

// RON per month without tax or contributions, for full-time employees at their main job whose base
// salary is the minimum wage. The gross cap leaves out meal tickets.
export const TAX_FREE_AMOUNTS = [
  { effectiveDate: '2027-07-01', verifiedThrough: '2027-12-31', value: 100, maxGross: 4800,
    provision: 'OUG nr. 54/2026, art. 60', source: 'https://legislatie.just.ro/Public/DetaliiDocument/317336' },
  { effectiveDate: '2027-01-01', verifiedThrough: '2027-06-30', value: 200, maxGross: 4600,
    provision: 'OUG nr. 54/2026, art. 60', source: 'https://legislatie.just.ro/Public/DetaliiDocument/317336' },
  { effectiveDate: '2026-07-01', verifiedThrough: '2026-12-31', value: 200, maxGross: 4600,
    provision: 'OUG nr. 89/2025, art. III',
    source: 'https://static.anaf.ro/static/3/Galati/20260123122801_suma%20neimpozabila%20in%202026.pdf' },
  { effectiveDate: '2026-01-01', verifiedThrough: '2026-06-30', value: 300, maxGross: 4300,
    provision: 'OUG nr. 89/2025, art. III',
    source: 'https://static.anaf.ro/static/3/Galati/20260123122801_suma%20neimpozabila%20in%202026.pdf' },
  { effectiveDate: '2025-01-01', verifiedThrough: '2025-12-31', value: 300, maxGross: 4300,
    provision: 'OUG nr. 156/2024, art. LXVI',
    source: 'https://static.anaf.ro/static/10/Anaf/legislatie/OUG_156_2024.pdf' },
] satisfies (EnactedRate & { value: number; maxGross: number })[];

// Maximum value of one meal ticket, one per working day. No order for October 2025 was found.
export const MEAL_TICKET_LIMITS = [
  { effectiveDate: '2026-10-01', verifiedThrough: '2027-03-31', value: 45,
    provision: 'OMF nr. 1254/2026, art. 1-2, M.O. nr. 830/30.09.2026',
    source: 'https://static.anaf.ro/static/10/Anaf/legislatie/OMF_1254_2026.pdf' },
  { effectiveDate: '2025-11-01', verifiedThrough: '2026-09-30', value: 45,
    provision: 'Legea nr. 201/2025, art. II, M.O. nr. 1106/28.11.2025',
    source: 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/304840' },
  { effectiveDate: '2025-04-01', verifiedThrough: '2025-09-30', value: 40.18,
    provision: 'Ordinul nr. 484/280/2025, art. 1-2, M.O. nr. 276/28.03.2025',
    source: 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/295977' },
  { effectiveDate: '2024-10-01', verifiedThrough: '2025-03-31', value: 40.04,
    provision: 'Ordinul nr. 4679/2024/2024, art. 1-2, M.O. nr. 956/24.09.2024',
    source: 'https://legislatie.just.ro/Public/DetaliiDocumentAfis/288823' },
] satisfies (EnactedRate & { value: number })[];

// Earlier months followed other rules, such as the income tax exemption for IT employees.
export const RULES_START = '2025-01-01';

export type RuleName = 'minimumWage' | 'taxFree' | 'mealTickets';

export interface SalaryRules {
  date: string;
  minimumWage: number;
  taxFreeAmount: number;
  taxFreeMaxGross: number;
  mealTicketDailyLimit: number;
  // Rules whose official coverage ended before the date, with the last covered day.
  outdated: { rule: RuleName; since: string }[];
}

const dateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Bucharest' });
export const romanianDate = (date: Date): string => dateFormatter.format(date);

// Dates before the first entry use that entry. Check RULES_START before relying on them.
const rateAt = <T extends EnactedRate>(rates: readonly T[], date: string): T =>
  rates.find((rate) => rate.effectiveDate <= date) ?? rates[rates.length - 1];

export function rulesAt(date: string): SalaryRules {
  const wage = rateAt(MINIMUM_WAGES, date);
  const taxFree = rateAt(TAX_FREE_AMOUNTS, date);
  const tickets = rateAt(MEAL_TICKET_LIMITS, date);
  const active: [RuleName, EnactedRate][] = [['minimumWage', wage], ['taxFree', taxFree], ['mealTickets', tickets]];
  return {
    date,
    minimumWage: wage.value,
    // The exemption expires by law, so it is withheld rather than carried forward.
    taxFreeAmount: date <= taxFree.verifiedThrough ? taxFree.value : 0,
    taxFreeMaxGross: taxFree.maxGross,
    mealTicketDailyLimit: tickets.value,
    outdated: active
      .filter(([, rate]) => date > rate.verifiedThrough)
      .map(([rule, rate]) => ({ rule, since: rate.verifiedThrough })),
  };
}
