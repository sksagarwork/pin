import React, { useEffect, useState } from 'react';
import { getImageFile } from '../storage/indexedDb';
import { Image as ImageIcon } from 'lucide-react';

interface DbImagePreviewProps {
  id: string;
  className?: string;
  alt?: string;
}

export function DbImagePreview({ id, className = "w-full h-full object-cover", alt = "Pinterest upload" }: DbImagePreviewProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setIsLoading(true);
      try {
        const url = await getImageFile(id);
        if (active) {
          setDataUrl(url);
        }
      } catch (err) {
        console.error('Error loading image from DB', err);
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center bg-[#111] animate-pulse w-full h-full">
        <div className="w-4 h-4 border-2 border-t-transparent border-[#e60023] rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div className="flex items-center justify-center bg-[#1e1e1e] w-full h-full text-[#737373]">
        <ImageIcon className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
    />
  );
}
