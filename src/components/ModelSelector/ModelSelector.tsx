'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RefreshCw, Search } from 'lucide-react';
import { useModels } from '@/hooks/useModels';
import { cn } from '@/utils/cn';

interface ModelSelectorProps {
  value: string;
  onChange: (model: string) => void;
}

export function ModelSelector({ value, onChange }: ModelSelectorProps) {
  const { models, loading, error, reload } = useModels();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // If no model is selected yet but models arrived, pick the first.
  useEffect(() => {
    if (!value && models.length > 0) onChange(models[0].id);
  }, [models, value, onChange]);

  const filtered = models.filter((m) =>
    m.id.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        type="button"
        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition hover:bg-black/5 dark:hover:bg-white/5"
      >
        <span className="max-w-[200px] truncate">{value || '选择模型'}</span>
        <ChevronDown size={16} className={cn('transition', open && 'rotate-180')} />
      </button>

      {open && (
        <div
          className="absolute left-0 top-full z-40 mt-1 w-72 rounded-xl border p-1 shadow-xl"
          style={{ background: 'var(--bg-elev)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 px-2 py-1.5">
            <Search size={15} style={{ color: 'var(--text-muted)' }} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索模型…"
              className="w-full bg-transparent text-sm outline-none"
            />
            <button onClick={() => reload()} title="刷新模型列表" type="button">
              <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
            </button>
          </div>
          <div className="mt-1 max-h-72 overflow-y-auto">
            {loading && (
              <div className="px-3 py-4 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                加载中…
              </div>
            )}
            {error && (
              <div className="px-3 py-4 text-center text-sm text-red-500">
                {error}
              </div>
            )}
            {!loading && !error && filtered.length === 0 && (
              <div className="px-3 py-4 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                无匹配模型
              </div>
            )}
            {filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.id);
                  setOpen(false);
                  setQuery('');
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-black/5 dark:hover:bg-white/10"
              >
                <span className="truncate">{m.id}</span>
                {m.id === value && <Check size={15} style={{ color: 'var(--accent)' }} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
