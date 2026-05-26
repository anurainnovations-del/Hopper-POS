import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";

interface ImageUploadProps {
  currentImageUrl?: string;
  onImageSelect?: (file: File) => void;
  onImageRemove?: () => void;
  loading?: boolean;
  className?: string;
}
export default function ImageUpload({
  currentImageUrl,
  onImageSelect,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onImageRemove,
  loading = false,
  className = "",
}: ImageUploadProps) {
  const [, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const displayImageUrl = previewUrl || currentImageUrl;
  const [imageLoading, setImageLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/^image\/(jpeg|jpg|png)$/)) {
      alert("Please select a JPG or PNG image file");
      return;
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert("Image file size must be less than 10MB");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setSelectedFile(file);
    onImageSelect?.(file);
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  }

  useEffect(() => {
    if (displayImageUrl) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setImageLoading(true);
    } else {
      setImageLoading(false);
    }
  }, [displayImageUrl]);

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="relative" onClick={loading ? undefined : triggerFileSelect}>
        {displayImageUrl ? (
          <div className="relative group cursor-pointer">
            <div className="w-full h-75 bg-(--secondary)/5 rounded-xl overflow-hidden border-2 border-(--secondary)/20 relative hover:border-accent transition-colors">
              <Image
                src={displayImageUrl}
                alt="Item preview"
                fill
                unoptimized={displayImageUrl.startsWith('blob:')}
                className="object-cover"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                onLoad={() => setImageLoading(false)}
              />
            </div>
            {(loading || imageLoading) ? (
              <div className="absolute inset-0 bg-black/40 rounded-xl flex flex-col items-center justify-center">
                <Loader2 size={32} className="text-white animate-spin" />
                <span className="text-white font-medium text-sm mt-2">{loading ? 'Uploading...' : 'Loading...'}</span>
              </div>
            ) : (
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors rounded-xl flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 text-white font-semibold text-sm bg-black/50 px-4 py-2 rounded-lg transition-opacity">
                  Click to change
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="group w-full h-48 border-2 border-dashed border-(--secondary)/50 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-accent hover:bg-(--accent)/5 transition-all">
            <div className="flex flex-col items-center">
              <svg
                className="w-12 h-12 text-(--secondary)/50 mb-3 group-hover:text-accent"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              <span className="text-sm font-medium text-(--secondary)/50 mb-1 group-hover:text-accent">
                Click to upload image
              </span>
              <span className="text-xs text-(--secondary)/50 group-hover:text-accent">
                JPG or PNG, max 10MB
              </span>
            </div>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
