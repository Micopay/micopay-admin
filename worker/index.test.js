import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index.js';

const ASSETS = { fetch: async () => new Response('pantalla') };
const call = (env, path = '/api/admin/me') => worker.fetch(new Request(`https://consola.example${path}`), { ASSETS, ...env });

describe('Worker de la consola (T7)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sin API_ORIGIN, o con uno que no es de MicoPay, no reenvía nada', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    for (const env of [{}, { API_ORIGIN: '' }, { API_ORIGIN: 'https://otro.example' }, { API_ORIGIN: 'http://api.micopay.app' }]) {
      expect((await call(env)).status).toBe(503);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reenvía al backend de su red', async () => {
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchSpy);
    for (const origin of ['https://api.micopay.app', 'https://api-testnet.micopay.app']) {
      expect((await call({ API_ORIGIN: origin }, '/api/admin/trades?filter=all')).status).toBe(200);
      expect(fetchSpy.mock.lastCall[0]).toBe(`${origin}/api/admin/trades?filter=all`);
    }
  });

  it('la pantalla se sirve aunque falte el backend', async () => {
    expect(await (await call({}, '/operaciones')).text()).toBe('pantalla');
  });
});
