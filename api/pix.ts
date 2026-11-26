import type { VercelRequest, VercelResponse } from '@vercel/node';
import { K, PACKS, body, clientIp, fail, guardPost, isPack, isUid, mpFetch, origin, rateLimit, redis, type MpPayment } from './_lib.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** POST { uid, pack, email } → cria um Pix e devolve o QR code. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  try {
    guardPost(req);
    const { uid, pack, email } = body<{ uid?: string; pack?: string; email?: string }>(req);
    if (!isUid(uid) || !isPack(pack)) return res.status(400).json({ error: 'Pedido inválido' });
    if (typeof email !== 'string' || email.length > 120 || !EMAIL_RE.test(email.trim()))
      return res.status(400).json({ error: 'Digite um e-mail válido' });
    // Anti-abuso: no máx. 6 Pix por IP a cada 10 min e 10 por jogador por hora
    await rateLimit(`pix:ip:${clientIp(req)}`, 6, 600);
    await rateLimit(`pix:uid:${uid}`, 10, 3600);

    const p = PACKS[pack];
    const payment = await mpFetch<MpPayment>('/v1/payments', {
      method: 'POST',
      headers: { 'X-Idempotency-Key': `${uid}-${pack}-${Date.now()}` },
      body: JSON.stringify({
        transaction_amount: p.price,
        description: p.title,
        payment_method_id: 'pix',
        payer: { email: email.trim().toLowerCase() },
        external_reference: `${uid}:${pack}`,
        notification_url: `${origin(req)}/api/webhook`,
        statement_descriptor: 'NIVELGENIO'
      })
    });
    await redis().lpush(K.payments(uid), String(payment.id));
    const td = payment.point_of_interaction?.transaction_data;
    res.status(200).json({
      id: String(payment.id),
      status: payment.status,
      qrCode: td?.qr_code,
      qrCodeBase64: td?.qr_code_base64,
      ticketUrl: td?.ticket_url,
      expiresAt: payment.date_of_expiration
    });
  } catch (e) {
    fail(res, e);
  }
}
