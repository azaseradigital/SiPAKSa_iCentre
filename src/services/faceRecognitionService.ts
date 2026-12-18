/**
 * ============================================================================
 * @deprecated DEPRECATED - Use FaceRecognitionV2 instead
 * ============================================================================
 * 
 * This is the OLD Face ID System V1.
 * 
 * ⚠️ WARNING: This service is DEPRECATED and will be removed in a future release.
 * 
 * Please migrate to:
 *   import { FaceRecognitionV2 } from '@/services/faceRecognitionServiceV2';
 * 
 * V2 Benefits:
 *   - 5x faster (on-device AI)
 *   - Offline-capable (local vector index)
 *   - Better privacy (no photos stored)
 *   - Dual modes (1:1 + 1:N)
 *   - Advanced liveness detection
 * 
 * Migration Guide: See FACE_ID_MIGRATION_V1_TO_V2.md
 * 
 * For support: Contact IT Team
 * ============================================================================
 */

import * as faceapi from '@vladmandic/face-api';
// Descriptor wajah V1 disimpan sebagai dokumen D1 koleksi `face_descriptors`
// (id dokumen = studentId) lewat /api/docs, bukan Realtime Database lagi.
import { ref, get, set, remove, update } from '@/services/d1/rtdbShim';

let modelsLoaded = false;
let modelLoadingPromise: Promise<void> | null = null;

export interface EnrolledStudentFace {
  studentId: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  descriptors: number[][]; // Array of 128-float descriptors
  updatedAt?: string;
}

/**
 * @deprecated Use FaceRecognitionV2 instead
 */
