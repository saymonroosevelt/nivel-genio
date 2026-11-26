import { useSyncExternalStore } from 'react';

export const FREE_HINTS_PER_DAY = 3;
const KEY = 'nivel-genio:v1';

export interface Progress {
  hints: number;
  attempts: number;
}

export interface State {
  level: number;
  streak: number;
  bestStreak: number;
  lastSolvedDay: string | null;
  dailyDoneDay: string | null;
  dailyAttempts: number;
  dailyHints: number;
  hintDay: string;
  freeUsed: number;
  /** Dicas compradas (espelho do servidor) */
  purchased: number;
  /** Dicas pagas usadas já registradas no servidor */
  spent: number;
  /** Dicas pagas usadas ainda não enviadas ao servidor */
  pendingSpend: number;
  uid: string;
  email: string;
  solved: number;
  firstTry: number;
  progress: Record<string, Progress>;
  progressOrder: string[];
  combo: number;
  bestCombo: number;
  bestRun: number;
  runs: number;
}

export const dayKey = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const today = () => dayKey();
const yesterday = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};

function newUid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

const initial = (): State => ({
  level: 1,
  streak: 0,
  bestStreak: 0,
  lastSolvedDay: null,
  dailyDoneDay: null,
  dailyAttempts: 0,
  dailyHints: 0,
  hintDay: today(),
  freeUsed: 0,
  purchased: 0,
  spent: 0,
  pendingSpend: 0,
  uid: newUid(),
  email: '',
  solved: 0,
  firstTry: 0,
  progress: {},
  progressOrder: [],
  combo: 0,
  bestCombo: 0,
  bestRun: 0,
  runs: 0
});

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initial(), ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return initial();
}

let state = load();
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function update(fn: (s: State) => Partial<State>) {
  set({ ...state, ...fn(state) });
}

export function getState() {
  return state;
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state
  );
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY) set(load());
});

/* ── Dicas ── */

export const freeLeft = (s: State) => (s.hintDay === today() ? Math.max(0, FREE_HINTS_PER_DAY - s.freeUsed) : FREE_HINTS_PER_DAY);

export const paidLeft = (s: State) => Math.max(0, s.purchased - s.spent - s.pendingSpend);

/** Gasta uma dica (grátis primeiro, depois saldo). false = sem dicas. */
export function consumeHint(): boolean {
  const s = state;
  if (freeLeft(s) > 0) {
    const used = s.hintDay === today() ? s.freeUsed : 0;
    update(() => ({ hintDay: today(), freeUsed: used + 1 }));
    return true;
  }
  if (paidLeft(s) > 0) {
    update(() => ({ pendingSpend: s.pendingSpend + 1 }));
    void syncBalance();
    return true;
  }
  return false;
}

export function getProgress(id: string): Progress {
  return state.progress[id] ?? { hints: 0, attempts: 0 };
}

export function setProgress(id: string, p: Partial<Progress>) {
  update((s) => {
    const order = [id, ...s.progressOrder.filter((x) => x !== id)].slice(0, 30);
    const progress: Record<string, Progress> = {};
    for (const k of order) progress[k] = k === id ? { ...getProgress(id), ...p } : s.progress[k];
    return { progress, progressOrder: order };
  });
}

/* ── Resultado ── */

export function markSolved(opts: { mode: 'nivel' | 'diario' | 'link' | 'corrida'; level: number; attempts: number; hints: number }) {
  update((s) => {
    const t = today();
    let streak = s.streak;
    if (s.lastSolvedDay !== t) streak = s.lastSolvedDay === yesterday() ? s.streak + 1 : 1;
    const clean = opts.attempts === 1 && opts.hints < 3;
    const combo = opts.mode === 'nivel' ? (opts.attempts === 1 && opts.hints === 0 ? s.combo + 1 : 0) : s.combo;
    return {
      combo,
      bestCombo: Math.max(s.bestCombo, combo),
      streak,
      bestStreak: Math.max(s.bestStreak, streak),
      lastSolvedDay: t,
      solved: s.solved + 1,
      firstTry: s.firstTry + (clean ? 1 : 0),
      level: opts.mode === 'nivel' ? Math.max(s.level, opts.level + 1) : s.level,
      ...(opts.mode === 'diario' ? { dailyDoneDay: t, dailyAttempts: opts.attempts, dailyHints: opts.hints } : {})
    };
  });
}

