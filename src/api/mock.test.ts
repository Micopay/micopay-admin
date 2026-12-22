import { describe, expect, it } from 'vitest';
import { mockApi } from './mock';

describe('datos sintéticos', () => {
  it('la sesión dice la red de la consola (T7)', async () => {
    expect((await mockApi.me()).network).toBe('public');
  });

  it('nunca mezclan redes en la lista de operaciones', async () => {
    for (const network of ['public', 'testnet'] as const) {
      const page = await mockApi.listTrades({ network, filter: 'all' });
      expect(page.items.length).toBeGreaterThan(0);
      expect(page.items.every((t) => t.network === network)).toBe(true);
    }
    const orphans = await mockApi.listTrades({ network: 'unverified', filter: 'all' });
    expect(orphans.items.every((t) => t.network === null)).toBe(true);
  });

  it('los montos son cadenas, no números', async () => {
    const page = await mockApi.listTrades({ network: 'public', filter: 'all' });
    expect(page.items.every((t) => typeof t.amount === 'string')).toBe(true);
  });

  it('una nota nueva aparece en la actividad de la persona', async () => {
    await mockApi.addNote('u-ana', 'Prueba');
    const activity = await mockApi.listActivity({ userId: 'u-ana' });
    expect(activity.items[0].action).toBe('note.created');
  });

  it('un agente bloqueado nunca sale como listo', async () => {
    const agents = await mockApi.listAgents({ network: 'public' });
    const banned = agents.items.filter((a) => a.account.banned);
    expect(banned.length).toBeGreaterThan(0);
    expect(banned.every((a) => a.verdict !== 'ready')).toBe(true);
  });
});
