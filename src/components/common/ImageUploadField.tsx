import { Image as ImageIcon, Link2, Trash2, Upload } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '@/utils/cn';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  onUpload: (file: File) => Promise<string>;
  placeholder?: string;
  aspectClass?: string;
  helperText?: string;
  disabled?: boolean;
  allowUrlFallback?: boolean;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  onUpload,
  placeholder = 'https://... or /images/...',
  aspectClass = 'aspect-square',
  helperText,
  disabled = false,
  allowUrlFallback = true,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const processFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, WebP, or AVIF).');
      return;
    }
    setIsUploading(true);
    setUploadError(null);
    try {
      const publicUrl = await onUpload(file);
      onChange(publicUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="font-display block text-xs font-bold uppercase">
          {label}
        </label>
        {allowUrlFallback && (
          <button
            type="button"
            onClick={() => setShowUrlInput((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-brand-muted hover:text-brand-black"
          >
            <Link2 className="h-3 w-3" aria-hidden="true" />
            <span>{showUrlInput ? 'Hide URL' : 'Use Image URL'}</span>
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !isUploading) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (disabled || isUploading) return;
          const file = e.dataTransfer.files?.[0];
          void processFile(file);
        }}
        className={cn(
          'flex flex-col gap-3 rounded-xs border p-3 transition-colors sm:flex-row sm:items-center',
          isDragging ? 'border-brand-black bg-brand-offwhite' : 'border-brand-border bg-brand-white'
        )}
      >
        <div
          className={cn(
            'relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xs border border-brand-border bg-brand-surface',
            aspectClass === 'aspect-video' && 'w-32'
          )}
        >
          {value ? (
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-6 w-6 text-brand-grey" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-2">
          <label
            htmlFor={inputId}
            className={cn(
              'font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-brand-black bg-brand-white px-3 py-2 text-xs font-bold uppercase text-brand-black transition-colors hover:bg-brand-offwhite',
              (disabled || isUploading) && 'pointer-events-none opacity-50'
            )}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isUploading ? 'Uploading...' : value ? 'Change Photo' : 'Upload Photo'}</span>
            <input
              id={inputId}
              name={inputId}
              type="file"
              accept="image/*"
              disabled={disabled || isUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                void processFile(file);
              }}
              className="sr-only"
            />
          </label>

          {value && (
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => onChange('')}
              className="font-display inline-flex cursor-pointer items-center gap-1 rounded-xs border border-brand-border px-3 py-2 text-xs font-bold uppercase text-brand-muted transition-colors hover:border-brand-black hover:text-brand-black disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove Photo</span>
            </button>
          )}

          <p className="w-full text-[11px] text-brand-muted">
            {helperText || 'Drag and drop an image here, or click to upload to Supabase Storage.'}
          </p>
        </div>
      </div>

      {showUrlInput && (
        <input
          id={`${inputId}-url`}
          name={`${inputId}-url`}
          aria-label={`${label} URL`}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xs border border-brand-border px-3 py-1.5 text-xs focus:border-brand-black focus:outline-none"
        />
      )}

      {uploadError && (
        <p role="alert" className="text-xs text-red-700">
          {uploadError}
        </p>
      )}
    </div>
  );
}