/** Streak "vivo": zera visualmente se passou mais de um dia sem jogar. */
export const liveStreak = (s: State) => (s.lastSolvedDay === today() || s.lastSolvedDay === yesterday() ? s.streak : 0);

/** Nota de lógica: cresce com o nível, ajustada pela precisão de primeira. */
export function notaDeLogica(s: State): number {
  const prec = s.solved ? s.firstTry / s.solved : 1;
  return Math.round((40 + s.level * 10) * (0.75 + 0.25 * prec));
}

export function msToMidnight(): number {
  const d = new Date();
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return m.getTime() - d.getTime();
}

export function fmtDuration(ms: number): string {
  const min = Math.ceil(ms / 60000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
}

/** Erro no modo nível quebra o combo (mas nunca tira o nível). */
export function breakCombo() {
  if (state.combo) update(() => ({ combo: 0 }));
}

/** Fim de corrida: devolve true se bateu o recorde. */
export function endRun(reached: number): boolean {
  const record = reached > state.bestRun;
  update((s) => ({ bestRun: Math.max(s.bestRun, reached), runs: s.runs + 1 }));
  return record;
}

/** Corrida conta para o streak diário. */
export function touchStreak() {
  update((s) => {
    const t = today();
    if (s.lastSolvedDay === t) return {};
    const streak = s.lastSolvedDay === yesterday() ? s.streak + 1 : 1;
    return { streak, bestStreak: Math.max(s.bestStreak, streak), lastSolvedDay: t };
  });
}

export const TITLES: [number, string][] = [
  [1, 'Iniciante'],
  [10, 'Curioso'],
  [20, 'Esperto'],
  [35, 'Afiado'],
  [50, 'Brilhante'],
  [75, 'Gênio'],
  [100, 'Lenda'],
  [150, 'Mestre da lógica']
];
export const titleFor = (level: number) => [...TITLES].reverse().find(([l]) => level >= l)![1];
export const nextTitle = (level: number) => TITLES.find(([l]) => l > level);

/** Nível da corrida: começa no 2 e sobe rápido. */
export const runLevel = (step: number) => 2 + Math.floor(step * 1.6);

/* ── Saldo de dicas pagas (servidor) ── */

let syncing: Promise<void> | null = null;

/** Envia dicas usadas pendentes e atualiza o saldo. Falha em silêncio (offline). */
export function syncBalance(): Promise<void> {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const s = state;
      let r: Response;
      if (s.pendingSpend > 0) {
        const n = s.pendingSpend;
        r = await fetch('/api/balance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid: s.uid, spend: n })
        });
        if (r.ok) update((cur) => ({ pendingSpend: Math.max(0, cur.pendingSpend - n) }));
      } else {
        r = await fetch(`/api/balance?uid=${encodeURIComponent(s.uid)}`, { cache: 'no-store' });
      }
      if (r.ok) {
        const b = (await r.json()) as { purchased: number; spent: number };
        update(() => ({ purchased: b.purchased, spent: b.spent }));
      }
    } catch {
      /* offline */
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

export function applyBalance(b: { purchased: number; spent: number }) {
  update(() => ({ purchased: b.purchased, spent: b.spent }));
}

/** Restaura compras de outro aparelho usando o código de recuperação. */
export async function restoreUid(code: string): Promise<boolean> {
  const uid = code.trim().toLowerCase();
  if (!/^[a-z0-9-]{16,64}$/.test(uid)) return false;
  try {
    const r = await fetch(`/api/balance?uid=${encodeURIComponent(uid)}`, { cache: 'no-store' });
    if (!r.ok) return false;
    const b = (await r.json()) as { purchased: number; spent: number };
    if (!b.purchased) return false;
    update(() => ({ uid, purchased: b.purchased, spent: b.spent, pendingSpend: 0 }));
    return true;
  } catch {
    return false;
  }
}

if (typeof window !== 'undefined') {
  // Migração: quem tinha saldo local antigo não perde nada (era sempre 0).
  if (!state.uid) update(() => ({ uid: newUid() }));
  window.addEventListener('online', () => void syncBalance());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncBalance());
  void syncBalance();
}
