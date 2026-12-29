import { Printer, Trash2 } from 'lucide-preact';
import type { Translations, Language } from '../i18n/translations';
import type { AnnualSummary, SalaryEntry } from '../types';
import { ROMANIAN_AVG_TAX_RATE_STANDARD } from '../lib/tax';
import TaxRateGauge from './TaxRateGauge';
import { AnimatedNumber, MetricStrip, StatCard, BreakdownBar, Button, Card, EmptyState } from '@pocroianu/blood-ui/preact';

interface Props {
  t: Translations[Language];
  language: Language;
  selectedYear: number;
  availableYears: number[];
  yearEntries: SalaryEntry[];
  annualSummaryData: AnnualSummary;
  setSelectedYear: (n: number) => void;
  handleClearYear: () => void;
  handleDeleteEntry: (id: string) => void;
  formatNumber: (n: number) => string;
}
export default function AnnualSummaryView({
  t,
  language,
  selectedYear,
  availableYears,
  yearEntries,
  annualSummaryData: data,
  setSelectedYear,
  handleClearYear,
  handleDeleteEntry,
  formatNumber: format,
}: Props) {
  const money = (n: number) => format(n) + ' RON';
  const items = [
    { label: t.socialTotal, value: data.totalSocialInsurance, color: 'var(--pui-series-1)' },
    { label: t.healthTotal, value: data.totalHealthInsurance, color: 'var(--pui-series-2)' },
    { label: t.incomeTaxTotal, value: data.totalIncomeTax, color: 'var(--pui-series-3)' },
  ];
  const maximum = Math.max(...yearEntries.map((e) => e.grossSalary + e.mealTickets));
  return (
    <div className="report stack">
      <div className="heading between">
        <h1 data-testid="annual-summary-title">{t.annualSummary}</h1>
        <div className="inline-group">
          <select
            aria-label={t.selectYear}
            value={selectedYear}
            onChange={(e) => setSelectedYear(+e.currentTarget.value)}
            data-testid="year-selector"
          >
            {availableYears.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          <Button variant="ghost" className="copy" onClick={() => window.print()}>
            <Printer />
            {t.printReport}
          </Button>
          {!!yearEntries.length && (
            <Button variant="ghost" className="quiet error" onClick={handleClearYear}>
              <Trash2 />
              {t.clearAllEntries}
            </Button>
          )}
        </div>
      </div>
      <div className="print-only">
        {selectedYear}, {t.generatedOn} {new Date().toLocaleDateString(language === 'ro' ? 'ro-RO' : 'en-US')}
      </div>
      {!yearEntries.length ? (
        <EmptyState title={t.noEntriesYet} />
      ) : (
        <>
          <MetricStrip>
            {[
              { label: t.totalNetIncome, value: data.totalNet, id: 'total-net' },
              { label: t.totalGrossIncome, value: data.totalGross, id: 'total-gross' },
              { label: t.totalTaxesPaid, value: data.totalTaxes, id: 'total-taxes' },
              { label: t.effectiveTaxRate, value: data.effectiveTaxRate, id: 'effective-tax-rate' },
            ].map(({ label, value, id }, i) => (
              <StatCard
                key={label}
                label={label}
                tone={i === 0 ? 'accent' : 'default'}
                value={
                  <span data-testid={id}>
                    <AnimatedNumber instant value={value} format={i === 3 ? (n) => format(n) + '%' : money} />
                  </span>
                }
              />
            ))}
          </MetricStrip>
          <Card title={t.taxDistribution}>
            <BreakdownBar
              items={items}
              label={t.taxes}
              format={money}
              locale={language === 'ro' ? 'ro-RO' : 'en-US'}
            />
          </Card>
          <TaxRateGauge
            t={t}
            rate={data.effectiveTaxRate}
            average={ROMANIAN_AVG_TAX_RATE_STANDARD}
            format={format}
            annual
          />
          <Card title={t.monthlyBreakdown}>
            <div className="table-scroll">
              <table data-testid="monthly-breakdown-table">
                <thead>
                  <tr>
                    {[t.month, t.gross, t.taxes, t.net, t.regime, t.actions].map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {yearEntries.map((entry) => {
                    const gross = entry.grossSalary + entry.mealTickets;
                    const tax = entry.healthInsurance + entry.socialInsurance + entry.incomeTax;
                    return (
                      <tr key={entry.id}>
                        <td>{t.months[entry.month]}</td>
                        {[gross, tax, entry.netSalary].map((value, i) => (
                          <td key={i}>
                            {money(value)}
                            <div
                              style={{
                                width: (100 * value) / maximum + '%',
                                background: [
                                  'var(--pui-series-1)',
                                  'var(--pui-series-3)',
                                  'var(--pui-series-0)',
                                ][i],
                                height: 4,
                              }}
                            />
                          </td>
                        ))}
                        <td>{entry.taxRegime === 'it_sector' ? t.itSectorTax : t.standardTax}</td>
                        <td>
                          <Button
                            variant="ghost"
                            className="quiet error"
                            title={t.deleteEntry + ' ' + t.months[entry.month]}
                            onClick={() => handleDeleteEntry(entry.id)}
                          >
                            <Trash2 />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th>Total</th>
                    <th>{money(data.totalGross)}</th>
                    <th>{money(data.totalTaxes)}</th>
                    <th>{money(data.totalNet)}</th>
                    <td />
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
