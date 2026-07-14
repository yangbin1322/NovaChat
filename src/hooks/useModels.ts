'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchModels } from '@/services/openai';
import { useSettingsStore } from '@/stores/settingsStore';
import type { ModelInfo } from '@/types';

export function useModels() {
  const baseUrl = useSettingsStore((s) => s.baseUrl);
  const apiKey = useSettingsStore((s) => s.apiKey);

  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!baseUrl) return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchModels({ baseUrl, apiKey });
      setModels(list);
    } catch (e) {
      setError((e as Error).message);
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, [baseUrl, apiKey]);

  useEffect(() => {
    load();
  }, [load]);

  return { models, loading, error, reload: load };
}
