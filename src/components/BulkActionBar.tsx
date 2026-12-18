import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Trash2, FileDown, Archive, X } from 'lucide-react';
import { CriticalActionDialog } from '@/components/ui/critical-action-dialog';

interface BulkActionBarProps {
  selectedIds: Set<string>;
  selectedItems?: any[];
  onClearSelection: () => void;
  onBulkDelete?: (ids: string[]) => Promise<void>;
  onBulkExport?: (ids: string[]) => Promise<void>;
  onBulkArchive?: (ids: string[]) => Promise<void>;
  itemType?: string; // e.g., "pelanggaran", "santri", "absensi"
  requireBackup?: boolean;
  onBackupRequest?: () => Promise<boolean>;
}

export const BulkActionBar: React.FC<BulkActionBarProps> = ({
  selectedIds,
  selectedItems = [],
  onClearSelection,
  onBulkDelete,
  onBulkExport,
  onBulkArchive,
  itemType = 'item',
  requireBackup = false,
  onBackupRequest,
}) => {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const selectedCount = selectedIds.size;

  if (selectedCount === 0) {
    return null;
  }

  const handleBulkDelete = async () => {
    if (!onBulkDelete) return;
    
    try {
      setIsDeleting(true);
      await onBulkDelete(Array.from(selectedIds));
      onClearSelection();
      setDeleteDialogOpen(false);
    } catch (error) {
      console.error('Bulk delete failed:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkExport = async () => {
    if (!onBulkExport) return;
    
    try {
      await onBulkExport(Array.from(selectedIds));
    } catch (error) {
      console.error('Bulk export failed:', error);
    }
  };

  const handleBulkArchive = async () => {
    if (!onBulkArchive) return;
    
    try {
      await onBulkArchive(Array.from(selectedIds));
      onClearSelection();
    } catch (error) {
      console.error('Bulk archive failed:', error);
    }
  };

  const getItemNames = () => {
    if (!selectedItems.length) return [];
    
    return selectedItems.slice(0, 5).map(item => {
      if (itemType === 'pelanggaran') {
        return `${item.namaSantri} - ${item.jenisPelanggaran}`;
      } else if (itemType === 'santri') {
        return `${item.nama} (${item.kelas})`;
      } else if (itemType === 'absensi') {
        return `${item.namaSantri} - ${item.tanggal}`;
      }
      return item.name || item.id || 'Unknown item';
    });
  };

  return (
    <>
      <div className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
        <div className="flex items-center gap-4">
          {/* Selection info */}
          <div className="flex items-center gap-2">
            <Badge variant="secondary">
              {selectedCount} {itemType} dipilih
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {onBulkExport && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkExport}
                className="flex items-center gap-2"
              >
                <FileDown className="h-4 w-4" />
                Export
              </Button>
            )}

            {onBulkArchive && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleBulkArchive}
                className="flex items-center gap-2"
              >
                <Archive className="h-4 w-4" />
                Arsipkan
              </Button>
            )}

            {onBulkDelete && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setDeleteDialogOpen(true)}
                className="flex items-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Hapus ({selectedCount})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Critical Action Dialog for Bulk Delete */}
      <CriticalActionDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={`Hapus ${selectedCount} ${itemType}`}
        description={`Anda akan menghapus ${selectedCount} ${itemType} sekaligus. Tindakan ini berisiko tinggi dan tidak dapat dibatalkan. Pastikan Anda sudah melakukan backup data.`}
        actionType="bulk-delete"
        itemCount={selectedCount}
        itemNames={getItemNames()}
        confirmationText="HAPUS SEMUA"
        onConfirm={handleBulkDelete}
        loading={isDeleting}
        requireBackup={requireBackup}
        onBackupRequest={onBackupRequest}
      />
    </>
  );
};

// Example usage components
export const PelanggaranBulkActionBar: React.FC<{
  selectedIds: Set<string>;
  selectedViolations: any[];
  onClearSelection: () => void;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onBackupRequest?: () => Promise<boolean>;
}> = ({ selectedIds, selectedViolations, onClearSelection, onBulkDelete, onBackupRequest }) => (
  <BulkActionBar
    selectedIds={selectedIds}
    selectedItems={selectedViolations}
    onClearSelection={onClearSelection}
    onBulkDelete={onBulkDelete}
    itemType="pelanggaran"
    requireBackup={selectedIds.size > 10}
    onBackupRequest={onBackupRequest}
  />
);

export const StudentBulkActionBar: React.FC<{
  selectedIds: Set<string>;
  selectedStudents: any[];
  onClearSelection: () => void;
  onBulkDelete: (ids: string[]) => Promise<void>;
  onBulkExport: (ids: string[]) => Promise<void>;
  onBackupRequest: () => Promise<boolean>;
}> = ({ selectedIds, selectedStudents, onClearSelection, onBulkDelete, onBulkExport, onBackupRequest }) => (
  <BulkActionBar
    selectedIds={selectedIds}
    selectedItems={selectedStudents}
    onClearSelection={onClearSelection}
    onBulkDelete={onBulkDelete}
    onBulkExport={onBulkExport}
    itemType="santri"
    requireBackup={true} // Always require backup for student deletion
    onBackupRequest={onBackupRequest}
  />
);