import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://lifaiqyhtnizimaijofz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxpZmFpcXlodG5pemltYWlqb2Z6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU1NDg3OTUsImV4cCI6MjEwMTEyNDc5NX0.s8to4t7eJ8HCiwQ0v3QdSkfCckk62DOr_r9CD_4P0Vs';

export const supabaseStorage = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Nama bucket untuk audio PPAK
export const PPAK_AUDIO_BUCKET = 'audio ppak';

/**
 * Upload audio Blob/File ke Supabase Storage dan kembalikan public URL permanen.
 * File disimpan di bucket: ppak-audio/{fileName}
 */
export const uploadAudioToSupabase = async (
  audioInput: Blob | File,
  fileName?: string
): Promise<string> => {
  const name = fileName || `audio_${Date.now()}`;
  const filePath = `recordings/${name}`;

  const { error } = await supabaseStorage.storage
    .from(PPAK_AUDIO_BUCKET)
    .upload(filePath, audioInput, {
      cacheControl: '3600',
      upsert: true,
      contentType: audioInput.type || 'audio/webm',
    });

  if (error) {
    throw new Error(`Supabase upload gagal: ${error.message}`);
  }

  const { data } = supabaseStorage.storage
    .from(PPAK_AUDIO_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
};
