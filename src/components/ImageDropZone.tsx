import { useRef, useState, type ReactNode } from 'react';
import { Loader2, Upload } from 'lucide-react';

interface ImageDropZoneProps {
  onFiles: (files: FileList | File[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  uploading?: boolean;
  label?: string;
  sublabel?: string;
  compact?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Reusable drag-and-drop + click-to-browse image uploader for Admin panels.
 * Uses a drag counter ref so hovering over child elements never flickers the active ring.
 */
export function ImageDropZone({
  onFiles,
  multiple = false,
  disabled = false,
  uploading = false,
  label = 'Drag & drop image here, or click to browse',
  sublabel = 'PNG, JPG, WebP — max 5 MB',
  compact = false,
  className = '',
  children,
}: ImageDropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isBlocked = disabled || uploading;

  const extractImages = (list: FileList | null): File[] => {
    if (!list || list.length === 0) return [];
    const arr = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) return [];
    return multiple ? arr : [arr[0]];
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBlocked) return;
    dragDepth.current += 1;
    if (e.dataTransfer?.items?.length) {
      setDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBlocked) {
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
      return;
    }
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) {
      setDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragging(false);
    if (isBlocked) return;
    const files = extractImages(e.dataTransfer?.files ?? null);
    if (files.length > 0) {
      onFiles(files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = extractImages(e.target.files);
    if (files.length > 0) {
      onFiles(files);
    }
    e.target.value = '';
  };

  const openPicker = () => {
    if (!isBlocked) inputRef.current?.click();
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative rounded-xl border-2 border-dashed transition-all duration-150 ${
        dragging
          ? 'border-[#6500C8] bg-[#F8F5FF]/80 ring-4 ring-[#E9D9FF]'
          : 'border-slate-300 bg-slate-50/70 hover:border-[#008060]'
      } ${isBlocked ? 'opacity-75' : ''} ${className}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        disabled={isBlocked}
        onChange={handleInputChange}
        className="hidden"
      />

      {children ? (
        children
      ) : (
        <button
          type="button"
          onClick={openPicker}
          disabled={isBlocked}
          className={`flex w-full flex-col items-center justify-center rounded-xl text-center transition focus:outline-none disabled:cursor-not-allowed ${
            compact ? 'px-3 py-3' : 'px-4 py-5'
          }`}
        >
          {uploading ? (
            <Loader2 className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} animate-spin text-[#008060]`} />
          ) : (
            <Upload
              className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} transition-transform ${
                dragging ? 'scale-110 text-[#6500C8]' : 'text-slate-400'
              }`}
            />
          )}
          <span
            className={`mt-1.5 font-bold ${compact ? 'text-[11px]' : 'text-xs'} ${
              dragging ? 'text-[#6500C8]' : 'text-slate-700'
            }`}
          >
            {uploading ? 'Uploading...' : dragging ? 'Drop image here!' : label}
          </span>
          {!compact && sublabel && (
            <span className="mt-0.5 text-[11px] text-slate-400">{sublabel}</span>
          )}
        </button>
      )}

      {children && dragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-[#6500C8]/10 backdrop-blur-[1px]">
          <div className="flex items-center gap-2 rounded-xl bg-[#6500C8] px-4 py-2 text-xs font-bold text-white shadow-lg">
            <Upload className="h-4 w-4" />
            <span>Drop {multiple ? 'images' : 'image'} to upload</span>
          </div>
        </div>
      )}
    </div>
  );
}
