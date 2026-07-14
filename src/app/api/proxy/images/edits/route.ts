import {
  normalizeBase,
  readConfig,
  upstreamAuthHeaders,
  jsonError,
} from '../../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/proxy/images/edits -> {baseUrl}/images/edits (multipart pass-through)
export async function POST(req: Request) {
  const config = readConfig(req);
  if (!config) return jsonError('缺少 Base URL', 400);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError('multipart 解析失败', 400);
  }

  try {
    const upstream = await fetch(
      `${normalizeBase(config.baseUrl)}/images/edits`,
      {
        method: 'POST',
        // Do NOT set Content-Type; fetch sets the multipart boundary.
        headers: { ...upstreamAuthHeaders(config.apiKey) },
        body: form,
        signal: req.signal,
      },
    );

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('content-type') || 'application/json',
      },
    });
  } catch (e) {
    return jsonError(`无法连接后端: ${(e as Error).message}`, 502);
  }
}
