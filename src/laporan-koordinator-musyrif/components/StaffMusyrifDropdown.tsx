import React, { useState, useRef, useEffect } from 'react';
import { StaffMusyrif, PeranStaff } from '../types';
import { Search, ChevronDown, Check, ShieldCheck, Plus } from 'lucide-react';

interface Props {
  staffList: StaffMusyrif[];
  selectedStaffId: string;
  onSelect: (staff: StaffMusyrif) => void;
  onAddNewStaff?: () => void;
  roleFilter?: PeranStaff[];
  placeholder?: string;
  label?: string;
  id?: string;
}

export const StaffMusyrifDropdown: React.FC<Props> = ({
  staffList,
  selectedStaffId,
  onSelect,
  onAddNewStaff,
  roleFilter,
  placeholder = 'Pilih Musyrif / Staf dari Database...',
  id = 'staff-musyrif-dropdown'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedStaff = staffList.find((s) => s.id === selectedStaffId);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const candidates = roleFilter && roleFilter.length > 0
    ? staffList.filter((s) => roleFilter.includes(s.peran))
    : staffList;

  const filtered = candidates.filter((s) => {
    const q = query.toLowerCase();
    return (
      s.nama.toLowerCase().includes(q) ||
      s.peran.toLowerCase().includes(q) ||
      (s.asramaBinaan && s.asramaBinaan.toLowerCase().includes(q))
    );
  });

  const handleOpen = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  return (
    <div className="relative w-full" ref={dropdownRef} id={id}>
      <button
        type="button"
        onClick={handleOpen}
        id={`${id}-trigger-btn`}
        className="w-full flex items-center justify-between px-3.5 py-2.5 bg-background border border-border rounded-lg text-left shadow-xs hover:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-colors"
      >
        <div className="flex items-center gap-2 truncate">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          {selectedStaff ? (
            <div className="flex items-center gap-2 truncate">
              <span className="text-foreground font-semibold truncate">
                {selectedStaff.nama}
              </span>
              {selectedStaff.asramaBinaan && (
                <span className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-500/15 border border-emerald-300/70 dark:border-emerald-500/30 px-2 py-0.5 rounded-md font-medium shrink-0">
                  {selectedStaff.asramaBinaan.toLowerCase().startsWith('asrama') 
                    ? selectedStaff.asramaBinaan 
                    : `Asrama ${selectedStaff.asramaBinaan}`}
                </span>
              )}
            </div>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div 
          id={`${id}-menu`}
          className="absolute z-50 left-0 right-0 mt-1.5 bg-card border border-border rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="p-2 border-b border-border bg-muted/50">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-2.5 text-muted-foreground pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                id={`${id}-search-input`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama musyrif atau asrama..."
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-background text-foreground border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-border p-1">
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted-foreground">
                Data Musyrif tidak ditemukan.
              </div>
            ) : (
              filtered.map((staff) => {
                const isSelected = staff.id === selectedStaffId;
                return (
                  <button
                    key={staff.id}
                    type="button"
                    id={`${id}-option-${staff.id}`}
                    onClick={() => {
                      onSelect(staff);
                      setIsOpen(false);
                      setQuery('');
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left rounded-lg text-sm transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 font-medium'
                        : 'hover:bg-muted text-foreground'
                    }`}
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-foreground text-sm truncate">
                          {staff.nama}
                        </span>
                        {staff.asramaBinaan && (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/30 px-2 py-0.5 rounded-md shrink-0">
                            {staff.asramaBinaan.toLowerCase().startsWith('asrama') 
                              ? staff.asramaBinaan 
                              : `Asrama ${staff.asramaBinaan}`}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 ml-1" />}
                  </button>
                );
              })
            )}
          </div>

          {onAddNewStaff && (
            <div className="p-1.5 border-t border-border bg-muted/50">
              <button
                type="button"
                id={`${id}-add-new-staff-btn`}
                onClick={() => {
                  setIsOpen(false);
                  onAddNewStaff();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100/60 dark:hover:bg-emerald-500/10 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Staf / Musyrif Baru
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
