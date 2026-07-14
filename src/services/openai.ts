import type { ContentPart, ModelInfo, Role } from '@/types';

export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
}

// Payload message: content may be a plain string or multimodal parts.
export interface ApiMessage {
  role: Role;
  content: string | ContentPart[];
}

// Requests go through the app's own /api/proxy/* routes (same-origin), which
// forward to the real backend server-side. This avoids any browser CORS issue.
// The user's Base URL + API Key travel in custom headers to the proxy.
export const PROXY_BASE = '/api/proxy';

function proxyHeaders(
  config: ApiConfig,
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    'x-nova-base-url': config.baseUrl,
    'x-nova-api-key': config.apiKey || '',
    ...extra,
  };
}

/** GET /v1/models — dynamic model list. Never hard-coded. */
export async function fetchModels(config: ApiConfig): Promise<ModelInfo[]> {
  const res = await fetch(`${PROXY_BASE}/models`, {
    method: 'GET',
    headers: proxyHeaders(config),
    cache: 'no-store',
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || detail;
    } catch {
      /* ignore */
    }
    throw new Error(`获取模型列表失败: ${detail}`);
  }
  const json = await res.json();
  const list: ModelInfo[] = Array.isArray(json?.data) ? json.data : [];
  // de-dupe + sort for a stable dropdown
  const seen = new Set<string>();
  return list
    .filter((m) => m?.id && !seen.has(m.id) && seen.add(m.id))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onDone?: () => void;
  onError?: (err: Error) => void;
  signal?: AbortSignal;
}

/**
 * POST /v1/chat/completions with SSE streaming.
 * Parses the OpenAI streaming format (data: {...}\n\n ... data: [DONE]).
 */
export async function streamChat(
  config: ApiConfig,
  model: string,
  messages: ApiMessage[],
  callbacks: StreamCallbacks,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${PROXY_BASE}/chat`, {
      method: 'POST',
      headers: proxyHeaders(config, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ model, messages, stream: true }),
      signal: callbacks.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    callbacks.onError?.(e as Error);
    return;
  }

  if (!res.ok || !res.body) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message || detail;
    } catch {
      /* ignore */
    }
    callbacks.onError?.(new Error(`请求失败: ${detail}`));
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // SSE frames separated by double newlines.
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        for (const line of frame.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') {
            callbacks.onDone?.();
            return;
          }
          try {
            const json = JSON.parse(data);
            const delta = json?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta) {
              callbacks.onDelta(delta);
            }
          } catch {
            // Partial/keep-alive frame — ignore.
          }
        }
      }
    }
    callbacks.onDone?.();
  } catch (e) {
    if ((e as Error).name === 'AbortError') return;
    callbacks.onError?.(e as Error);
  }
}

/**
 * Non-streaming chat completion. Used for the Vision-analyze step of the
 * image pipeline, where we need the full text answer at once (not token-by-token).
 */
export async function chatComplete(
  config: ApiConfig,
  model: string,
  messages: ApiMessage[],
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(`${PROXY_BASE}/chat`, {
    method: 'POST',
    headers: proxyHeaders(config, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ model, messages, stream: false }),
    signal,
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      detail = j?.error?.message || detail;
    } catch {
      /* ignore */
    }
    throw new Error(`分析失败: ${detail}`);
  }
  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  // Some gateways return content as parts.
  if (Array.isArray(content)) {
    return content
      .map((p: any) => (typeof p === 'string' ? p : p?.text || ''))
      .join('');
  }
  return '';
}
