import React from 'react';
import { FaceAutoScannerV2 } from '@/components/FaceAutoScannerV2';
import { RecognitionResult } from '@/services/faceRecognitionServiceV2';

interface FaceScannerCardProps {
  onFaceMatch: (student: { id: string; nama: string; kelas?: string; tingkat?: string }, distance: number) => void;
  isProcessing?: boolean;
  isScannerPaused?: boolean;
  onClose?: () => void;
  title?: string;
  description?: string;
  scopedPersonIds?: string[];
}

export const FaceScannerCard: React.FC<FaceScannerCardProps> = ({
  onFaceMatch,
  isProcessing = false,
  isScannerPaused = false,
  onClose,
  title = 'Pemindai Wajah AI V.2',
  description = 'Arahkan kamera ke wajah santri untuk identifikasi otomatis.',
  scopedPersonIds,
}) => {
  const handleMatch = (result: RecognitionResult) => {
    onFaceMatch(
      {
        id: result.personId,
        nama: result.nama,
        kelas: result.kelas,
        tingkat: result.tingkat,
      },
      Math.max(0, 1 - (result.similarity || 0.85))
    );
  };

  return (
    <FaceAutoScannerV2
      onFaceMatch={handleMatch}
      isProcessing={isProcessing}
      isScannerPaused={isScannerPaused}
      onClose={onClose}
      title={title}
      description={description}
      scopedPersonIds={scopedPersonIds}
    />
  );
};
export default FaceScannerCard;
