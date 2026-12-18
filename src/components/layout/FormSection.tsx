import * as React from 'react';
import { SectionCard } from './SectionCard';
import { cn } from '@/lib/utils';

export interface FormSectionProps {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ElementType;
  actions?: React.ReactNode;
  columns?: 1 | 2 | 3;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

const COLUMNS_CLASS: Record<1 | 2 | 3, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 md:grid-cols-2',
  3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
};

export function FormSection({
  title,
  description,
  icon,
  actions,
  columns = 2,
  children,
  className,
  contentClassName,
}: FormSectionProps) {
  return (
    <SectionCard
      title={title}
      description={description}
      icon={icon}
      actions={actions}
      className={className}
      contentClassName={cn('grid gap-4', COLUMNS_CLASS[columns], contentClassName)}
    >
      {children}
    </SectionCard>
  );
}
