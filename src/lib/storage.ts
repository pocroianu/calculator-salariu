import type { SalaryEntry } from '../types';

export const STORAGE_KEY = 'salary_history';
export const DARK_MODE_STORAGE_KEY = 'theme_preference';

export type ThemePreference = 'light' | 'dark' | 'system';

const getLocalStorage = (): Storage | undefined => {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.localStorage;
};

const isSalaryEntry = (value: unknown): value is SalaryEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  const amounts = ['grossSalary', 'mealTickets', 'netSalary', 'healthInsurance', 'socialInsurance', 'incomeTax'];
  return (
    typeof entry.id === 'string' &&
    Number.isInteger(entry.year) &&
    Number.isInteger(entry.month) &&
    (entry.month as number) >= 0 &&
    (entry.month as number) <= 11 &&
    amounts.every((key) => Number.isFinite(entry[key]))
  );
};

export const loadSalaryHistory = (): SalaryEntry[] => {
  try {
    const storage = getLocalStorage();
    const data = storage?.getItem(STORAGE_KEY);
    const entries: unknown = data ? JSON.parse(data) : [];
    return Array.isArray(entries) ? entries.filter(isSalaryEntry) : [];
  } catch {
    return [];
  }
};

export const saveSalaryHistory = (entries: SalaryEntry[]): void => {
  try {
    getLocalStorage()?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage failures so calculator state remains usable.
  }
};

export const getSystemThemePreference = (): boolean => {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  return false;
};

export const loadThemePreference = (): ThemePreference => {
  try {
    const stored = getLocalStorage()?.getItem(DARK_MODE_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }

    return 'system';
  } catch {
    return 'system';
  }
};
