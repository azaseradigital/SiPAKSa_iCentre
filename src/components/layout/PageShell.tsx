import * as React from 'react';
import { cn } from '@/lib/utils';

export type PageWidth = 'reading' | 'form' | 'default' | 'wide' | 'full';

const WIDTH_CLASS: Record<PageWidth, string> = {
  reading: 'max-w-3xl',
  form: 'max-w-5xl',
  default: 'max-w-7xl',
  wide: 'max-w-[1440px]',
  full: 'max-w-full',
};

export interface PageShellProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Lebar maksimum konten. Default `default` (1280 px). */
  width?: PageWidth;
  /**
   * Tambahkan padding sendiri. Pakai hanya untuk halaman fullscreen yang tidak
   * berada di dalam SidebarLayout/ParentLayout. Default false karena layout
   * sudah memberi padding pada <main>.
   */
  padded?: boolean;
}

export const PageShell = React.forwardRef<HTMLDivElement, PageShellProps>(
  ({ width = 'default', padded = false, className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'mx-auto flex w-full min-w-0 flex-col gap-6',
        padded && 'p-4 md:p-6',
        WIDTH_CLASS[width],
        className,
      )}
      {...props}
    />
  ),
);
PageShell.displayName = 'PageShell';
