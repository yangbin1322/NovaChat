'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { nanoid } from 'nanoid';
import type { Chat, ChatMessage } from '@/types';
import { deriveTitle } from '@/utils/format';
import { createChatStorage, cleanupRehydrated } from './chatStorage';
import { deleteMany, isIdbRef } from '@/services/imageStore';

interface ChatState {
  chats: Chat[];
  activeChatId: string | null;
  search: string;

  setSearch: (v: string) => void;
  newChat: (model: string) => string;
  deleteChat: (id: string) => void;
  renameChat: (id: string, title: string) => void;
  setActiveChat: (id: string | null) => void;
  setChatModel: (id: string, model: string) => void;

  addMessage: (chatId: string, message: ChatMessage) => void;
  updateMessage: (
    chatId: string,
    messageId: string,
    patch: Partial<ChatMessage>,
  ) => void;
  appendToMessage: (chatId: string, messageId: string, chunk: string) => void;
  deleteMessage: (chatId: string, messageId: string) => void;

  getActiveChat: () => Chat | undefined;
}

function touch(chat: Chat): Chat {
  return { ...chat, updatedAt: Date.now() };
}

// Collect every IndexedDB image ref used by a set of messages.
function collectRefs(messages: ChatMessage[]): string[] {
  const refs: string[] = [];
  for (const m of messages) {
    for (const a of m.attachments ?? []) {
      if (isIdbRef(a.dataUrl)) refs.push(a.dataUrl!);
    }
    for (const src of m.images ?? []) {
      if (isIdbRef(src)) refs.push(src);
    }
    for (const p of m.parts ?? []) {
      if (p.type === 'image_url' && isIdbRef(p.image_url?.url)) {
        refs.push(p.image_url.url);
      }
    }
  }
  return refs;
}

// Fire-and-forget blob cleanup (best-effort; never blocks the UI).
function gcRefs(refs: string[]) {
  if (refs.length) void deleteMany(refs);
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      chats: [],
      activeChatId: null,
      search: '',

      setSearch: (v) => set({ search: v }),

      newChat: (model) => {
        const id = nanoid();
        const chat: Chat = {
          id,
          title: '新对话',
          messages: [],
          model,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((s) => ({ chats: [chat, ...s.chats], activeChatId: id }));
        return id;
      },

      deleteChat: (id) =>
        set((s) => {
          const removed = s.chats.find((c) => c.id === id);
          if (removed) gcRefs(collectRefs(removed.messages));
          const chats = s.chats.filter((c) => c.id !== id);
          const activeChatId =
            s.activeChatId === id ? chats[0]?.id ?? null : s.activeChatId;
          return { chats, activeChatId };
        }),

      renameChat: (id, title) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id === id ? { ...c, title: title || '新对话' } : c,
          ),
        })),

      setActiveChat: (id) => set({ activeChatId: id }),

      setChatModel: (id, model) =>
        set((s) => ({
          chats: s.chats.map((c) => (c.id === id ? touch({ ...c, model }) : c)),
        })),

      addMessage: (chatId, message) =>
        set((s) => ({
          chats: s.chats.map((c) => {
            if (c.id !== chatId) return c;
            const isFirstUser =
              message.role === 'user' &&
              c.messages.filter((m) => m.role === 'user').length === 0;
            return touch({
              ...c,
              title: isFirstUser ? deriveTitle(message.content) : c.title,
              messages: [...c.messages, message],
            });
          }),
        })),

      updateMessage: (chatId, messageId, patch) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id === chatId
              ? touch({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === messageId ? { ...m, ...patch } : m,
                  ),
                })
              : c,
          ),
        })),

      appendToMessage: (chatId, messageId, chunk) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id === chatId
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === messageId
                      ? { ...m, content: m.content + chunk }
                      : m,
                  ),
                }
              : c,
          ),
        })),

      deleteMessage: (chatId, messageId) =>
        set((s) => {
          const chat = s.chats.find((c) => c.id === chatId);
          const msg = chat?.messages.find((m) => m.id === messageId);
          if (msg) gcRefs(collectRefs([msg]));
          return {
            chats: s.chats.map((c) =>
              c.id === chatId
                ? touch({
                    ...c,
                    messages: c.messages.filter((m) => m.id !== messageId),
                  })
                : c,
            ),
          };
        }),

      getActiveChat: () => {
        const { chats, activeChatId } = get();
        return chats.find((c) => c.id === activeChatId);
      },
    }),
    {
      name: 'novachat-chats',
      storage: createJSONStorage(() => createChatStorage()),
      // Only persist chat data + active id; `search` is ephemeral UI state.
      partialize: (state) => ({
        chats: state.chats,
        activeChatId: state.activeChatId,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.chats) {
          state.chats = cleanupRehydrated(state.chats);
        }
      },
    },
  ),
);
