'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Settings, ThemeMode, FontSize } from '@/types';

const DEFAULT_BASE_URL =
  process.env.NEXT_PUBLIC_OPENAI_BASE_URL || 'http://206.237.122.20:8080/v1';
const DEFAULT_API_KEY = process.env.NEXT_PUBLIC_OPENAI_API_KEY || '';

const DEFAULT_IMAGE_MODEL =
  process.env.NEXT_PUBLIC_DEFAULT_IMAGE_MODEL || 'gpt-image-2';

interface SettingsState extends Settings {
  setApiKey: (v: string) => void;
  setBaseUrl: (v: string) => void;
  setTheme: (v: ThemeMode) => void;
  setFontSize: (v: FontSize) => void;
  setSystemPrompt: (v: string) => void;
  setDefaultImageModel: (v: string) => void;
  update: (patch: Partial<Settings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      apiKey: DEFAULT_API_KEY,
      baseUrl: DEFAULT_BASE_URL,
      theme: 'system',
      fontSize: 'medium',
      systemPrompt: '',
      defaultImageModel: DEFAULT_IMAGE_MODEL,
      setApiKey: (v) => set({ apiKey: v }),
      setBaseUrl: (v) => set({ baseUrl: v }),
      setTheme: (v) => set({ theme: v }),
      setFontSize: (v) => set({ fontSize: v }),
      setSystemPrompt: (v) => set({ systemPrompt: v }),
      setDefaultImageModel: (v) => set({ defaultImageModel: v }),
      update: (patch) => set(patch),
    }),
    {
      name: 'novachat-settings',
    },
  ),
);
