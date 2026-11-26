import type { VercelRequest, VercelResponse } from '@vercel/node';
import { balance, clientIp, creditIfApproved, fail, getPayment, isUid, rateLimit } from './_lib.js';

/** GET ?id=&uid= → status do Pix (e credita se já aprovou). */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = String(req.query.id ?? '');
  const uid = req.query.uid;
  if (!/^\d{1,20}$/.test(id) || !isUid(uid)) return res.status(400).json({ error: 'Pedido inválido' });
  try {
    await rateLimit(`pay:ip:${clientIp(req)}`, 120, 600);
    const p = await getPayment(id);
    if (!p.external_reference?.startsWith(`${uid}:`)) return res.status(404).json({ error: 'Pagamento não encontrado' });
    await creditIfApproved(p);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ status: p.status, ...(await balance(uid)) });
  } catch (e) {
    fail(res, e);
  }
}
