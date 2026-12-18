/**
 * Konversi PDF materi menjadi gambar slide di browser (pdfjs-dist).
 * Dipisah dari komponen supaya halaman panel tidak memuat pustaka PDF
 * sampai panitia benar-benar mengunggah PDF.
 */

const LEBAR_TARGET_PX = 1600;
const KUALITAS_JPEG = 0.86;
const MAKS_HALAMAN = 200;

export const skalaRenderPdf = (lebarHalamanPoin: number, target = LEBAR_TARGET_PX): number => {
  if (!Number.isFinite(lebarHalamanPoin) || lebarHalamanPoin <= 0) return 1;
  return Math.min(Math.max(target / lebarHalamanPoin, 0.5), 3);
};

export const namaBerkasSlide = (dasar: string, nomor: number): string => {
  const bersih = (dasar || 'slide')
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'slide';
  return `${bersih}-h${String(nomor).padStart(2, '0')}.jpg`;
};

export interface ProgresPdf {
  selesai: number;
  total: number;
}

export async function renderPdfJadiGambar(
  file: File,
  onProgres?: (progres: ProgresPdf) => void,
): Promise<Blob[]> {
  const [pdfjs, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;

  const data = new Uint8Array(await file.arrayBuffer());
  let dokumen;
  try {
    dokumen = await pdfjs.getDocument({ data }).promise;
  } catch (err) {
    if ((err as { name?: string })?.name === 'PasswordException') {
      throw new Error('PDF berenkripsi kata sandi. Buka kuncinya lalu unggah ulang.');
    }
    throw new Error('Berkas PDF tidak dapat dibaca. Pastikan berkas tidak rusak.');
  }

  if (dokumen.numPages > MAKS_HALAMAN) {
    await dokumen.destroy();
    throw new Error(`PDF maksimal ${MAKS_HALAMAN} halaman. Pecah materinya menjadi beberapa berkas.`);
  }

  const hasil: Blob[] = [];
  try {
    for (let nomor = 1; nomor <= dokumen.numPages; nomor += 1) {
      const page = await dokumen.getPage(nomor);
      const dasar = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: skalaRenderPdf(dasar.width) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser tidak mendukung kanvas untuk konversi PDF.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          hasilBlob => (hasilBlob ? resolve(hasilBlob) : reject(new Error('Gagal mengubah halaman PDF menjadi gambar.'))),
          'image/jpeg',
          KUALITAS_JPEG,
        );
      });
      hasil.push(blob);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
      onProgres?.({ selesai: nomor, total: dokumen.numPages });
    }
  } finally {
    await dokumen.destroy();
  }
  return hasil;
}
