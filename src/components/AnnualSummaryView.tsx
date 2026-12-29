import { Printer, Trash2 } from 'lucide-preact';
import type { Translations, Language } from '../i18n/translations';
import type { AnnualSummary, SalaryEntry } from '../types';
import { ROMANIAN_AVG_TAX_RATE_STANDARD } from '../lib/tax';
import TaxRateGauge from './TaxRateGauge';
import {
  AnimatedNumber,
  BarChart,
  BreakdownBar,
  Button,
  Card,
  DataTable,
  EmptyState,
  Meter,
  MetricStrip,
  SelectField,
  StatCard,
} from '@pocroianu/ui/preact';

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
  const locale = language === 'ro' ? 'ro-RO' : 'en-US';
  const totals = (entry: SalaryEntry) => ({
    gross: entry.grossSalary + entry.mealTickets,
    taxes: entry.healthInsurance + entry.socialInsurance + entry.incomeTax,
    net: entry.netSalary,
  });
  const items = [
    { label: t.socialTotal, value: data.totalSocialInsurance, color: 'var(--pui-series-1)' },
    { label: t.healthTotal, value: data.totalHealthInsurance, color: 'var(--pui-series-2)' },
    { label: t.incomeTaxTotal, value: data.totalIncomeTax, color: 'var(--pui-series-3)' },
  ];
  const maximum = Math.max(...yearEntries.map((entry) => totals(entry).gross));
  const amounts = [
    { key: 'gross', header: t.gross, color: 'var(--pui-series-1)', footer: money(data.totalGross) },
    { key: 'taxes', header: t.taxes, color: 'var(--pui-series-3)', footer: money(data.totalTaxes) },
    { key: 'net', header: t.net, color: 'var(--pui-series-0)', footer: money(data.totalNet) },
  ] as const;
  return (
    <div className="report stack">
      <div className="heading between">
        <h1 data-testid="annual-summary-title">{t.annualSummary}</h1>
        <div className="inline-group">
          <SelectField
            label={t.selectYear}
            hideLabel
            data-testid="year-selector"
            value={selectedYear}
            onChange={setSelectedYear}
            options={availableYears.map((value) => ({ value, label: String(value) }))}
          />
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
        {selectedYear}, {t.generatedOn} {new Date().toLocaleDateString(locale)}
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
              locale={locale}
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
            <div className="stack">
              <BarChart
                stacked
                label={t.monthlyBreakdown}
                labels={yearEntries.map((entry) => t.months[entry.month].slice(0, 3))}
                locale={locale}
                height={220}
                format={money}
                tableLabel={false}
                series={[
                  { label: t.net, values: yearEntries.map((entry) => totals(entry).net) },
                  {
                    label: t.taxes,
                    color: 'var(--pui-series-3)',
                    values: yearEntries.map((entry) => totals(entry).taxes),
                  },
                ]}
              />
              <DataTable
                data-testid="monthly-breakdown-table"
                label={t.monthlyBreakdown}
                locale={locale}
                rows={yearEntries}
                getRowKey={(entry) => entry.id}
                columns={[
                  {
                    key: 'month',
                    header: t.month,
                    rowHeader: true,
                    cell: (entry) => t.months[entry.month],
                    footer: 'Total',
                  },
                  ...amounts.map(({ key, header, color, footer }) => ({
                    key,
                    header,
                    footer,
                    cell: (entry: SalaryEntry) => (
                      <>
                        {money(totals(entry)[key])}
                        <Meter
                          className="row-meter"
                          size="sm"
                          label={header}
                          value={totals(entry)[key]}
                          max={maximum}
                          valueText={money(totals(entry)[key])}
                          color={color}
                        />
                      </>
                    ),
                  })),
                  {
                    key: 'regime',
                    header: t.regime,
                    cell: (entry) => (entry.taxRegime === 'it_sector' ? t.itSectorTax : t.standardTax),
                  },
                  {
                    key: 'actions',
                    header: t.actions,
                    cell: (entry) => (
                      <Button
                        variant="ghost"
                        className="quiet error"
                        title={t.deleteEntry + ' ' + t.months[entry.month]}
                        onClick={() => handleDeleteEntry(entry.id)}
                      >
                        <Trash2 />
                      </Button>
                    ),
                  },
                ]}
              />
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
