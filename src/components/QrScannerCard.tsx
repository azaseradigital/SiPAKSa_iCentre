"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { QrCode, X } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface QrScannerCardProps {
  onScanSuccess: (decodedText: string) => void;
  onScanFailure: (errorMessage: string) => void;
  isProcessing: boolean;
  isScannerPaused: boolean; // New prop to control pause state
  title?: string;
  description?: string;
  lastScannedStudent?: any;
}

const QR_SCANNER_ID = "qr-code-full-region";

export const QrScannerCard: React.FC<QrScannerCardProps> = ({
  onScanSuccess,
  onScanFailure,
  isProcessing,
  isScannerPaused,
  title = 'Pemindai QR Code & Barcode',
  description = 'Pindai kode santri untuk mencatat kehadiran.',
}) => {
  const [isScannerActive, setIsScannerActive] = useState(false);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!html5QrCodeRef.current) {
      html5QrCodeRef.current = new Html5Qrcode(QR_SCANNER_ID, false);
    }
    return () => {
      if (html5QrCodeRef.current?.isScanning) {
        html5QrCodeRef.current.stop().catch(err => console.error("Error stopping scanner on unmount:", err));
      }
    };
  }, []);

  useEffect(() => {
    const scanner = html5QrCodeRef.current;
    if (!scanner) return;

    if (isScannerActive && !scanner.isScanning) {
      scanner.start(
        { facingMode: "environment" },
        { fps: 10 },
        (decodedText) => { if (!isProcessing) onScanSuccess(decodedText); },
        (errorMessage) => { /* console.warn(`QR Scan Error: ${errorMessage}`); */ }
      ).catch((err: any) => {
        onScanFailure(`Gagal memulai pemindai QR: ${err.message || 'Pastikan kamera tersedia dan diizinkan.'}`);
        setIsScannerActive(false);
      });
    } else if (!isScannerActive && scanner.isScanning) {
      scanner.stop().catch((err: any) => console.error("Gagal menonaktifkan pemindai:", err));
    }
  }, [isScannerActive, onScanSuccess, onScanFailure, isProcessing]);

  // Effect to handle pausing and resuming the scanner
  useEffect(() => {
    const scanner = html5QrCodeRef.current;
    if (scanner && scanner.isScanning) {
      if (isScannerPaused) {
        scanner.pause(true); // Pause but keep the camera stream
      } else {
        scanner.resume();
      }
    }
  }, [isScannerPaused]);

  const handleToggleScanner = () => {
    setIsScannerActive(prev => !prev);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div id={QR_SCANNER_ID} className="w-full h-auto bg-gray-100 dark:bg-gray-800 rounded-md overflow-hidden flex items-center justify-center">
          {!isScannerActive && (
            <div className="text-center text-muted-foreground p-4">
              Klik "Mulai Pindai" untuk mengaktifkan kamera.
            </div>
          )}
        </div>
        <div className="flex justify-center gap-2">
          <Button onClick={handleToggleScanner} disabled={isProcessing}>
            {isScannerActive ? (
              <>
                <X className="mr-2 h-4 w-4" /> Hentikan Pindai
              </>
            ) : (
              <>
                <QrCode className="mr-2 h-4 w-4" /> Mulai Pindai
              </>
            )}
          </Button>
        </div>
        {isProcessing && (
          <p className="text-center text-sm text-blue-500">Memproses absensi...</p>
        )}
      </CardContent>
    </Card>
  );
};