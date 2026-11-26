import type { VercelRequest, VercelResponse } from '@vercel/node';
import { AppError, mpFetch, redis } from './_lib.js';

/** Diagnóstico da loja: abre /api/health no navegador. Não mostra nenhum segredo. */
export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  const out: Record<string, string> = {};
  try {
    await redis().set('ng:health', String(Date.now()), { ex: 60 });
    out.banco = 'ok ✓';
  } catch (e) {
    out.banco = e instanceof AppError ? e.userMessage : 'falhou: confira a conexão do Upstash Redis';
  }
  try {
    const me = await mpFetch<{ site_id?: string }>('/users/me');
    out.mercadoPago = `ok ✓ (conta ${me.site_id ?? '?'})`;
  } catch (e) {
    out.mercadoPago = e instanceof AppError ? e.userMessage : 'falhou';
  }
  out.webhookAssinatura = process.env.MP_WEBHOOK_SECRET ? 'ativada ✓' : 'opcional (não configurada)';
  res.status(200).json(out);
}
