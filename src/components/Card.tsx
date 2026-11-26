import type { CSSProperties, ReactNode } from 'react';

export type CardState = 'idle' | 'selected' | 'correct' | 'wrong' | 'eliminated' | 'hinted' | 'question' | 'dim';

interface Props {
  children: ReactNode;
  state?: CardState;
  index?: number;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  label?: string;
}

export function Card({ children, state = 'idle', index = 0, size = 'md', onClick, label }: Props) {
  const tilt = ((index * 37) % 7) - 3;
  const style = { '--i': index, '--tilt': `${tilt * 0.6}deg` } as CSSProperties;
  const content = <span className="card-face">{children}</span>;
  if (!onClick)
    return (
      <div className={`card card-${size} is-${state}`} style={style} aria-label={label}>
        {content}
      </div>
    );
  return (
    <button
      type="button"
      className={`card card-${size} is-${state}`}
      style={style}
      onClick={onClick}
      disabled={state === 'eliminated'}
      aria-pressed={state === 'selected'}
      aria-label={label}
    >
      {content}
    </button>
  );
}
