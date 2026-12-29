import { Printer, Trash2 } from 'lucide-react';
import type { Translations, Language } from '../i18n/translations';
import type { AnnualSummary, SalaryEntry } from '../types';
import { ROMANIAN_AVG_TAX_RATE_STANDARD } from '../lib/tax';
import TaxRateGauge from './TaxRateGauge';
import Distribution from './Distribution';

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
    { label: t.socialTotal, value: data.totalSocialInsurance, color: 'var(--cas)' },
    { label: t.healthTotal, value: data.totalHealthInsurance, color: 'var(--cass)' },
    { label: t.incomeTaxTotal, value: data.totalIncomeTax, color: 'var(--tax)' },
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
            onChange={(e) => setSelectedYear(+e.target.value)}
            data-testid="year-selector"
          >
            {availableYears.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          <button className="copy" onClick={() => window.print()}>
            <Printer />
            {t.printReport}
          </button>
          {!!yearEntries.length && (
            <button className="quiet error" onClick={handleClearYear}>
              <Trash2 />
              {t.clearAllEntries}
            </button>
          )}
        </div>
      </div>
      <div className="hidden print:block">
        {selectedYear} · {t.generatedOn}{' '}
        {new Date().toLocaleDateString(language === 'ro' ? 'ro-RO' : 'en-US')}
      </div>
      {!yearEntries.length ? (
        <section className="panel">{t.noEntriesYet}</section>
      ) : (
        <>
          <section className="hero">
            <div>
              <span>{t.totalNetIncome}</span>
              <strong data-testid="total-net">{money(data.totalNet)}</strong>
            </div>
            <div>
              <span>{t.totalGrossIncome}</span>
              <strong data-testid="total-gross">{money(data.totalGross)}</strong>
            </div>
            <div>
              <span>{t.totalTaxesPaid}</span>
              <strong data-testid="total-taxes">{money(data.totalTaxes)}</strong>
            </div>
            <div>
              <span>{t.effectiveTaxRate}</span>
              <strong data-testid="effective-tax-rate">{format(data.effectiveTaxRate)}%</strong>
            </div>
          </section>
          <section className="panel">
            <h2>{t.taxDistribution}</h2>
            <Distribution {...{ items, money, format }} totalLabel={t.taxes} />
          </section>
          <TaxRateGauge
            t={t}
            rate={data.effectiveTaxRate}
            average={ROMANIAN_AVG_TAX_RATE_STANDARD}
            format={format}
            annual
          />
          <section className="panel">
            <h2>{t.monthlyBreakdown}</h2>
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
                                background: ['var(--cas)', 'var(--tax)', 'var(--net)'][i],
                                height: 4,
                              }}
                            />
                          </td>
                        ))}
                        <td>{entry.taxRegime === 'it_sector' ? t.itSectorTax : t.standardTax}</td>
                        <td>
                          <button
                            className="quiet error"
                            title={t.deleteEntry + ' ' + t.months[entry.month]}
                            onClick={() => handleDeleteEntry(entry.id)}
                          >
                            <Trash2 />
                          </button>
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
          </section>
        </>
      )}
    </div>
  );
}
