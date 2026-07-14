'use client';

import { useEffect, useState } from 'react';
import { Download, X, ImageOff } from 'lucide-react';
import { getBlob, isIdbRef } from '@/services/imageStore';

interface ImagePreviewProps {
  src: string;
  alt?: string;
  downloadable?: boolean;
}

export function ImagePreview({ src, alt = '', downloadable }: ImagePreviewProps) {
  const [open, setOpen] = useState(false);

  // Resolve IndexedDB refs to a blob object URL for display.
  const [resolved, setResolved] = useState<string | null>(
    isIdbRef(src) ? null : src,
  );
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isIdbRef(src)) {
      setResolved(src);
      return;
    }
    let objectUrl: string | null = null;
    let cancelled = false;
    setResolved(null);
    setMissing(false);
    getBlob(src)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setMissing(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setResolved(objectUrl);
      })
      .catch(() => !cancelled && setMissing(true));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  const download = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const target = resolved || src;
    try {
      const res = await fetch(target);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `novachat-image-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback: open in new tab
      window.open(target, '_blank');
    }
  };

  // Missing blob (cleared history / evicted): show a placeholder tile.
  if (missing) {
    return (
      <div
        className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-xl border text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
      >
        <ImageOff size={22} />
        图片已失效
      </div>
    );
  }

  // Still loading the blob from IndexedDB.
  if (!resolved) {
    return (
      <div
        className="h-40 w-40 animate-pulse rounded-xl border"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-elev)' }}
      />
    );
  }

  return (
    <>
      <div className="group relative inline-block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolved}
          alt={alt}
          loading="lazy"
          onClick={() => setOpen(true)}
          className="max-h-80 max-w-full cursor-zoom-in rounded-xl border"
          style={{ borderColor: 'var(--border)' }}
        />
        {downloadable && (
          <button
            onClick={download}
            className="absolute right-2 top-2 rounded-lg bg-black/60 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
            title="下载"
            type="button"
          >
            <Download size={16} />
          </button>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(false)}
        >
          <button
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white"
            onClick={() => setOpen(false)}
            type="button"
          >
            <X size={22} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolved}
            alt={alt}
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {downloadable && (
            <button
              onClick={download}
              className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-lg bg-white/10 px-4 py-2 text-sm text-white hover:bg-white/20"
              type="button"
            >
              <Download size={16} className="mr-1 inline" /> 下载
            </button>
          )}
        </div>
      )}
    </>
  );
}
