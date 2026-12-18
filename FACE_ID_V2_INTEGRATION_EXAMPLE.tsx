/**
 * ============================================================================
 * Face ID V2 Integration Example
 * ============================================================================
 * 
 * How to integrate Face ID V2 components into existing pages
 * Example: AbsenPage.tsx with FaceAutoScannerV2
 */

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sparkles, QrCode } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

// V2 Imports
import { FaceAutoScannerV2 } from '@/components/FaceAutoScannerV2';
import { RecognitionResult } from '@/services/faceRecognitionServiceV2';

// Old imports (keep for backward compatibility during migration)
// import { QrScannerCard } from '@/components/QrScannerCard';

export const AbsenPageExample: React.FC = () => {
  const { toast } = useToast();
  
  // State
  const [showFaceScanner, setShowFaceScanner] = useState(false);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recentAbsensi, setRecentAbsensi] = useState<Array<{
    id: string;
    nama: string;
    waktu: string;
    method: 'face' | 'qr' | 'manual';
  }>>([]);

  // Handler: Face recognition match
  const handleFaceMatch = async (result: RecognitionResult) => {
    console.log('[AbsenPage] Face matched:', result);

    // Prevent duplicate while processing
    if (isProcessing) {
      console.log('[AbsenPage] Already processing, skip');
      return;
    }

    setIsProcessing(true);

    try {
      // TODO: Save absensi to Firebase
      const absensiData = {
        santriId: result.personId,
        nama: result.nama,
        kelas: result.kelas,
        tingkat: result.tingkat,
        waktu: new Date().toISOString(),
        sesi: 'pagi', // or get from state
        method: 'face',
        confidence: result.confidence,
        similarity: result.similarity,
      };

      // Example Firebase save (adjust to your schema)
      // await saveAbsensi(absensiData);

      // Update UI
      setRecentAbsensi((prev) => [
        {
          id: result.personId,
          nama: result.nama,
          waktu: new Date().toLocaleTimeString('id-ID'),
          method: 'face',
        },
        ...prev.slice(0, 9), // Keep last 10
      ]);

      toast({
        title: '✓ Absensi Berhasil',
        description: `${result.nama} (${result.kelas || 'Santri'})`,
        duration: 3000,
      });

      console.log('[AbsenPage] Absensi saved:', absensiData);
    } catch (err: any) {
      console.error('[AbsenPage] Save absensi error:', err);
      toast({
        title: 'Gagal Menyimpan Absensi',
        description: err?.message || 'Terjadi kesalahan.',
        variant: 'destructive',
      });
    } finally {
      // Release processing lock after 2 seconds (allow next scan)
      setTimeout(() => {
        setIsProcessing(false);
      }, 2000);
    }
  };

  // Handler: QR code scanned
  const handleQrScan = async (decodedText: string) => {
    console.log('[AbsenPage] QR scanned:', decodedText);
    
    // Parse QR code (adjust to your format)
    // Example: "SANTRI001|Ahmad Fulan|1 MTA"
    const [santriId, nama, kelas] = decodedText.split('|');

    if (!santriId || !nama) {
      toast({
        title: 'QR Code Invalid',
        description: 'Format QR code tidak sesuai.',
        variant: 'destructive',
      });
      return;
    }

    // Save absensi similar to face match
    // ... (implement similar to handleFaceMatch)
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Absensi Santri</h1>
            <p className="text-sm text-slate-400">Sesi: Pagi • {new Date().toLocaleDateString('id-ID')}</p>
          </div>

          {/* Scanner Toggle Buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowFaceScanner((prev) => !prev);
                if (!showFaceScanner) setShowQrScanner(false);
              }}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border',
                showFaceScanner
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
                  : 'bg-slate-950/40 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
              )}
            >
              <Sparkles size={14} className="text-emerald-400" />
              <span>{showFaceScanner ? 'Tutup Wajah' : 'Scan Wajah'}</span>
            </button>

            <button
              onClick={() => {
                setShowQrScanner((prev) => !prev);
                if (!showQrScanner) setShowFaceScanner(false);
              }}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border',
                showQrScanner
                  ? 'bg-blue-500/20 text-blue-300 border-blue-500/30 hover:bg-blue-500/30'
                  : 'bg-slate-950/40 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-white'
              )}
            >
              <QrCode size={14} className="text-blue-400" />
              <span>{showQrScanner ? 'Tutup QR' : 'Scan QR'}</span>
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div
          className={cn(
            'grid gap-3 transition-all duration-300',
            showFaceScanner || showQrScanner ? 'lg:grid-cols-12' : 'grid-cols-1'
          )}
        >
          {/* Face Scanner */}
          {showFaceScanner && (
            <div className="lg:col-span-4 self-start">
              <FaceAutoScannerV2
                onFaceMatch={handleFaceMatch}
                isProcessing={isProcessing}
                isScannerPaused={false}
                onClose={() => setShowFaceScanner(false)}
                title="Scan Wajah Absensi"
                description="Arahkan kamera ke santri untuk absensi otomatis"
              />
            </div>
          )}

          {/* QR Scanner (if using old component) */}
          {showQrScanner && (
            <div className="lg:col-span-4 self-start">
              {/* <QrScannerCard
                onScanSuccess={handleQrScan}
                onScanFailure={(err) => console.error('QR error:', err)}
                onClose={() => setShowQrScanner(false)}
              /> */}
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center">
                <QrCode className="w-12 h-12 mx-auto mb-3 text-blue-400" />
                <p className="text-sm text-slate-400">QR Scanner placeholder</p>
              </div>
            </div>
          )}

          {/* Absensi List */}
          <div
            className={cn(
              'rounded-xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md overflow-hidden shadow-xl',
              showFaceScanner || showQrScanner ? 'lg:col-span-8' : 'col-span-full'
            )}
          >
            <div className="p-4 bg-slate-800/80 border-b border-slate-700/80">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Daftar Absensi Hari Ini</h2>
                <span className="text-sm text-slate-400">
                  Total: <strong className="text-emerald-400">{recentAbsensi.length}</strong> santri
                </span>
              </div>
            </div>

            <div className="p-4 space-y-2 max-h-[600px] overflow-y-auto">
              {recentAbsensi.length === 0 && (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-sm">Belum ada absensi hari ini</p>
                  <p className="text-xs mt-1">Gunakan Face Scanner atau QR Scanner untuk memulai</p>
                </div>
              )}

              {recentAbsensi.map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-slate-800/60 border border-slate-700/60 hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">
                      {item.nama.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{item.nama}</div>
                      <div className="text-xs text-slate-400">{item.waktu}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.method === 'face' && (
                      <span className="text-xs px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        <Sparkles className="w-3 h-3 inline mr-1" />
                        Face ID
                      </span>
                    )}
                    {item.method === 'qr' && (
                      <span className="text-xs px-2 py-1 rounded-md bg-blue-500/20 text-blue-400 border border-blue-500/30">
                        <QrCode className="w-3 h-3 inline mr-1" />
                        QR Code
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * ============================================================================
 * Integration Notes:
 * ============================================================================
 * 
 * 1. Import FaceAutoScannerV2 from @/components/FaceAutoScannerV2
 * 2. Add state: showFaceScanner, isProcessing
 * 3. Create handler: handleFaceMatch(result: RecognitionResult)
 * 4. Render FaceAutoScannerV2 with props
 * 5. Connect to your existing absensi save logic
 * 
 * Key Props:
 * - onFaceMatch: Callback when face is identified
 * - isProcessing: Disable scanner while saving
 * - isScannerPaused: Pause scanner (e.g., during form input)
 * - onClose: Handler to close scanner
 * - title: Scanner title
 * - description: Scanner description
 * - scopedPersonIds: (Optional) Limit to specific santri IDs
 * 
 * RecognitionResult Interface:
 * {
 *   mode: '1:N',
 *   matched: true,
 *   personId: 'SANTRI001',
 *   nama: 'Ahmad Fulan',
 *   similarity: 0.92,
 *   confidence: 0.92,
 *   kelas: '1 MTA',
 *   tingkat: 'MTA'
 * }
 * 
 * Performance Tips:
 * - Use scopedPersonIds for large datasets (>1000 santri)
 * - Set isProcessing=true while saving to prevent duplicate scans
 * - Add 2-3 second processing lock after each scan
 * - Use cooldown (built-in: 5 seconds) to prevent rapid duplicates
 * 
 * Migration Strategy:
 * 1. Add Face Scanner alongside existing QR Scanner (parallel)
 * 2. Test with beta users (operators + santri)
 * 3. Collect feedback and optimize
 * 4. Gradually increase usage
 * 5. Keep QR Scanner as fallback
 */
