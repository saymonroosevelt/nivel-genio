import { useState } from 'react';
import { Card, type CardState } from './Card';
import { fmt, isAnswer, type Puzzle } from '../lib/puzzles';

interface Props {
  puzzle: Puzzle;
  eliminated: Set<number>;
  revealed: boolean;
  solved: boolean;
  /** Corrida: errou → mostra a resposta e trava */
  failed?: boolean;
  onAttempt: (ok: boolean) => void;
}

export function Board({ puzzle, eliminated, revealed, solved, failed, onAttempt }: Props) {
  const [sel, setSel] = useState<number[]>([]);
  const [shake, setShake] = useState<number[]>([]);

  const check = (picked: number[]) => {
    if (isAnswer(puzzle, picked)) {
      setSel(picked);
      onAttempt(true);
    } else {
      setShake(picked);
      setSel([]);
      navigator.vibrate?.(120);
      window.setTimeout(() => setShake([]), 600);
      onAttempt(false);
    }
  };

  const tap = (i: number) => {
    if (solved || failed || eliminated.has(i) || shake.length) return;
    if (puzzle.pick === 1) return check([i]);
    const next = sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i];
    setSel(next);
    if (next.length === puzzle.pick) window.setTimeout(() => check(next), 220);
  };

  const stateOf = (i: number): CardState => {
    if (solved) return puzzle.answer.includes(i) ? 'correct' : 'dim';
    if (failed) return puzzle.answer.includes(i) ? 'hinted' : shake.includes(i) ? 'wrong' : 'dim';
    if (shake.includes(i)) return 'wrong';
    if (sel.includes(i)) return 'selected';
    if (eliminated.has(i)) return 'eliminated';
    if (revealed && puzzle.answer.includes(i)) return 'hinted';
    return 'idle';
  };

  const answerValue = puzzle.options[puzzle.answer[0]];
  const selSum = sel.reduce((s, i) => s + puzzle.options[i], 0);
  const offset = puzzle.terms.length;

  return (
    <div className={`board board-${puzzle.kind}`}>
      <h2 className="question">{puzzle.question}</h2>

      {puzzle.kind === 'sequencia' && (
        <div className="terms">
          {puzzle.terms.map((t, i) =>
            t === null ? (
              <Card key={i} index={i} size="sm" state={solved ? 'correct' : failed ? 'hinted' : 'question'}>
                {solved || failed ? fmt(answerValue) : '?'}
              </Card>
            ) : (
              <Card key={i} index={i} size="sm">
                {fmt(t)}
              </Card>
            )
          )}
        </div>
      )}

      {puzzle.kind === 'soma' && (
        <div className="target">
          <span className="target-label">Total</span>
          <span className="target-value">{fmt(puzzle.target!)}</span>
          <span className="target-sel">
            {sel.length ? `${sel.length}/${puzzle.pick} · soma ${fmt(selSum)}` : `escolha ${puzzle.pick} cartas`}
          </span>
        </div>
      )}

      <div className={`options options-${puzzle.options.length}`}>
        {puzzle.options.map((v, i) => (
          <Card key={`${puzzle.id}-${i}`} index={i + offset} size="lg" state={stateOf(i)} onClick={() => tap(i)} label={`Carta ${fmt(v)}`}>
            {fmt(v)}
          </Card>
        ))}
      </div>
    </div>
  );
}
