import * as React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type StatTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASS: Record<StatTone, string> = {
  primary: 'bg-primary/10 text-primary',
  success:
    'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400',
  warning:
    'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400',
  danger: 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400',
  info: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400',
  neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ElementType;
  hint?: React.ReactNode;
  tone?: StatTone;
  trend?: number;
  trendLabel?: string;
  /** Warna tren: positif (hijau), negatif (rose), netral (slate). */
  trendIntent?: 'positive' | 'negative' | 'neutral';
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'primary',
  trend,
  trendLabel = 'vs periode sebelumnya',
  trendIntent = 'positive',
  loading = false,
  onClick,
  className,
}: StatCardProps) {
  const trendColor =
    trendIntent === 'negative'
      ? 'text-rose-600 dark:text-rose-400'
      : trendIntent === 'neutral'
        ? 'text-slate-500 dark:text-slate-400'
        : 'text-emerald-600 dark:text-emerald-400';

  const interactive = typeof onClick === 'function';

  return (
    <Card
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'flex items-start justify-between gap-4 rounded-xl border bg-card p-5 shadow-sm transition-colors',
        interactive &&
          'cursor-pointer hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <div className="min-w-0 space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {value}
          </div>
        )}
        {hint && !loading && (
          <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
        )}
        {trend !== undefined && !loading && (
          <div className={cn('flex items-center gap-1 text-xs font-semibold', trendColor)}>
            {trend >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {Math.abs(trend)}% {trendLabel}
            </span>
          </div>
        )}
      </div>
      {Icon && (
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
            TONE_CLASS[tone],
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
    </Card>
  );
}
