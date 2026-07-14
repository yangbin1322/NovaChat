'use client';

import { useCallback, useRef, useState } from 'react';
import { nanoid } from 'nanoid';
import { ArrowUp, ImagePlus, Loader2, Paperclip, Square, X, FileText } from 'lucide-react';
import {
  imageToDataUrl,
  isImageFile,
  parseFile,
  SUPPORTED_FILE_TYPES,
  SUPPORTED_IMAGE_TYPES,
} from '@/services/file';
import { formatBytes } from '@/utils/format';
import { isImageGenerationModel } from '@/services/modelCapabilities';
import type { SendPayload } from '@/hooks/useChat';
import { cn } from '@/utils/cn';

interface ComposerProps {
  model: string;
  isStreaming: boolean;
  onSend: (payload: SendPayload) => void;
  onStop: () => void;
}

interface PendingImage {
  id: string;
  dataUrl: string;
  name: string;
  size: number;
  mime: string;
}
interface PendingFile {
  id: string;
  name: string;
  text: string;
  size: number;
  mime: string;
  loading?: boolean;
}

export function Composer({ model, isStreaming, onSend, onStop }: ComposerProps) {
  const [text, setText] = useState('');
  const [images, setImages] = useState<PendingImage[]>([]);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageModel = isImageGenerationModel(model);

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  };

  const handleFiles = useCallback(async (fileList: FileList | File[]) => {
    setError(null);
    for (const file of Array.from(fileList)) {
      if (isImageFile(file)) {
        try {
          const dataUrl = await imageToDataUrl(file);
          setImages((prev) => [
            ...prev,
            { id: nanoid(), dataUrl, name: file.name, size: file.size, mime: file.type },
          ]);
        } catch (e) {
          setError((e as Error).message);
        }
      } else {
        const id = nanoid();
        setFiles((prev) => [
          ...prev,
          { id, name: file.name, text: '', size: file.size, mime: file.type, loading: true },
        ]);
        try {
          const parsed = await parseFile(file);
          setFiles((prev) =>
            prev.map((f) => (f.id === id ? { ...f, text: parsed.text, loading: false } : f)),
          );
        } catch (e) {
          setError((e as Error).message);
          setFiles((prev) => prev.filter((f) => f.id !== id));
        }
      }
    }
  }, []);

  const canSend =
    !isStreaming &&
    (text.trim().length > 0 || images.length > 0 || files.some((f) => !f.loading)) &&
    !files.some((f) => f.loading);

  const doSend = () => {
    if (!canSend) return;
    onSend({
      text,
      images: images.map(({ dataUrl, name, size, mime }) => ({ dataUrl, name, size, mime })),
      files: files
        .filter((f) => !f.loading)
        .map(({ name, text, size, mime }) => ({ name, text, size, mime })),
    });
    setText('');
    setImages([]);
    setFiles([]);
    setTimeout(resize, 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      doSend();
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  };

  const onPaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData.files;
    if (items && items.length) handleFiles(items);
  };

  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-4">
      {error && (
        <div className="mb-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-500">
          {error}
        </div>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'rounded-3xl border p-2 transition',
          dragging && 'ring-2 ring-offset-2',
        )}
        style={{
          background: 'var(--bg-elev)',
          borderColor: dragging ? 'var(--accent)' : 'var(--border)',
        }}
      >
        {(images.length > 0 || files.length > 0) && (
          <div className="mb-2 flex flex-wrap gap-2 px-1 pt-1">
            {images.map((img) => (
              <div key={img.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.dataUrl}
                  alt={img.name}
                  className="h-16 w-16 rounded-lg border object-cover"
                  style={{ borderColor: 'var(--border)' }}
                />
                <button
                  onClick={() => setImages((p) => p.filter((i) => i.id !== img.id))}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-black/70 p-0.5 text-white"
                  type="button"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {files.map((f) => (
              <div
                key={f.id}
                className="relative flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
              >
                {f.loading ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                <div className="flex flex-col">
                  <span className="max-w-[160px] truncate">{f.name}</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {f.loading ? '解析中…' : formatBytes(f.size)}
                  </span>
                </div>
                <button
                  onClick={() => setFiles((p) => p.filter((i) => i.id !== f.id))}
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-black/70 p-0.5 text-white"
                  type="button"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2">
          {/* image button */}
          <button
            onClick={() => imageInputRef.current?.click()}
            title="上传图片"
            type="button"
            className="rounded-full p-2 transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ImagePlus size={20} />
          </button>
          <input
            ref={imageInputRef}
            type="file"
            accept={SUPPORTED_IMAGE_TYPES.map((t) => `.${t}`).join(',')}
            multiple
            hidden
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />

          {/* file button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="上传文件"
            type="button"
            className="rounded-full p-2 transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Paperclip size={20} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={SUPPORTED_FILE_TYPES.map((t) => `.${t}`).join(',')}
            multiple
            hidden
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
          />

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              resize();
            }}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            rows={1}
            placeholder={imageModel ? '描述要生成的图片…' : '发送消息给 NovaChat…'}
            className="max-h-[200px] flex-1 resize-none bg-transparent py-2 leading-6 outline-none"
          />

          {isStreaming ? (
            <button
              onClick={onStop}
              title="停止"
              type="button"
              className="rounded-full p-2.5 text-white transition"
              style={{ background: 'var(--accent)' }}
            >
              <Square size={18} fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={doSend}
              disabled={!canSend}
              title="发送"
              type="button"
              className="rounded-full p-2.5 text-white transition disabled:opacity-30"
              style={{ background: 'var(--accent)' }}
            >
              <ArrowUp size={18} />
            </button>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        Enter 发送 · Shift+Enter 换行{imageModel && ' · 当前为图片生成模型'}
      </p>
    </div>
  );
}
