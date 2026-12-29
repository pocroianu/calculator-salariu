import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  FileText,
  Globe2,
  Moon,
  RotateCcw,
  Sun,
  SlidersHorizontal,
  PieChart,
  Wallet,
  Building2,
  Percent,
  Banknote,
  Minus,
  Plus,
} from 'lucide-react';
import mark from './mark.svg';
import Distribution from './components/Distribution';
import { grossForNet, parseAmount } from './lib/salaryInput';
import AnnualSummaryView from './components/AnnualSummaryView';
import BonusCalculator from './components/BonusCalculator';
import EmployerCostPanel from './components/EmployerCostPanel';
import TaxRateGauge from './components/TaxRateGauge';
import { translations, type Language } from './i18n/translations';
import {
  DEFAULT_SALARY,
  MAX_DEPENDENTS,
  MAX_MEAL_TICKET_VALUE,
  MAX_SALARY,
  ROMANIAN_AVG_TAX_RATE_IT,
  ROMANIAN_AVG_TAX_RATE_STANDARD,
  calculateBonusBreakdown,
  calculateEmployerCostBreakdown,
  calculateSalaryBreakdown,
} from './lib/tax';
import {
  applyDarkMode,
  getSystemThemePreference,
  loadSalaryHistory,
  loadThemePreference,
  saveSalaryHistory,
  saveThemePreference,
  type ThemePreference,
} from './lib/storage';
import type { AnnualSummary, SalaryEntry, TaxRegime } from './types';

function Switch({
  labels,
  second,
  change,
  name,
}: {
  labels: [string, string];
  second: boolean;
  change: (value: boolean) => void;
  name: string;
}) {
  return (
    <div className="segments" role="group" aria-label={name}>
      {labels.map((label, i) => (
        <button key={label} aria-pressed={Boolean(i) === second} onClick={() => change(Boolean(i))}>
          {label}
        </button>
      ))}
    </div>
  );
}

