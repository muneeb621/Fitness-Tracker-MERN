import { useId } from 'react';
import { clamp } from '../utils/date';

const ProgressRing = ({ value = 0, size = 160, stroke = 11, label, sublabel, children }) => {
  const id = useId().replace(/:/g, '');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = clamp(value, 0, 100);
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8C489" />
            <stop offset="55%" stopColor="#D4A359" />
            <stop offset="100%" stopColor="#B8863B" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgb(var(--line) / 0.15)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#ring-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children || (
          <>
            <span className="font-display text-2xl font-semibold leading-none text-body">{label ?? `${Math.round(progress)}%`}</span>
            {sublabel && <span className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted">{sublabel}</span>}
          </>
        )}
      </div>
    </div>
  );
};

export default ProgressRing;
