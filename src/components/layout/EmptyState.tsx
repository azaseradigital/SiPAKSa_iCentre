import * as React from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ElementType;
  action?: React.ReactNode;
  variant?: 'default' | 'inline';
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  action,
  variant = 'default',
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        variant === 'default'
          ? 'rounded-xl border border-dashed border-slate-200 px-6 py-10 dark:border-slate-800'
          : 'px-4 py-8',
        className,
      )}
    >
      {Icon && (
        <Icon
          className="mb-3 h-7 w-7 text-slate-500 dark:text-slate-400"
          aria-hidden="true"
        />
      )}
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
