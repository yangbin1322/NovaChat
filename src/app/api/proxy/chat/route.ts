import {
  normalizeBase,
  readConfig,
  upstreamAuthHeaders,
  jsonError,
} from '../_shared';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/proxy/chat -> {baseUrl}/chat/completions (streaming SSE pass-through)
export async function POST(req: Request) {
  const config = readConfig(req);
  if (!config) return jsonError('缺少 Base URL', 400);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return jsonError('请求体解析失败', 400);
  }

  const wantsStream = payload?.stream !== false;

  let upstream: Response;
  try {
    upstream = await fetch(
      `${normalizeBase(config.baseUrl)}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...upstreamAuthHeaders(config.apiKey),
        },
        body: JSON.stringify(payload),
        // forward client aborts to the upstream connection
        signal: req.signal,
      },
    );
  } catch (e) {
    if ((e as Error).name === 'AbortError') {
      return new Response(null, { status: 499 });
    }
    return jsonError(`无法连接后端: ${(e as Error).message}`, 502);
  }

  // On error, surface the upstream body/status as-is.
  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => '');
    return new Response(text || JSON.stringify({ error: { message: '上游错误' } }), {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('content-type') || 'application/json',
      },
    });
  }

  // Non-streaming request (e.g. Vision analyze): pass the JSON body through.
  if (!wantsStream) {
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type':
          upstream.headers.get('content-type') || 'application/json',
      },
    });
  }

  // Stream the SSE body straight back to the browser.
  return new Response(upstream.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
