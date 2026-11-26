import type { VercelRequest, VercelResponse } from '@vercel/node';
import { body, creditIfApproved, getPayment } from './_lib.js';

/**
 * Notificação do Mercado Pago. Não confiamos no conteúdo: buscamos o pagamento
 * na API do MP com nosso token e só então creditamos (idempotente).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const b = body<{ type?: string; action?: string; data?: { id?: string | number } }>(req);
  const type = b.type || (req.query.type as string) || (req.query.topic as string);
  const id = b.data?.id ?? req.query['data.id'] ?? req.query.id;
  if (type !== 'payment' || !id || !/^\d{1,20}$/.test(String(id))) return res.status(200).json({ ignored: true });
  try {
    const p = await getPayment(String(id));
    const r = await creditIfApproved(p);
    res.status(200).json({ ok: true, credited: r.credited });
  } catch (e) {
    console.error('webhook', e);
    res.status(500).json({ error: 'retry' }); // MP tenta de novo
  }
}
