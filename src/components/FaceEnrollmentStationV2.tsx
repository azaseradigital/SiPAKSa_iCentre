import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { 
  Camera, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  SwitchCamera, 
  Sparkles,
  ShieldCheck,
  X
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { FaceRecognitionV2, FaceEmbedding, FaceProfile, FACE_ID_VERSION } from '@/services/faceRecognitionServiceV2';
// Sinkron descriptor V1 ditulis ke dokumen D1 `face_descriptors/{studentId}`.
import { ref, set } from '@/services/d1/rtdbShim';
import { cn } from '@/lib/utils';
import { getDeviceId } from '@/utils/encryption';

interface Student {
  id: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  institution?: string;
}

interface FaceEnrollmentStationV2Props {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  operatorId: string;
  onSuccess?: () => void;
}

export const FaceEnrollmentStationV2: React.FC<FaceEnrollmentStationV2Props> = ({
  isOpen,
  onClose,
  student,
  operatorId,
  onSuccess,
}) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameIdRef = useRef<number | null>(null);

  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [isModelLoading, setIsModelLoading] = useState(true);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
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

  // Start camera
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
            facingMode,
            width: { ideal: 1280, min: 640 },
            height: { ideal: 720, min: 480 },
          },
          audio: false,
        });
      } catch {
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
    } catch (err) {
      console.error('[FaceEnrollment] Camera error:', err);
      setIsStreaming(false);
      toast({
        title: 'Kamera Tidak Dapat Dibuka',
        description: 'Pastikan izin kamera telah diberikan pada peramban.',
        variant: 'destructive',
      });
    }
  }, [facingMode, toast]);

  // Load models on open
  useEffect(() => {
    let isMounted = true;

    if (isOpen && student) {
      setIsModelLoading(true);
      setIsSavedSuccess(false);
      setIsCapturing(false);
      setFaceDetected(false);

      FaceRecognitionV2.loadModels()
        .then(() => {
          if (!isMounted) return;
          setIsModelLoading(false);
          startCamera();
        })
        .catch((err) => {
          console.error(err);
          if (!isMounted) return;
          setIsModelLoading(false);
          toast({
            title: 'Gagal Memuat Model AI',
            description: 'Periksa koneksi internet.',
            variant: 'destructive',
          });
        });
    } else {
      stopCamera();
    }

    return () => {
      isMounted = false;
      stopCamera();
    };
  }, [isOpen, student, startCamera, stopCamera, toast]);

  // Live face detection indicator loop
  useEffect(() => {
    if (!isStreaming || isModelLoading || isSavedSuccess || !videoRef.current) return;

    let isRunning = true;
    let lastCheck = 0;

    const checkFace = async () => {
      if (!isRunning) return;

      const video = videoRef.current;
      const now = Date.now();

      if (video && video.readyState >= 2 && now - lastCheck > 300) {
        lastCheck = now;
        try {
          const detection = await FaceRecognitionV2.detectSingleFace(video);
          if (isRunning) {
            setFaceDetected(!!detection);
          }
        } catch {
          // ignore frame errors
        }
      }

      if (isRunning) {
        animFrameIdRef.current = requestAnimationFrame(checkFace);
      }
    };

    animFrameIdRef.current = requestAnimationFrame(checkFace);

    return () => {
      isRunning = false;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [isStreaming, isModelLoading, isSavedSuccess]);

  // 1-Click Fast Capture & Save
  const handleCaptureAndSave = async () => {
    if (!videoRef.current || !student || isCapturing) return;

    setIsCapturing(true);
    const video = videoRef.current;

    try {
      // Capture canvas snapshot
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }

      const photoData = canvas.toDataURL('image/jpeg', 0.85);

      // Detect face with descriptor
      const detection = await FaceRecognitionV2.detectSingleFace(canvas);

      if (!detection) {
        toast({
          title: 'Wajah Tidak Terdeteksi',
          description: 'Pastikan wajah berada di tengah bingkai dan menghadap lurus ke kamera.',
          variant: 'destructive',
        });
        setIsCapturing(false);
        return;
      }

      // Extract embedding
      const embeddingVector = FaceRecognitionV2.extractEmbedding(detection);
      const faceEmbedding: FaceEmbedding = {
        vector: embeddingVector,
        pose: 'neutral',
        quality: 90,
        capturedAt: new Date().toISOString(),
      };

      const profile: FaceProfile = {
        personId: student.id,
        nama: student.nama,
        kelas: student.kelas || '',
        tingkat: student.tingkat || '',
        institution: student.institution || '',
        status: 'active',
        version: FACE_ID_VERSION,
        qualityScore: 90,
        enrolledAt: new Date().toISOString(),
        enrolledBy: operatorId || 'ADMIN',
        updatedAt: new Date().toISOString(),
      };

      // 1. Save to V2 Database
      await FaceRecognitionV2.saveFaceProfile(profile);
      await FaceRecognitionV2.saveFaceEmbeddings(student.id, [faceEmbedding]);
      await FaceRecognitionV2.updateStudentFaceFlag(student.id, true);

      // 2. Also save to V1 face_descriptors for 100% dual compatibility
      try {
        await set(ref(null, `face_descriptors/${student.id}`), {
          studentId: student.id,
          nama: student.nama,
          descriptors: [embeddingVector],
          photoUrl: photoData,
          updatedAt: new Date().toISOString(),
        });
      } catch (e) {
        console.warn('V1 sync:', e);
      }

      // 3. Update local index cache
      try {
        const deviceId = getDeviceId();
        const updatedIndex = await FaceRecognitionV2.buildLocalIndex();
        FaceRecognitionV2.saveLocalIndex(updatedIndex, deviceId);
      } catch (e) {
        console.warn('Index update:', e);
      }

      setIsSavedSuccess(true);
      toast({
        title: '🎉 Pendaftaran Berhasil!',
        description: `Wajah ${student.nama} berhasil disimpan ke sistem Face ID.`,
      });

      if (onSuccess) {
        onSuccess();
      }
    } catch (err: any) {
      console.error('[FaceEnrollment] Error:', err);
      toast({
        title: 'Gagal Menyimpan Wajah',
        description: err?.message || 'Terjadi kesalahan sistem.',
        variant: 'destructive',
      });
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-slate-900 border border-slate-800 text-white p-6 rounded-2xl shadow-2xl">
        <DialogHeader className="pb-2 border-b border-slate-800">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Pendaftaran Wajah Santri
            </DialogTitle>
          </div>
          {student && (
            <DialogDescription className="text-xs text-slate-300">
              <span className="font-bold text-emerald-400">{student.nama}</span> • {student.kelas || 'Santri'}
            </DialogDescription>
          )}
        </DialogHeader>

        {isSavedSuccess ? (
          /* Success Screen */
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center text-emerald-400 shadow-lg animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Pendaftaran Selesai!</h3>
              <p className="text-xs text-slate-400 mt-1">
                Wajah <span className="text-emerald-400 font-semibold">{student?.nama}</span> telah aktif dan siap digunakan untuk absensi.
              </p>
            </div>
            <Button
              onClick={onClose}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-6 py-2 rounded-xl mt-2"
            >
              Selesai & Tutup
            </Button>
          </div>
        ) : (
          /* Camera & Capture View */
          <div className="space-y-4 pt-2">
            {/* Viewfinder Container */}
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-inner flex items-center justify-center">
              {/* Video Element */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  'w-full h-full object-cover transition-opacity duration-300',
                  isStreaming && !isModelLoading ? 'opacity-100' : 'opacity-0',
                  facingMode === 'user' && 'scale-x-[-1]'
                )}
              />

              {/* Loading State */}
              {(!isStreaming || isModelLoading) && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-slate-300 space-y-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-emerald-400" />
                  <p className="text-xs font-medium">Menghubungkan kamera & AI...</p>
                </div>
              )}

              {/* Face Guide Oval */}
              {isStreaming && !isModelLoading && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div
                    className={cn(
                      'w-48 h-60 rounded-[50%] border-2 transition-all duration-300 shadow-lg',
                      faceDetected
                        ? 'border-emerald-400 bg-emerald-500/10 shadow-emerald-500/20'
                        : 'border-slate-500/60 border-dashed bg-black/20'
                    )}
                  />
                </div>
              )}

              {/* Status Badge */}
              {isStreaming && !isModelLoading && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-none">
                  <span
                    className={cn(
                      'px-3 py-1 rounded-full text-[11px] font-bold shadow-md flex items-center gap-1.5 transition-all',
                      faceDetected
                        ? 'bg-emerald-600/90 text-white border border-emerald-400'
                        : 'bg-slate-900/90 text-slate-300 border border-slate-700'
                    )}
                  >
                    {faceDetected ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                        Wajah Siap Direkam
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                        Posisikan Wajah di Tengah
                      </>
                    )}
                  </span>
                </div>
              )}

              {/* Switch Camera Button */}
              {isStreaming && (
                <Button
                  onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
                  variant="ghost"
                  size="icon"
                  className="absolute bottom-3 right-3 w-9 h-9 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700 backdrop-blur"
                >
                  <SwitchCamera className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-1">
              <Button
                onClick={onClose}
                variant="outline"
                className="flex-1 border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
              >
                Batal
              </Button>

              <Button
                onClick={handleCaptureAndSave}
                disabled={!isStreaming || isModelLoading || isCapturing}
                className={cn(
                  'flex-[2] text-xs font-bold rounded-xl shadow-lg transition-all',
                  faceDetected
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                    : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                )}
              >
                {isCapturing ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4 mr-2" />
                    Ambil & Simpan Wajah
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
