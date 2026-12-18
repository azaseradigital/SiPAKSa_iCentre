/**
 * Custom Hook for Face Recognition V2
 * Manages local vector index, models loading, and state
 */

import { useState, useEffect, useCallback } from 'react';
import { FaceRecognitionV2, LocalVectorIndex, FaceProfile, FaceIDStatus } from '@/services/faceRecognitionServiceV2';
import { getDeviceId } from '@/utils/encryption';

interface UseFaceRecognitionV2Options {
  autoLoad?: boolean;
  scopedPersonIds?: string[];
}

export function useFaceRecognitionV2(options: UseFaceRecognitionV2Options = {}) {
  const { autoLoad = true, scopedPersonIds } = options;

  const [isModelLoading, setIsModelLoading] = useState(false);
  const [modelsReady, setModelsReady] = useState(FaceRecognitionV2.isReady());
  
  const [isIndexLoading, setIsIndexLoading] = useState(false);
  const [localIndex, setLocalIndex] = useState<LocalVectorIndex | null>(null);
  
  const [error, setError] = useState<string | null>(null);

  // Load AI models
  const loadModels = useCallback(async () => {
    if (FaceRecognitionV2.isReady()) {
      setModelsReady(true);
      return;
    }

    setIsModelLoading(true);
    setError(null);

    try {
      await FaceRecognitionV2.loadModels();
      setModelsReady(true);
      console.log('[useFaceRecognitionV2] ✓ Models loaded');
    } catch (err: any) {
      console.error('[useFaceRecognitionV2] Model loading failed:', err);
      setError(err?.message || 'Gagal memuat model AI');
    } finally {
      setIsModelLoading(false);
    }
  }, []);

  // Load local vector index
  const loadIndex = useCallback(async (forceRefresh: boolean = false) => {
    setIsIndexLoading(true);
    setError(null);

    try {
      const deviceId = getDeviceId();
      let index: LocalVectorIndex | null = null;

      if (!forceRefresh) {
        // Try loading from cache first
        index = FaceRecognitionV2.loadLocalIndex(deviceId);
      }

      if (!index || forceRefresh) {
        // Build from Firebase
        console.log('[useFaceRecognitionV2] Building index from Firebase...');
        index = await FaceRecognitionV2.buildLocalIndex(scopedPersonIds);
        FaceRecognitionV2.saveLocalIndex(index, deviceId);
      }

      setLocalIndex(index);
      console.log(`[useFaceRecognitionV2] ✓ Index loaded (${index.personCount} persons)`);
    } catch (err: any) {
      console.error('[useFaceRecognitionV2] Index loading failed:', err);
      setError(err?.message || 'Gagal memuat database wajah');
    } finally {
      setIsIndexLoading(false);
    }
  }, [scopedPersonIds]);

  // Refresh index (force download from Firebase)
  const refreshIndex = useCallback(async () => {
    await loadIndex(true);
  }, [loadIndex]);

  // Clear local index
  const clearIndex = useCallback(() => {
    FaceRecognitionV2.clearLocalIndex();
    setLocalIndex(null);
  }, []);

  // Auto-load on mount
  useEffect(() => {
    if (autoLoad) {
      loadModels();
      loadIndex();
    }
  }, [autoLoad, loadModels, loadIndex]);

  // Get enrollment stats
  const getStats = useCallback(async () => {
    return await FaceRecognitionV2.getEnrollmentStats();
  }, []);

  return {
    // State
    isModelLoading,
    modelsReady,
    isIndexLoading,
    localIndex,
    error,

    // Actions
    loadModels,
    loadIndex,
    refreshIndex,
    clearIndex,
    getStats,
  };
}
