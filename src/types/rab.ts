export type SourceOfFund = 'Yayasan' | 'Bos' | 'Komite' | 'Donasi' | '';
export type UnitType = 'Buah' | 'pcs/unit' | 'Pack' | 'Botol' | 'Rim' | 'Dus' | 'Set' | 'Meter' | 'Liter' | 'Kg' | '';
export type WeekNumber = 'Pekan 1' | 'Pekan 2' | 'Pekan 3' | 'Pekan 4' | 'Pekan 5' | '';
export type RABStatus = 'draft' | 'submitted' | 'approved' | 'rejected';
export type RABType = 'lembaga' | 'kegiatan';

export interface ExpenseItem {
  id: string;
  description: string;
  volume: number | '';
  unit: UnitType;
  unitPrice: number | '';
  amount: number;
  sourceOfFund: SourceOfFund;
  estimatedWeek: WeekNumber;
}

export interface WeeklyBudgetSummary {
  yayasan: number[];
  bos: number[];
  komite: number[];
  donasi: number[];
  total: number[];
}

export interface RABData {
  id: string;
  user_id: string;
  status: RABStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewComment?: string;
  rabType?: RABType;
  activityName?: string;
  institutionName: string;
  period: string;
  year: string;
  routineExpenses: ExpenseItem[];
  incidentalExpenses: ExpenseItem[];
  weeklySummary?: WeeklyBudgetSummary;
  signatureKabidUmum?: string | null;
  signatureBendaharaYayasan?: string | null;
  signatureSekretarisYayasan?: string | null;
  signatureKetuaYayasan?: string | null;
  signatureKepalaMTA?: string | null;
  created_at?: string;
  updated_at?: string;
}

export const defaultRABData: RABData = {
  id: '',
  user_id: '',
  status: 'draft',
  submittedAt: undefined,
  reviewedAt: undefined,
  reviewComment: undefined,
  rabType: 'lembaga',
  activityName: '',
  institutionName: 'SMAITA',
  period: 'September',
  year: new Date().getFullYear().toString(),
  routineExpenses: [
    { id: 'RUT-1', description: '', volume: '', unit: '', unitPrice: '', amount: 0, sourceOfFund: '', estimatedWeek: '' },
  ],
  incidentalExpenses: [
    { id: 'INC-1', description: '', volume: '', unit: 'pcs/unit', unitPrice: '', amount: 0, sourceOfFund: 'Yayasan', estimatedWeek: 'Pekan 1' },
  ],
  weeklySummary: {
    yayasan: [0, 0, 0, 0, 0],
    bos: [0, 0, 0, 0, 0],
    komite: [0, 0, 0, 0, 0],
    donasi: [0, 0, 0, 0, 0],
    total: [0, 0, 0, 0, 0],
  },
  signatureKabidUmum: null,
  signatureBendaharaYayasan: null,
  signatureSekretarisYayasan: null,
  signatureKetuaYayasan: null,
  signatureKepalaMTA: null,
};

export const sourceOfFundOptions: SourceOfFund[] = ['Yayasan', 'Bos', 'Komite', 'Donasi'];
export const unitTypeOptions: UnitType[] = ['Buah', 'pcs/unit', 'Pack', 'Botol', 'Rim', 'Dus', 'Set', 'Meter', 'Liter', 'Kg'];
export const weekNumberOptions: WeekNumber[] = ['Pekan 1', 'Pekan 2', 'Pekan 3', 'Pekan 4', 'Pekan 5'];
