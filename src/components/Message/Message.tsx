'use client';

import { useState } from 'react';
import { Copy, Check, RefreshCw, Trash2, FileText, User, Sparkles } from 'lucide-react';
import type { ChatMessage } from '@/types';
import { Markdown } from './Markdown';
import { ImagePreview } from '@/components/ImagePreview/ImagePreview';
import { formatBytes } from '@/utils/format';
import { copyText } from '@/utils/clipboard';
import { cn } from '@/utils/cn';

interface MessageProps {
  message: ChatMessage;
  streaming?: boolean;
  onRegenerate?: () => void;
  onDelete?: () => void;
}

export function Message({ message, streaming, onRegenerate, onDelete }: MessageProps) {
  const isUser = message.role === 'user';
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (await copyText(message.content)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  const imageAttachments =
    message.attachments?.filter((a) => a.kind === 'image' && a.dataUrl) ?? [];
  const fileAttachments = message.attachments?.filter((a) => a.kind === 'file') ?? [];

  return (
    <div className={cn('group fade-in flex w-full gap-3', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser && (
        <div
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{ background: 'var(--accent)', color: '#fff' }}
        >
          <Sparkles size={16} />
        </div>
      )}

      <div className={cn('flex max-w-[85%] flex-col', isUser ? 'items-end' : 'items-start')}>
        {/* attachments */}
        {imageAttachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {imageAttachments.map((a) => (
              <ImagePreview key={a.id} src={a.dataUrl!} alt={a.name} />
            ))}
          </div>
        )}
        {fileAttachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {fileAttachments.map((a) => (
              <div
                key={a.id}
                className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm"
                style={{ borderColor: 'var(--border)', background: 'var(--bg-elev)' }}
              >
                <FileText size={16} />
                <span className="max-w-[180px] truncate">{a.name}</span>
                <span style={{ color: 'var(--text-muted)' }}>{formatBytes(a.size)}</span>
              </div>
            ))}
          </div>
        )}

        {/* bubble / content */}
        {isUser ? (
          message.content ? (
            <div
              className="whitespace-pre-wrap rounded-bubble px-4 py-2.5"
              style={{ background: 'var(--bubble-user)' }}
            >
              {message.content}
            </div>
          ) : null
        ) : (
          <div className="w-full">
            {message.images && message.images.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {message.images.map((src, i) => (
                  <ImagePreview key={i} src={src} alt="generated" downloadable />
                ))}
              </div>
            )}
            {message.content && (
              <div className={cn(streaming && !message.content ? '' : '', message.error && 'text-red-500')}>
                <span className={streaming ? 'nova-cursor' : ''}>
                  <Markdown content={message.content} />
                </span>
              </div>
            )}
            {streaming && !message.content && (!message.images || message.images.length === 0) && (
              <div className="flex gap-1 py-2" style={{ color: 'var(--text-muted)' }}>
                <span className="animate-pulse">思考中…</span>
              </div>
            )}
          </div>
        )}

        {/* action bar */}
        {!streaming && (message.content || (message.images?.length ?? 0) > 0) && (
          <div
            className="mt-1 flex items-center gap-2 opacity-0 transition group-hover:opacity-100"
            style={{ color: 'var(--text-muted)' }}
          >
            <button onClick={copy} title="复制" type="button" className="hover:opacity-70">
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            {!isUser && onRegenerate && (
              <button onClick={onRegenerate} title="重新生成" type="button" className="hover:opacity-70">
                <RefreshCw size={15} />
              </button>
            )}
            {onDelete && (
              <button onClick={onDelete} title="删除" type="button" className="hover:opacity-70">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <div
          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{ background: 'var(--bg-elev)' }}
        >
          <User size={16} />
        </div>
      )}
    </div>
  );
}
