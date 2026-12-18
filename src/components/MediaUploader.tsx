import React, { useState } from 'react';
import { Upload, X, Image as ImageIcon, Video, Loader2 } from 'lucide-react';
import { uploadToCloudinary } from '@/services/cloudinaryService';
import { useToast } from '@/components/ui/use-toast';

interface MediaUploaderProps {
  onUpload: (files: File[], dataUrls: string[]) => Promise<void>;
  maxFiles?: number;
  accept?: string;
  disabled?: boolean;
}


const MediaUploader: React.FC<MediaUploaderProps> = ({
  onUpload,
  maxFiles = 10,
  accept = 'image/*',
  disabled = false
}) => {
  const { toast } = useToast();
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ file: File; url: string; type: 'image' | 'video' }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    const totalFiles = selectedFiles.length + fileArray.length;

    if (totalFiles > maxFiles) {
      toast({ title: `Maksimal ${maxFiles} file`, variant: 'destructive' });
      return;
    }

    const newPreviews = fileArray.map(file => {
      const url = URL.createObjectURL(file);
      const type = file.type.startsWith('image/') ? 'image' : 'video';
      return { file, url, type: type as 'image' | 'video' };
    });

    setSelectedFiles([...selectedFiles, ...fileArray]);
    setPreviews([...previews, ...newPreviews]);
  };

  const handleRemoveFile = (index: number) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    const newPreviews = previews.filter((_, i) => i !== index);

    URL.revokeObjectURL(previews[index].url);

    setSelectedFiles(newFiles);
    setPreviews(newPreviews);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    setUploading(true);
    try {
      const urls = await Promise.all(
        selectedFiles.map(file => uploadToCloudinary(file))
      );
      await onUpload(selectedFiles, urls);

      previews.forEach(p => URL.revokeObjectURL(p.url));
      setSelectedFiles([]);
      setPreviews([]);
    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: 'Gagal mengunggah foto',
        description: 'Silakan coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
          dragActive 
            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30' 
            : 'border-slate-300 dark:border-slate-700 hover:border-emerald-400 bg-slate-50/50 dark:bg-slate-900/50'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => !disabled && document.getElementById('supervision-media-input')?.click()}
      >
        <input
          id="supervision-media-input"
          type="file"
          multiple
          accept={accept}
          onChange={(e) => handleFileSelect(e.target.files)}
          className="hidden"
          disabled={disabled}
        />

        <Upload className="mx-auto mb-2 text-slate-400 dark:text-slate-500" size={32} />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Klik atau seret foto dokumentasi ke sini
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Format Foto (JPG, PNG, WebP) • Maksimal {maxFiles} file
        </p>
      </div>

      {/* Preview Grid */}
      {previews.length > 0 && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {previews.length} foto dipilih
            </p>
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading || disabled}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="animate-spin" size={14} />
                  Mengunggah Foto...
                </>
              ) : (
                <>
                  <Upload size={14} />
                  Simpan Semua Foto
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {previews.map((preview, index) => (
              <div key={index} className="relative group">
                <div className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  {preview.type === 'image' ? (
                    <img
                      src={preview.url}
                      alt={`Preview ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Video size={36} className="text-slate-400" />
                    </div>
                  )}
                </div>

                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => handleRemoveFile(index)}
                  className="absolute top-2 right-2 p-1 bg-rose-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                  disabled={uploading}
                >
                  <X size={14} />
                </button>

                {/* File size indicator */}
                <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-950/70 text-white text-[10px] rounded-md font-mono backdrop-blur-sm">
                  {preview.type === 'image' ? (
                    <ImageIcon size={10} className="inline mr-1" />
                  ) : (
                    <Video size={10} className="inline mr-1" />
                  )}
                  {preview.file.size > 1024 * 1024
                    ? `${(preview.file.size / (1024 * 1024)).toFixed(1)}MB`
                    : `${(preview.file.size / 1024).toFixed(0)}KB`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaUploader;
