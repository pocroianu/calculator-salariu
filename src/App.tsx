import { useCallback, useEffect, useMemo, useState } from 'preact/compat';
import { Check, Copy, Globe2, RotateCcw } from 'lucide-preact';
import {
  AppShell,
  Header,
  Footer,
  ThemeToggle,
  useTheme,
  ResultPanel,
  ResultFact,
  ResultChange,
  AnimatedNumber,
  NumberSliderInput,
  SegmentedControl,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  BreakdownBar,
  BreakdownList,
  BreakdownRow,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Tooltip,
  Separator,
  SelectField,
  StepperField,
  Switch,
  TextField,
} from '@pocroianu/ui/preact';
import mark from './mark.svg';
import { grossForNet, parseAmount } from './lib/salaryInput';
import AnnualSummaryView from './components/AnnualSummaryView';
import BonusCalculator from './components/BonusCalculator';
import EmployerCostPanel from './components/EmployerCostPanel';
import TaxRateGauge from './components/TaxRateGauge';
import { createTranslations, type Language } from './i18n/translations';
import { romanianDate, RULES_START, rulesAt, type SalaryRules } from './lib/rates';
import {
  DEFAULT_SALARY,
  MAX_DEPENDENTS,
  MAX_SALARY,
  ROMANIAN_AVG_TAX_RATE_IT,
  ROMANIAN_AVG_TAX_RATE_STANDARD,
  calculateBonusBreakdown,
  calculateEmployerCostBreakdown,
  calculateSalaryBreakdown,
  maxMealTickets,
} from './lib/tax';
import { loadSalaryHistory, saveSalaryHistory, getSystemThemePreference } from './lib/storage';
import type { AnnualSummary, SalaryEntry, TaxRegime } from './types';

