/**
 * ============================================================================
 * Face Personal Verification V2 (Mode 1:1)
 * ============================================================================
 * 
 * Personal verification: verify if face matches a specific person
 * Fast, used for: Login, TUQA, UKJ, Izin, Sensitive actions
 * 
 * Flow:
 * 1. User claims identity (e.g., "I am Ahmad")
 * 2. System retrieves Ahmad's embeddings from local index
 * 3. Camera captures face
 * 4. Optional: Liveness challenge
 * 5. Compare: Is this Ahmad? Yes/No
 * 6. Result: Verified or Rejected
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { 
  Camera, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Shield, 
  User,
  X,
  Eye
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { 
  FaceRecognitionV2, 
  LocalVectorIndex, 
  RecognitionResult,
  LivenessChallenge,
  FACE_ID_VERSION
} from '@/services/faceRecognitionServiceV2';
import { useFaceRecognitionV2 } from '@/hooks/useFaceRecognitionV2';
import { cn } from '@/lib/utils';

interface FacePersonalVerificationV2Props {
  isOpen: boolean;
  onClose: () => void;
  personId: string; // The person claiming identity
  personNama: string;
  requireLiveness?: boolean; // Optional liveness check
  onVerified: (result: RecognitionResult) => void;
  onRejected: () => void;
}

type VerificationStep = 'idle' | 'capturing' | 'liveness' | 'verifying' | 'success' | 'failed';

export const FacePersonalVerificationV2: React.FC<FacePersonalVerificationV2Props> = ({
  isOpen,
  onClose,
  personId,
  personNama,
  requireLiveness = false,
  onVerified,
  onRejected,
}) => {
  const { toast } = useToast();
  const { localIndex, isIndexLoading, isModelLoading } = useFaceRecognitionV2({ autoLoad: true });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [currentStep, setCurrentStep] = useState<VerificationStep>('idle');

  const [livenessChallenge, setLivenessChallenge] = useState<LivenessChallenge | null>(null);
  const [livenessStep, setLivenessStep] = useState<number>(0);
  const [livenessInstructions, setLivenessInstructions] = useState<string[]>([]);
  const [livenessScores, setLivenessScores] = useState<number[]>([]);

  const [verificationResult, setVerificationResult] = useState<RecognitionResult | null>(null);

  // Stop camera - stable callback
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  }, []);

  // Start camera with safe fallback
  const startCamera = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      let newStream: MediaStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user', // Front camera for personal verification
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
          },
          audio: false,
        });
      } catch (e) {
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
      console.error('[PersonalVerification] Camera error:', err);
      setIsStreaming(false);
      toast({
        title: 'Kamera Tidak Dapat Dibuka',
        description: 'Pastikan izin kamera telah diberikan pada peramban.',
        variant: 'destructive',
      });
    }
  }, [toast]);

  // Initialize
  useEffect(() => {
    if (isOpen) {
      setCurrentStep('idle');
      setVerificationResult(null);
      setLivenessChallenge(null);
      setLivenessStep(0);
      setLivenessScores([]);
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  // Capture and verify
  const handleCapture = async () => {
    if (!videoRef.current || !localIndex) return;

    setCurrentStep('capturing');

    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
      }

      // Detect face
      const detection = await FaceRecognitionV2.detectSingleFace(canvas);

      if (!detection) {
        toast({
          title: 'Wajah Tidak Terdeteksi',
          description: 'Pastikan wajah terlihat jelas di kamera.',
          variant: 'destructive',
        });
        setCurrentStep('idle');
        return;
      }

      // Check quality
      const quality = FaceRecognitionV2.assessFaceQuality(detection, {
        width: canvas.width,
        height: canvas.height,
      });

      if (quality.score < 70) {
        toast({
          title: 'Kualitas Kurang Baik',
          description: quality.message,
          variant: 'destructive',
        });
        setCurrentStep('idle');
        return;
      }

      // Extract embedding
      const embedding = FaceRecognitionV2.extractEmbedding(detection);

      // If liveness required, do challenge first
      if (requireLiveness) {
        const challenge = FaceRecognitionV2.getRandomChallenge();
        const instructions = FaceRecognitionV2.getChallengeInstructions(challenge);
        setLivenessChallenge(challenge);
        setLivenessInstructions(instructions);
        setLivenessStep(0);
        setLivenessScores([]);
        setCurrentStep('liveness');
        return;
      }

      // Verify directly
      await verifyIdentity(embedding);
    } catch (err: any) {
      console.error('[PersonalVerification] Capture error:', err);
      toast({
        title: 'Gagal Memproses Wajah',
        description: err?.message || 'Terjadi kesalahan.',
        variant: 'destructive',
      });
      setCurrentStep('idle');
    }
  };

  // Verify identity (1:1 match)
  const verifyIdentity = async (embedding: number[]) => {
    if (!localIndex) return;

    setCurrentStep('verifying');

    try {
      // Mode 1:1 verification
      const result = await FaceRecognitionV2.verifyFace(embedding, personId, localIndex);

      setVerificationResult(result);

      if (result.matched && result.similarity >= 0.75) {
        // High confidence match
        setCurrentStep('success');
        
        toast({
          title: '✓ Identitas Terverifikasi',
          description: `Selamat datang, ${result.nama}`,
        });

        // Log verification
        const logId = FaceRecognitionV2.generateLogId();
        await FaceRecognitionV2.logVerification({
          logId,
          personId: result.personId,
          nama: result.nama,
          event: 'verification',
          result: 'success',
          similarity: result.similarity,
          liveness: 0, // Not checked in this flow
          quality: 0,
          timestamp: new Date().toISOString(),
          deviceId: localStorage.getItem('deviceId') || 'UNKNOWN',
        });

        setTimeout(() => {
          onVerified(result);
          handleClose();
        }, 1500);
      } else {
        // Match failed or low confidence
        setCurrentStep('failed');

        toast({
          title: 'Verifikasi Gagal',
          description: 'Wajah tidak cocok dengan identitas yang diklaim.',
          variant: 'destructive',
        });

        // Log failed verification
        const logId = FaceRecognitionV2.generateLogId();
        await FaceRecognitionV2.logVerification({
          logId,
          personId,
          nama: personNama,
          event: 'verification',
          result: 'failed',
          similarity: result.similarity,
          liveness: 0,
          quality: 0,
          timestamp: new Date().toISOString(),
          deviceId: localStorage.getItem('deviceId') || 'UNKNOWN',
        });

        setTimeout(() => {
          onRejected();
          handleClose();
        }, 2000);
      }
    } catch (err: any) {
      console.error('[PersonalVerification] Verify error:', err);
      toast({
        title: 'Kesalahan Sistem',
        description: err?.message || 'Terjadi kesalahan saat verifikasi.',
        variant: 'destructive',
      });
      setCurrentStep('idle');
    }
  };

  // Verify liveness step
  const verifyLivenessStep = async () => {
    if (!videoRef.current || !livenessChallenge) return;

    const instructions = livenessInstructions[livenessStep];
    let stepType: 'blink' | 'smile' | 'mouth' | 'left' | 'right' = 'smile';

    if (instructions.includes('Kedip')) stepType = 'blink';
    else if (instructions.includes('Senyum')) stepType = 'smile';
    else if (instructions.includes('Buka mulut')) stepType = 'mouth';
    else if (instructions.includes('kiri')) stepType = 'left';
    else if (instructions.includes('kanan')) stepType = 'right';

    try {
      const score = await FaceRecognitionV2.verifyLivenessStep(videoRef.current, stepType);
      setLivenessScores((prev) => [...prev, score]);

      if (score >= 0.6) {
        toast({
          title: '✓ Langkah Berhasil',
          description: `${instructions} terdeteksi`,
        });

        if (livenessStep < livenessInstructions.length - 1) {
          setLivenessStep((prev) => prev + 1);
        } else {
          // Liveness complete, now verify face
          const avgScore = livenessScores.concat(score).reduce((a, b) => a + b, 0) / (livenessScores.length + 1);

          if (avgScore >= 0.75) {
            // Capture and verify
            handleCapture();
          } else {
            toast({
              title: 'Liveness Gagal',
              description: 'Skor terlalu rendah, coba lagi.',
              variant: 'destructive',
            });
            setCurrentStep('idle');
          }
        }
      } else {
        toast({
          title: 'Tidak Terdeteksi',
          description: `Silakan ${instructions.toLowerCase()}`,
          variant: 'destructive',
        });
      }
    } catch (err) {
      console.error('[PersonalVerification] Liveness error:', err);
    }
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  const getStepMessage = (): string => {
    if (currentStep === 'idle') return 'Klik "Verifikasi Wajah" untuk memulai';
    if (currentStep === 'capturing') return 'Menangkap wajah...';
    if (currentStep === 'liveness') return `Liveness: ${livenessInstructions[livenessStep] || ''}`;
    if (currentStep === 'verifying') return 'Memverifikasi identitas...';
    if (currentStep === 'success') return 'Identitas terverifikasi!';
    if (currentStep === 'failed') return 'Verifikasi gagal!';
    return '';
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="max-w-md w-[95vw] p-0 overflow-hidden bg-slate-900 border-slate-700 text-white rounded-2xl">
        <DialogHeader className="p-4 sm:p-6 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-white">
                  Verifikasi Identitas
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-300">
                  Mode 1:1 • Personal Verification
                </DialogDescription>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={handleClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Person Info */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700">
            <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center">
              <User className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <div className="text-sm font-semibold">Mengklaim sebagai:</div>
              <div className="text-lg font-bold text-blue-400">{personNama}</div>
            </div>
          </div>

          {/* Step Indicator */}
          <div className={cn(
            'flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold',
            currentStep === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : currentStep === 'failed'
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              : 'bg-slate-800/60 border-slate-700 text-slate-300'
          )}>
            {currentStep === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            {currentStep === 'failed' && <AlertCircle className="w-5 h-5 text-rose-400" />}
            {currentStep === 'verifying' && <RefreshCw className="w-5 h-5 animate-spin" />}
            {currentStep === 'liveness' && <Eye className="w-5 h-5" />}
            {currentStep === 'capturing' && <Camera className="w-5 h-5" />}
            {currentStep === 'idle' && <Shield className="w-5 h-5" />}
            <span>{getStepMessage()}</span>
          </div>

          {/* Camera View */}
          <div className="relative w-full aspect-[4/3] bg-black rounded-xl overflow-hidden border border-slate-700 shadow-inner">
            {(isModelLoading || isIndexLoading) && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/90 backdrop-blur">
                <RefreshCw className="w-8 h-8 animate-spin text-blue-400" />
                <p className="text-xs text-slate-200">Memuat sistem...</p>
              </div>
            )}

            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />

            {/* Face Guide */}
            {currentStep === 'idle' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-48 h-64 border-2 border-dashed border-blue-400/40 rounded-[50%]" />
              </div>
            )}

            {/* Result Badge */}
            {currentStep === 'success' && verificationResult && (
              <div className="absolute inset-0 flex items-center justify-center bg-emerald-900/80 backdrop-blur">
                <div className="text-center">
                  <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-3" />
                  <div className="text-xl font-bold text-white">Terverifikasi!</div>
                  <div className="text-sm text-emerald-300 mt-1">
                    Similarity: {Math.round(verificationResult.similarity * 100)}%
                  </div>
                </div>
              </div>
            )}

            {currentStep === 'failed' && verificationResult && (
              <div className="absolute inset-0 flex items-center justify-center bg-rose-900/80 backdrop-blur">
                <div className="text-center">
                  <AlertCircle className="w-16 h-16 text-rose-400 mx-auto mb-3" />
                  <div className="text-xl font-bold text-white">Ditolak</div>
                  <div className="text-sm text-rose-300 mt-1">
                    Similarity: {Math.round(verificationResult.similarity * 100)}%
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            {currentStep === 'idle' && (
              <Button
                onClick={handleCapture}
                disabled={isModelLoading || isIndexLoading || !localIndex}
                className="flex-1 bg-blue-600 hover:bg-blue-500 font-semibold py-6 rounded-xl"
              >
                <Shield className="w-5 h-5 mr-2" />
                Verifikasi Wajah
              </Button>
            )}

            {currentStep === 'liveness' && (
              <Button
                onClick={verifyLivenessStep}
                className="flex-1 bg-amber-600 hover:bg-amber-500 font-semibold py-6 rounded-xl"
              >
                <Eye className="w-5 h-5 mr-2" />
                Verifikasi
              </Button>
            )}

            {(currentStep === 'success' || currentStep === 'failed') && (
              <Button
                onClick={handleClose}
                variant="outline"
                className="flex-1 border-slate-700 bg-slate-800 hover:bg-slate-700 py-6 rounded-xl"
              >
                Tutup
              </Button>
            )}
          </div>

          {requireLiveness && currentStep === 'idle' && (
            <div className="text-xs text-center text-slate-400">
              <Shield className="w-4 h-4 inline mr-1" />
              Liveness check diaktifkan untuk keamanan tambahan
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
