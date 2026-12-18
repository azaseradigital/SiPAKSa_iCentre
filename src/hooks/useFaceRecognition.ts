/**
 * ============================================================================
 * @deprecated DEPRECATED - Use useFaceRecognitionV2 instead
 * ============================================================================
 * 
 * This is the OLD Face Recognition Hook (V1).
 * 
 * ⚠️ WARNING: This hook is DEPRECATED and will be removed in a future release.
 * 
 * Please migrate to:
 *   import { useFaceRecognitionV2 } from '@/hooks/useFaceRecognitionV2';
 * 
 * V2 Benefits:
 *   - Local vector index (faster, offline-capable)
 *   - Encrypted cache
 *   - Better state management
 *   - Refresh mechanism
 * 
 * Migration Guide: See FACE_ID_MIGRATION_V1_TO_V2.md
 * ============================================================================
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { FaceRecognitionService, EnrolledStudentFace } from '@/services/faceRecognitionService';
import type { FaceMatcher } from '@vladmandic/face-api';

/**
 * @deprecated Use useFaceRecognitionV2 instead
 */
export function useFaceRecognition(autoLoad: boolean = true) {
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsReady, setModelsReady] = useState(FaceRecognitionService.isLoaded());
  const [loadingFaces, setLoadingFaces] = useState(false);
  const [enrolledFaces, setEnrolledFaces] = useState<EnrolledStudentFace[]>([]);
  const [error, setError] = useState<string | null>(null);

  const initModels = useCallback(async () => {
    if (FaceRecognitionService.isLoaded()) {
      setModelsReady(true);
      return;
    }
    setLoadingModels(true);
    setError(null);
    try {
      await FaceRecognitionService.loadModels('/models');
      setModelsReady(true);
    } catch (err: any) {
      console.error('Failed to load face-api models:', err);
      setError(err?.message || 'Gagal memuat model AI wajah');
    } finally {
      setLoadingModels(false);
    }
  }, []);

  const refreshEnrolledFaces = useCallback(async () => {
    setLoadingFaces(true);
    try {
      const list = await FaceRecognitionService.fetchAllFaceDescriptors();
      setEnrolledFaces(list);
    } catch (err: any) {
      console.error('Failed to fetch enrolled face descriptors:', err);
    } finally {
      setLoadingFaces(false);
    }
  }, []);

  useEffect(() => {
    if (autoLoad) {
      initModels();
      refreshEnrolledFaces();
    }
  }, [autoLoad, initModels, refreshEnrolledFaces]);

  const faceMatcher: FaceMatcher | null = useMemo(() => {
    if (!modelsReady || enrolledFaces.length === 0) return null;
    return FaceRecognitionService.buildFaceMatcher(enrolledFaces, 0.55); // 0.55 standard threshold for mobile/webcam
  }, [modelsReady, enrolledFaces]);

  // Map from studentId to EnrolledStudentFace for O(1) lookups
  const enrolledStudentMap = useMemo(() => {
    const map = new Map<string, EnrolledStudentFace>();
    for (const item of enrolledFaces) {
      map.set(item.studentId, item);
    }
    return map;
  }, [enrolledFaces]);

  return {
    loadingModels,
    modelsReady,
    loadingFaces,
    enrolledFaces,
    enrolledStudentMap,
    faceMatcher,
    error,
    initModels,
    refreshEnrolledFaces,
  };
}
