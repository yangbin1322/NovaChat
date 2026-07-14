'use client';

import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import type { Chat as ChatType } from '@/types';
import { useChatStore } from '@/stores/chatStore';
import { Message } from '@/components/Message/Message';
import { Composer } from '@/components/FileUpload/Composer';
import { useChat, type SendPayload } from '@/hooks/useChat';
import { isIdbRef, refToDataUrl } from '@/services/imageStore';

interface ChatProps {
  chat: ChatType;
}

export function Chat({ chat }: ChatProps) {
  const { send, stop, isStreaming } = useChat();
  const deleteMessage = useChatStore((s) => s.deleteMessage);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const lastMessage = chat.messages[chat.messages.length - 1];

  // Auto-scroll to bottom on new content.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.messages.length, lastMessage?.content]);

  const handleSend = (payload: SendPayload) => {
    send(chat.id, payload);
  };

  const handleRegenerate = async (assistantIndex: number) => {
    // Rebuild the last user turn and re-send.
    const assistantMsg = chat.messages[assistantIndex];
    if (!assistantMsg) return;
    // find the user message before it
    let userIdx = assistantIndex - 1;
    while (userIdx >= 0 && chat.messages[userIdx].role !== 'user') userIdx--;
    if (userIdx < 0) return;
    const userMsg = chat.messages[userIdx];

    // Resolve any IndexedDB image refs back to real data URLs BEFORE deleting
    // the message (deletion garbage-collects the underlying blobs).
    const imgAtts =
      userMsg.attachments?.filter((a) => a.kind === 'image' && a.dataUrl) ?? [];
    const images = (
      await Promise.all(
        imgAtts.map(async (a) => {
          const dataUrl = isIdbRef(a.dataUrl)
            ? await refToDataUrl(a.dataUrl!)
            : a.dataUrl!;
          if (!dataUrl) return null;
          return { dataUrl, name: a.name, size: a.size, mime: a.mime };
        }),
      )
    ).filter((x): x is NonNullable<typeof x> => !!x);

    // Remove the assistant + original user message, then re-send. File text was
    // already folded into the original user content, so replay that text.
    deleteMessage(chat.id, assistantMsg.id);
    deleteMessage(chat.id, userMsg.id);
    send(chat.id, { text: userMsg.content, images, files: [] });
  };

  const isEmpty = chat.messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        {isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: 'var(--accent)', color: '#fff' }}
            >
              <Sparkles size={28} />
            </div>
            <h1 className="text-2xl font-semibold">有什么可以帮你的吗？</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              当前模型：{chat.model || '未选择'}
            </p>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
            {chat.messages.map((m, i) => {
              const streaming =
                isStreaming && i === chat.messages.length - 1 && m.role === 'assistant';
              return (
                <Message
                  key={m.id}
                  message={m}
                  streaming={streaming}
                  onRegenerate={
                    m.role === 'assistant' && !isStreaming
                      ? () => handleRegenerate(i)
                      : undefined
                  }
                  onDelete={!isStreaming ? () => deleteMessage(chat.id, m.id) : undefined}
                />
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <Composer
        model={chat.model}
        isStreaming={isStreaming}
        onSend={handleSend}
        onStop={stop}
      />
    </div>
  );
}
