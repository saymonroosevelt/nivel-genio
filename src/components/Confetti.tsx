import type { CSSProperties } from 'react';

const COLORS = ['#e2483d', '#2f6fd6', '#1f9d63', '#e8c93a', '#1f2a44'];

/** Confete leve em CSS. Troque a `key` para disparar de novo. */
export function Confetti({ pieces = 26 }: { pieces?: number }) {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: pieces }, (_, i) => {
        const style = {
          '--x': `${((i * 53) % 100) - 50}vw`,
          '--r': `${(i * 137) % 720}deg`,
          '--d': `${(i % 7) * 40}ms`,
          left: `${50 + (((i * 29) % 30) - 15)}%`,
          background: COLORS[i % COLORS.length]
        } as CSSProperties;
        return <i key={i} style={style} />;
      })}
    </div>
  );
}
