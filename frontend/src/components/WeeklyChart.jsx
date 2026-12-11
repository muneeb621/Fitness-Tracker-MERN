const WeeklyChart = ({ data = [], goal = 60, metric = 'minutes' }) => {
  const isWorkouts = metric === 'workouts';
  const values = data.map((d) => (isWorkouts ? d.workouts || 0 : d.minutes || 0));
  const max = Math.max(isWorkouts ? 1 : goal, ...values, isWorkouts ? 1 : 30);
  const total = values.reduce((s, v) => s + v, 0);
  const unitLabel = isWorkouts ? 'session' : 'min';

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
          {isWorkouts ? 'Workout frequency' : 'Training volume'}
        </p>
        <p className="text-xs text-muted">
          <span className="font-semibold text-gold">{total}</span> {unitLabel}
          {isWorkouts && total !== 1 ? 's' : ''} this week
        </p>
      </div>
      <div className="mt-5 flex h-40 items-end gap-2 sm:gap-3">
        {data.map((d) => {
          const value = isWorkouts ? d.workouts || 0 : d.minutes || 0;
          const height = value ? Math.max((value / max) * 100, 8) : 3;
          const isToday = d.date === new Date().toISOString().slice(0, 10);
          return (
            <div key={d.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
              <div className="relative flex w-full flex-1 items-end justify-center">
                <div
                  className={`relative w-full max-w-[34px] rounded-t-md transition-all duration-500 ${
                    isToday
                      ? 'bg-gradient-to-t from-gold-dark via-gold to-gold-light shadow-gold'
                      : 'bg-gradient-to-t from-gold-dark/40 to-gold/60 group-hover:from-gold-dark/70 group-hover:to-gold'
                  }`}
                  style={{ height: `${height}%` }}
                >
                  <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-line/20 bg-surface px-1.5 py-0.5 text-[10px] font-medium text-body opacity-0 shadow transition group-hover:opacity-100">
                    {value} {isWorkouts ? (value === 1 ? 'session' : 'sessions') : 'min'}
                  </span>
                </div>
              </div>
              <span className={`text-[10px] uppercase tracking-wider ${isToday ? 'font-semibold text-gold' : 'text-muted'}`}>
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WeeklyChart;
