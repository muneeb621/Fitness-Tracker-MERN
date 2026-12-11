import { useId } from 'react';
import { formatShortDate } from '../utils/date';

// Generic single-series line chart. `points` must be [{ date, value }] with
// numbers in display units already applied by the caller.
const TrendChart = ({
  points = [],
  unit = '',
  label = 'Trend',
  height = 240,
  decimals = 1,
  emptyMessage = 'Log at least two check-ins to see this trend.',
}) => {
  const id = useId().replace(/:/g, '');
  const data = points.filter((p) => p.value != null && Number.isFinite(Number(p.value)));
  if (data.length < 2) {
    return (
      <div className="flex h-[220px] items-center justify-center px-6 text-center text-sm text-muted">
        {emptyMessage}
      </div>
    );
  }

  const W = 640;
  const H = 260;
  const pad = { top: 18, right: 18, bottom: 30, left: 42 };
  const values = data.map((p) => Number(p.value));
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const spread = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.05, 1);
  const min = rawMin - spread * 0.25;
  const max = rawMax + spread * 0.25;

  const x = (i) => pad.left + (i / (data.length - 1)) * (W - pad.left - pad.right);
  const y = (v) => pad.top + ((max - v) / (max - min)) * (H - pad.top - pad.bottom);

  const coords = data.map((p, i) => ({ x: x(i), y: y(p.value), ...p }));

  let path = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const mid = (prev.x + cur.x) / 2;
    path += ` C ${mid} ${prev.y}, ${mid} ${cur.y}, ${cur.x} ${cur.y}`;
  }
  const area = `${path} L ${coords[coords.length - 1].x} ${H - pad.bottom} L ${coords[0].x} ${H - pad.bottom} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    y: pad.top + f * (H - pad.top - pad.bottom),
    value: max - f * (max - min),
  }));

  const labelEvery = Math.ceil(data.length / 5);
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      style={{ height }}
      role="img"
      aria-label={`${label} trend chart${unit ? ` in ${unit}` : ''}`}
    >
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D4A359" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#D4A359" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`line-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B8863B" />
          <stop offset="50%" stopColor="#D4A359" />
          <stop offset="100%" stopColor="#E8C489" />
        </linearGradient>
      </defs>

      {gridLines.map((g, i) => (
        <g key={i}>
          <line
            x1={pad.left}
            x2={W - pad.right}
            y1={g.y}
            y2={g.y}
            stroke="rgb(var(--chart-grid) / 0.07)"
            strokeDasharray="3 5"
          />
          <text x={pad.left - 10} y={g.y + 3} textAnchor="end" fontSize="9" fill="rgb(var(--muted))">
            {g.value.toFixed(decimals)}
          </text>
        </g>
      ))}

      <path d={area} fill={`url(#area-${id})`} />
      <path d={path} fill="none" stroke={`url(#line-${id})`} strokeWidth="2.5" strokeLinecap="round" />

      {coords.map((p, i) => (
        <g key={`${p.date}-${i}`}>
          <circle cx={p.x} cy={p.y} r={i === coords.length - 1 ? 5 : 3} fill="#D4A359" stroke="#0B0B0D" strokeWidth="2" />
          {i % labelEvery === 0 && (
            <text x={p.x} y={H - 8} textAnchor="middle" fontSize="9" fill="rgb(var(--muted))">
              {formatShortDate(p.date)}
            </text>
          )}
        </g>
      ))}

      <text x={last.x} y={last.y - 12} textAnchor="middle" fontSize="10" fontWeight="600" fill="rgb(var(--body))">
        {Number(last.value).toFixed(decimals)}{unit ? ` ${unit}` : ''}
      </text>
    </svg>
  );
};

export default TrendChart;
