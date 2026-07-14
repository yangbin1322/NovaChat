'use client';

import type { ContentPart } from '@/types';
import { isIdbRef, refToDataUrl } from './imageStore';

// Replay-time expansion: message `parts` persist idb: refs, but the API needs
// real data URLs. Resolve each idb: image ref back to a data URL. Image parts
// whose blob is missing (evicted / cleared) are dropped so the request stays valid.
export async function expandParts(parts: ContentPart[]): Promise<ContentPart[]> {
  const out: ContentPart[] = [];
  for (const p of parts) {
    if (p.type === 'image_url' && isIdbRef(p.image_url?.url)) {
      const dataUrl = await refToDataUrl(p.image_url.url);
      if (dataUrl) {
        out.push({ ...p, image_url: { ...p.image_url, url: dataUrl } });
      }
      // else: blob gone — skip this image part.
    } else {
      out.push(p);
    }
  }
  return out;
}
