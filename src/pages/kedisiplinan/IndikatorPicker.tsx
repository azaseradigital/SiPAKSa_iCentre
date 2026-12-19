import * as React from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { IndikatorRingkas } from './constants';

interface IndikatorPickerProps {
  indikator: IndikatorRingkas[];
  value: string;
  onChange: (kode: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Pemilih indikator Kurikulum Adab (155 indikator, 50 adab).
 * Menampilkan kode, judul adab, dan teks indikator agar pengamat memilih
 * perilaku sasaran yang tepat.
 */
export function IndikatorPicker({
  indikator,
  value,
  onChange,
  disabled = false,
  placeholder = 'Cari indikator adab…',
}: IndikatorPickerProps) {
  const [open, setOpen] = React.useState(false);

  const terpilih = React.useMemo(
    () => indikator.find(i => i.kode === value) || null,
    [indikator, value],
  );

  const kelompok = React.useMemo(() => {
    const map = new Map<string, IndikatorRingkas[]>();
    for (const item of indikator) {
      const key = item.rumpunLabel || 'Lainnya';
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [indikator]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-auto min-h-10 w-full justify-between px-3 py-2 text-left font-normal"
        >
          <span className={cn('min-w-0 flex-1 truncate', !terpilih && 'text-muted-foreground')}>
            {terpilih ? (
              <>
                <span className="font-mono text-xs font-semibold">{terpilih.kode}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                {terpilih.indikator}
              </>
            ) : (
              placeholder
            )}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[280px] p-0" align="start">
        <Command
          filter={(itemValue, search) => {
            const item = indikator.find(i => i.kode === itemValue);
            if (!item) return 0;
            const hay = `${item.kode} ${item.adabKode} ${item.adabJudul} ${item.indikator}`.toLowerCase();
            return hay.includes(search.toLowerCase()) ? 1 : 0;
          }}
        >
          <CommandInput placeholder={placeholder} />
          <CommandList className="max-h-[320px]">
            <CommandEmpty>Indikator tidak ditemukan.</CommandEmpty>
            {kelompok.map(([label, items]) => (
              <CommandGroup key={label} heading={label}>
                {items.map(item => (
                  <CommandItem
                    key={item.kode}
                    value={item.kode}
                    onSelect={() => {
                      onChange(item.kode);
                      setOpen(false);
                    }}
                    className="items-start"
                  >
                    <Check
                      className={cn(
                        'mr-2 mt-0.5 h-4 w-4 shrink-0',
                        value === item.kode ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <span className="font-mono">{item.kode}</span>
                        <span className="mx-1 text-muted-foreground">·</span>
                        {item.adabJudul}
                      </p>
                      <p className="text-sm leading-snug">{item.indikator}</p>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
