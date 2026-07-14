'use client';

import { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useSettingsStore } from '@/stores/settingsStore';
import type { FontSize, ThemeMode } from '@/types';
import { cn } from '@/utils/cn';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const THEMES: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

const FONTS: { value: FontSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const s = useSettingsStore();
  const [showKey, setShowKey] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">设置</h2>
          <button onClick={onClose} type="button" className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5">
          {/* Base URL */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">Base URL</label>
            <input
              value={s.baseUrl}
              onChange={(e) => s.setBaseUrl(e.target.value)}
              placeholder="http://206.237.122.20:8080/v1"
              className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus:ring-1"
              style={{ borderColor: 'var(--border)' }}
            />
          </div>

          {/* API Key */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">API Key</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={s.apiKey}
                onChange={(e) => s.setApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-lg border bg-transparent px-3 py-2 pr-10 text-sm outline-none"
                style={{ borderColor: 'var(--border)' }}
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1"
                style={{ color: 'var(--text-muted)' }}
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              仅保存在浏览器 LocalStorage，不会上传。
            </p>
          </div>

          {/* System prompt */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">System Prompt（可选）</label>
            <textarea
              value={s.systemPrompt}
              onChange={(e) => s.setSystemPrompt(e.target.value)}
              rows={2}
              placeholder="你是一个乐于助人的助手…"
              className="w-full resize-none rounded-lg border bg-transparent px-3 py-2 text-sm outline-none"
              style={{ borderColor: 'var(--border)' }}
            />
          </div>

          {/* Theme */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">主题</label>
            <div className="flex gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => s.setTheme(t.value)}
                  className={cn(
                    'flex-1 rounded-lg border px-3 py-2 text-sm transition',
                    s.theme === t.value && 'font-medium',
                  )}
                  style={{
                    borderColor: s.theme === t.value ? 'var(--accent)' : 'var(--border)',
                    background: s.theme === t.value ? 'var(--accent)' : 'transparent',
                    color: s.theme === t.value ? '#fff' : 'inherit',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font size */}
          <div>
            <label className="mb-1.5 block text-sm font-medium">字体大小</label>
            <div className="flex gap-2">
              {FONTS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => s.setFontSize(f.value)}
                  className={cn(
                    'flex-1 rounded-lg border px-3 py-2 text-sm transition',
                    s.fontSize === f.value && 'font-medium',
                  )}
                  style={{
                    borderColor: s.fontSize === f.value ? 'var(--accent)' : 'var(--border)',
                    background: s.fontSize === f.value ? 'var(--accent)' : 'transparent',
                    color: s.fontSize === f.value ? '#fff' : 'inherit',
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
