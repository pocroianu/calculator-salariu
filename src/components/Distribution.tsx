import { useState } from 'react';

interface Props {
  items: { label: string; value: number; color: string }[];
  money: (n: number) => string;
  format: (n: number) => string;
  totalLabel: string;
}

export default function Distribution({ items, money, format, totalLabel }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const share = (n: number) => (100 * n) / (total || 1);
  const selected = active === null ? null : items[active];
  return (
    <div className="distribution" onMouseLeave={() => setActive(null)}>
      <div className="ring-chart">
        <svg viewBox="0 0 220 220" aria-hidden="true">
          {items.map(({ value, color, label }, i) => {
            const start = share(items.slice(0, i).reduce((sum, item) => sum + item.value, 0));
            const gap = Math.min(0.52, share(value) / 3);
            return (
              <circle
                key={label}
                cx="110"
                cy="110"
                r="92"
                fill="none"
                stroke={color}
                pathLength="100"
                strokeDasharray={`${share(value) - gap} 100`}
                strokeDashoffset={-start - gap / 2}
                transform="rotate(-90 110 110)"
                strokeWidth={active === i ? 31 : 24}
                opacity={active === null || active === i ? 1 : 0.6}
                onMouseEnter={() => setActive(i)}
                onClick={() => setActive(i)}
              />
            );
          })}
        </svg>
        <div className="center">
          <small>{selected?.label ?? totalLabel}</small>
          <strong>{selected ? format(share(selected.value)) + '%' : money(total)}</strong>
          {selected && <small>{money(selected.value)}</small>}
        </div>
      </div>
      <div className="legend">
        {items.map(({ label, value, color }, i) => (
          <button
            key={label}
            className={active === i ? 'highlight' : ''}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onMouseEnter={() => setActive(i)}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setActive(null);
            }}
          >
            <i style={{ background: color }} />
            {label}
            <b>{money(value)}</b>
            <span className="sr-only">{format(share(value))}%</span>
          </button>
        ))}
      </div>
    </div>
  );
}
