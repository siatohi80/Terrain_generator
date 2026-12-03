// Cloudflare Worker: Copernicus DEM tile proxy for the static GitHub Pages site.
// Reuses the bounded, allowlisted handler from server/handler.js and adds CORS.
import {handleAPI} from '../server/handler.js';

const ALLOWED_ORIGINS = new Set([
  'https://siatohi80.github.io',
  'http://127.0.0.1:8766',
  'http://localhost:8766',
]);

function corsHeaders(origin) {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  });
  if (ALLOWED_ORIGINS.has(origin)) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: corsHeaders(origin)});
    if (origin && !ALLOWED_ORIGINS.has(origin)) return new Response('Origin not allowed', {status: 403});
    const response = (await handleAPI(request)) || new Response('Not found', {status: 404});
    const headers = new Headers(response.headers);
    for (const [key, value] of corsHeaders(origin)) headers.set(key, value);
    return new Response(response.body, {status: response.status, headers});
  },
};
