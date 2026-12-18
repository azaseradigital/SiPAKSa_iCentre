const CLOUD_NAME = 'bqd9a4h4';
const UPLOAD_PRESET = 'sipaksa';
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

/**
 * Upload satu file gambar ke Cloudinary menggunakan unsigned upload preset.
 * Mengembalikan secure_url dari Cloudinary.
 */
export const uploadToCloudinary = async (file: File, folder = 'sipaksa/supervisi'): Promise<string> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', folder);

  const response = await fetch(UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Cloudinary upload gagal: ${err?.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.secure_url as string;
};

/**
 * Upload beberapa file sekaligus, mengembalikan array URL.
 */
export const uploadMultipleToCloudinary = async (
  files: File[],
  folder = 'sipaksa/supervisi'
): Promise<string[]> => {
  return Promise.all(files.map(f => uploadToCloudinary(f, folder)));
};

/**
 * Fetch URL gambar (Cloudinary atau lainnya) dan konversi ke data URL base64.
 * Dipakai oleh PDF generator agar jsPDF bisa addImage() dari URL.
 */
export const fetchImageAsBase64 = (url: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas context tidak tersedia'));
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error(`Gagal load gambar: ${url}`));
    img.src = url;
  });
};

/**
 * Cek apakah string adalah URL Cloudinary.
 */
export const isCloudinaryUrl = (str: string): boolean =>
  typeof str === 'string' && str.includes('cloudinary.com');

/**
 * Cek apakah string adalah base64 data URL gambar.
 */
export const isBase64Image = (str: string): boolean =>
  typeof str === 'string' && str.startsWith('data:image/');
