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

/** Erro com mensagem segura para mostrar ao usuário (nunca contém segredos). */
export class AppError extends Error {
  constructor(
    public code: string,
    public userMessage: string,
    public status = 500
  ) {
    super(`${code}: ${userMessage}`);
  }
}

/** Acha a variável mesmo com prefixo personalizado da Vercel (ex.: STORAGE_KV_REST_API_URL). */
function findEnv(...suffixes: string[]): string | undefined {
  for (const suf of suffixes) {
    if (process.env[suf]) return process.env[suf];
    const k = Object.keys(process.env).find((key) => key.endsWith(`_${suf}`) && !key.includes('READ_ONLY'));
    if (k && process.env[k]) return process.env[k];
  }
  return undefined;
}

let _redis: Redis | null = null;
export function redis(): Redis {
  if (_redis) return _redis;
  const url = findEnv('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL');
  const token = findEnv('UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN');
  if (!url || !token) throw new AppError('REDIS_ENV', 'Banco não configurado: conecte o Upstash Redis ao projeto e faça Redeploy.');
  _redis = new Redis({ url, token });
  return _redis;
}

const MP = 'https://api.mercadopago.com';
function mpToken() {
  const t = process.env.MP_ACCESS_TOKEN?.trim();
  if (!t) throw new AppError('MP_ENV', 'MP_ACCESS_TOKEN não configurado na Vercel (marque Production e faça Redeploy).');
  if (t.startsWith('TEST-')) throw new AppError('MP_TEST', 'Está usando o token de TESTE. Use o Access Token de produção (APP_USR-...).');
  if (!t.startsWith('APP_USR-')) throw new AppError('MP_FORMAT', 'MP_ACCESS_TOKEN parece errado: use o Access Token (APP_USR-...), não a Public Key.');
  return t;
}

/** Traduz erros do Mercado Pago para mensagens úteis. */
function mpError(status: number, b: { message?: string; error?: string; cause?: { description?: string; code?: number | string }[] }) {
  const raw = [b.message, b.error, ...(b.cause || []).map((c) => c.description)].filter(Boolean).join(' | ');
  const t = raw.toLowerCase();
  if (status === 401 || t.includes('invalid access token') || t.includes('unauthorized'))
    return new AppError('MP_401', 'Token do Mercado Pago inválido ou expirado. Copie de novo o Access Token de produção.');
  if (t.includes('key enabled for qr') || t.includes('without key'))
    return new AppError('MP_PIX_KEY', 'A conta Mercado Pago não tem chave Pix cadastrada. Cadastre uma chave Pix no app do Mercado Pago.');
  if (t.includes('invalid users involved') || (t.includes('payer') && t.includes('collector')))
    return new AppError('MP_SAME_USER', 'Use um e-mail diferente do e-mail da conta Mercado Pago que recebe os pagamentos.', 400);
  if (t.includes('email')) return new AppError('MP_EMAIL', 'O Mercado Pago recusou esse e-mail. Tente outro.', 400);
  if (t.includes('unauthorized use of live credentials') || t.includes('credentials'))
    return new AppError('MP_CRED', 'Credenciais de produção ainda não ativadas no Mercado Pago.');
  return new AppError(`MP_${status}`, `Mercado Pago recusou (${status}): ${raw.slice(0, 160) || 'sem detalhes'}`);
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
  if (!r.ok) {
    console.error('MP', r.status, JSON.stringify(body).slice(0, 500));
    throw mpError(r.status, body);
  }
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

export function fail(res: VercelResponse, e: unknown) {
  if (e instanceof AppError) {
    console.error(e.code, e.userMessage);
    return res.status(e.status).json({ error: e.userMessage, code: e.code });
  }
  console.error(e);
  res.status(500).json({ error: 'Erro no servidor. Tente de novo.', code: 'UNKNOWN' });
}

/* ── Segurança ── */

export function clientIp(req: VercelRequest): string {
  const f = (req.headers['x-forwarded-for'] as string) || '';
  return f.split(',')[0].trim() || (req.headers['x-real-ip'] as string) || 'unknown';
}

/** Limite de requisições (janela fixa) no Redis. Lança 429 quando passa. */
export async function rateLimit(key: string, max: number, windowSec: number) {
  const r = redis();
  const k = `ng:rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  const n = await r.incr(k);
  if (n === 1) await r.expire(k, windowSec + 5);
  if (n > max) throw new AppError('RATE', 'Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
}

/** Só aceita JSON pequeno vindo do próprio site. */
export function guardPost(req: VercelRequest) {
  const ct = String(req.headers['content-type'] || '');
  if (!ct.includes('application/json')) throw new AppError('CT', 'Pedido inválido', 415);
  const len = Number(req.headers['content-length'] || 0);
  if (len > 2048) throw new AppError('SIZE', 'Pedido inválido', 413);
  const o = req.headers.origin as string | undefined;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (o && host && new URL(o).host !== host) throw new AppError('ORIGIN', 'Origem não permitida', 403);
}

/** Gasto atômico: nunca deixa gastar mais que o comprado, mesmo com pedidos simultâneos. */
const SPEND_LUA = `
local p = tonumber(redis.call('GET', KEYS[1]) or '0')
local s = tonumber(redis.call('GET', KEYS[2]) or '0')
local n = math.min(tonumber(ARGV[1]), math.max(0, p - s))
if n > 0 then s = redis.call('INCRBY', KEYS[2], n) end
return {p, s}`;
export async function spendAtomic(uid: string, n: number) {
  const [purchased, spent] = (await redis().eval(SPEND_LUA, [K.purchased(uid), K.spent(uid)], [String(n)])) as [number, number];
  return { purchased: Number(purchased) || 0, spent: Number(spent) || 0 };
}

export function origin(req: VercelRequest) {
  const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
  return `${proto}://${req.headers['x-forwarded-host'] || req.headers.host}`;
}
