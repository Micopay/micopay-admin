import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Me, Network } from '../api';

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ok'; data: T };

/** Carga datos y distingue cargando, error y vacío: un error nunca se muestra como cero. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    fn().then(
      (data) => alive && setState({ status: 'ok', data }),
      (error: unknown) => alive && setState({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      alive = false;
    };
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}

/** Quién opera y en qué red. Layout lo carga de /me antes de mostrar cualquier pantalla. */
export const SessionContext = createContext<Me | null>(null);

export function useMe(): Me {
  const me = useContext(SessionContext);
  if (!me) throw new Error('Sin sesión');
  return me;
}

/**
 * Red de esta consola (T7): la del backend que la atiende, no una elección.
 * Mainnet y testnet son consolas separadas, cada una con su hostname.
 */
export function useNetwork(): Network {
  return useMe().network;
}
