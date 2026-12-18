import React from 'react';
import { FaceEnrollmentStationV2 } from '@/components/FaceEnrollmentStationV2';

interface FaceEnrollmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  student: {
    id: string;
    nama: string;
    kelas?: string;
    tingkat?: string;
  } | null;
  onEnrolledSuccess?: () => void;
}

export const FaceEnrollmentDialog: React.FC<FaceEnrollmentDialogProps> = ({
  isOpen,
  onClose,
  student,
  onEnrolledSuccess,
}) => {
  return (
    <FaceEnrollmentStationV2
      isOpen={isOpen}
      onClose={onClose}
      student={student}
      operatorId="ADMIN"
      onSuccess={onEnrolledSuccess}
    />
  );
};
export default FaceEnrollmentDialog;
