import { createHmac, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { body, clientIp, creditIfApproved, getPayment, rateLimit } from './_lib.js';

/** Confere a assinatura x-signature do Mercado Pago (se MP_WEBHOOK_SECRET estiver configurado). */
function validSignature(req: VercelRequest, dataId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET?.trim();
  if (!secret) return true; // sem segredo: ainda seguro, pois sempre confirmamos na API do MP
  const sig = String(req.headers['x-signature'] || '');
  const reqId = String(req.headers['x-request-id'] || '');
  const parts = Object.fromEntries(sig.split(',').map((p) => p.trim().split('=') as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${reqId};ts:${parts.ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Notificação do Mercado Pago. Nunca confiamos no conteúdo: buscamos o pagamento
 * na API do MP com nosso token e só então creditamos (idempotente).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const b = body<{ type?: string; action?: string; data?: { id?: string | number } }>(req);
  const type = b.type || (req.query.type as string) || (req.query.topic as string);
  const id = String(req.query['data.id'] ?? b.data?.id ?? req.query.id ?? '');
  if (type !== 'payment' || !/^\d{1,20}$/.test(id)) return res.status(200).json({ ignored: true });
  if (!validSignature(req, id)) return res.status(401).json({ error: 'assinatura inválida' });
  try {
    await rateLimit(`wh:ip:${clientIp(req)}`, 300, 600);
    const p = await getPayment(id);
    const r = await creditIfApproved(p);
    res.status(200).json({ ok: true, credited: r.credited });
  } catch (e) {
    console.error('webhook', e);
    res.status(500).json({ error: 'retry' }); // MP tenta de novo
  }
}
