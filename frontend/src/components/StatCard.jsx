const StatCard = ({ icon: Icon, label, value, suffix, hint, accent = false }) => (
  <div className={`glass card-pad relative overflow-hidden ${accent ? 'corner-accent' : ''}`}>
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">{label}</p>
        <p className="stat-value mt-3">
          {value}
          {suffix && <span className="ml-1.5 font-sans text-xs font-medium uppercase tracking-wide text-muted">{suffix}</span>}
        </p>
        {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      </div>
      {Icon && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line/25 bg-gold/10 text-gold">
          <Icon size={20} strokeWidth={1.75} />
        </span>
      )}
    </div>
  </div>
);

export default StatCard;
