import React, { useState, useRef, useEffect } from 'react';
import { Santri } from '../types';
import { Search, ChevronDown, Check, UserCheck, Plus } from 'lucide-react';

interface Props {
  santriList: Santri[];
  selectedSantriId: string;
  onSelect: (santri: Santri) => void;
  onAddNewSantri?: () => void;
  placeholder?: string;
  id?: string;
}

export const SearchableSantriDropdown: React.FC<Props> = ({
  santriList,
  selectedSantriId,
  onSelect,
  onAddNewSantri,
  placeholder = 'Pilih Santri dari Database...',
  id = 'santri-dropdown'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedSantri = santriList.find((s) => s.id === selectedSantriId);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = santriList.filter((s) => {
    const q = query.toLowerCase();
    return (
      (s.nama || '').toLowerCase().includes(q) ||
      (s.kelas || '').toLowerCase().includes(q) ||
      (s.asrama || '').toLowerCase().includes(q) ||
      (s.nis || '').toLowerCase().includes(q)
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
          <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          {selectedSantri ? (
            <span className="text-foreground font-medium truncate">
              {selectedSantri.nama}{' '}
              <span className="text-xs text-muted-foreground font-normal">
                ({selectedSantri.kelas} • {selectedSantri.asrama})
              </span>
            </span>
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
                placeholder="Cari nama santri, NIS, kelas..."
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-background text-foreground border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-border p-1">
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-sm text-muted-foreground">
                Santri tidak ditemukan.
              </div>
            ) : (
              filtered.map((santri) => {
                const isSelected = santri.id === selectedSantriId;
                return (
                  <button
                    key={santri.id}
                    type="button"
                    id={`${id}-option-${santri.id}`}
                    onClick={() => {
                      onSelect(santri);
                      setIsOpen(false);
                      setQuery('');
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left rounded-lg text-sm transition-colors ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 font-medium'
                        : 'hover:bg-muted text-foreground'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{santri.nama}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded-sm bg-muted text-muted-foreground font-mono">
                          {santri.nis}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                        <span>{santri.kelas}</span>
                        <span>•</span>
                        <span>{santri.asrama || 'Asrama'}{santri.kamar ? ` (${santri.kamar})` : ''}</span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {onAddNewSantri && (
            <div className="p-1.5 border-t border-border bg-muted/50">
              <button
                type="button"
                id={`${id}-add-new-santri-btn`}
                onClick={() => {
                  setIsOpen(false);
                  onAddNewSantri();
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100/60 dark:hover:bg-emerald-500/10 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Santri Baru ke Database
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
