import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Network } from '../api';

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

/** Red seleccionada. Vive en la URL (?red=testnet) para que un enlace abra la misma vista. */
export function useNetwork(): [Network, (n: Network) => void] {
  const [params, setParams] = useSearchParams();
  const network: Network = params.get('red') === 'testnet' ? 'testnet' : 'public';
  const set = useCallback(
    (n: Network) =>
      setParams((p) => {
        const next = new URLSearchParams(p);
        if (n === 'testnet') next.set('red', 'testnet');
        else next.delete('red');
        return next;
      }),
    [setParams],
  );
  return [network, set];
}

/** Conserva ?red= al navegar entre pantallas. */
export function useWithNetwork() {
  const [network] = useNetwork();
  return (path: string) => (network === 'testnet' ? `${path}${path.includes('?') ? '&' : '?'}red=testnet` : path);
}
