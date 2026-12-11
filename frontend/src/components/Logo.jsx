const Logo = ({ size = 34, showText = true, className = '', textClass = '' }) => (
  <span className={`inline-flex items-center gap-2.5 ${className}`}>
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ft-logo-gold" x1="8" y1="12" x2="56" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E8C489" />
          <stop offset="0.55" stopColor="#D4A359" />
          <stop offset="1" stopColor="#B8863B" />
        </linearGradient>
      </defs>
      {/* Dumbbell */}
      <g fill="url(#ft-logo-gold)">
        <rect x="5.5" y="19" width="6.5" height="26" rx="3" />
        <rect x="13" y="24" width="5" height="16" rx="2.5" />
        <rect x="52" y="19" width="6.5" height="26" rx="3" />
        <rect x="46" y="24" width="5" height="16" rx="2.5" />
        <rect x="16" y="30" width="32" height="4" rx="2" />
      </g>
      {/* Heartbeat pulse */}
      <path
        d="M14 32h8l3.5-8 5.5 16 4.5-9 2 1H50"
        stroke="#0B0B0D"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 32h8l3.5-8 5.5 16 4.5-9 2 1H50"
        stroke="url(#ft-logo-gold)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    {showText && (
      <span className={`font-display text-xl font-bold italic uppercase tracking-[0.08em] text-body ${textClass}`}>
        FIT<span className="gold-text">TRACK</span>
      </span>
    )}
  </span>
);

export default Logo;
