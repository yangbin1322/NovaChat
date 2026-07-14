import { PROXY_BASE, type ApiConfig } from './openai';

// Single source of truth for data URL <-> Blob conversion lives in imageStore.
export { dataUrlToBlob } from './imageStore';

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

export interface ImageResult {
  images: string[];
  // The model-rewritten prompt(s) returned alongside the image, if any.
  revisedPrompt?: string;
}

// Normalize an OpenAI images response into displayable URLs + revised prompt.
// Supports both `url` and `b64_json` return formats.
function normalizeImages(json: any): ImageResult {
  const data = Array.isArray(json?.data) ? json.data : [];
  const images = data
    .map((d: any) => {
      if (d?.url) return d.url as string;
      if (d?.b64_json) return `data:image/png;base64,${d.b64_json}`;
      return null;
    })
    .filter((u: string | null): u is string => !!u);

  const revised = data
    .map((d: any) => (typeof d?.revised_prompt === 'string' ? d.revised_prompt.trim() : ''))
    .filter((p: string) => !!p);

  return {
    images,
    revisedPrompt: revised.length ? revised.join('\n\n') : undefined,
  };
}

/** POST /v1/images/generations */
export async function generateImage(
  config: ApiConfig,
  model: string,
  prompt: string,
): Promise<ImageResult> {
  const res = await fetch(`${PROXY_BASE}/images/generations`, {
    method: 'POST',
    headers: proxyHeaders(config, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ model, prompt }),
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      detail = j?.error?.message || detail;
    } catch {
      /* ignore */
    }
    throw new Error(`图片生成失败: ${detail}`);
  }
  const json = await res.json();
  return normalizeImages(json);
}

/** POST /v1/images/edits — original image + optional mask + prompt (multipart). */
export async function editImage(
  config: ApiConfig,
  model: string,
  prompt: string,
  image: File | Blob,
  mask?: File | Blob,
): Promise<ImageResult> {
  const form = new FormData();
  form.append('model', model);
  form.append('prompt', prompt);
  form.append('image', image, 'image.png');
  if (mask) form.append('mask', mask, 'mask.png');

  // No Content-Type header — the browser sets the multipart boundary.
  const res = await fetch(`${PROXY_BASE}/images/edits`, {
    method: 'POST',
    headers: proxyHeaders(config),
    body: form,
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      detail = j?.error?.message || detail;
    } catch {
      /* ignore */
    }
    throw new Error(`图片编辑失败: ${detail}`);
  }
  const json = await res.json();
  return normalizeImages(json);
}
