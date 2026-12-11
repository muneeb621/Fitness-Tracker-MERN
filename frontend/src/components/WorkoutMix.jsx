const PALETTE = ['#D4A359', '#E8C489', '#B8863B', '#7C8794', '#5B9BD5', '#8B6BB1'];

const prettyType = (value = '') =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Other';

const WorkoutMix = ({ data = [] }) => {
  const rows = data
    .map((item) => ({
      type: prettyType(item._id),
      count: item.count || 0,
      minutes: item.minutes || 0,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const total = rows.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center px-6 text-center text-sm text-muted">
        Log workouts to see how your training splits across types.
      </div>
    );
  }

  let offset = 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label="Workout mix by type">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="rgb(var(--surface2))" strokeWidth="16" />
        {rows.map((row, i) => {
          const fraction = row.count / total;
          const dash = fraction * circumference;
          const circle = (
            <circle
              key={row.type}
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={PALETTE[i % PALETTE.length]}
              strokeWidth="16"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 70 70)"
            />
          );
          offset += dash;
          return circle;
        })}
        <text x="70" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="rgb(var(--body))">
          {total}
        </text>
        <text x="70" y="82" textAnchor="middle" fontSize="9" fill="rgb(var(--muted))">
          SESSIONS
        </text>
      </svg>

      <div className="w-full space-y-2">
        {rows.map((row, i) => (
          <div key={row.type} className="flex items-center gap-2 text-[11px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
            <span className="flex-1 truncate text-muted">{row.type}</span>
            <span className="font-medium text-body">{row.count}</span>
            <span className="w-10 text-right text-muted">{Math.round((row.count / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WorkoutMix;