export class FaceRecognitionService {
  /**
   * Load face-api AI models from public/models
   */
  static async loadModels(modelPath: string = '/models'): Promise<void> {
    if (modelsLoaded) return;
    if (modelLoadingPromise) return modelLoadingPromise;

    modelLoadingPromise = (async () => {
      try {
        console.log('[FaceRecognitionService] Memuat model AI deteksi wajah...');
        
        // Pastikan backend TensorFlow sudah aktif (webgl / cpu) sebelum memuat model
        try {
          if (faceapi.tf) {
            await (faceapi.tf as any).setBackend('webgl').catch(() => (faceapi.tf as any).setBackend('cpu'));
            await (faceapi.tf as any).ready();
          }
        } catch (tfErr) {
          console.warn('[FaceRecognitionService] tf.ready fallback:', tfErr);
          if ((faceapi.tf as any)?.ready) await (faceapi.tf as any).ready();
        }

        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(modelPath),
          faceapi.nets.faceLandmark68Net.loadFromUri(modelPath),
          faceapi.nets.faceRecognitionNet.loadFromUri(modelPath),
        ]);
        modelsLoaded = true;
        console.log('[FaceRecognitionService] Semua model AI wajah berhasil dimuat.');
      } catch (err) {
        console.error('[FaceRecognitionService] Gagal memuat model wajah:', err);
        modelsLoaded = false;
        modelLoadingPromise = null;
        throw err;
      }
    })();

    return modelLoadingPromise;
  }

  static isLoaded(): boolean {
    return modelsLoaded;
  }

  /**
   * Detect a single face and extract its 128-dim descriptor (best for Enrollment)
   * Menggunakan multi-strategy fallback agar sangat responsif & akurat di HP (mobile) maupun Laptop
   */
  static async getSingleFaceDescriptor(
    input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
  ): Promise<{ descriptor: Float32Array; detection: any; landmarks: any } | null> {
    await this.loadModels();

    // Strategi 1: TinyFaceDetector (Cepat & sangat stabil di HP/mobile)
    try {
      const resTiny = await faceapi
        .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.35 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (resTiny) {
        return {
          descriptor: resTiny.descriptor,
          detection: resTiny.detection,
          landmarks: resTiny.landmarks,
        };
      }
    } catch (e) {
      console.warn('TinyFace 320 error:', e);
    }

    // Strategi 2: TinyFaceDetector dengan resolusi lebih tinggi (416px, threshold 0.30)
    try {
      const resTinyHi = await faceapi
        .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.30 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (resTinyHi) {
        return {
          descriptor: resTinyHi.descriptor,
          detection: resTinyHi.detection,
          landmarks: resTinyHi.landmarks,
        };
      }
    } catch (e) {
      console.warn('TinyFace 416 error:', e);
    }

    // Strategi 3: SSD MobileNet (Threshold 0.35)
    try {
      const resSsd = await faceapi
        .detectSingleFace(input, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.35 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (resSsd) {
        return {
          descriptor: resSsd.descriptor,
          detection: resSsd.detection,
          landmarks: resSsd.landmarks,
        };
      }
    } catch (e) {
      console.warn('SSD MobileNet error:', e);
    }

    // Strategi 4: detectAllFaces lalu ambil wajah terbesar di tengah (mengatasi jika ada bayangan/objek lain)
    try {
      const allFaces = await faceapi
        .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.25 }))
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (allFaces && allFaces.length > 0) {
        // Ambil wajah dengan ukuran bounding box terbesar
        const largest = allFaces.reduce((prev, current) => {
          const prevArea = prev.detection.box.width * prev.detection.box.height;
          const currentArea = current.detection.box.width * current.detection.box.height;
          return currentArea > prevArea ? current : prev;
        });

        return {
          descriptor: largest.descriptor,
          detection: largest.detection,
          landmarks: largest.landmarks,
        };
      }
    } catch (e) {
      console.warn('AllFaces fallback error:', e);
    }

    return null;
  }

  /**
   * Detect all faces in frame and extract their descriptors (best for Realtime Scanner)
   */
  static async getAllFacesWithDescriptors(
    input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
  ): Promise<faceapi.WithFaceDescriptor<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }>>[]> {
    await this.loadModels();

    const detectorOptions = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });
    return await faceapi
      .detectAllFaces(input, detectorOptions)
      .withFaceLandmarks()
      .withFaceDescriptors();
  }

  /**
   * Build a FaceMatcher from enrolled students' face descriptors
   */
  static buildFaceMatcher(
    enrolledList: EnrolledStudentFace[],
    distanceThreshold: number = 0.50
  ): faceapi.FaceMatcher | null {
    const labeledDescriptors: faceapi.LabeledFaceDescriptors[] = [];

    for (const item of enrolledList) {
      if (item.descriptors && item.descriptors.length > 0) {
        const floatDescriptors = item.descriptors.map(d => new Float32Array(d));
        // label format: "studentId:::namaSantri"
        const label = `${item.studentId}:::${item.nama}`;
        labeledDescriptors.push(new faceapi.LabeledFaceDescriptors(label, floatDescriptors));
      }
    }

    if (labeledDescriptors.length === 0) return null;

    // distanceThreshold: default 0.50 (lower = more strict, higher = more lenient)
    return new faceapi.FaceMatcher(labeledDescriptors, distanceThreshold);
  }

  /**
   * Save or append a face descriptor for a student in Firebase RTDB
   */
  static async saveFaceDescriptor(
    studentId: string,
    nama: string,
    descriptor: Float32Array | number[],
    kelas?: string,
    tingkat?: string
  ): Promise<void> {
    const descriptorArray = Array.from(descriptor);
    const faceRef = ref(null, `face_descriptors/${studentId}`);

    // Fetch existing descriptors if any, to allow multiple angles (max 3)
    let descriptors: number[][] = [descriptorArray];
    try {
      const snap = await get(faceRef);
      if (snap.exists()) {
        const data = snap.val();
        if (Array.isArray(data.descriptors)) {
          descriptors = [...data.descriptors, descriptorArray].slice(-3); // simpan maks 3 pose terakhir
        }
      }
    } catch {
      // ignore
    }

    const payload: EnrolledStudentFace = {
      studentId,
      nama,
      kelas: kelas || '',
      tingkat: tingkat || '',
      descriptors,
      updatedAt: new Date().toISOString(),
    };

    await set(faceRef, payload);
  }

  /**
   * Remove face enrollment for a student
   */
  static async deleteFaceDescriptor(studentId: string): Promise<void> {
    await remove(ref(null, `face_descriptors/${studentId}`));
  }

  /**
   * Fetch all enrolled faces from Firebase RTDB
   */
  static async fetchAllFaceDescriptors(): Promise<EnrolledStudentFace[]> {
    const snap = await get(ref(null, 'face_descriptors'));
    if (!snap.exists()) return [];

    const data = snap.val();
    const result: EnrolledStudentFace[] = [];

    for (const [studentId, val] of Object.entries<any>(data)) {
      if (val && val.descriptors && Array.isArray(val.descriptors) && val.descriptors.length > 0) {
        result.push({
          studentId,
          nama: val.nama || '',
          kelas: val.kelas || '',
          tingkat: val.tingkat || '',
          descriptors: val.descriptors,
          updatedAt: val.updatedAt,
        });
      }
    }

    return result;
  }
}
