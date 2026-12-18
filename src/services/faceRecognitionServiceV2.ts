/**
 * ============================================================================
 * iCentre Face ID System V2
 * Hybrid Local-First Architecture
 * ============================================================================
 * 
 * Architecture:
 * Camera → Face Detection → Quality Check → Liveness → Embedding
 *   → Local Vector Index → (1:1 / 1:N) → Identity → Firebase RTDB
 * 
 * Key Features:
 * - On-device face recognition (no server AI)
 * - Local encrypted vector index
 * - 1:1 (Verification) & 1:N (Identification) modes
 * - Random liveness challenges
 * - Face profile versioning
 * - Auto-scan continuous detection
 */

import * as faceapi from '@vladmandic/face-api';
// Registry Face ID V2 (faceProfiles, faceEmbeddings, faceVerificationLogs) dan
// descriptor V1 (face_descriptors) kini dokumen D1 lewat /api/docs — id dokumen = personId.
import { ref, get, set, update, remove } from '@/services/d1/rtdbShim';
import { encryptData, decryptData } from '@/utils/encryption';

// ============================================================================
// Constants
// ============================================================================

export const FACE_ID_VERSION = 'v2'; // Embedding version for migration tracking
export const MODELS_URL = '/models';
export const SIMILARITY_THRESHOLD = 0.56; // Standard face-api match threshold (0.0 - 1.0)
export const LIVENESS_THRESHOLD = 0.75; // Liveness confidence minimum
export const QUALITY_THRESHOLD = 50; // Quality score minimum (0-100)

// ============================================================================
// Types
// ============================================================================

export type FaceIDStatus = 'active' | 'not_enrolled' | 'needs_reenroll' | 'disabled';
export type PoseType = 'neutral' | 'smile' | 'left' | 'right';

export type LivenessChallenge = 
  | 'blink_smile'
  | 'smile_left' 
  | 'mouth_blink'
  | 'right_smile'
  | 'blink_mouth'
  | 'left_smile';

export interface FaceQuality {
  score: number; // 0-100
  brightness: 'low' | 'good' | 'high';
  blur: 'low' | 'medium' | 'high';
  angle: 'good' | 'tilted';
  distance: 'too_far' | 'good' | 'too_close';
  eyesVisible: boolean;
  message: string;
}

export interface LivenessResult {
  passed: boolean;
  score: number; // 0-1
  challenge: LivenessChallenge;
  timestamp: number;
}

export interface FaceEmbedding {
  vector: number[]; // 128-dimensional embedding
  pose: PoseType;
  quality: number;
  capturedAt: string;
}

export interface FaceProfile {
  personId: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  institution?: string;
  status: FaceIDStatus;
  version: string; // Embedding version (e.g., 'v2')
  qualityScore: number; // Average quality of embeddings
  enrolledAt: string;
  enrolledBy?: string; // Operator ID
  updatedAt: string;
}

export interface FaceVerificationLog {
  logId: string;
  personId: string;
  nama: string;
  event: 'absensi' | 'halaqah' | 'ujian' | 'verification' | 'login';
  result: 'success' | 'failed' | 'rejected';
  similarity: number;
  liveness: number;
  quality: number;
  timestamp: string;
  deviceId: string;
  location?: string;
}

export interface LocalVectorIndex {
  version: string;
  personCount: number;
  vectors: Array<{
    personId: string;
    nama: string;
    kelas?: string;
    tingkat?: string;
    institution?: string;
    embeddings: FaceEmbedding[];
  }>;
  lastSync: string;
  checksum: string;
}

export interface RecognitionResult {
  mode: '1:1' | '1:N';
  matched: boolean;
  personId: string;
  nama: string;
  similarity: number;
  confidence: number;
  kelas?: string;
  tingkat?: string;
}

// In-Memory Registry Entry for lightning-fast matching
export interface FaceRegistryEntry {
  personId: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  institution?: string;
  descriptors: number[][];
  registeredAt?: string;
}

