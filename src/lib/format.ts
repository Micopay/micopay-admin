import type { CaseKind, ChainState, Flow, Network, TradeStatus, Verdict } from '../api';

export const networkLabel = (n: Network | null) => (n === 'public' ? 'Mainnet' : n === 'testnet' ? 'Testnet' : 'Sin red verificada');

export const explorerBase = (n: Network) => `https://stellar.expert/explorer/${n === 'public' ? 'public' : 'testnet'}`;

export const flowLabel: Record<Flow, string> = { deposit: 'Depósito', cashout: 'Retiro' };

export const statusLabel: Record<TradeStatus, string> = {
  pending: 'Esperando',
  locked: 'En curso',
  revealing: 'Entregando efectivo',
  completed: 'Completada',
  refunded: 'Devuelta',
  cancelled: 'Cancelada',
  expired: 'Vencida',
};

export const chainLabel = (s: ChainState) =>
  s === 'Locked' ? 'bloqueada' : s === 'Released' ? 'liberada' : s === 'Refunded' ? 'devuelta' : 'sin lectura';

export const verdictLabel: Record<Verdict, string> = { ready: 'Listo', blocked: 'No puede operar', unverifiable: 'No verificable' };

export const caseLabel: Record<CaseKind, string> = {
  discrepancy: 'No coincide',
  dispute: 'Disputa',
  claim: 'Reclamo',
  cash_report: 'Constancia de efectivo',
};

const dateFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'America/Mexico_City' });
const dateTimeFmt = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City',
});

export const fmtDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const fmtDateTime = (iso: string | null) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');
const dateYearFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Mexico_City' });
/** Con año: para fechas que pueden caer en otro año, como un vencimiento. */
export const fmtDateYear = (iso: string | null) => (iso ? dateYearFmt.format(new Date(iso)) : '—');

export function fmtAgo(iso: string | null): string {
  if (!iso) return 'nunca';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

/** Monto como texto: nunca se convierte a number. */
export const fmtAmount = (amount: string, asset: string) => `${amount} ${asset}`;

export const short = (s: string, n = 6) => (s.length > n * 2 + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s);