function App() {
  const [language, setLanguage] = useState<Language>('ro');
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => loadThemePreference());
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const pref = loadThemePreference();
    return pref === 'dark' || (pref === 'system' && getSystemThemePreference());
  });
  const [mealTicketValue, setMealTicketValue] = useState<number>(0);
  const [dependents, setDependents] = useState<number>(0);
  const [isYearly, setIsYearly] = useState(false);
  const [taxRegime, setTaxRegime] = useState<TaxRegime>('standard');
  const [copied, setCopied] = useState(false);

  const [showBonusCalculator, setShowBonusCalculator] = useState(false);
  const [bonusAmount, setBonusAmount] = useState<number>(0);
  const [showAnnualSummary, setShowAnnualSummary] = useState(false);
  const [salaryHistory, setSalaryHistory] = useState<SalaryEntry[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [entrySaved, setEntrySaved] = useState(false);

  const [preferredGross, setPreferredGross] = useState<number>();
  const [reverse, setReverse] = useState(false);
  const [amount, setAmount] = useState(DEFAULT_SALARY);
  const [draft, setDraft] = useState<string | null>(null);
  const [euro, setEuro] = useState(false);
  const [exchange, setExchange] = useState('5');
  const [copyFailed, setCopyFailed] = useState(false);
  const ro = language === 'ro';
  const t = translations[language];
  const unit = euro ? 'EUR' : 'RON';
  const period = isYearly ? 12 : 1;
  const rate = euro ? Number(exchange.replace(',', '.')) : 1;
  const validRate =
    rate > 0 && Number.isFinite(MAX_SALARY / rate) && /^\d+([.,]\d*)?$/.test(euro ? exchange : '1');
  const format = (n: number) =>
    new Intl.NumberFormat(ro ? 'ro-RO' : 'en-US', { maximumFractionDigits: 2 }).format(n);
  const amounts = new Intl.NumberFormat(ro ? 'ro-RO' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const money = (n: number) => {
    if (!validRate) return '—';
    const value = n / rate;
    const whole = Math.abs(value - Math.round(value)) < 1e-8;
    return (whole ? format(value) : amounts.format(value)) + ' ' + unit;
  };
  const gross = reverse ? grossForNet(amount, mealTicketValue, dependents, preferredGross) : amount;
  const invalid = !validRate || !gross || gross < 0 || gross * period > MAX_SALARY + 1e-8;
  const grossSalary = invalid ? 0 : gross;
  const monthly = calculateSalaryBreakdown(grossSalary, invalid ? 0 : mealTicketValue, dependents);
  const netSalary = monthly.netSalary * period;
  const social = monthly.socialInsurance * period;
  const health = monthly.healthInsurance * period;
  const tax = monthly.incomeTax * period;
  const deduction = monthly.personalDeduction * period;
  const tickets = monthly.mealTickets * period;
  const base = grossSalary * period;
  const compensation = base + tickets;
  const { employerCAM, totalCostToEmployer } = calculateEmployerCostBreakdown(base);
  const takeHome = compensation ? (netSalary / compensation) * 100 : 0;
  const average = taxRegime === 'it_sector' ? ROMANIAN_AVG_TAX_RATE_IT : ROMANIAN_AVG_TAX_RATE_STANDARD;
  const grossLabel = ro ? 'Salariu brut' : 'Gross salary';
  const netLabel = ro ? 'Salariu net' : 'Net salary';
  const costLabel = ro ? 'Cost angajator' : 'Employer cost';
  const shareLabel = ro ? 'Procent net' : 'Take-home rate';
  const salaryLabel = reverse ? netLabel : grossLabel;
  const items = [
    { label: netLabel, value: netSalary, color: 'var(--net)' },
    { label: ro ? 'CAS · Pensie' : 'CAS · Pension', value: social, color: 'var(--cas)' },
    { label: ro ? 'CASS · Sănătate' : 'CASS · Health', value: health, color: 'var(--cass)' },
    { label: ro ? 'Impozit pe venit' : 'Income tax', value: tax, color: 'var(--tax)' },
    { label: 'CAM', value: employerCAM, color: 'var(--cam)' },
  ];
  const stats = [
    { icon: Wallet, label: netLabel, value: money(netSalary) },
    { icon: Banknote, label: grossLabel, value: money(base) },
    { icon: Building2, label: costLabel, value: money(totalCostToEmployer) },
    { icon: Percent, label: shareLabel, value: format(takeHome) + '%' },
  ];
  const sliderMax = Math.min(MAX_SALARY / period, Math.max(20000, Number.isFinite(amount) ? amount : 0));
  const changeAmount = (value: number) => {
    setDraft(null);
    setAmount(value);
  };
  useEffect(() => {
    document.documentElement.lang = language;
    setDraft(null);
  }, [language, euro, isYearly]);

  useEffect(() => {
    setSalaryHistory(loadSalaryHistory());
  }, []);

  const handleCopy = async () => {
    const lines = [
      [t.period, isYearly ? t.yearly : t.monthly],
      [t.taxRegime, taxRegime === 'it_sector' ? t.itSectorTax : t.standardTax],
      [grossLabel, money(base)],
      [t.mealTicketsLabel, money(tickets)],
      [t.dependentsLabel, money(deduction)],
      ...items.map((item) => [item.label, money(item.value)]),
      [costLabel, money(totalCostToEmployer)],
      [shareLabel, format(takeHome) + '%'],
    ];
    try {
      await navigator.clipboard.writeText(lines.map((line) => line.join(': ')).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };

  const handleReset = () => {
    changeAmount(DEFAULT_SALARY);
    setReverse(false);
    setEuro(false);
    setExchange('5');
    setMealTicketValue(0);
    setDependents(0);
    setIsYearly(false);
    setTaxRegime('standard');
    setBonusAmount(0);
    setShowBonusCalculator(false);
  };

  const handleSaveEntry = useCallback(() => {
    const calc = calculateSalaryBreakdown(grossSalary, mealTicketValue, dependents);

    const newEntry: SalaryEntry = {
      id: `${selectedYear}-${selectedMonth}-${Date.now()}`,
      month: selectedMonth,
      year: selectedYear,
      grossSalary,
      mealTickets: calc.mealTickets,
      dependents,
      taxRegime,
      netSalary: calc.netSalary,
      healthInsurance: calc.healthInsurance,
      socialInsurance: calc.socialInsurance,
      incomeTax: calc.incomeTax,
      personalDeduction: calc.personalDeduction,
      createdAt: new Date().toISOString(),
    };

    const filteredHistory = salaryHistory.filter(
      (entry) => !(entry.month === selectedMonth && entry.year === selectedYear),
    );

    const updatedHistory = [...filteredHistory, newEntry].sort((a, b) => {
      if (a.year !== b.year) return a.year - b.year;
      return a.month - b.month;
    });

    setSalaryHistory(updatedHistory);
    saveSalaryHistory(updatedHistory);
    setEntrySaved(true);
    setTimeout(() => setEntrySaved(false), 2000);
  }, [dependents, grossSalary, mealTicketValue, salaryHistory, selectedMonth, selectedYear, taxRegime]);

  const handleDeleteEntry = useCallback(
    (id: string) => {
      if (window.confirm(t.confirmDelete)) {
        const updatedHistory = salaryHistory.filter((entry) => entry.id !== id);
        setSalaryHistory(updatedHistory);
        saveSalaryHistory(updatedHistory);
      }
    },
    [salaryHistory, t.confirmDelete],
  );

  const handleClearYear = useCallback(() => {
    if (window.confirm(t.confirmClearAll)) {
      const updatedHistory = salaryHistory.filter((entry) => entry.year !== selectedYear);
      setSalaryHistory(updatedHistory);
      saveSalaryHistory(updatedHistory);
    }
  }, [salaryHistory, selectedYear, t.confirmClearAll]);

  const annualSummaryData = useMemo((): AnnualSummary => {
    const entries = salaryHistory.filter((entry) => entry.year === selectedYear);

    if (entries.length === 0) {
      return {
        totalGross: 0,
        totalNet: 0,
        totalTaxes: 0,
        totalHealthInsurance: 0,
        totalSocialInsurance: 0,
        totalIncomeTax: 0,
        effectiveTaxRate: 0,
        entriesCount: 0,
      };
    }

    const totalGross = entries.reduce((sum, entry) => sum + entry.grossSalary + entry.mealTickets, 0);
    const totalNet = entries.reduce((sum, entry) => sum + entry.netSalary, 0);
    const totalHealthInsurance = entries.reduce((sum, entry) => sum + entry.healthInsurance, 0);
    const totalSocialInsurance = entries.reduce((sum, entry) => sum + entry.socialInsurance, 0);
    const totalIncomeTax = entries.reduce((sum, entry) => sum + entry.incomeTax, 0);
    const totalTaxes = totalHealthInsurance + totalSocialInsurance + totalIncomeTax;

    return {
      totalGross,
      totalNet,
      totalTaxes,
      totalHealthInsurance,
      totalSocialInsurance,
      totalIncomeTax,
      effectiveTaxRate: totalGross > 0 ? (totalTaxes / totalGross) * 100 : 0,
      entriesCount: entries.length,
    };
  }, [salaryHistory, selectedYear]);

  const yearEntries = useMemo(() => {
    return salaryHistory.filter((entry) => entry.year === selectedYear).sort((a, b) => a.month - b.month);
  }, [salaryHistory, selectedYear]);

  const availableYears = useMemo(() => {
    const years = new Set(salaryHistory.map((entry) => entry.year));
    years.add(new Date().getFullYear());
    return Array.from(years).sort((a, b) => b - a);
  }, [salaryHistory]);

  const existingEntry = useMemo(() => {
    return salaryHistory.find((entry) => entry.month === selectedMonth && entry.year === selectedYear);
  }, [salaryHistory, selectedMonth, selectedYear]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => {
      const newIsDark = !prev;
      const newPreference: ThemePreference = newIsDark ? 'dark' : 'light';
      setThemePreference(newPreference);
      saveThemePreference(newPreference);
      return newIsDark;
    });
  }, []);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.altKey && event.key === 'l') {
        setLanguage((prev) => (prev === 'ro' ? 'en' : 'ro'));
      }

      if (event.altKey && event.key === 'd') {
        toggleDarkMode();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [toggleDarkMode]);

  useEffect(() => {
    applyDarkMode(isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    if (themePreference !== 'system') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDarkMode(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themePreference]);

  return (
    <div className="shell">
      <header>
        <div className="wrap between">
          <div className="brand">
            <img src={mark} alt="" width="36" />
            Salariu
          </div>
          <nav>
            <button
              data-testid="view-annual-summary-btn"
              title={showAnnualSummary ? t.backToCalculator : t.viewAnnualSummary}
              onClick={() => setShowAnnualSummary(!showAnnualSummary)}
            >
              {showAnnualSummary ? <ArrowLeft /> : <FileText />}
              <span>{showAnnualSummary ? t.calculator : ro ? 'Rezumat anual' : 'Annual summary'}</span>
            </button>
            <button title="Alt + L" onClick={() => setLanguage(ro ? 'en' : 'ro')}>
              <Globe2 />
              {language.toUpperCase()}
            </button>
            <button
              title={isDarkMode ? t.lightMode : t.darkMode}
              data-testid="dark-mode-toggle"
              onClick={toggleDarkMode}
            >
              {isDarkMode ? <Sun /> : <Moon />}
            </button>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {showAnnualSummary ? (
          <AnnualSummaryView
            {...{
              t,
              language,
              selectedYear,
              availableYears,
              yearEntries,
              annualSummaryData,
              setSelectedYear,
              handleClearYear,
              handleDeleteEntry,
            }}
            formatNumber={format}
          />
        ) : (
          <>
            <div className="heading between">
              <div className="inline-group">
                <h1>{ro ? 'Calculator salariu' : 'Salary calculator'}</h1>
                <span className="country">
                  <i />
                  RO · 2025
                </span>
              </div>
              <div className="inline-group">
                <Switch
                  name={t.period}
                  labels={[t.monthly, t.yearly]}
                  second={isYearly}
                  change={setIsYearly}
                />
                <Switch
                  name={ro ? 'Monedă' : 'Currency'}
                  labels={['RON', 'EUR']}
                  second={euro}
                  change={setEuro}
                />
              </div>
            </div>
            <section className="hero" aria-live="polite">
              <svg aria-hidden="true" viewBox="0 0 1100 160" preserveAspectRatio="none">
                {Array.from({ length: 40 }, (_, i) => (
                  <path
                    key={i}
                    d={`M-20 ${120 + i * 3} C320 ${240 - i * 3} 380 ${62 + i * 6} 650 ${155 + i * 2} S965 ${-100 + i * 6} 1140 ${-12 + i * 4}`}
                  />
                ))}
              </svg>
              {stats.map(({ icon: Icon, label, value }, i) => (
                <div key={label}>
                  <span>
                    <Icon />
                    {label}
                  </span>
                  <strong data-testid={i === 0 ? 'net-salary-result' : undefined} key={value}>
                    {invalid ? (
                      '—'
                    ) : i === 3 ? (
                      value
                    ) : (
                      <>
                        {value.split(' ')[0]} <em>{unit}</em>
                      </>
                    )}
                  </strong>
                </div>
              ))}
            </section>
            <div className="dashboard">
              <div className="stack">
                <section className="panel controls">
                  <div className="between">
                    <h2>
                      <SlidersHorizontal />
                      {ro ? 'Date salariale' : 'Salary settings'}
                    </h2>
                    <button className="quiet" onClick={handleReset}>
                      <RotateCcw />
                      {t.reset}
                    </button>
                  </div>
                  <Switch
                    name={t.calculator}
                    labels={[t.gross + ' → ' + t.net, t.net + ' → ' + t.gross]}
                    second={reverse}
                    change={(next) => {
                      if (next !== reverse) {
                        changeAmount(invalid ? DEFAULT_SALARY : next ? monthly.netSalary : grossSalary);
                        setPreferredGross(next && !invalid ? grossSalary : undefined);
                        setReverse(next);
                      }
                    }}
                  />
                  {euro && (
                    <label className="between">
                      {ro ? 'Curs orientativ' : 'Indicative rate'} · 1 EUR
                      <span>
                        <input
                          aria-label="RON / EUR"
                          className="exchange"
                          inputMode="decimal"
                          value={exchange}
                          onChange={(e) => setExchange(e.target.value)}
                        />{' '}
                        RON
                      </span>
                    </label>
                  )}
                  <div>
                    <label htmlFor="salary">
                      {salaryLabel} · {(isYearly ? t.yearly : t.monthly).toLowerCase()}
                    </label>
                    <div className="amount">
                      <input
                        id="salary"
                        inputMode="decimal"
                        disabled={!validRate}
                        aria-invalid={invalid}
                        value={
                          draft ??
                          (Number.isFinite(amount) && validRate ? format((amount * period) / rate) : '')
                        }
                        onFocus={(e) => e.target.select()}
                        onBlur={() => {
                          if (!invalid) setDraft(null);
                        }}
                        onChange={(e) => {
                          setDraft(e.target.value);
                          setAmount((parseAmount(e.target.value, ro) * rate) / period);
                        }}
                      />
                      <b>{unit}</b>
                    </div>
                    {invalid && (
                      <p className="error" role="alert">
                        {!validRate
                          ? ro
                            ? 'Curs invalid'
                            : 'Invalid rate'
                          : reverse
                            ? ro
                              ? 'Verifică suma netă și tichetele.'
                              : 'Check net amount and tickets.'
                            : t.invalidInput}
                      </p>
                    )}
                    <input
                      type="range"
                      min="1"
                      step="1"
                      max={sliderMax}
                      aria-label={salaryLabel}
                      aria-valuetext={money(amount * period)}
                      value={Number.isFinite(amount) ? amount : 1}
                      style={{
                        backgroundSize: (invalid ? 0 : (100 * amount) / sliderMax) + '% 5px, 100% 5px',
                      }}
                      onChange={(e) => changeAmount(Number(e.target.value))}
                    />
                    <div className="presets">
                      {[4050, 6000, 10000, 15000].map((n) => (
                        <button
                          key={n}
                          disabled={!validRate}
                          aria-pressed={amount === n}
                          onClick={() => changeAmount(n)}
                        >
                          {validRate ? format((n * period) / rate) : '—'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="between regime">
                    <b>{ro ? 'Regim fiscal' : 'Tax regime'}</b>
                    <Switch
                      name={t.taxRegime}
                      labels={[t.standardTax, t.itSectorTax]}
                      second={taxRegime === 'it_sector'}
                      change={(it) => setTaxRegime(it ? 'it_sector' : 'standard')}
                    />
                  </div>
                  {taxRegime === 'it_sector' && <p data-testid="it-regime-card">{t.itExemptionInfo}</p>}
                  <div className="between">
                    <label htmlFor="tickets">
                      {t.mealTicketsLabel}
                      <small>
                        {t.monthly} · {t.mealTicketsHint}
                      </small>
                    </label>
                    <div className="tickets">
                      <input
                        id="tickets"
                        type="number"
                        min="0"
                        max={MAX_MEAL_TICKET_VALUE}
                        step="any"
                        value={mealTicketValue || ''}
                        placeholder="0"
                        onChange={(e) => setMealTicketValue(Math.max(0, Number(e.target.value)))}
                      />
                      RON
                    </div>
                  </div>
                  {mealTicketValue > MAX_MEAL_TICKET_VALUE && (
                    <p>
                      {ro ? 'Plafon aplicat' : 'Applied cap'} · {format(MAX_MEAL_TICKET_VALUE)} RON
                    </p>
                  )}
                  <div className="between">
                    <label htmlFor="people">{t.dependents}</label>
                    <div className="stepper">
                      <button
                        aria-label="−"
                        disabled={!dependents}
                        onClick={() => setDependents(dependents - 1)}
                      >
                        <Minus />
                      </button>
                      <input
                        id="people"
                        type="number"
                        min="0"
                        max={MAX_DEPENDENTS}
                        value={dependents}
                        onChange={(e) =>
                          setDependents(
                            Math.min(MAX_DEPENDENTS, Math.max(0, Math.floor(Number(e.target.value)))),
                          )
                        }
                      />
                      <button
                        aria-label="+"
                        disabled={dependents === MAX_DEPENDENTS}
                        onClick={() => setDependents(dependents + 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                  </div>
                  <BonusCalculator
                    {...{
                      t,
                      isYearly,
                      netSalary,
                      bonusAmount,
                      showBonusCalculator,
                      setShowBonusCalculator,
                      setBonusAmount,
                      money,
                    }}
                    bonusBreakdown={calculateBonusBreakdown(bonusAmount)}
                  />
                </section>
                <section className="panel save">
                  <h2>
                    <CalendarDays />
                    {ro ? 'Istoric lunar' : 'Monthly history'}
                  </h2>
                  <div className="inline-group">
                    <select
                      aria-label={t.selectMonth}
                      data-testid="month-selector"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(+e.target.value)}
                    >
                      {t.months.map((month, i) => (
                        <option key={month} value={i}>
                          {month}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={t.selectYear}
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(+e.target.value)}
                    >
                      {Array.from(
                        new Set([
                          ...availableYears,
                          ...Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i),
                        ]),
                      )
                        .sort()
                        .map((y) => (
                          <option key={y}>{y}</option>
                        ))}
                    </select>
                    <button
                      className="primary"
                      data-testid="save-entry-btn"
                      disabled={invalid || isYearly}
                      onClick={handleSaveEntry}
                    >
                      {entrySaved ? t.entrySaved : existingEntry ? t.update : t.saveEntry}
                      <ArrowRight />
                    </button>
                  </div>
                  {isYearly ? (
                    <p>{ro ? 'Alege Lunar pentru a salva.' : 'Select Monthly to save.'}</p>
                  ) : (
                    existingEntry && <p>{t.entryExists}</p>
                  )}
                </section>
              </div>

              <div className="stack">
                <section className="panel results">
                  <div className="between">
                    <h2>
                      <PieChart />
                      {ro ? 'Distribuția salariului' : 'Salary distribution'}
                    </h2>
                    <button className="copy" disabled={invalid} onClick={handleCopy} title={t.copy}>
                      {copied ? <Check /> : <Copy />}
                      <span>{copied ? t.copied : ro ? 'Copiază' : 'Copy'}</span>
                    </button>
                  </div>
                  {copyFailed && <p role="alert">{ro ? 'Copiere indisponibilă' : 'Clipboard unavailable'}</p>}
                  {invalid ? (
                    <p>{ro ? 'Verifică datele salariale.' : 'Check your salary settings.'}</p>
                  ) : (
                    <>
                      <Distribution
                        items={items}
                        money={money}
                        format={format}
                        totalLabel={tickets ? (ro ? 'Total cu tichete' : 'With tickets') : costLabel}
                      />
                      {tickets > 0 && (
                        <p>
                          {t.mealTicketsLabel} · {money(tickets)}. {t.tooltips.mealTickets}
                        </p>
                      )}
                      <div className="ledger">
                        <h3>{ro ? 'Contribuții angajat' : 'Employee deductions'}</h3>
                        <div className="row">
                          <span>
                            {items[1].label} <small>{money(base)} × 25%</small>
                          </span>
                          <b>{money(social)}</b>
                        </div>
                        <div className="row">
                          <span>
                            {items[2].label} <small>{money(compensation)} × 10%</small>
                          </span>
                          <b>{money(health)}</b>
                        </div>
                        {(deduction > 0 || dependents > 0) && (
                          <div className="row" data-testid="personal-deduction-card">
                            <span>
                              {t.dependentsLabel}
                              <small>
                                {deduction
                                  ? ro
                                    ? 'Se scade din baza impozabilă'
                                    : 'Reduces taxable income'
                                  : t.noDeduction}
                              </small>
                            </span>
                            <b>{money(deduction)}</b>
                          </div>
                        )}
                        <div className="row" data-testid="income-tax-card">
                          <span>
                            {items[3].label}
                            <small>
                              {money(Math.max(0, compensation - health - social - deduction))} × 10%
                            </small>
                          </span>
                          <b>{money(tax)}</b>
                        </div>
                        <div className="row subtotal">
                          <span>{ro ? 'Total rețineri' : 'Total deductions'}</span>
                          <b>{money(health + social + tax)}</b>
                        </div>
                      </div>
                      <EmployerCostPanel
                        {...{ t, base, money, employerCAM, totalCostToEmployer, tickets, netSalary, format }}
                      />
                    </>
                  )}
                </section>
                {!invalid && <TaxRateGauge t={t} rate={100 - takeHome} average={average} format={format} />}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
