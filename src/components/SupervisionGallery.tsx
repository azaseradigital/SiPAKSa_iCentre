import React, { useState } from 'react';
import { X, Image as ImageIcon, Video, Trash2, ZoomIn } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

interface SupervisionGalleryProps {
  photos?: Array<string | null | undefined> | null;
  onDelete?: (photoUrl: string) => Promise<void>;
  readOnly?: boolean;
}

const SupervisionGallery: React.FC<SupervisionGalleryProps> = ({
  photos,
  onDelete,
  readOnly = false
}) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const validPhotos = Array.isArray(photos)
    ? photos.filter((photo): photo is string => typeof photo === 'string' && photo.trim().length > 0)
    : [];

  if (validPhotos.length === 0) {
    return (
      <div className="text-center py-6 text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
        <ImageIcon className="mx-auto mb-2 opacity-50" size={36} />
        <p className="text-xs">Belum ada dokumentasi foto/video</p>
      </div>
    );
  }

  const isVideo = (url: string | null | undefined) => {
    return typeof url === 'string' && (/\.(mp4|webm|mov)$/i.test(url) || url.startsWith('data:video'));
  };

  const handleDelete = async (photoUrl: string) => {
    if (!onDelete) return;

    const confirmed = await confirm({
      title: 'Hapus foto/video ini?',
      description: 'File dokumentasi akan dihapus dan tidak dapat dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    setDeleting(photoUrl);
    try {
      await onDelete(photoUrl);
    } catch (error) {
      console.error('Delete error:', error);
      toast({ title: 'Gagal menghapus file', variant: 'destructive' });
    } finally {
      setDeleting(null);
    }
  };

  const openLightbox = (index: number) => {
    setCurrentIndex(index);
    setLightboxOpen(true);
  };

  const closeLightbox = () => {
    setLightboxOpen(false);
  };

  const nextPhoto = () => {
    setCurrentIndex((prev) => (prev + 1) % validPhotos.length);
  };

  const prevPhoto = () => {
    setCurrentIndex((prev) => (prev - 1 + validPhotos.length) % validPhotos.length);
  };

  return (
    <>
      {/* Gallery Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {validPhotos.map((photo, index) => (
          <div key={index} className="relative group">
            <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              {isVideo(photo) ? (
                <video
                  src={photo}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => openLightbox(index)}
                />
              ) : (
                <img
                  src={photo}
                  alt={`Dokumentasi ${index + 1}`}
                  className="w-full h-full object-cover cursor-pointer"
                  onClick={() => openLightbox(index)}
                />
              )}

              {/* Overlay on hover */}
              <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center pointer-events-none">
                <button
                  type="button"
                  onClick={() => openLightbox(index)}
                  className="pointer-events-auto p-2 bg-white/90 text-slate-800 rounded-full shadow-md hover:scale-110 transition"
                >
                  <ZoomIn size={18} />
                </button>
              </div>
            </div>

            {/* Delete button */}
            {!readOnly && onDelete && (
              <button
                type="button"
                onClick={() => handleDelete(photo)}
                disabled={deleting === photo}
                className="absolute top-2 right-2 p-1.5 bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all shadow-md disabled:opacity-50 hover:bg-rose-700"
              >
                {deleting === photo ? (
                  <div className="animate-spin w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <Trash2 size={14} />
                )}
              </button>
            )}

            {/* Media type indicator */}
            <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-950/70 text-white text-[10px] rounded-md backdrop-blur-sm flex items-center gap-1 font-mono">
              {isVideo(photo) ? (
                <>
                  <Video size={10} /> Video
                </>
              ) : (
                <>
                  <ImageIcon size={10} /> Foto
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition"
          >
            <X size={20} />
          </button>

          {/* Navigation buttons */}
          {validPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prevPhoto();
                }}
                className="absolute left-4 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white text-xl font-bold transition"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  nextPhoto();
                }}
                className="absolute right-4 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white text-xl font-bold transition"
              >
                ›
              </button>
            </>
          )}

          {/* Media content */}
          <div
            className="max-w-5xl max-h-[85vh] w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {isVideo(validPhotos[currentIndex]) ? (
              <video
                src={validPhotos[currentIndex]}
                controls
                autoPlay
                className="w-full h-full max-h-[85vh] object-contain rounded-xl"
              />
            ) : (
              <img
                src={validPhotos[currentIndex]}
                alt={`Dokumentasi ${currentIndex + 1}`}
                className="w-full h-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
              />
            )}
          </div>

          {/* Counter */}
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 px-4 py-1.5 bg-slate-900/80 text-white text-xs font-bold rounded-full border border-slate-700">
            {currentIndex + 1} / {validPhotos.length}
          </div>
        </div>
      )}
    </>
  );
};

export default SupervisionGallery;