function App() {
  const [language, setLanguage] = useState<Language>('ro');
  const { theme, setTheme } = useTheme();
  const [mealTicketValue, setMealTicketValue] = useState<number>(0);
  const [dependents, setDependents] = useState<number>(0);
  const [minimumWageContract, setMinimumWageContract] = useState(false);
  const [under26, setUnder26] = useState(false);
  const [schoolChildren, setSchoolChildren] = useState(0);
  const [isYearly, setIsYearly] = useState(false);
  const [taxRegime, setTaxRegime] = useState<TaxRegime>('standard');
  const [copied, setCopied] = useState(false);

  const [showBonusCalculator, setShowBonusCalculator] = useState(false);
  const [bonusAmount, setBonusAmount] = useState<number>(0);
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
  const [pinnedMonthlyNet, setPinnedMonthlyNet] = useState<number | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const ro = language === 'ro';
  const [rules] = useState(() => rulesAt(romanianDate(new Date())));
  const t = useMemo(() => createTranslations(rules)[language], [language, rules]);
  const mealTicketCap = maxMealTickets(rules);
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(ro ? 'ro-RO' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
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
  const situation = { mealTickets: mealTicketValue, dependents, minimumWageContract, under26, schoolChildren };
  const grossUnder = (rules: SalaryRules) =>
    reverse ? grossForNet(amount, situation, rules, preferredGross) : amount;
  const gross = grossUnder(rules);
  const invalid = !validRate || !gross || gross < 0 || gross > MAX_SALARY + 1e-8;
  const grossSalary = invalid ? 0 : gross;
  const monthly = calculateSalaryBreakdown(
    grossSalary,
    invalid ? { ...situation, mealTickets: 0 } : situation,
    rules,
  );
  // Rates change on the first of a month, so one date covers the whole month.
  const savedMonth = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const savedRules = rulesAt(savedMonth + '-01');
  const savedGross = invalid ? null : grossUnder(savedRules);
  const saved =
    savedRules.date >= RULES_START && savedGross ? calculateSalaryBreakdown(savedGross, situation, savedRules) : null;
  const outdatedText = (rules: SalaryRules) =>
    rules.outdated.map(({ rule, since }) => t.outdatedRules[rule] + ' ' + formatDate(since) + '. ').join('') +
    t.outdatedNote;
  const netSalary = monthly.netSalary * period;
  const social = monthly.socialInsurance * period;
  const health = monthly.healthInsurance * period;
  const tax = monthly.incomeTax * period;
  const deduction = monthly.personalDeduction * period;
  const extraDeduction = monthly.supplementaryDeduction * period;
  const tickets = monthly.mealTickets * period;
  const taxFree = monthly.taxFreeAmount * period;
  const base = grossSalary * period;
  const compensation = base + tickets;
  const { employerCAM, totalCostToEmployer } = calculateEmployerCostBreakdown(base, tickets, taxFree);
  const takeHome = compensation ? (netSalary / compensation) * 100 : 0;
  const average = taxRegime === 'it_sector' ? ROMANIAN_AVG_TAX_RATE_IT : ROMANIAN_AVG_TAX_RATE_STANDARD;
  const grossLabel = ro ? 'Salariu brut' : 'Gross salary';
  const netLabel = ro ? 'Salariu net' : 'Net salary';
  const costLabel = ro ? 'Cost angajator' : 'Employer cost';
  const shareLabel = ro ? 'Procent net' : 'Take-home rate';
  const salaryLabel = reverse ? netLabel : grossLabel;
  const items = [
    { label: netLabel, value: netSalary },
    { label: ro ? 'CAS – Pensie' : 'CAS – Pension', value: social },
    { label: ro ? 'CASS – Sănătate' : 'CASS – Health', value: health },
    { label: ro ? 'Impozit pe venit' : 'Income tax', value: tax },
    { label: 'CAM', value: employerCAM },
  ];
  const locale = ro ? 'ro-RO' : 'en-US';
  const stats = [
    { label: netLabel, value: netSalary },
    { label: grossLabel, value: base },
    { label: costLabel, value: totalCostToEmployer },
    { label: shareLabel, value: takeHome },
  ];
  const presets = [rules.minimumWage, 6000, 10000, 15000];
  const displayAmount = (n: number) => Number(((n * period) / rate).toFixed(2));
  const defaultMonthlyNet = useMemo(
    () => calculateSalaryBreakdown(DEFAULT_SALARY, { mealTickets: 0, dependents: 0, minimumWageContract: false, under26: false, schoolChildren: 0 }, rules).netSalary,
    [rules],
  );
  const baselineNet = (pinnedMonthlyNet ?? defaultMonthlyNet) * period;
  const baselineAgainst =
    pinnedMonthlyNet !== null
      ? ro
        ? `față de baza fixată (${money(baselineNet)})`
        : `vs. pinned (${money(baselineNet)})`
      : ro
        ? `față de ${money(DEFAULT_SALARY * period)} brut`
        : `vs. ${money(DEFAULT_SALARY * period)} gross`;
  const baselineNeutral =
    pinnedMonthlyNet !== null
      ? ro
        ? `Bază fixată: ${money(baselineNet)}`
        : `Pinned baseline: ${money(baselineNet)}`
      : isYearly
        ? t.yearly
        : t.monthly;
  const formatDelta = (d: number) => (d > 0 ? '+' : '−') + money(Math.abs(d));
  const sliderMax = Math.min(MAX_SALARY, Math.max(20000, Number.isFinite(amount) ? amount : 0));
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
      ...(extraDeduction ? [[t.supplementaryDeduction, money(extraDeduction)]] : []),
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
    setMinimumWageContract(false);
    setUnder26(false);
    setSchoolChildren(0);
    setIsYearly(false);
    setTaxRegime('standard');
    setBonusAmount(0);
    setShowBonusCalculator(false);
    setPinnedMonthlyNet(null);
  };

  const handleSaveEntry = () => {
    if (!saved) return;
    const now = new Date();

    const newEntry: SalaryEntry = {
      id: `${selectedYear}-${selectedMonth}-${now.getTime()}`,
      month: selectedMonth,
      year: selectedYear,
      grossSalary: saved.effectiveGross,
      mealTickets: saved.mealTickets,
      dependents,
      taxRegime,
      netSalary: saved.netSalary,
      healthInsurance: saved.healthInsurance,
      socialInsurance: saved.socialInsurance,
      incomeTax: saved.incomeTax,
      personalDeduction: saved.personalDeduction + saved.supplementaryDeduction,
      createdAt: now.toISOString(),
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
  };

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
    years.add(selectedYear);
    return Array.from(years).sort((a, b) => b - a);
  }, [salaryHistory, selectedYear]);

  const existingEntry = useMemo(() => {
    return salaryHistory.find((entry) => entry.month === selectedMonth && entry.year === selectedYear);
  }, [salaryHistory, selectedMonth, selectedYear]);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.altKey && event.key === 'l') {
        setLanguage((prev) => (prev === 'ro' ? 'en' : 'ro'));
      }

      if (event.altKey && event.key === 'd') {
        const dark = theme === 'dark' || (theme === 'system' && getSystemThemePreference());
        setTheme(dark ? 'light' : 'dark');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [theme, setTheme]);

  return (
    <AppShell
      className="pui-nums"
      header={
        <Header
          brand={
            <>
              <img src={mark} width="30" alt="" />
              Salariu
            </>
          }
          actions={
            <>
              <Button variant="ghost" size="sm" title="Alt + L" onClick={() => setLanguage(ro ? 'en' : 'ro')}>
                <Globe2 />
                {language.toUpperCase()}
              </Button>
              <ThemeToggle />
            </>
          }
        />
      }
      footer={
        <Footer>{t.rulesInForce} {formatDate(rules.date)}.</Footer>
      }
    >
      <Tabs defaultValue="salary" className="pui-wrap workspace">
        <TabsList label={ro ? 'Vizualizare' : 'View'}>
          <TabsTrigger value="salary">{t.calculator}</TabsTrigger>
          <TabsTrigger value="history">
            <span data-testid="view-annual-summary-btn">{ro ? 'Rezumat anual' : 'Annual summary'}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="history">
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
        </TabsContent>
        <TabsContent value="salary" className="stack">
          <div className="between">
            <div className="inline-group">
              <h1>{ro ? 'Calculator salariu' : 'Salary calculator'}</h1>
              <Badge tone="accent">RO {rules.date.slice(0, 4)}</Badge>
            </div>
            <div className="inline-group">
              <SegmentedControl
                label={t.period}
                value={isYearly ? 'year' : 'month'}
                onChange={(v) => setIsYearly(v === 'year')}
                options={[
                  { label: t.monthly, value: 'month' },
                  { label: t.yearly, value: 'year' },
                ]}
              />
              <SegmentedControl
                label={ro ? 'Monedă' : 'Currency'}
                value={unit}
                onChange={(v) => setEuro(v === 'EUR')}
                options={['RON', 'EUR'].map((value) => ({ value, label: value }))}
              />
            </div>
          </div>
          {rules.outdated.length > 0 && (
            <p className="error" role="note" data-testid="outdated-rules">
              {outdatedText(rules)}
            </p>
          )}
          <ResultPanel
            label={stats[0].label}
            action={
              !invalid ? (
                <Button
                  size="sm"
                  variant="outline"
                  aria-pressed={pinnedMonthlyNet !== null}
                  onClick={() => setPinnedMonthlyNet(pinnedMonthlyNet !== null ? null : monthly.netSalary)}
                >
                  {pinnedMonthlyNet !== null
                    ? ro
                      ? 'Elimină baza'
                      : 'Clear pin'
                    : ro
                      ? 'Fixează'
                      : 'Pin'}
                </Button>
              ) : undefined
            }
            value={
              <span aria-live="polite" data-testid="net-salary-result">
                {invalid ? '—' : <AnimatedNumber instant value={netSalary} format={money} />}
              </span>
            }
            context={
              !invalid ? (
                <ResultChange
                  value={netSalary}
                  baseline={baselineNet}
                  against={baselineAgainst}
                  neutral={baselineNeutral}
                  better="higher"
                  locale={locale}
                  round={(v) => Math.round(v * 100) / 100}
                  formatDelta={formatDelta}
                />
              ) : undefined
            }
            share={takeHome / 100}
          >
            {stats.slice(1).map(({ label, value }) => (
              <ResultFact
                key={label}
                label={label}
                value={
                  invalid ? (
                    '—'
                  ) : (
                    <AnimatedNumber
                      instant
                      value={value}
                      format={label === shareLabel ? (n) => format(n) + '%' : money}
                    />
                  )
                }
              />
            ))}
          </ResultPanel>
          <div className="dashboard">
            <div className="stack">
              <Card>
                <CardHeader>
                  <CardTitle>{ro ? 'Date salariale' : 'Salary settings'}</CardTitle>
                  <Button size="sm" variant="ghost" onClick={handleReset}>
                    <RotateCcw />
                    {t.reset}
                  </Button>
                </CardHeader>
                <CardContent>
                  <SegmentedControl
                    label={t.calculator}
                    value={reverse ? 'net' : 'gross'}
                    options={[
                      { value: 'gross', label: t.gross + ' → ' + t.net },
                      { value: 'net', label: t.net + ' → ' + t.gross },
                    ]}
                    onChange={(value) => {
                      const next = value === 'net';
                      if (next !== reverse) {
                        changeAmount(invalid ? DEFAULT_SALARY : next ? monthly.netSalary : grossSalary);
                        setPreferredGross(next && !invalid ? grossSalary : undefined);
                        setReverse(next);
                      }
                    }}
                  />
                  {euro && (
                    <div className="between">
                      <label htmlFor="exchange">{ro ? 'Curs orientativ' : 'Indicative rate'} 1 EUR</label>
                      <TextField
                        id="exchange"
                        className="short-field"
                        aria-label="RON / EUR"
                        inputMode="decimal"
                        suffix="RON"
                        value={exchange}
                        onChange={setExchange}
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="salary">
                      {salaryLabel} {(isYearly ? t.yearly : t.monthly).toLowerCase()}
                    </label>
                    <div className="pui-input-box">
                      <input
                        id="salary"
                        inputMode="decimal"
                        disabled={!validRate}
                        aria-invalid={invalid}
                        value={
                          draft ??
                          (Number.isFinite(amount) && validRate ? format((amount * period) / rate) : '')
                        }
                        onFocus={(e) => e.currentTarget.select()}
                        onBlur={() => {
                          if (!invalid) setDraft(null);
                        }}
                        onChange={(e) => {
                          setDraft(e.currentTarget.value);
                          setAmount((parseAmount(e.currentTarget.value, ro) * rate) / period);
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
                            : t.invalidInput + ' ' + money(MAX_SALARY * period) + '.'}
                      </p>
                    )}

                    {/* The shared field clamps on blur. Keep live locale parsing and exact monthly RON presets. */}
                    {validRate && (
                      <NumberSliderInput
                        className="salary-range"
                        label={salaryLabel + ' (' + unit + ')'}
                        locale={locale}
                        min={0.01}
                        step={0.01}
                        max={displayAmount(sliderMax)}
                        value={Number.isFinite(amount) ? displayAmount(amount) : 0}
                        presets={presets.map(displayAmount)}
                        onChange={(value) =>
                          changeAmount(
                            presets.find((n) => displayAmount(n) === value) ?? (value * rate) / period,
                          )
                        }
                      />
                    )}
                  </div>
                  <Separator />
                  <div className="between">
                    <b>{ro ? 'Regim fiscal' : 'Tax regime'}</b>
                    <SegmentedControl<TaxRegime>
                      label={t.taxRegime}
                      value={taxRegime}
                      options={[
                        { label: t.standardTax, value: 'standard' },
                        { label: t.itSectorTax, value: 'it_sector' },
                      ]}
                      onChange={setTaxRegime}
                    />
                  </div>
                  {taxRegime === 'it_sector' && <p data-testid="it-regime-card">{t.itExemptionInfo}</p>}
                  <div className="between">
                    <div className="ticket-label">
                      <label htmlFor="tickets">{t.mealTicketsLabel}</label>
                      <Tooltip label={t.mealTicketsLabel}>{t.tooltips.mealTickets}</Tooltip>
                      <small>
                        {t.monthly}. {t.mealTicketsHint}
                      </small>
                    </div>
                    <TextField
                      id="tickets"
                      className="short-field"
                      type="number"
                      min="0"
                      max={mealTicketCap}
                      step="any"
                      suffix="RON"
                      value={mealTicketValue || ''}
                      placeholder="0"
                      onChange={(value) => setMealTicketValue(Math.max(0, Number(value)))}
                    />
                  </div>
                  {mealTicketValue > mealTicketCap && (
                    <p>
                      {ro ? 'Plafon aplicat' : 'Applied cap'} {format(mealTicketCap)} RON
                    </p>
                  )}
                  <div className="between">
                    <label htmlFor="people">{t.dependents}</label>
                    <StepperField
                      id="people"
                      max={MAX_DEPENDENTS}
                      value={dependents}
                      onChange={setDependents}
                      decreaseLabel={ro ? 'Elimină o persoană din întreținere' : 'Remove a dependent'}
                      increaseLabel={ro ? 'Adaugă o persoană în întreținere' : 'Add a dependent'}
                    />
                  </div>
                  {rules.taxFreeAmount > 0 && (
                    <div>
                      <Switch
                        label={t.minimumWageContract}
                        checked={minimumWageContract}
                        onCheckedChange={setMinimumWageContract}
                      />
                      <small>{t.minimumWageHint}</small>
                    </div>
                  )}
                  <div>
                    <Switch label={t.under26} checked={under26} onCheckedChange={setUnder26} />
                    <small>{t.under26Hint}</small>
                  </div>
                  <div className="between">
                    <div className="ticket-label">
                      <label htmlFor="school-children">{t.schoolChildren}</label>
                      <small>{t.schoolChildrenHint}</small>
                    </div>
                    <StepperField
                      id="school-children"
                      max={MAX_DEPENDENTS}
                      value={schoolChildren}
                      onChange={setSchoolChildren}
                      decreaseLabel={ro ? 'Elimină un copil' : 'Remove a child'}
                      increaseLabel={ro ? 'Adaugă un copil' : 'Add a child'}
                    />
                  </div>
                  <Separator />
                  <BonusCalculator
                    locale={locale}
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
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>{ro ? 'Istoric lunar' : 'Monthly history'}</CardTitle>
                    <CardDescription>
                      {ro ? 'Salvează luna în acest browser.' : 'Save this month in this browser.'}
                    </CardDescription>
                  </div>
                </CardHeader>
                <div className="inline-group">
                  <SelectField
                    label={t.selectMonth}
                    hideLabel
                    data-testid="month-selector"
                    value={selectedMonth}
                    onChange={setSelectedMonth}
                    options={t.months.map((label, value) => ({ label, value }))}
                  />
                  <SelectField
                    label={t.selectYear}
                    hideLabel
                    value={selectedYear}
                    onChange={setSelectedYear}
                    options={Array.from(
                      new Set([
                        ...availableYears,
                        ...Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).filter(
                          (year) => year >= Number(RULES_START.slice(0, 4)),
                        ),
                      ]),
                    )
                      .sort()
                      .map((value) => ({ value, label: String(value) }))}
                  />
                  <Button
                    className="primary"
                    data-testid="save-entry-btn"
                    disabled={!saved || isYearly}
                    onClick={handleSaveEntry}
                  >
                    {entrySaved ? t.entrySaved : existingEntry ? t.update : t.saveEntry}
                  </Button>
                </div>
                {isYearly ? (
                  <p>{ro ? 'Alege Lunar pentru a salva.' : 'Select Monthly to save.'}</p>
                ) : (
                  existingEntry && <p>{t.entryExists}</p>
                )}
                {!isYearly && !invalid && (
                  <div data-testid="month-rules">
                    {saved ? (
                      (saved.netSalary !== monthly.netSalary || saved.effectiveGross !== grossSalary) && (
                        <p>
                          {t.monthRules} {grossLabel.toLowerCase()} {money(saved.effectiveGross)},{' '}
                          {netLabel.toLowerCase()} {money(saved.netSalary)}.
                        </p>
                      )
                    ) : (
                      <p className="error">
                        {savedRules.date < RULES_START ? t.monthUnsupported : t.monthUnreachable}
                      </p>
                    )}
                    {saved && savedRules.outdated.length > 0 && !rules.date.startsWith(savedMonth) && (
                      <p className="error">{outdatedText(savedRules)}</p>
                    )}
                  </div>
                )}
              </Card>
            </div>
            <div className="stack">
              <Card
                title={ro ? 'Distribuția salariului' : 'Salary distribution'}
                action={
                  <Button variant="outline" size="sm" disabled={invalid} onClick={handleCopy} title={t.copy}>
                    {copied ? <Check /> : <Copy />}
                    <span>{copied ? t.copied : ro ? 'Copiază' : 'Copy'}</span>
                  </Button>
                }
              >
                <CardContent>
                  {copyFailed && <p role="alert">{ro ? 'Copiere indisponibilă' : 'Clipboard unavailable'}</p>}
                  {invalid ? (
                    <p>{ro ? 'Verifică datele salariale.' : 'Check your salary settings.'}</p>
                  ) : (
                    <>
                      <BreakdownBar items={items} format={money} locale={locale} label={costLabel} />
                      {tickets > 0 && (
                        <p>
                          {t.mealTicketsLabel} {money(tickets)}. {t.tooltips.mealTickets}
                        </p>
                      )}
                      <Separator />
                      <CardTitle>{ro ? 'Contribuții angajat' : 'Employee deductions'}</CardTitle>
                      <BreakdownList>
                        {taxFree > 0 && (
                          <BreakdownRow
                            label={t.taxFreeAmount}
                            value={<span data-testid="tax-free-amount">{money(taxFree)}</span>}
                          />
                        )}
                        <BreakdownRow
                          label={items[1].label}
                          note={money(base - taxFree) + ' × 25%'}
                          value={money(social)}
                        />
                        <BreakdownRow
                          label={items[2].label}
                          note={money(compensation - taxFree) + ' × 10%'}
                          value={money(health)}
                        />
                        {(deduction > 0 || dependents > 0) && (
                          <BreakdownRow
                            label={t.dependentsLabel}
                            note={deduction ? t.tooltips.personalDeduction : t.noDeduction}
                            value={<span data-testid="personal-deduction-card">{money(deduction)}</span>}
                          />
                        )}
                        {extraDeduction > 0 && (
                          <BreakdownRow
                            label={t.supplementaryDeduction}
                            value={<span data-testid="extra-deduction">{money(extraDeduction)}</span>}
                          />
                        )}
                        <BreakdownRow
                          label={items[3].label}
                          note={money(Math.max(0, compensation - taxFree - health - social - deduction - extraDeduction)) + ' × 10%'}
                          value={<span data-testid="income-tax-card">{money(tax)}</span>}
                        />
                        <BreakdownRow
                          emphasis="total"
                          label={ro ? 'Total rețineri' : 'Total deductions'}
                          value={money(health + social + tax)}
                        />
                      </BreakdownList>
                      <EmployerCostPanel
                        {...{ t, base, money, employerCAM, totalCostToEmployer, tickets, netSalary, format }}
                      />
                    </>
                  )}
                </CardContent>
              </Card>
              {!invalid && <TaxRateGauge t={t} rate={100 - takeHome} average={average} format={format} />}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
export default App;
