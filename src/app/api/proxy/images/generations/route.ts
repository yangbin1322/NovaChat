import {
  normalizeBase,
  readConfig,
  upstreamAuthHeaders,
  jsonError,
} from '../../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/proxy/images/generations -> {baseUrl}/images/generations
export async function POST(req: Request) {
  const config = readConfig(req);
  if (!config) return jsonError('缺少 Base URL', 400);

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError('请求体解析失败', 400);
  }

  try {
    const upstream = await fetch(
      `${normalizeBase(config.baseUrl)}/images/generations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...upstreamAuthHeaders(config.apiKey),
        },
        body: JSON.stringify(payload),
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
