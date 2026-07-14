'use client';

import type { StateStorage } from 'zustand/middleware';
import type { Chat } from '@/types';

// Image bytes now live in IndexedDB; chat messages only carry small "idb:<id>"
// references, so what we persist to LocalStorage is lightweight. This storage
// keeps a safety net: if the (text) history ever exceeds the LocalStorage quota,
// evict the oldest chats instead of throwing.

// Kept for backward-compat with any history saved by the earlier "strip" scheme.
const LEGACY_PLACEHOLDER = '__nova_stripped__';

export function cleanupRehydrated(chats: Chat[]): Chat[] {
  return chats.map((chat) => ({
    ...chat,
    messages: chat.messages.map((m) => {
      const next = { ...m };
      if (next.attachments) {
        next.attachments = next.attachments.map((a) =>
          a.dataUrl === LEGACY_PLACEHOLDER ? { ...a, dataUrl: undefined } : a,
        );
      }
      if (next.images) {
        next.images = next.images.filter((src) => src !== LEGACY_PLACEHOLDER);
      }
      if (next.parts) {
        next.parts = next.parts.filter(
          (p) =>
            !(p.type === 'image_url' && p.image_url?.url === LEGACY_PLACEHOLDER),
        );
      }
      return next;
    }),
  }));
}

export function createChatStorage(): StateStorage {
  return {
    getItem: (name) => {
      try {
        return localStorage.getItem(name);
      } catch {
        return null;
      }
    },

    removeItem: (name) => {
      try {
        localStorage.removeItem(name);
      } catch {
        /* ignore */
      }
    },

    setItem: (name, value) => {
      // Fast path: value is small enough to write directly.
      try {
        localStorage.setItem(name, value);
        return;
      } catch (e) {
        if (
          !(
            e instanceof DOMException &&
            (e.name === 'QuotaExceededError' ||
              e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
          )
        ) {
          return; // non-quota error: give up quietly
        }
      }

      // Quota exceeded: parse, drop oldest chats, and retry.
      let parsed: { state?: { chats?: Chat[] }; version?: number };
      try {
        parsed = JSON.parse(value);
      } catch {
        return;
      }
      let chats = parsed.state?.chats ?? [];
      // Store order is newest-first, so evict from the end (oldest).
      for (let attempt = 0; attempt < 100 && chats.length > 1; attempt++) {
        chats = chats.slice(0, -1);
        if (parsed.state) parsed.state.chats = chats;
        try {
          localStorage.setItem(name, JSON.stringify(parsed));
          return;
        } catch {
          /* keep evicting */
        }
      }
    },
  };
}
