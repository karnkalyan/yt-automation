import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export function SplitText({
  text = '',
  className = '',
  highlightLast = false,
  accentClass = 'text-indigo-500',
}) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  return (
    <span className={cn('inline-flex flex-wrap gap-x-1.5', className)}>
      {words.map((w, idx) => (
        <span
          key={`${w}-${idx}`}
          className={cn(
            'inline-block',
            highlightLast && idx === words.length - 1 ? accentClass : ''
          )}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

export function BlurText({ text = '', className = '' }) {
  return <span className={cn('inline-block', className)}>{text}</span>;
}

export function CountUpNumber({
  value = 0,
  duration = 450,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}) {
  const target = Number(value || 0);
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const from = 0;
    const step = (now) => {
      const p = Math.min(1, (now - start) / Math.max(150, duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (target - from) * eased);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-US');

  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function SpotlightCard({
  children,
  className = '',
  accentColor = '#6366f1',
  delay = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay, ease: 'easeOut' }}
      className={cn(
        'relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 shadow-xs transition-all hover:border-zinc-700',
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: accentColor }}
      />
      {children}
    </motion.div>
  );
}

export function AuroraHeader({
  title,
  subtitle,
  badge,
  actions,
  accentTo = '#4f46e5',
  className = '',
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900 px-5 py-4 shadow-xs',
        className
      )}
    >
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-1"
        style={{ backgroundColor: accentTo }}
      />
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pl-1.5">
        <div className="space-y-1 min-w-0">
          {badge && <div className="mb-1">{badge}</div>}
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-100">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs text-zinc-400 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}
