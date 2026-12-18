import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Users, Check, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';

export interface StaffItem {
  id?: string;
  name: string;
  email: string;
  position?: string;
}

interface StaffSearchDropdownProps {
  staffList: StaffItem[];
  loading?: boolean;
  value: string; // Nama guru yang sedang aktif
  selectedEmail?: string;
  onSelect: (staff: StaffItem) => void;
  onChangeText: (text: string) => void;
  onClear: () => void;
}

const avatarColors = [
  '#7c3aed', '#2563eb', '#059669', '#d97706', '#dc2626',
  '#0891b2', '#4f46e5', '#c026d3', '#ea580c', '#65a30d'
];

function getAvatarColor(name: string) {
  if (!name) return avatarColors[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

function getInitials(name: string) {
  if (!name) return 'GU';
  return name.split(/\s+/).map(n => n[0]).join('').substring(0, 2).toUpperCase();
}

function getRoleBadgeClass(role?: string) {
  if (!role) return 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border-purple-200';
  const r = role.toLowerCase();
  if (r.includes('musr') || r.includes('musy')) return 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200';
  if (r.includes('wali')) return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-amber-200';
  if (r.includes('admin') || r.includes('kepala') || r.includes('tu')) return 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300 border-pink-200';
  if (r.includes('tahfizh') || r.includes('tahfidz')) return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200';
  return 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border-purple-200';
}

function highlightText(text: string, query: string) {
  if (!query.trim()) return text;
  const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark key={i} className="bg-yellow-200 dark:bg-yellow-800 dark:text-yellow-100 px-0.5 rounded font-bold text-foreground">
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
}

export const StaffSearchDropdown: React.FC<StaffSearchDropdownProps> = ({
  staffList,
  loading = false,
  value,
  selectedEmail,
  onSelect,
  onChangeText,
  onClear,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [isSelectedConfirmed, setIsSelectedConfirmed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Extract unique roles for Filter Chips
  const filterOptions = useMemo(() => {
    const rolesSet = new Set<string>();
    staffList.forEach(s => {
      if (s.position?.trim()) rolesSet.add(s.position.trim());
    });
    return ['all', ...Array.from(rolesSet).slice(0, 5)];
  }, [staffList]);

  // Filter staff data
  const filteredData = useMemo(() => {
    const query = (value || '').toLowerCase().trim();
    return staffList.filter(s => {
      const matchRole = currentFilter === 'all' || s.position === currentFilter;
      const matchQuery =
        !query ||
        s.name.toLowerCase().includes(query) ||
        s.email.toLowerCase().includes(query);
      return matchRole && matchQuery;
    });
  }, [staffList, value, currentFilter]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.min(prev + 1, filteredData.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && filteredData[highlightedIndex]) {
        handleSelectStaff(filteredData[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelectStaff = (staff: StaffItem) => {
    onSelect(staff);
    setIsSelectedConfirmed(true);
    setIsOpen(false);
  };

  const handleClearSelection = () => {
    setIsSelectedConfirmed(false);
    setIsOpen(false);
    onClear();
  };

  const selectedStaffObj = useMemo(() => {
    if (!value) return null;
    return staffList.find(s => s.name === value || (selectedEmail && s.email === selectedEmail));
  }, [staffList, value, selectedEmail]);

  return (
    <div className="w-full relative space-y-1" ref={containerRef}>
      {/* Label */}
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
          Nama Lengkap Guru <span className="text-red-500 font-bold">*</span>
        </label>
        <span className="text-[10px] font-medium color-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-300 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800">
          Ketik nama untuk mencari dari {staffList.length} staff
        </span>
      </div>

      {/* Input Field Wrapper & Popover Trigger */}
      <Popover
        open={Boolean(isOpen && value && value.trim().length > 0)}
        onOpenChange={(openState) => {
          if (value && value.trim().length > 0) {
            setIsOpen(openState);
          } else {
            setIsOpen(false);
          }
        }}
      >
        <PopoverTrigger asChild>
          <div className="relative w-full">
            <Input
              type="text"
              value={value}
              onChange={e => {
                const val = e.target.value;
                onChangeText(val);
                setIsSelectedConfirmed(false);
                if (val.trim().length > 0) {
                  setIsOpen(true);
                } else {
                  setIsOpen(false);
                }
              }}
              onFocus={e => {
                e.target.setAttribute('autocomplete', 'new-password');
              }}
              onKeyDown={handleKeyDown}
              onContextMenu={e => {
                if ((e.target as HTMLElement).tagName === 'INPUT') {
                  // Allow default copy/paste context menu without autofill popup
                }
              }}
              placeholder="Cari nama guru atau NIP / ketik nama baru..."
              autoComplete="new-password"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              className="w-full pr-9 pl-3.5 h-10 text-sm rounded-lg border border-input focus:border-purple-600 focus:ring-1 focus:ring-purple-500/30 focus:outline-none transition-colors bg-background"
            />

            {value ? (
              <button
                type="button"
                onClick={handleClearSelection}
                title="Hapus"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-muted hover:bg-muted-foreground/20 text-muted-foreground hover:text-foreground flex items-center justify-center text-xs transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            ) : (
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-600 dark:text-purple-400 pointer-events-none" />
            )}
          </div>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          sideOffset={4}
          onOpenAutoFocus={e => e.preventDefault()}
          onCloseAutoFocus={e => e.preventDefault()}
          className="w-[var(--radix-popover-trigger-width)] max-h-[290px] z-[250] p-0 border border-purple-200 dark:border-purple-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden bg-popover text-popover-foreground"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/50 dark:to-indigo-950/50 border-b border-purple-100 dark:border-purple-900/60 flex-shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                Pilih Staff ({filteredData.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[11px] font-semibold text-purple-600 hover:text-purple-800 dark:text-purple-300 px-1.5 py-0.5 rounded hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors"
            >
              Tutup ✕
            </button>
          </div>

          {/* Filter Chips */}
          <div className="flex gap-1.5 px-3 py-2 border-b border-border/50 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] flex-shrink-0 bg-background/50">
            {filterOptions.map(role => (
              <button
                key={role}
                type="button"
                onClick={() => setCurrentFilter(role)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all whitespace-nowrap ${
                  currentFilter === role
                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                    : 'bg-background text-muted-foreground border-border hover:border-purple-300 hover:text-purple-600'
                }`}
              >
                {role === 'all' ? 'Semua' : role}
              </button>
            ))}
          </div>

          {/* Results List */}
          <div className="overflow-y-auto flex-1 p-1.5 space-y-1" ref={listRef}>
            {loading ? (
              <div className="py-6 text-center text-xs text-purple-600 dark:text-purple-400 font-medium flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                Mencari staff...
              </div>
            ) : filteredData.length === 0 ? (
              <div className="py-6 px-4 text-center space-y-1">
                <div className="text-2xl">🔍</div>
                <div className="text-xs font-semibold text-foreground">Tidak ada staff ditemukan</div>
                <div className="text-[11px] text-muted-foreground">
                  Nama &quot;<span className="font-semibold text-foreground">{value}</span>&quot; akan disimpan sebagai nama guru baru (custom).
                </div>
              </div>
            ) : (
              filteredData.map((staff, index) => {
                const isSelected = selectedStaffObj?.email === staff.email || value === staff.name;
                const isHighlighted = highlightedIndex === index;

                return (
                  <div
                    key={staff.id || staff.email}
                    onClick={() => handleSelectStaff(staff)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-purple-100/80 dark:bg-purple-950/80 border-purple-500'
                        : isHighlighted
                        ? 'bg-purple-50/70 dark:bg-purple-950/40 border-purple-300 dark:border-purple-800'
                        : 'bg-background hover:bg-purple-50/40 dark:hover:bg-purple-950/20 border-transparent'
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-xs flex-shrink-0 shadow-sm"
                      style={{ backgroundColor: getAvatarColor(staff.name) }}
                    >
                      {getInitials(staff.name)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-foreground truncate">
                        {highlightText(staff.name, value)}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {highlightText(staff.email, value)}
                      </div>
                    </div>

                    {/* Role Badge */}
                    {staff.position && (
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 border ${getRoleBadgeClass(staff.position)}`}>
                        {staff.position}
                      </Badge>
                    )}

                    {isSelected && <Check className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Shortcuts */}
          <div className="px-3 py-1.5 border-t border-border/50 text-[10px] text-muted-foreground flex items-center justify-between flex-shrink-0 bg-muted/30">
            <span>
              <kbd className="bg-muted border border-border rounded px-1 text-[9px]">↑↓</kbd> Navigasi &nbsp;
              <kbd className="bg-muted border border-border rounded px-1 text-[9px]">Enter</kbd> Pilih &nbsp;
              <kbd className="bg-muted border border-border rounded px-1 text-[9px]">Esc</kbd> Tutup
            </span>
            <span className="font-semibold">{filteredData.length} staff</span>
          </div>
        </PopoverContent>
      </Popover>

      {/* Selected Display Card */}
      {selectedStaffObj && (
        <div className="flex items-center gap-2.5 p-2 bg-purple-50/80 dark:bg-purple-950/40 border border-purple-500/60 rounded-xl mt-1.5 animate-in fade-in slide-in-from-top-1">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-xs flex-shrink-0 shadow-sm"
            style={{ backgroundColor: getAvatarColor(selectedStaffObj.name) }}
          >
            {getInitials(selectedStaffObj.name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-foreground truncate">{selectedStaffObj.name}</div>
            <div className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold truncate">
              {selectedStaffObj.position || 'Staff'} • {selectedStaffObj.email}
            </div>
          </div>
          <Badge className="bg-purple-600 text-white text-[10px] px-1.5 py-0.5">Terhubung</Badge>
          <button
            type="button"
            onClick={handleClearSelection}
            title="Hapus pilihan"
            className="text-muted-foreground hover:text-red-500 p-1 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