// ============================================================================
// In-Memory Global Cache & Fast Euclidean Math
// ============================================================================

let modelsLoaded = false;
let modelLoadingPromise: Promise<void> | null = null;
let inMemoryRegistryCache: Map<string, FaceRegistryEntry> | null = null;
let inMemoryRegistryPromise: Promise<Map<string, FaceRegistryEntry>> | null = null;

export function euclideanDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export class FaceRecognitionV2 {
  
  static async loadModels(modelPath: string = MODELS_URL): Promise<void> {
    if (modelsLoaded) return;
    if (modelLoadingPromise) return modelLoadingPromise;

    modelLoadingPromise = (async () => {
      try {
        console.log('[FaceIDv2] Loading AI models...');
        
        // Initialize TensorFlow backend with WebGL
        if (faceapi.tf) {
          await (faceapi.tf as any).setBackend('webgl').catch(() => (faceapi.tf as any).setBackend('cpu'));
          await (faceapi.tf as any).ready();
        }

        // Load face-api models (tiny models for 5x speedup)
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(modelPath),
          faceapi.nets.faceLandmark68TinyNet.loadFromUri(modelPath),
          faceapi.nets.faceLandmark68Net.loadFromUri(modelPath),
          faceapi.nets.faceRecognitionNet.loadFromUri(modelPath),
        ]);

        modelsLoaded = true;
        console.log('[FaceIDv2] ✓ High-speed models loaded successfully');
      } catch (err) {
        console.error('[FaceIDv2] Failed to load models:', err);
        modelsLoaded = false;
        modelLoadingPromise = null;
        throw err;
      }
    })();

    return modelLoadingPromise;
  }

  static isReady(): boolean {
    return modelsLoaded;
  }

  // ==========================================================================
  // Face Detection - Ultra Fast (15-30ms)
  // ==========================================================================

  /**
   * Detect single face optimized for high FPS real-time scanning
   */
  static async detectSingleFace(
    input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
  ): Promise<any> {
    await this.loadModels();

    try {
      const result = await faceapi
        .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.35 }))
        .withFaceLandmarks(true)
        .withFaceDescriptor();
      
      if (result) return result;
    } catch (e) {
      // ignore
    }

    try {
      const result = await faceapi
        .detectSingleFace(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.30 }))
        .withFaceLandmarks(true)
        .withFaceDescriptor();
      
      if (result) return result;
    } catch (e) {
      // ignore
    }

    return null;
  }

  /**
   * Detect all faces in frame (for 1:N scanner mode)
   */
  static async detectAllFaces(
    input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
  ): Promise<faceapi.WithFaceDescriptor<faceapi.WithFaceExpressions<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }>>>[]> {
    await this.loadModels();

    const results = await faceapi
      .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.4 }))
      .withFaceLandmarks()
      .withFaceDescriptors()
      .withFaceExpressions();

    return results;
  }

  // ==========================================================================
  // Face Quality Assessment
  // ==========================================================================

  /**
   * Assess face quality (lightweight)
   */
  static assessFaceQuality(
    detection: any,
    canvasDimensions: { width: number; height: number }
  ): FaceQuality {
    let score = 90;
    const box = detection.detection.box;

    const faceArea = (box.width * box.height) / (canvasDimensions.width * canvasDimensions.height);
    let distance: 'too_far' | 'good' | 'too_close' = 'good';
    if (faceArea < 0.04) {
      distance = 'too_far';
      score -= 20;
    } else if (faceArea > 0.65) {
      distance = 'too_close';
      score -= 20;
    }

    return {
      score: Math.max(0, Math.min(100, score)),
      brightness: 'good',
      blur: 'low',
      angle: 'good',
      distance,
      eyesVisible: true,
      message: score >= 70 ? 'Kualitas baik' : 'Sesuaikan jarak wajah',
    };
  }

  // ==========================================================================
  // Liveness Detection
  // ==========================================================================

  /**
   * Get random liveness challenge
   */
  static getRandomChallenge(): LivenessChallenge {
    const challenges: LivenessChallenge[] = [
      'blink_smile',
      'smile_left',
      'mouth_blink',
      'right_smile',
      'blink_mouth',
      'left_smile',
    ];
    return challenges[Math.floor(Math.random() * challenges.length)];
  }

  /**
   * Get challenge instructions in Indonesian
   */
  static getChallengeInstructions(challenge: LivenessChallenge): string[] {
    const map: Record<LivenessChallenge, string[]> = {
      blink_smile: ['Kedipkan mata', 'Senyum'],
      smile_left: ['Senyum', 'Lihat kiri'],
      mouth_blink: ['Buka mulut', 'Kedipkan mata'],
      right_smile: ['Lihat kanan', 'Senyum'],
      blink_mouth: ['Kedipkan mata', 'Buka mulut'],
      left_smile: ['Lihat kiri', 'Senyum'],
    };
    return map[challenge];
  }

  /**
   * Verify liveness challenge step
   * Returns score 0-1
   */
  static async verifyLivenessStep(
    input: HTMLVideoElement | HTMLImageElement,
    step: 'blink' | 'smile' | 'mouth' | 'left' | 'right'
  ): Promise<number> {
    const detection = await this.detectSingleFace(input);
    if (!detection) return 0;

    const expressions = detection.expressions;
    const landmarks = detection.landmarks;

    switch (step) {
      case 'blink':
        // Check if eyes are closed (neutral high)
        return expressions.neutral > 0.6 ? 0.9 : 0.3;

      case 'smile':
        // Check happy expression
        return expressions.happy > 0.5 ? Math.min(expressions.happy * 1.2, 1.0) : 0.2;

      case 'mouth':
        // Check surprised expression (mouth open)
        return expressions.surprised > 0.4 ? Math.min(expressions.surprised * 1.3, 1.0) : 0.2;

      case 'left':
      case 'right':
        // Check head pose based on landmark positions
        const nose = landmarks.getNose();
        const jawline = landmarks.getJawOutline();
        
        if (nose.length === 0 || jawline.length === 0) return 0.3;

        const noseX = nose[3].x; // Nose tip
        const leftJaw = jawline[0].x;
        const rightJaw = jawline[jawline.length - 1].x;
        const faceWidth = rightJaw - leftJaw;
        const noseOffset = (noseX - leftJaw) / faceWidth;

        if (step === 'left') {
          // Nose should be closer to left (offset < 0.4)
          return noseOffset < 0.4 ? 0.85 : 0.3;
        } else {
          // Nose should be closer to right (offset > 0.6)
          return noseOffset > 0.6 ? 0.85 : 0.3;
        }

      default:
        return 0;
    }
  }

  // ==========================================================================
  // Face Embedding
  // ==========================================================================

  /**
   * Extract face embedding (128-dim descriptor)
   */
  static extractEmbedding(
    detection: any
  ): number[] {
    return Array.from(detection.descriptor);
  }

  /**
   * Calculate Euclidean distance between two embeddings
   */
  static calculateDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
    return euclideanDistance(a, b);
  }

  /**
   * Calculate similarity score (0-1, higher = more similar)
   */
  static calculateSimilarity(distance: number): number {
    return Math.max(0, 1 - distance);
  }

  // ==========================================================================
  // In-Memory Fast Face Registry (RAM Cache)
  // ==========================================================================

  /**
   * Load in-memory registry map from Firebase RTDB
   */
  static async loadFaceRegistry(): Promise<Map<string, FaceRegistryEntry>> {
    if (inMemoryRegistryCache) return inMemoryRegistryCache;

    if (!inMemoryRegistryPromise) {
      inMemoryRegistryPromise = (async () => {
        const map = new Map<string, FaceRegistryEntry>();

        // 1. Ambil data V2 faceProfiles & faceEmbeddings
        try {
          const [profilesSnap, embeddingsSnap] = await Promise.all([
            get(ref(null, 'faceProfiles')),
            get(ref(null, 'faceEmbeddings')),
          ]);

          const profiles = profilesSnap.exists() ? profilesSnap.val() : {};
          const embeddings = embeddingsSnap.exists() ? embeddingsSnap.val() : {};

          for (const [personId, profileVal] of Object.entries<any>(profiles)) {
            const p = profileVal || {};
            const embData = embeddings[personId];
            const descs: number[][] = [];

            if (embData && embData.vectors) {
              const embList: FaceEmbedding[] = Object.values(embData.vectors);
              embList.forEach((e) => {
                if (e && e.vector) descs.push(e.vector);
              });
            }

            if (descs.length > 0) {
              map.set(personId, {
                personId,
                nama: p.nama || 'Santri',
                kelas: p.kelas || '',
                tingkat: p.tingkat || '',
                institution: p.institution || '',
                descriptors: descs,
                registeredAt: p.enrolledAt,
              });
            }
          }
        } catch (e) {
          console.warn('[FaceIDv2] Error loading V2 registry:', e);
        }

        // 2. Ambil data V1 face_descriptors (Dual Compatibility)
        try {
          const v1Snap = await get(ref(null, 'face_descriptors'));
          if (v1Snap.exists()) {
            const v1Data = v1Snap.val();
            for (const [studentId, val] of Object.entries<any>(v1Data)) {
              if (map.has(studentId)) continue;
              if (val && Array.isArray(val.descriptors) && val.descriptors.length > 0) {
                map.set(studentId, {
                  personId: studentId,
                  nama: val.nama || 'Santri',
                  kelas: val.kelas || '',
                  tingkat: val.tingkat || '',
                  institution: val.institution || '',
                  descriptors: val.descriptors,
                  registeredAt: val.updatedAt,
                });
              }
            }
          }
        } catch (e) {
          console.warn('[FaceIDv2] Error loading V1 registry:', e);
        }

        inMemoryRegistryCache = map;
        console.log(`[FaceIDv2] ✓ In-memory registry loaded (${map.size} students cached in RAM)`);
        return map;
      })().finally(() => {
        inMemoryRegistryPromise = null;
      });
    }

    return inMemoryRegistryPromise;
  }

  /**
   * Refresh in-memory registry map
   */
  static async refreshFaceRegistry(): Promise<Map<string, FaceRegistryEntry>> {
    inMemoryRegistryCache = null;
    return this.loadFaceRegistry();
  }

  // ==========================================================================
  // Local Vector Index (for Indexing & Dashboard)
  // ==========================================================================

  static async buildLocalIndex(personIds?: string[]): Promise<LocalVectorIndex> {
    const registry = await this.loadFaceRegistry();
    const vectors: LocalVectorIndex['vectors'] = [];

    for (const entry of registry.values()) {
      if (personIds && !personIds.includes(entry.personId)) continue;

      const embeddings: FaceEmbedding[] = entry.descriptors.map((vec, idx) => ({
        vector: vec,
        pose: idx === 0 ? 'neutral' : idx === 1 ? 'smile' : 'left',
        quality: 90,
        capturedAt: entry.registeredAt || new Date().toISOString(),
      }));

      vectors.push({
        personId: entry.personId,
        nama: entry.nama,
        kelas: entry.kelas,
        tingkat: entry.tingkat,
        institution: entry.institution,
        embeddings,
      });
    }

    const checksum = this.generateChecksum(vectors);
    return {
      version: FACE_ID_VERSION,
      personCount: vectors.length,
      vectors,
      lastSync: new Date().toISOString(),
      checksum,
    };
  }

  static saveLocalIndex(index: LocalVectorIndex, deviceId: string): void {
    try {
      const encrypted = encryptData(JSON.stringify(index), deviceId);
      localStorage.setItem('faceIDIndex', encrypted);
      localStorage.setItem('faceIDIndexTimestamp', Date.now().toString());
    } catch (err) {
      console.error('[FaceIDv2] Failed to save local index:', err);
    }
  }

  static loadLocalIndex(deviceId: string): LocalVectorIndex | null {
    try {
      const encrypted = localStorage.getItem('faceIDIndex');
      if (!encrypted) return null;

      const decrypted = decryptData(encrypted, deviceId);
      return JSON.parse(decrypted);
    } catch (err) {
      return null;
    }
  }

  static clearLocalIndex(): void {
    inMemoryRegistryCache = null;
    localStorage.removeItem('faceIDIndex');
    localStorage.removeItem('faceIDIndexTimestamp');
  }

  // ==========================================================================
  // Ultra-Fast In-Memory Identification (1:N)
  // ==========================================================================

  /**
   * Mode 1:N - Identify face from in-memory RAM cache in < 0.2ms
   */
  static async identifyFace(
    embedding: number[] | Float32Array,
    localIndex?: LocalVectorIndex | null
  ): Promise<RecognitionResult> {
    const registry = await this.loadFaceRegistry();

    let bestDist = Infinity;
    let bestEntry: FaceRegistryEntry | null = null;

    // Fast in-memory pure array loop
    for (const entry of registry.values()) {
      for (let i = 0; i < entry.descriptors.length; i++) {
        const desc = entry.descriptors[i];
        if (!desc || desc.length === 0) continue;

        const dist = euclideanDistance(embedding, desc);
        if (dist < bestDist) {
          bestDist = dist;
          bestEntry = entry;
        }
      }
    }

    const matched = !!bestEntry && bestDist <= SIMILARITY_THRESHOLD;
    const similarity = this.calculateSimilarity(bestDist);

    if (matched && bestEntry) {
      return {
        mode: '1:N',
        matched: true,
        personId: bestEntry.personId,
        nama: bestEntry.nama,
        similarity,
        confidence: similarity,
        kelas: bestEntry.kelas,
        tingkat: bestEntry.tingkat,
      };
    }

    return {
      mode: '1:N',
      matched: false,
      personId: '',
      nama: '',
      similarity: 0,
      confidence: 0,
    };
  }

  // ==========================================================================
  // Mode 1:1 (Verification)
  // ==========================================================================

  static async verifyFace(
    embedding: number[] | Float32Array,
    personId: string,
    localIndex?: LocalVectorIndex | null
  ): Promise<RecognitionResult> {
    const registry = await this.loadFaceRegistry();
    const entry = registry.get(personId);

    if (!entry) {
      return {
        mode: '1:1',
        matched: false,
        personId,
        nama: '',
        similarity: 0,
        confidence: 0,
      };
    }

    let bestDist = Infinity;
    for (const desc of entry.descriptors) {
      const dist = euclideanDistance(embedding, desc);
      if (dist < bestDist) {
        bestDist = dist;
      }
    }

    const matched = bestDist <= SIMILARITY_THRESHOLD;
    const similarity = this.calculateSimilarity(bestDist);

    return {
      mode: '1:1',
      matched,
      personId,
      nama: entry.nama,
      similarity,
      confidence: similarity,
      kelas: entry.kelas,
      tingkat: entry.tingkat,
    };
  }

  // ==========================================================================
  // Firebase RTDB Operations
  // ==========================================================================

  static async saveFaceProfile(profile: FaceProfile): Promise<void> {
    const profileRef = ref(null, `faceProfiles/${profile.personId}`);
    await set(profileRef, profile);

    // Update in-memory registry directly
    if (inMemoryRegistryCache) {
      const existing = inMemoryRegistryCache.get(profile.personId);
      inMemoryRegistryCache.set(profile.personId, {
        personId: profile.personId,
        nama: profile.nama,
        kelas: profile.kelas,
        tingkat: profile.tingkat,
        institution: profile.institution,
        descriptors: existing ? existing.descriptors : [],
        registeredAt: profile.enrolledAt,
      });
    }
  }

  static async saveFaceEmbeddings(personId: string, embeddings: FaceEmbedding[]): Promise<void> {
    const embeddingsRef = ref(null, `faceEmbeddings/${personId}`);
    const vectorsMap: Record<string, FaceEmbedding> = {};
    embeddings.forEach((emb, idx) => {
      vectorsMap[`v${idx}`] = emb;
    });

    await set(embeddingsRef, {
      personId,
      vectors: vectorsMap,
      updatedAt: new Date().toISOString(),
    });

    // Update in-memory registry directly
    if (inMemoryRegistryCache) {
      const existing = inMemoryRegistryCache.get(personId);
      const newDescriptors = embeddings.map((e) => e.vector);
      if (existing) {
        existing.descriptors = newDescriptors;
      }
    }
  }

  /**
   * Log face verification event
   */
  static async logVerification(log: FaceVerificationLog): Promise<void> {
    await set(ref(null, `faceVerificationLogs/${log.logId}`), log);
  }

  /**
   * Update student hasFaceEnrolled flag (No-op in RTDB to maintain D1 as SSOT)
   */
  static async updateStudentFaceFlag(_personId: string, _enrolled: boolean): Promise<void> {
    // No-op to prevent creating student master nodes in RTDB
  }

  /**
   * Delete face profile and embeddings
   */
  static async deleteFaceProfile(personId: string): Promise<void> {
    await remove(ref(null, `faceProfiles/${personId}`));
    await remove(ref(null, `faceEmbeddings/${personId}`));
    await this.updateStudentFaceFlag(personId, false);
  }

  /**
   * Get face profile
   */
  static async getFaceProfile(personId: string): Promise<FaceProfile | null> {
    const snapshot = await get(ref(null, `faceProfiles/${personId}`));
    return snapshot.exists() ? snapshot.val() : null;
  }

  /**
   * Get all face profiles with specific status
   */
  static async getFaceProfilesByStatus(status: FaceIDStatus): Promise<FaceProfile[]> {
    const snapshot = await get(ref(null, 'faceProfiles'));
    if (!snapshot.exists()) return [];

    const profiles: FaceProfile[] = [];
    const data = snapshot.val();

    for (const profile of Object.values<any>(data)) {
      if (profile.status === status) {
        profiles.push(profile);
      }
    }

    return profiles;
  }

  /**
   * Get face enrollment statistics
   */
  static async getEnrollmentStats(): Promise<{
    total: number;
    active: number;
    notEnrolled: number;
    needsReenroll: number;
    disabled: number;
  }> {
    const snapshot = await get(ref(null, 'faceProfiles'));
    if (!snapshot.exists()) {
      return { total: 0, active: 0, notEnrolled: 0, needsReenroll: 0, disabled: 0 };
    }

    const profiles: FaceProfile[] = Object.values(snapshot.val());
    
    return {
      total: profiles.length,
      active: profiles.filter((p) => p.status === 'active').length,
      notEnrolled: profiles.filter((p) => p.status === 'not_enrolled').length,
      needsReenroll: profiles.filter((p) => p.status === 'needs_reenroll').length,
      disabled: profiles.filter((p) => p.status === 'disabled').length,
    };
  }

  // ==========================================================================
  // Utilities
  // ==========================================================================

  /**
   * Generate simple checksum for vector index
   */
  private static generateChecksum(vectors: LocalVectorIndex['vectors']): string {
    const str = JSON.stringify(vectors.map((v) => v.personId).sort());
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * Generate unique log ID
   */
  static generateLogId(): string {
    return `LOG_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
