// Shared helpers for the server-side proxy routes.
// The browser talks only to these internal /api/proxy/* endpoints, so there is
// no cross-origin request from the client — CORS never applies.
//
// The user-configured Base URL and API Key travel in custom request headers
// (set by the client) and are forwarded to the real backend here. Nothing is
// hard-coded server-side.

export const BASE_URL_HEADER = 'x-nova-base-url';
export const API_KEY_HEADER = 'x-nova-api-key';

export function normalizeBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

export interface UpstreamConfig {
  baseUrl: string;
  apiKey: string;
}

export function readConfig(req: Request): UpstreamConfig | null {
  const baseUrl = req.headers.get(BASE_URL_HEADER)?.trim();
  const apiKey = req.headers.get(API_KEY_HEADER)?.trim() ?? '';
  if (!baseUrl) return null;
  return { baseUrl, apiKey };
}

export function upstreamAuthHeaders(apiKey: string): Record<string, string> {
  return apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
}

export function jsonError(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
