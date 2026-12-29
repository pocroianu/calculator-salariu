import { Card, CardTitle } from '@pocroianu/blood-ui/preact';
import type { Translations, Language } from '../i18n/translations';

interface Props {
  t: Translations[Language];
  rate: number;
  average: number;
  format: (n: number) => string;
  annual?: boolean;
}
export default function TaxRateGauge({ t, rate, average, format, annual }: Props) {
  const delta = rate - average;
  return (
    <Card className="gauge" data-testid={annual ? 'annual-effective-tax-gauge' : 'effective-tax-rate-gauge'}>
      <div className="between">
        <CardTitle>{t.effectiveTaxRateGauge}</CardTitle>
        <b data-testid="effective-tax-rate-value">{format(rate)}%</b>
      </div>
      <div className="track">
        <div style={{ width: rate * 2 + '%' }} />
        <i style={{ left: average * 2 + '%' }} />
      </div>
      <div className="between">
        <small>0%</small>
        <small data-testid="romanian-avg-rate">
          {t.romanianAverage} {format(average)}%
        </small>
        <small>50%</small>
      </div>
      <p data-testid="tax-comparison-message">
        {Math.abs(delta) <= 0.5
          ? t.atAverage
          : (delta > 0 ? t.aboveAverage : t.belowAverage) + ' ' + format(Math.abs(delta)) + ' pp'}
      </p>
    </Card>
  );
}
