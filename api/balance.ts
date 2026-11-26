import type { VercelRequest, VercelResponse } from '@vercel/node';
import { K, balance, body, fail, isUid, redis } from './_lib.js';

/**
 * GET  ?uid=            → { purchased, spent }
 * POST { uid, spend: n } → registra dicas pagas usadas (nunca passa do comprado)
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const uid = req.query.uid;
      if (!isUid(uid)) return res.status(400).json({ error: 'Pedido inválido' });
      return res.status(200).json(await balance(uid));
    }
    if (req.method === 'POST') {
      const { uid, spend } = body<{ uid?: string; spend?: number }>(req);
      const n = Math.floor(Number(spend));
      if (!isUid(uid) || !(n > 0 && n <= 50)) return res.status(400).json({ error: 'Pedido inválido' });
      const b = await balance(uid);
      const allowed = Math.min(n, Math.max(0, b.purchased - b.spent));
      if (allowed > 0) await redis().incrby(K.spent(uid), allowed);
      return res.status(200).json({ purchased: b.purchased, spent: b.spent + allowed });
    }
    res.status(405).json({ error: 'Método não suportado' });
  } catch (e) {
    fail(res, e);
  }
}
