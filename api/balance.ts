import type { VercelRequest, VercelResponse } from '@vercel/node';
import { balance, body, clientIp, fail, guardPost, isUid, rateLimit, spendAtomic } from './_lib.js';

/**
 * GET  ?uid=            → { purchased, spent }
 * POST { uid, spend: n } → registra dicas pagas usadas (nunca passa do comprado)
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await rateLimit(`bal:ip:${clientIp(req)}`, 120, 600);
    if (req.method === 'GET') {
      const uid = req.query.uid;
      if (!isUid(uid)) return res.status(400).json({ error: 'Pedido inválido' });
      return res.status(200).json(await balance(uid));
    }
    if (req.method === 'POST') {
      guardPost(req);
      const { uid, spend } = body<{ uid?: string; spend?: number }>(req);
      const n = Math.floor(Number(spend));
      if (!isUid(uid) || !(n > 0 && n <= 50)) return res.status(400).json({ error: 'Pedido inválido' });
      return res.status(200).json(await spendAtomic(uid, n));
    }
    res.status(405).json({ error: 'Método não suportado' });
  } catch (e) {
    fail(res, e);
  }
}
