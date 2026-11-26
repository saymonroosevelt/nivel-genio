import { Redis } from '@upstash/redis';
import type { VercelRequest, VercelResponse } from '@vercel/node';

export const PACKS = {
  'dicas-30': { qty: 30, price: 19.9, title: 'Nível Gênio — 30 dicas' },
  'dicas-100': { qty: 100, price: 29.9, title: 'Nível Gênio — 100 dicas' }
} as const;
export type PackId = keyof typeof PACKS;
export const isPack = (p: unknown): p is PackId => typeof p === 'string' && p in PACKS;

const UID_RE = /^[a-z0-9-]{16,64}$/i;
export const isUid = (u: unknown): u is string => typeof u === 'string' && UID_RE.test(u);

let _redis: Redis | null = null;
export function redis(): Redis {
  if (_redis) return _redis;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Banco (Upstash Redis) não configurado');
  _redis = new Redis({ url, token });
  return _redis;
}

const MP = 'https://api.mercadopago.com';
function mpToken() {
  const t = process.env.MP_ACCESS_TOKEN;
  if (!t) throw new Error('MP_ACCESS_TOKEN não configurado');
  return t;
}

export interface MpPayment {
  id: number;
  status: string; // pending | approved | rejected | cancelled | refunded | ...
  transaction_amount: number;
  external_reference?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } };
  date_of_expiration?: string;
}

export async function mpFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${MP}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${mpToken()}`, 'Content-Type': 'application/json', ...(init.headers || {}) }
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body as T;
}

export const getPayment = (id: string | number) => mpFetch<MpPayment>(`/v1/payments/${encodeURIComponent(String(id))}`);

const K = {
  purchased: (uid: string) => `ng:purchased:${uid}`,
  spent: (uid: string) => `ng:spent:${uid}`,
  credited: (id: string | number) => `ng:credited:${id}`,
  payments: (uid: string) => `ng:payments:${uid}`
};
export { K };

/** Credita um pagamento aprovado — idempotente (cada pagamento só credita uma vez). */
export async function creditIfApproved(p: MpPayment): Promise<{ credited: boolean; uid?: string }> {
  if (p.status !== 'approved' || !p.external_reference) return { credited: false };
  const [uid, pack] = p.external_reference.split(':');
  if (!isUid(uid) || !isPack(pack)) return { credited: false };
  if (Math.abs(p.transaction_amount - PACKS[pack].price) > 0.001) return { credited: false, uid };
  const r = redis();
  const first = await r.set(K.credited(p.id), `${uid}:${pack}`, { nx: true });
  if (first !== 'OK') return { credited: false, uid };
  await r.incrby(K.purchased(uid), PACKS[pack].qty);
  return { credited: true, uid };
}

export async function balance(uid: string) {
  const r = redis();
  const [purchased, spent] = await Promise.all([r.get<number>(K.purchased(uid)), r.get<number>(K.spent(uid))]);
  return { purchased: Number(purchased) || 0, spent: Number(spent) || 0 };
}

export function body<T = Record<string, unknown>>(req: VercelRequest): T {
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as T;
    } catch {
      return {} as T;
    }
  }
  return (req.body ?? {}) as T;
}

export function fail(res: VercelResponse, e: unknown, status = 500) {
  const msg = e instanceof Error ? e.message : String(e);
  console.error(msg);
  res.status(status).json({ error: status === 500 ? 'Erro no servidor. Tente de novo.' : msg });
}

export function origin(req: VercelRequest) {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}
