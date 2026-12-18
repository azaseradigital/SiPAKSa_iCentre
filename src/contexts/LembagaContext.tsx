import React, { createContext, useContext, useState, useEffect, ReactNode, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { formatInstitution } from '@/lib/utils';

export type LembagaType = 'ALL' | 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';

export interface LembagaInfo {
  id: LembagaType;
  shortName: string;
  fullName: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  badgeBg: string;
}

export const LEMBAGA_LIST: Record<LembagaType, LembagaInfo> = {
  ALL: {
    id: 'ALL',
    shortName: 'Semua Lembaga',
    fullName: 'Pondok Pesantren Islamic Centre At-Tauhid',
    color: 'emerald',
    bgColor: 'bg-emerald-500',
    borderColor: 'border-emerald-500',
    textColor: 'text-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  MTA: {
    id: 'MTA',
    shortName: 'MTA',
    fullName: "Manzhumah Takhoshush Al-Qur'an At-Tauhid",
    color: 'teal',
    bgColor: 'bg-teal-600',
    borderColor: 'border-teal-500',
    textColor: 'text-teal-600',
    badgeBg: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  SDITA: {
    id: 'SDITA',
    shortName: 'SDITA',
    fullName: "SD Islam Tahfizh Al-Qur'an At-Tauhid",
    color: 'amber',
    bgColor: 'bg-amber-500',
    borderColor: 'border-amber-500',
    textColor: 'text-amber-600',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  SMPITA: {
    id: 'SMPITA',
    shortName: 'SMPITA',
    fullName: "SMP Islam Tahfizh Al-Qur'an At-Tauhid",
    color: 'blue',
    bgColor: 'bg-blue-600',
    borderColor: 'border-blue-500',
    textColor: 'text-blue-600',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  SMAITA: {
    id: 'SMAITA',
    shortName: 'SMAITA',
    fullName: "SMA Islam Tahfizh Al-Qur'an At-Tauhid",
    color: 'indigo',
    bgColor: 'bg-indigo-600',
    borderColor: 'border-indigo-500',
    textColor: 'text-indigo-600',
    badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
};

interface LembagaContextType {
  activeLembaga: LembagaType;
  setActiveLembaga: (lembaga: LembagaType) => void;
  userAssignedLembaga: LembagaType | null;
  canSwitchLembaga: boolean;
  activeLembagaInfo: LembagaInfo;
  isFiltered: boolean;
  filterByActiveLembaga: <T extends { tingkat?: string | null; lembaga?: string | null }>(items: T[]) => T[];
}

const LembagaContext = createContext<LembagaContextType | undefined>(undefined);

export const useLembaga = () => {
  const context = useContext(LembagaContext);
  if (!context) {
    throw new Error('useLembaga must be used within a LembagaProvider');
  }
  return context;
};

interface LembagaProviderProps {
  children: ReactNode;
}

export const LembagaProvider: React.FC<LembagaProviderProps> = ({ children }) => {
  const { currentUser, role, roles, position, positions, assignedLembaga, institution } = useAuth();

  // Normalize user assigned lembaga
  const userAssignedLembaga = useMemo<LembagaType | null>(() => {
    const raw = assignedLembaga || institution || '';
    const formatted = formatInstitution(raw);
    if (formatted === 'MTA' || formatted === 'SDITA' || formatted === 'SMPITA' || formatted === 'SMAITA') {
      return formatted as LembagaType;
    }
    return null;
  }, [assignedLembaga, institution]);

  // Allow all asatidzah and staff to switch lembaga freely (flexible multi-teaching mode)
  const canSwitchLembaga = useMemo(() => {
    if (!currentUser) return false;
    if (role === 'ortu') return false;
    return true;
  }, [currentUser, role]);

  // Default active lembaga:
  // Read from localStorage (remembered or active) or default to userAssignedLembaga || 'ALL'.
  const [activeLembaga, setActiveLembagaState] = useState<LembagaType>(() => {
    const remembered = localStorage.getItem('ict_remember_lembaga') as LembagaType;
    if (remembered && (remembered === 'ALL' || remembered === 'MTA' || remembered === 'SDITA' || remembered === 'SMPITA' || remembered === 'SMAITA')) {
      return remembered;
    }
    const saved = localStorage.getItem('ict_active_lembaga') as LembagaType;
    if (saved && (saved === 'ALL' || saved === 'MTA' || saved === 'SDITA' || saved === 'SMPITA' || saved === 'SMAITA')) {
      return saved;
    }
    return userAssignedLembaga || 'ALL';
  });

  // Sync state on first load if user has assigned lembaga and no stored preference
  useEffect(() => {
    if (userAssignedLembaga && activeLembaga === 'ALL' && !localStorage.getItem('ict_active_lembaga') && !localStorage.getItem('ict_remember_lembaga')) {
      setActiveLembagaState(userAssignedLembaga);
    }
  }, [userAssignedLembaga]);

  const setActiveLembaga = (lembaga: LembagaType) => {
    setActiveLembagaState(lembaga);
    localStorage.setItem('ict_active_lembaga', lembaga);
  };

  const activeLembagaInfo = useMemo(() => {
    return LEMBAGA_LIST[activeLembaga] || LEMBAGA_LIST.ALL;
  }, [activeLembaga]);

  const isFiltered = activeLembaga !== 'ALL';

  // Helper filter function for items with tingkat / lembaga
  const filterByActiveLembaga = useMemo(() => {
    return <T extends { tingkat?: string | null; lembaga?: string | null }>(items: T[]): T[] => {
      if (!items || items.length === 0) return [];
      if (activeLembaga === 'ALL') return items;
      return items.filter(item => {
        const raw = item.tingkat || item.lembaga || '';
        const formatted = formatInstitution(raw);
        return formatted === activeLembaga;
      });
    };
  }, [activeLembaga]);

  return (
    <LembagaContext.Provider
      value={{
        activeLembaga,
        setActiveLembaga,
        userAssignedLembaga,
        canSwitchLembaga,
        activeLembagaInfo,
        isFiltered,
        filterByActiveLembaga,
      }}
    >
      {children}
    </LembagaContext.Provider>
  );
};
