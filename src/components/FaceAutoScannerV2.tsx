/**
 * ============================================================================
 * Face Auto-Scanner V2 (Mode 1:N)
 * ============================================================================
 * 
 * Automatic continuous face identification without button press
 * Used for: Absensi, Check-in, Check-out, Mass attendance
 * 
 * Features:
 * - Continuous scanning (no "Capture" button)
 * - Visual quality indicators
 * - Auto-match with cooldown
 * - Sound notification
 * - Local vector index
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Camera, 
  SwitchCamera, 
  RefreshCw, 
  Sparkles, 
  CheckCircle, 
  AlertCircle, 
  X, 
  Volume2, 
  VolumeX, 
  UserCheck,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { 
  FaceRecognitionV2, 
  LocalVectorIndex, 
  RecognitionResult,
  FaceQuality
} from '@/services/faceRecognitionServiceV2';
import { getDeviceId } from '@/utils/encryption';
import { cn } from '@/lib/utils';

interface FaceAutoScannerV2Props {
  onFaceMatch: (result: RecognitionResult) => void;
  isProcessing?: boolean;
  isScannerPaused?: boolean;
  onClose?: () => void;
  title?: string;
  description?: string;
  scopedPersonIds?: string[]; // For limited scope (e.g., specific class/tingkat)
}

export const FaceAutoScannerV2: React.FC<FaceAutoScannerV2Props> = ({
  onFaceMatch,
  isProcessing = false,
  isScannerPaused = false,
  onClose,
  title = 'Pemindai Wajah Otomatis',
  description = 'Arahkan kamera ke wajah santri untuk identifikasi otomatis.',
  scopedPersonIds,
}) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment'); // Kamera belakang sebagai default
  const [isCameraActive, setIsCameraActive] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [localIndex, setLocalIndex] = useState<LocalVectorIndex | null>(null);
  const [isIndexLoading, setIsIndexLoading] = useState(true);

  const [liveQuality, setLiveQuality] = useState<FaceQuality | null>(null);
  const [lastMatchInfo, setLastMatchInfo] = useState<{ nama: string; time: number } | null>(null);

  // Cooldown map: personId -> timestamp
  const cooldownMapRef = useRef<Map<string, number>>(new Map());
  const COOLDOWN_MS = 5000; // 5 seconds

  // Sound beep
  const playBeep = useCallback((freq = 1000, duration = 150) => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration / 1000);
    } catch {
      // Audio blocked
    }
  }, [soundEnabled]);

  // Stop camera - completely stable callback
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  // Start camera with safe fallback
  const startCamera = useCallback(async () => {
    // Clean previous stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    try {
      let newStream: MediaStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
      } catch (facingErr) {
        console.warn('[AutoScanner] Preferred facingMode failed, falling back to default camera:', facingErr);
        newStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = newStream;
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        await videoRef.current.play().catch(() => {});
      }
      setIsStreaming(true);
    } catch (err: any) {
      console.error('[AutoScanner] Camera error:', err);
      setIsStreaming(false);
      toast({
        title: 'Kamera Tidak Dapat Dibuka',
        description: 'Pastikan izin kamera telah diberikan pada peramban.',
        variant: 'destructive',
      });
    }
  }, [facingMode, toast]);

  // Camera lifecycle based on active state & facingMode
  useEffect(() => {
    if (isCameraActive && !isModelLoading && !isIndexLoading) {
      startCamera();
    } else if (!isCameraActive) {
      stopCamera();
    }
  }, [isCameraActive, facingMode, isModelLoading, isIndexLoading, startCamera, stopCamera]);

  // Load models and index on mount
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      setIsModelLoading(true);
      setIsIndexLoading(true);

      try {
        // Load AI models
        await FaceRecognitionV2.loadModels();
        if (!isMounted) return;
        setIsModelLoading(false);

        // Load local index (try cache first, then download)
        const deviceId = getDeviceId();
        let index = FaceRecognitionV2.loadLocalIndex(deviceId);

        if (!index) {
          console.log('[AutoScanner] No cached index, building from database...');
          index = await FaceRecognitionV2.buildLocalIndex(scopedPersonIds);
          FaceRecognitionV2.saveLocalIndex(index, deviceId);
        }

        if (!isMounted) return;
        setLocalIndex(index);
        setIsIndexLoading(false);

        console.log(`[AutoScanner] ✓ Ready with ${index.personCount} persons`);
      } catch (err) {
        console.error('[AutoScanner] Init error:', err);
        if (!isMounted) return;
        setIsModelLoading(false);
        setIsIndexLoading(false);
        toast({
          title: 'Gagal Memuat Sistem',
          description: 'Periksa koneksi internet.',
          variant: 'destructive',
        });
      }
    };

    init();

    return () => {
      isMounted = false;
      stopCamera();
    };
  }, [scopedPersonIds, stopCamera, toast]);

  // Switch camera
  const toggleCameraFacing = () => {
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'));
  };

  // Refresh index
  const refreshIndex = async () => {
    setIsIndexLoading(true);
    try {
      const deviceId = getDeviceId();
      const index = await FaceRecognitionV2.buildLocalIndex(scopedPersonIds);
      FaceRecognitionV2.saveLocalIndex(index, deviceId);
      setLocalIndex(index);
      toast({
        title: '✓ Database Diperbarui',
        description: `${index.personCount} santri terdaftar`,
      });
    } catch (err) {
      toast({
        title: 'Gagal Memperbarui Database',
        description: 'Periksa koneksi internet.',
        variant: 'destructive',
      });
    } finally {
      setIsIndexLoading(false);
    }
  };

  // Real-time auto-scan detection loop
  useEffect(() => {
    if (
      isModelLoading ||
      isIndexLoading ||
      !isCameraActive ||
      isScannerPaused ||
      !localIndex ||
      !videoRef.current ||
      !isStreaming
    ) {
      return;
    }

    let isScanning = true;
    let lastDetectionTime = 0;
    const DETECTION_INTERVAL_MS = 120; // Fast 8-10 FPS real-time scanning

    const detectLoop = async () => {
      if (!isScanning) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        video.readyState >= 2 &&
        !video.paused &&
        !video.ended &&
        canvas
      ) {
        const now = Date.now();
        if (now - lastDetectionTime >= DETECTION_INTERVAL_MS) {
          lastDetectionTime = now;

          try {
            const displaySize = {
              width: video.videoWidth || 640,
              height: video.videoHeight || 480,
            };

            if (canvas.width !== displaySize.width || canvas.height !== displaySize.height) {
              canvas.width = displaySize.width;
              canvas.height = displaySize.height;
            }

            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }

            // Detect face ultra fast
            const detection = await FaceRecognitionV2.detectSingleFace(video);

            if (detection && ctx) {
              const box = detection.detection.box;

              if (!isProcessing) {
                // Extract embedding
                const embedding = FaceRecognitionV2.extractEmbedding(detection);

                // Identify (1:N)
                const result = await FaceRecognitionV2.identifyFace(embedding, localIndex);

                if (result.matched) {
                  // Check cooldown
                  const lastTrigger = cooldownMapRef.current.get(result.personId) || 0;
                  if (now - lastTrigger > COOLDOWN_MS) {
                    cooldownMapRef.current.set(result.personId, now);

                    // Draw green box
                    ctx.strokeStyle = '#10b981';
                    ctx.lineWidth = 4;
                    ctx.strokeRect(box.x, box.y, box.width, box.height);

                    // Draw name badge
                    const text = `${result.nama} (${Math.round(result.confidence * 100)}%)`;
                    ctx.font = 'bold 18px sans-serif';
                    const textWidth = ctx.measureText(text).width;

                    ctx.fillStyle = '#10b981';
                    ctx.fillRect(box.x, Math.max(0, box.y - 32), textWidth + 16, 28);

                    ctx.fillStyle = '#ffffff';
                    ctx.fillText(text, box.x + 8, Math.max(20, box.y - 10));

                    // Play beep
                    playBeep(1100, 120);

                    // Update UI
                    setLastMatchInfo({ nama: result.nama, time: now });

                    // Trigger callback
                    onFaceMatch(result);
                  } else {
                    // In cooldown, draw green box
                    ctx.strokeStyle = '#10b981';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(box.x, box.y, box.width, box.height);
                  }
                } else {
                  // No match, draw amber/gray box
                  ctx.strokeStyle = '#f59e0b';
                  ctx.lineWidth = 2;
                  ctx.strokeRect(box.x, box.y, box.width, box.height);

                  const text = 'Wajah Belum Terdaftar';
                  ctx.font = 'bold 14px sans-serif';
                  const textWidth = ctx.measureText(text).width;

                  ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
                  ctx.fillRect(box.x, Math.max(0, box.y - 26), textWidth + 12, 24);

                  ctx.fillStyle = '#ffffff';
                  ctx.fillText(text, box.x + 6, Math.max(18, box.y - 8));
                }
              }
            } else {
              setLiveQuality(null);
            }
          } catch (err) {
            // Silently ignore frame error
          }
        }
      }

      if (isScanning) {
        animFrameIdRef.current = requestAnimationFrame(detectLoop);
      }
    };

    detectLoop();

    return () => {
      isScanning = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [
    isModelLoading,
    isIndexLoading,
    isCameraActive,
    isScannerPaused,
    localIndex,
    isStreaming,
    isProcessing,
    onFaceMatch,
    playBeep,
  ]);

  return (
    <Card className="w-full bg-slate-900 border-slate-700 text-white rounded-2xl shadow-xl overflow-hidden">
      <CardHeader className="p-4 bg-slate-800/80 border-b border-slate-700 flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-base font-bold text-white flex items-center gap-2">
              {title}
            </CardTitle>
            <CardDescription className="text-xs text-slate-300">
              {description}
            </CardDescription>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={cn(
              'p-2 rounded-lg border transition-colors',
              soundEnabled
                ? 'bg-slate-700 border-slate-600 text-emerald-400'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            )}
            title={soundEnabled ? 'Suara Aktif' : 'Suara Senyap'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleCameraFacing}
            className="p-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 rounded-lg text-slate-200 transition-colors"
            title="Ganti Kamera"
          >
            <SwitchCamera className="w-4 h-4" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-slate-700 hover:bg-rose-600 border border-slate-600 rounded-lg text-slate-200 transition-colors"
              title="Tutup Scanner"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 space-y-3">
        <div className="relative w-full aspect-[4/3] bg-black rounded-xl overflow-hidden border border-slate-700 shadow-inner flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />

          {/* Loading Overlay */}
          {(isModelLoading || isIndexLoading) && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 text-slate-200 bg-slate-950/90 backdrop-blur">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
              <p className="text-xs font-medium">
                {isModelLoading ? 'Memuat AI...' : 'Memuat Database Wajah...'}
              </p>
            </div>
          )}

          {/* Quality Indicators */}
          {liveQuality && (
            <div className="absolute top-3 left-3 space-y-1">
              <div className={cn(
                'text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur',
                liveQuality.eyesVisible ? 'bg-emerald-600/90' : 'bg-slate-700/90'
              )}>
                {liveQuality.eyesVisible ? '◯ Wajah' : '✕ Wajah'}
              </div>
              <div className={cn(
                'text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur',
                liveQuality.distance === 'good' ? 'bg-emerald-600/90' : 'bg-amber-600/90'
              )}>
                {liveQuality.distance === 'too_far' && 'Mundur sedikit'}
                {liveQuality.distance === 'too_close' && 'Jauhkan sedikit'}
                {liveQuality.distance === 'good' && '✓ Jarak'}
              </div>
              <div className={cn(
                'text-[10px] font-bold px-2 py-1 rounded-md backdrop-blur',
                liveQuality.angle === 'good' ? 'bg-emerald-600/90' : 'bg-amber-600/90'
              )}>
                {liveQuality.angle === 'good' ? '✓ Posisi' : 'Tegakkan'}
              </div>
            </div>
          )}

          {/* Match Pop Badge */}
          {lastMatchInfo && Date.now() - lastMatchInfo.time < 3000 && (
            <div className="absolute bottom-4 left-4 right-4 mx-auto max-w-xs bg-emerald-600/95 text-white px-4 py-3 rounded-xl shadow-2xl backdrop-blur flex items-center gap-3 border border-emerald-400/60 animate-bounce z-10">
              <CheckCircle className="w-5 h-5 text-emerald-200 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] text-emerald-100 uppercase tracking-wider font-bold">Teridentifikasi</div>
                <div className="text-sm font-black truncate">{lastMatchInfo.nama}</div>
              </div>
            </div>
          )}
        </div>

        {/* Database Info & Refresh */}
        <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-800/60 px-3 py-2 rounded-xl border border-slate-700/60">
          <div className="flex items-center gap-2">
            {localIndex ? <Wifi className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-slate-500" />}
            <span>
              Database: <strong className="text-emerald-300 font-semibold">{localIndex?.personCount || 0}</strong> santri
            </span>
          </div>

          <button
            type="button"
            onClick={refreshIndex}
            disabled={isIndexLoading}
            className="text-[11px] text-emerald-400 hover:underline flex items-center gap-1 disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3 h-3', isIndexLoading && 'animate-spin')} /> 
            {isIndexLoading ? 'Memuat...' : 'Segarkan'}
          </button>
        </div>
      </CardContent>
    </Card>
  );
};
