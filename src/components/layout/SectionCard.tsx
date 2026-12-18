import * as React from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface SectionCardProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ElementType;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
}

export function SectionCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  headerClassName,
  contentClassName,
}: SectionCardProps) {
  const hasHeader = Boolean(title || description || actions);
  return (
    <Card className={cn('rounded-xl border bg-card shadow-sm', className)}>
      {hasHeader && (
        <CardHeader
          className={cn(
            'flex flex-col gap-3 p-5 pb-3 sm:flex-row sm:items-start sm:justify-between md:p-6 md:pb-3',
            headerClassName,
          )}
        >
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 space-y-1">
              {title && (
                <CardTitle className="text-base font-semibold leading-tight tracking-tight text-slate-900 dark:text-slate-50">
                  {title}
                </CardTitle>
              )}
              {description && (
                <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                  {description}
                </CardDescription>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </CardHeader>
      )}
      <CardContent
        className={cn(hasHeader ? 'p-5 pt-0 md:p-6 md:pt-0' : 'p-5 md:p-6', contentClassName)}
      >
        {children}
      </CardContent>
    </Card>
  );
}
