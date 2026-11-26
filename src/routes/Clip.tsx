import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Card, type CardState } from '../components/Card';
import { dailyPuzzle, fmt, generatePuzzle } from '../lib/puzzles';
import { hash } from '../lib/rng';
import { currentLocation } from '../App';

type Phase = 'intro' | 'think' | 'reveal';

/**
 * /clip/:seed  — tela cheia 9:16, sem UI, anima sozinho e revela a resposta.
 * Query: n=nível (padrão derivado do seed) · t=segundos pra pensar (padrão 5) · loop=1
 * Seed "dia-AAAA-MM-DD" usa o puzzle do dia.
 */
export function Clip({ seed }: { seed: string }) {
  const q = currentLocation().search;
  const think = Math.max(1, Number(q.get('t')) || 5);
  const loop = q.get('loop') === '1';
  const nParam = Number(q.get('n'));

  const puzzle = useMemo(() => {
    const m = /^dia-(\d{4}-\d{2}-\d{2})$/.exec(seed);
    if (m && !nParam) return dailyPuzzle(m[1]);
    return generatePuzzle(seed, nParam || 5 + (hash(seed) % 26));
  }, [seed, nParam]);

  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const cards = puzzle.terms.length + puzzle.options.length;
  const dealMs = 900 + cards * 160;

  useEffect(() => {
    setPhase('intro');
    const a = setTimeout(() => setPhase('think'), dealMs);
    const b = setTimeout(() => setPhase('reveal'), dealMs + think * 1000);
    const c = loop ? setTimeout(() => setRun((r) => r + 1), dealMs + think * 1000 + 5000) : undefined;
    return () => [a, b, c].forEach((t) => t && clearTimeout(t));
  }, [run, dealMs, think, loop]);

  const revealed = phase === 'reveal';
  const stateOf = (i: number): CardState => (revealed ? (puzzle.answer.includes(i) ? 'correct' : 'dim') : 'idle');
  const offset = puzzle.terms.length;

  return (
    <div className="clip-stage">
      <div className="clip paper" key={run} style={{ '--think': `${think}s` } as CSSProperties}>
        <div className="clip-inner">
        <div className="clip-level">Nível {puzzle.level}</div>
        <h1 className="clip-q">
          {puzzle.kind === 'soma' ? `Quais ${puzzle.pick} cartas somam ${fmt(puzzle.target!)}?` : puzzle.question}
        </h1>

        {puzzle.kind === 'sequencia' && (
          <div className="terms">
            {puzzle.terms.map((t, i) => (
              <Card key={i} index={i} size="sm" state={t === null ? (revealed ? 'correct' : 'question') : 'idle'}>
                {t === null ? (revealed ? fmt(puzzle.options[puzzle.answer[0]]) : '?') : fmt(t)}
              </Card>
            ))}
          </div>
        )}
        {puzzle.kind === 'soma' && (
          <div className="target">
            <span className="target-label">Total</span>
            <span className="target-value">{fmt(puzzle.target!)}</span>
          </div>
        )}

        <div className={`options options-${puzzle.options.length}`}>
          {puzzle.options.map((v, i) => (
            <Card key={i} index={i + offset} size="lg" state={stateOf(i)}>
              {fmt(v)}
            </Card>
          ))}
        </div>

        <div className={`clip-bar ${phase === 'think' ? 'run' : ''} ${revealed ? 'gone' : ''}`}>
          <i />
        </div>

        <p className={`clip-why ${revealed ? 'show' : ''}`}>{puzzle.explanation}</p>
        </div>
      </div>
    </div>
  );
}
