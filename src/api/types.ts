// Contrato de /api/admin que consume la consola. El backend (micopay-protocol)
// lo implementa; docs/API.md lo describe ruta por ruta.
// Montos: siempre cadenas decimales, nunca number. Fechas: ISO 8601 en UTC.

export type Network = 'public' | 'testnet';

export interface Page<T> {
  items: T[];
  /** Cursor opaco para la siguiente página; null si no hay más. */
  nextCursor: string | null;
}

// ── Operador ───────────────────────────────────────────────────────────────

export interface Me {
  id: string;
  name: string;
  email: string;
  /** MVP: permisos fijos de consulta y notas. */
  permissions: Array<'read' | 'notes'>;
  /** T7: la red de esta consola, la del backend que la atiende. No se elige. */
  network: Network;
}

// ── Personas ───────────────────────────────────────────────────────────────

/** Cuatro dimensiones distintas; nunca se resumen en un solo «activo». */
export interface AccountState {
  deleted: boolean;
  suspended: boolean;
  banned: boolean;
}

export type ProviderStatus = 'none' | 'pending' | 'active' | 'suspended';

export interface UserSummary {
  id: string;
  username: string;
  /** Nombre del negocio si es agente; null si no lo dio. */
  displayName: string | null;
  /** Nombre real verificado por Didit. Solo para el equipo. null si no ha verificado. */
  legalName: string | null;
  stellarAddress: string;
  /** Teléfono en claro. null si no se tiene. */
  phone: string | null;
  /** true si dio teléfono al registrarse, aunque solo se guarde su huella. */
  phoneOnFile: boolean;
  account: AccountState;
  providerStatus: ProviderStatus;
  /** Resumen legible, p. ej. «Didit nivel 1». */
  kycSummary: string;
  createdAt: string;
}

export interface KycState {
  /** `level`: nivel vigente; `status`: el último trámite, que puede ir aparte. */
  didit: { level: number | null; status: string | null; verifiedAt: string | null };
  etherfuse: { status: string | null; updatedAt: string | null };
  /** Identidad verificada: nivel de Didit vigente mayor que 0. Etherfuse no cuenta. */
  verified: boolean;
  /** Cuándo vence el nivel vigente. */
  validUntil: string | null;
  /** Lo que se exige para ser agente. */
  agent: { requiredLevel: number; meetsLevel: boolean };
}

/** Disputa abierta de una operación donde la persona es compradora o vendedora. */
export interface OpenDispute {
  id: string;
  tradeId: string;
  network: Network;
  reason: string | null;
  openedAt: string;
  role: 'buyer' | 'seller';
  /** La abrió esta persona; null si no se sabe. */
  openedByThisPerson: boolean | null;
}

export interface UserDetail extends UserSummary {
  email: string | null;
  provider: {
    /** Disponibilidad del agente: distinta del estado de alta. */
    available: boolean | null;
    pausedUntil: string | null;
    areaLabel: string | null;
    /** Requisitos de alta pendientes (getProviderReadiness). */
    pendingRequirements: string[];
  };
  kyc: KycState;
  /** Operaciones por red. */
  tradeCount: Record<Network, number>;
  /** Operaciones que requieren atención, por red. */
  attention: Record<Network, number>;
  /** Disputas abiertas, de las dos redes. */
  openDisputes: OpenDispute[];
}

export interface SearchResult {
  users: UserSummary[];
  trades: TradeSummary[];
}

// ── Operaciones ────────────────────────────────────────────────────────────

/** deposit: el cliente entrega efectivo y recibe saldo (el agente bloquea).
 *  cashout: el cliente bloquea saldo y recibe efectivo (el agente recibe). */
export type Flow = 'deposit' | 'cashout';

/** Estado en PostgreSQL. */
export type TradeStatus =
  | 'pending'
  | 'locked'
  | 'revealing'
  | 'completed'
  | 'refunded'
  | 'cancelled'
  | 'expired';

/** Estado en el contrato. null = no hay lectura. */
export type ChainState = 'Locked' | 'Released' | 'Refunded' | null;

/** De dónde sale lo que se sabe de la cadena. */
export type ChainSource = 'event' | 'rpc' | 'unknown';

export interface ChainView {
  state: ChainState;
  source: ChainSource;
  checkedAt: string | null;
  /** true si MicoPay y el contrato coinciden; null si no se pudo comprobar. */
  matches: boolean | null;
}

