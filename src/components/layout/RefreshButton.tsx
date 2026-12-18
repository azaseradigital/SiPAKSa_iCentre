import * as React from 'react';
import { RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { hardRefresh } from '@/utils/refreshHelper';

export interface RefreshButtonProps {
  className?: string;
  label?: string;
}

export function RefreshButton({ className, label = 'Refresh' }: RefreshButtonProps) {
  const [refreshing, setRefreshing] = React.useState(false);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    timerRef.current = window.setTimeout(() => {
      void hardRefresh();
    }, 300);
  };

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={refreshing}
      aria-busy={refreshing}
      title="Muat ulang aplikasi untuk mengambil data terbaru"
      className={cn(
        'inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full bg-blue-50 px-2 text-[11px] font-semibold text-blue-600 transition-colors hover:bg-blue-100 active:bg-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 disabled:cursor-wait disabled:opacity-80 sm:gap-1.5 sm:px-2.5 sm:text-xs dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25 dark:active:bg-blue-500/35',
        className,
      )}
    >
      <RotateCw
        className={cn('h-3.5 w-3.5 shrink-0', refreshing && 'animate-spin')}
        aria-hidden="true"
      />
      <span className="whitespace-nowrap">{refreshing ? 'Memuat...' : label}</span>
    </button>
  );
}
