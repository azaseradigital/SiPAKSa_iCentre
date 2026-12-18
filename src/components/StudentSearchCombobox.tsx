"use client"

import * as React from "react"
import { Check, ChevronsUpDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

export interface StudentOption {
  id: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
}

interface StudentSearchComboboxProps {
  /** Bisa berupa string[] (backward compat) atau StudentOption[] */
  students: string[] | StudentOption[];
  value: string;
  onChange: (nama: string) => void;
  placeholder?: string;
  emptyMessage?: string;
}

function isStudentOptionArray(arr: string[] | StudentOption[]): arr is StudentOption[] {
  return arr.length === 0 || typeof arr[0] === 'object';
}

export function StudentSearchCombobox({
  students,
  value,
  onChange,
  placeholder = "Cari nama santri...",
  emptyMessage = "Santri tidak ditemukan.",
}: StudentSearchComboboxProps) {
  const [open, setOpen] = React.useState(false)

  // Normalise input — always work with StudentOption[]
  const options: StudentOption[] = React.useMemo(() => {
    if (isStudentOptionArray(students)) return students as StudentOption[];
    return (students as string[]).map((nama, i) => ({ id: `${i}`, nama }));
  }, [students]);

  // Label yang tampil di trigger button
  const selectedLabel = React.useMemo(() => {
    const found = options.find(o => o.nama === value);
    if (!found) return null;
    return found.kelas ? `${found.nama} · ${found.kelas}` : found.nama;
  }, [options, value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          <span className="truncate">
            {selectedLabel ?? placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
        <Command
          filter={(itemValue, search) => {
            // itemValue adalah nama santri; cari juga kelas/tingkat
            const opt = options.find(o => o.nama === itemValue);
            const searchable = [opt?.nama, opt?.kelas, opt?.tingkat]
              .filter(Boolean).join(' ').toLowerCase();
            return searchable.includes(search.toLowerCase()) ? 1 : 0;
          }}
        >
          <CommandInput placeholder={placeholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((opt) => (
                <CommandItem
                  key={opt.id}
                  value={opt.nama}
                  onSelect={(currentValue) => {
                    onChange(currentValue)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4 shrink-0",
                      value === opt.nama ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium truncate">{opt.nama}</span>
                    {(opt.kelas || opt.tingkat) && (
                      <span className="text-xs text-muted-foreground">
                        {[opt.kelas, opt.tingkat].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}