export interface TradeSummary {
  id: string;
  /** null = la red no se pudo acreditar («Sin red verificada»). */
  network: Network | null;
  flow: Flow;
  asset: string;
  amount: string;
  status: TradeStatus;
  chain: ChainView;
  /** Motivo de revisión de la conciliación (chain_review_reason). */
  reviewReason: string | null;
  client: { id: string; username: string };
  agent: { id: string; username: string } | null;
  createdAt: string;
}

export type TxKind = 'lock' | 'release' | 'refund' | 'decline' | 'report';

/**
 * Una transacción de la operación. `source` es de dónde salió el hash, aparte
 * de `chain.source` (de dónde salió el estado). Con solo el evento del
 * contrato no hay hora (`at` null) y se dice el ledger.
 */
export interface TxLink {
  kind: TxKind;
  hash: string;
  at: string | null;
  ledger: number | null;
  source: 'db' | 'event' | 'both';
}

/** Una transacción que debería estar y no tiene hash, y por qué. */
export interface TxGap {
  kind: TxKind;
  reason: 'missing' | 'conflict' | 'ambiguous';
}

export interface TradeDetail extends TradeSummary {
  contractId: string | null;
  /** Funciones del contrato de esta operación: no todas las instancias son iguales. */
  capabilities: { decline: boolean; reportPaid: boolean };
  txs: TxLink[];
  txGaps: TxGap[];
  cashHandoff: { at: string } | null;
  claim: { status: string; at: string } | null;
  /** Constancia en cadena (report_paid) y hasta qué ledger protege. */
  paidReport: { ledger: number; protectedUntilLedger: number } | null;
  refundStartedAt: string | null;
  /** Causa del reembolso; 'unknown' si solo está probado Refunded. */
  refundCause: 'decline' | 'timeout' | 'unknown' | null;
  timeoutLedger: number | null;
}

// ── Casos por atender ──────────────────────────────────────────────────────

export type CaseKind = 'discrepancy' | 'dispute' | 'claim' | 'cash_report';

export type CaseStatus = 'open' | 'in_progress' | 'closed';

export type CloseReason = 'resolved_with_person' | 'resolved_on_chain' | 'not_applicable';

export interface CaseItem {
  id: string;
  kind: CaseKind;
  network: Network | null;
  tradeId: string;
  user: { id: string; username: string };
  summary: string;
  since: string;
  /** Solo es el registro de soporte: nunca cambia la operación ni los fondos. */
  status: CaseStatus;
  assignee: { id: string; name: string } | null;
  closedReason: CloseReason | null;
  /** false si el caso no se puede cerrar todavía (p. ej. MicoPay y Stellar siguen sin coincidir). */
  canClose: boolean;
}

// ── Agentes ────────────────────────────────────────────────────────────────

export type Verdict = 'ready' | 'blocked' | 'unverifiable';

export interface ReadinessCheck {
  key: string;
  label: string;
  /** null = no se pudo leer. */
  ok: boolean | null;
  detail: string | null;
}

export interface AgentReadiness {
  network: Network;
  verdict: Verdict;
  /** Frase corta para la cabecera, p. ej. «Solo retiros». */
  headline: string;
  perFlow: Record<Flow, { verdict: Verdict; reason: string | null }>;
  checks: ReadinessCheck[];
  /** Lo que el agente debe hacer en su propia wallet. */
  action: string | null;
  xlm: { balance: string | null; spendable: string | null; required: string | null };
  checkedAt: string | null;
}

export interface AgentSummary {
  userId: string;
  username: string;
  displayName: string | null;
  areaLabel: string | null;
  available: boolean | null;
  account: AccountState;
  verdict: Verdict;
  headline: string;
}

export interface AgentMapPoint extends AgentSummary {
  /** Redondeadas a 3 decimales (~100 m). null = sin ubicación. */
  lat: number | null;
  lng: number | null;
}

// ── Notas y actividad ──────────────────────────────────────────────────────

export interface Note {
  id: string;
  userId: string;
  author: { id: string; name: string };
  text: string;
  createdAt: string;
}

export interface ActivityEntry {
  id: string;
  actor: { type: 'staff' | 'system' | 'user'; name: string };
  /** p. ej. note.created, user.viewed, search.performed */
  action: string;
  entity: { type: 'user' | 'trade' | 'case' | null; id: string | null; label: string | null };
  detail: string | null;
  at: string;
}
