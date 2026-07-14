'use client';

import { useCallback, useRef, useState } from 'react';
import { nanoid } from 'nanoid';
import { useChatStore } from '@/stores/chatStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { streamChat, type ApiMessage } from '@/services/openai';
import { generateImage, editImage, dataUrlToBlob } from '@/services/image';
import { getCapabilities } from '@/services/modelCapabilities';
import { putBlob, putImageSource } from '@/services/imageStore';
import { expandParts } from '@/services/history';
import type { Attachment, ChatMessage, ContentPart } from '@/types';

export interface SendPayload {
  text: string;
  images: { dataUrl: string; name: string; size: number; mime: string }[];
  files: { name: string; text: string; size: number; mime: string }[];
}

export function useChat() {
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(async (chatId: string, payload: SendPayload) => {
    const { chats } = useChatStore.getState();
    const chat = chats.find((c) => c.id === chatId);
    if (!chat) return;

    const { baseUrl, apiKey, systemPrompt } = useSettingsStore.getState();
    const config = { baseUrl, apiKey };
    const store = useChatStore.getState();

    // ---- Build attachments + multimodal parts + folded file text ----
    // `parts` (persisted on the message) hold small idb: refs; history replay
    // expands them back to data URLs before sending to the API.
    const attachments: Attachment[] = [];
    const parts: ContentPart[] = [];

    let folded = '';
    if (payload.files.length > 0) {
      for (const f of payload.files) {
        folded += `文件内容（${f.name}）：\n${f.text}\n--------\n`;
        attachments.push({
          id: nanoid(),
          kind: 'file',
          name: f.name,
          mime: f.mime,
          size: f.size,
          textPreview: f.text.slice(0, 200),
        });
      }
    }

    const userText = payload.text.trim();
    const combinedText = folded
      ? `${folded}\n用户问题：\n${userText || '（见上文文件内容）'}`
      : userText;

    if (combinedText) {
      parts.push({ type: 'text', text: combinedText });
    }
    // Persist each uploaded image to IndexedDB; keep only the ref on the message.
    for (const img of payload.images) {
      let ref = img.dataUrl;
      try {
        ref = await putBlob(dataUrlToBlob(img.dataUrl));
      } catch {
        // IndexedDB unavailable — fall back to keeping the data URL inline.
      }
      parts.push({ type: 'image_url', image_url: { url: ref } });
      attachments.push({
        id: nanoid(),
        kind: 'image',
        name: img.name,
        mime: img.mime,
        size: img.size,
        dataUrl: ref,
      });
    }

    const userMessage: ChatMessage = {
      id: nanoid(),
      role: 'user',
      content: userText || (folded ? '（发送了文件）' : ''),
      attachments: attachments.length ? attachments : undefined,
      parts: parts.length ? parts : undefined,
      createdAt: Date.now(),
    };
    store.addMessage(chatId, userMessage);

    const assistantId = nanoid();
    store.addMessage(chatId, {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: chat.model,
    });

    const setAssistant = (patch: Partial<ChatMessage>) =>
      useChatStore.getState().updateMessage(chatId, assistantId, patch);

    // Persist AI-produced images to IndexedDB; return idb: refs for the message.
    const persistResults = async (urls: string[]): Promise<string[]> => {
      const refs: string[] = [];
      for (const u of urls) {
        try {
          refs.push(await putImageSource(u));
        } catch {
          refs.push(u); // fall back to the raw URL
        }
      }
      return refs;
    };

    setIsStreaming(true);

    // ------------------------------------------------------------------
    // Multimodal router: choose the right OpenAI endpoint based on the
    // active model's capabilities + whether an image was uploaded + intent.
    // ------------------------------------------------------------------
    const caps = getCapabilities(chat.model);
    const hasImage = payload.images.length > 0;
    const promptText = combinedText || userText;

    // Build the assistant text: revised prompt (if any) below the image.
    const buildImageContent = (
      hadImages: boolean,
      revisedPrompt?: string,
    ): string => {
      if (!hadImages) return '未返回图片。';
      if (revisedPrompt) return `**Revised prompt**\n\n> ${revisedPrompt.replace(/\n/g, '\n> ')}`;
      return '';
    };

    try {
      // ---- CASE A: image-generation model ----
      if (caps.imageGeneration) {
        let result;
        if (hasImage && caps.imageEdit) {
          // A1: image uploaded + model supports edits -> /images/edits
          setAssistant({ content: '🎨 正在编辑图片…' });
          const blob = dataUrlToBlob(payload.images[0].dataUrl);
          result = await editImage(config, chat.model, promptText, blob);
        } else {
          // A2: no image (or no edit support) -> /images/generations
          setAssistant({ content: '🎨 正在生成图片…' });
          result = await generateImage(config, chat.model, promptText);
        }
        setAssistant({
          content: buildImageContent(result.images.length > 0, result.revisedPrompt),
          images: await persistResults(result.images),
        });
        setIsStreaming(false);
        return;
      }

      // Non-image models (incl. vision models with an uploaded image) fall
      // through to normal streaming chat below — vision Q&A returns text only.

      // ---- CASE C: plain streaming chat (text, or Vision Q&A) ----
      const history = useChatStore
        .getState()
        .chats.find((c) => c.id === chatId)!
        .messages.filter((m) => m.id !== assistantId);

      const apiMessages: ApiMessage[] = [];
      if (systemPrompt.trim()) {
        apiMessages.push({ role: 'system', content: systemPrompt.trim() });
      }
      for (const m of history) {
        if (m.role === 'assistant' && m.error) continue;
        if (m.parts && m.parts.length) {
          // Persisted parts may reference IndexedDB blobs; expand to data URLs.
          apiMessages.push({ role: m.role, content: await expandParts(m.parts) });
        } else if (m.content) {
          apiMessages.push({ role: m.role, content: m.content });
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;
      // Clear the transient placeholder before tokens arrive.
      setAssistant({ content: '' });

      // streamChat manages completion via callbacks; return here so the outer
      // finally does not prematurely flip isStreaming off.
      await streamChat(config, chat.model, apiMessages, {
        signal: controller.signal,
        onDelta: (text) => {
          useChatStore.getState().appendToMessage(chatId, assistantId, text);
        },
        onDone: () => {
          setIsStreaming(false);
          abortRef.current = null;
          const cur = useChatStore
            .getState()
            .chats.find((c) => c.id === chatId)
            ?.messages.find((m) => m.id === assistantId);
          if (cur && !cur.content) {
            setAssistant({ content: '（无内容返回）' });
          }
        },
        onError: (err) => {
          setIsStreaming(false);
          abortRef.current = null;
          setAssistant({ content: `⚠️ ${err.message}`, error: true });
        },
      });
      return;
    } catch (e) {
      abortRef.current = null;
      setIsStreaming(false);
      setAssistant({ content: `⚠️ ${(e as Error).message}`, error: true });
      return;
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  return { send, stop, isStreaming };
}
