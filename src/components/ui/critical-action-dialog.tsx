import React, { useState, useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Shield, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface CriticalActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  actionType: 'delete' | 'bulk-delete' | 'reset' | 'modify';
  itemCount?: number;
  itemNames?: string[];
  confirmationText?: string;
  onConfirm: () => void;
  loading?: boolean;
  requireBackup?: boolean;
  onBackupRequest?: () => Promise<boolean>;
}

export function CriticalActionDialog({
  open,
  onOpenChange,
  title,
  description,
  actionType,
  itemCount = 1,
  itemNames = [],
  confirmationText,
  onConfirm,
  loading = false,
  requireBackup = false,
  onBackupRequest,
}: CriticalActionDialogProps) {
  const [confirmInput, setConfirmInput] = useState('');
  const [countdown, setCountdown] = useState(5);
  const [canProceed, setCanProceed] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupComplete, setBackupComplete] = useState(false);

  const expectedConfirmText = confirmationText || 'HAPUS';
  const isConfirmValid = confirmInput.toUpperCase() === expectedConfirmText.toUpperCase();

  // Countdown timer for critical actions
  useEffect(() => {
    if (open && (actionType === 'bulk-delete' || actionType === 'reset')) {
      setCountdown(5);
      setCanProceed(false);
      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setCanProceed(true);
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    } else {
      setCanProceed(true);
    }
  }, [open, actionType]);

  // Reset states when dialog closes
  useEffect(() => {
    if (!open) {
      setConfirmInput('');
      setCountdown(5);
      setCanProceed(false);
      setBackupComplete(false);
    }
  }, [open]);

  const handleBackup = async () => {
    if (!onBackupRequest) return;
    
    setIsBackingUp(true);
    try {
      const success = await onBackupRequest();
      setBackupComplete(success);
      if (!success) {
        // If backup fails, don't proceed
        onOpenChange(false);
      }
    } catch (error) {
      console.error('Backup failed:', error);
      setBackupComplete(false);
      onOpenChange(false);
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleConfirm = () => {
    if (requireBackup && !backupComplete) {
      handleBackup();
      return;
    }
    onConfirm();
  };

  const getRiskLevel = () => {
    if (actionType === 'bulk-delete' || actionType === 'reset') return 'critical';
    if (actionType === 'delete' && itemCount > 1) return 'high';
    return 'medium';
  };

  const getRiskColor = (): "default" | "destructive" | "outline" | "secondary" => {
    const risk = getRiskLevel();
    switch (risk) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'secondary';
      default: return 'outline';
    }
  };

  const canSubmit = isConfirmValid && canProceed && !loading && (!requireBackup || backupComplete);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive dark:text-red-300" />
            <AlertDialogTitle className="text-destructive dark:text-red-300">{title}</AlertDialogTitle>
            <Badge variant={getRiskColor()} className="ml-auto">
              {getRiskLevel().toUpperCase()}
            </Badge>
          </div>
          <AlertDialogDescription className="space-y-3" asChild>
            <div className="space-y-3">
              <p>{description}</p>
              
              {itemCount > 1 && (
                <div className="bg-muted p-3 rounded-md">
                  <p className="font-semibold text-sm">Item yang akan diproses:</p>
                  <p className="text-sm">
                    {itemCount} item
                    {itemNames.length > 0 && itemNames.length <= 5 && (
                      <span className="block mt-1 text-xs text-muted-foreground">
                        {itemNames.join(', ')}
                      </span>
                    )}
                    {itemNames.length > 5 && (
                      <span className="block mt-1 text-xs text-muted-foreground">
                        {itemNames.slice(0, 3).join(', ')} dan {itemNames.length - 3} lainnya
                      </span>
                    )}
                  </p>
                </div>
              )}

              {requireBackup && !backupComplete && (
                <div className="bg-blue-50 border border-blue-200 p-3 rounded-md">
                  <div className="flex items-center gap-2 text-blue-800">
                    <Shield className="h-4 w-4" />
                    <span className="text-sm font-medium">Backup Diperlukan</span>
                  </div>
                  <p className="text-xs text-blue-700 mt-1">
                    Sistem akan melakukan backup data sebelum menjalankan operasi ini.
                  </p>
                </div>
              )}

              {(actionType === 'bulk-delete' || actionType === 'reset') && countdown > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-md">
                  <div className="flex items-center gap-2 text-yellow-800">
                    <Clock className="h-4 w-4" />
                    <span className="text-sm font-medium">Tunggu {countdown} detik</span>
                  </div>
                  <p className="text-xs text-yellow-700 mt-1">
                    Operasi berisiko tinggi memerlukan waktu konfirmasi.
                  </p>
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="confirm-input" className="text-sm font-medium">
              Ketik "{expectedConfirmText}" untuk mengkonfirmasi:
            </Label>
            <Input
              id="confirm-input"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={expectedConfirmText}
              className={`${isConfirmValid ? 'border-green-500' : 'border-destructive'}`}
              disabled={loading || isBackingUp}
            />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading || isBackingUp}>
            Batal
          </AlertDialogCancel>
          
          {requireBackup && !backupComplete ? (
            <Button
              onClick={handleBackup}
              disabled={!canProceed || !isConfirmValid || isBackingUp}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isBackingUp ? 'Backup...' : 'Backup & Lanjutkan'}
            </Button>
          ) : (
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={!canSubmit}
              className="bg-destructive hover:bg-destructive/90"
            >
              {loading ? 'Memproses...' : 'Konfirmasi'}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}