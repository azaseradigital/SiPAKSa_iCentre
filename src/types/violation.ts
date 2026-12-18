export interface Violation {
  id: string;
  tanggal: Date;
  namaSantri: string;
  kelas: string;
  tingkat: string;
  jenisPelanggaran: string;
  keterangan?: string;
  pointsAdded: number;
  studentTotalPoints?: number;
  pencatatId?: string;
  pencatatNama?: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

export interface ViolationRecord {
  id: string;
  tanggal: Date;
  jenisPelanggaran: string;
  pointsAdded: number;
  keterangan?: string;
  namaSantri: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}
