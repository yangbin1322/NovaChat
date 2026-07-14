import {
  normalizeBase,
  readConfig,
  upstreamAuthHeaders,
  jsonError,
} from '../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/proxy/models -> {baseUrl}/models
export async function GET(req: Request) {
  const config = readConfig(req);
  if (!config) return jsonError('缺少 Base URL', 400);

  try {
    const upstream = await fetch(`${normalizeBase(config.baseUrl)}/models`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...upstreamAuthHeaders(config.apiKey),
      },
      cache: 'no-store',
    });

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
