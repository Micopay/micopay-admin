// Worker de la consola: sirve la pantalla y reenvía /api/admin al backend.
//
// Cloudflare Access protege el hostname y agrega Cf-Access-Jwt-Assertion a
// cada petición; el backend verifica ese JWT y al operador en cada llamada.
// Este proxy solo limita qué pasa: destino fijo, rutas y métodos previstos,
// sin cookies ni redirecciones, sin caché, y los errores tal como vienen.
//
// T7: el destino lo pone cada despliegue en API_ORIGIN (wrangler.jsonc):
// admin.micopay.com.mx → mainnet; la consola de testnet → api-testnet. Solo
// valen esos dos; sin la variable, o con otro valor, no se reenvía nada.

const ORIGINS = new Set(['https://api.micopay.app', 'https://api-testnet.micopay.app']);

const ROUTES = [
  /^\/api\/admin\/me$/,
  /^\/api\/admin\/search$/,
  /^\/api\/admin\/users(\/[^/]+(\/(trades|notes))?)?$/,
  /^\/api\/admin\/trades(\/[^/]+)?$/,
  /^\/api\/admin\/cases(\/[^/]+\/(take|close))?$/,
  /^\/api\/admin\/agents(\/map|\/[^/]+\/readiness)?$/,
  /^\/api\/admin\/activity$/,
];

// `origin`: el backend solo acepta escrituras con el origen de la consola.
const FORWARD_HEADERS = ['accept', 'content-type', 'cf-access-jwt-assertion', 'origin'];

function json(status, message) {
  return new Response(JSON.stringify({ message }), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

async function proxy(request, url, origin) {
  if (!ORIGINS.has(origin)) return json(503, 'La consola no tiene backend configurado.');
  if (request.method !== 'GET' && request.method !== 'POST') return json(405, 'Método no permitido.');
  if (!ROUTES.some((r) => r.test(url.pathname))) return json(404, 'No existe.');

  const headers = new Headers();
  for (const name of FORWARD_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const upstream = await fetch(`${origin}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  });
  if (upstream.status >= 300 && upstream.status < 400) return json(502, 'Respuesta inesperada del servidor.');

  const out = new Headers({ 'cache-control': 'no-store' });
  const type = upstream.headers.get('content-type');
  if (type) out.set('content-type', type);
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/admin' || url.pathname.startsWith('/api/')) return proxy(request, url, env.API_ORIGIN);
    return env.ASSETS.fetch(request);
  },
};
