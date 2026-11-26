import { useEffect, useState } from 'react';
import { Clip } from './routes/Clip';
import { Game, type Mode } from './routes/Game';

/** Aceita rotas normais (/clip/x) e com hash (#/clip/x) para hospedagens sem rewrite. */
export function currentLocation() {
  const h = location.hash.startsWith('#/') ? location.hash.slice(1) : '';
  const [p, q = ''] = h ? h.split('?') : [location.pathname, location.search.slice(1)];
  return { path: decodeURIComponent(p), search: new URLSearchParams(q) };
}

function route(): { clip: string } | { mode: Mode } {
  const { path, search } = currentLocation();
  const clip = /^\/clip\/([^/]+)\/?$/.exec(path);
  if (clip) return { clip: clip[1] };
  const play = /^\/p\/([^/]+)\/?$/.exec(path);
  if (play) {
    const n = Number(search.get('n')) || 1;
    return { mode: { kind: 'link', seed: play[1], level: Math.max(1, Math.floor(n)) } };
  }
  if (path === '/dia' || path === '/dia/') return { mode: { kind: 'diario' } };
  return { mode: { kind: 'nivel' } };
}

export default function App() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const r = route();
  if ('clip' in r) return <Clip seed={r.clip} />;
  return <Game key={JSON.stringify(r.mode)} initial={r.mode} />;
}
