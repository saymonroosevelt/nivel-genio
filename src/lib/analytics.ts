import { inject, track as vtrack } from '@vercel/analytics';

/** Vercel Web Analytics: só ativa em produção (ative em Vercel → Analytics). */
export function initAnalytics() {
  if (import.meta.env.PROD) inject({ mode: 'production' });
}

type Props = Record<string, string | number | boolean>;
export function track(event: string, props?: Props) {
  if (!import.meta.env.PROD) return;
  try {
    vtrack(event, props);
  } catch {
    /* ignore */
  }
}
