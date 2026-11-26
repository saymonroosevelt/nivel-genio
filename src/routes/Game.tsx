import { useEffect, useMemo, useState } from 'react';
import { Board } from '../components/Board';
import { Confetti } from '../components/Confetti';
import { Shop } from '../components/Shop';
import { KIND_LABEL, MAIN_SEED, dailyPuzzle, dayNumber, eliminated, generatePuzzle, type Puzzle } from '../lib/puzzles';
import {
  TITLES,
  breakCombo,
  consumeHint,
  endRun,
  fmtDuration,
  freeLeft,
  getProgress,
  liveStreak,
  markSolved,
  msToMidnight,
  nextTitle,
  notaDeLogica,
  paidLeft,
  runLevel,
  setProgress,
  titleFor,
  today,
  touchStreak,
  useStore
} from '../lib/store';
import { shareResult, type ShareInfo } from '../lib/shareCard';
import { track } from '../lib/analytics';
import { legalReady } from '../lib/legal';

export type Mode =
  | { kind: 'nivel' }
  | { kind: 'diario' }
  | { kind: 'corrida'; seed: string; step: number }
  | { kind: 'link'; seed: string; level: number };

interface Done {
  puzzle: Puzzle;
  attempts: number;
  hints: number;
  newTitle?: string;
  combo: number;
}
interface RunOver {
  reached: number;
  record: boolean;
}

const newRun = (): Mode => ({ kind: 'corrida', seed: `c${Date.now().toString(36)}`, step: 0 });

function useDay() {
  const [day, setDay] = useState(today());
  useEffect(() => {
    const t = window.setTimeout(() => setDay(today()), msToMidnight() + 500);
    const onVis = () => setDay(today());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [day]);
  return day;
}

export function Game({ initial }: { initial: Mode }) {
  const s = useStore();
  const day = useDay();
  const [mode, setMode] = useState<Mode>(initial);
  const [done, setDone] = useState<Done | null>(null);
  const [runOver, setRunOver] = useState<RunOver | null>(null);
  const [shop, setShop] = useState(false);
  const [toast, setToast] = useState('');
  const [boom, setBoom] = useState(0);
  const [comboPop, setComboPop] = useState(0);

  const current = useMemo(() => {
    if (mode.kind === 'diario') return dailyPuzzle(day);
    if (mode.kind === 'link') return generatePuzzle(mode.seed, mode.level);
    if (mode.kind === 'corrida') return generatePuzzle(mode.seed, runLevel(mode.step));
    return generatePuzzle(MAIN_SEED, s.level);
  }, [mode, s.level, day]);

  const puzzle = done?.puzzle ?? current;
  const prog = s.progress[puzzle.id] ?? { hints: 0, attempts: 0 };
  const elim = useMemo(() => (prog.hints >= 2 ? eliminated(puzzle) : new Set<number>()), [puzzle, prog.hints]);
  const free = freeLeft(s);
  const dailyDone = s.dailyDoneDay === day;
  const nota = notaDeLogica(s);
  const streak = liveStreak(s);
  const isRun = mode.kind === 'corrida';
  const step = isRun ? mode.step : 0;
  const goal = nextTitle(s.level);
  const prevGoal = [...TITLES].reverse().find(([l]) => l <= s.level)![0];

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (m: Mode) => {
    setDone(null);
    setRunOver(null);
    setMode(m);
    if (m.kind !== 'link' && (location.pathname !== '/' || location.hash))
      history.replaceState(null, '', location.pathname.startsWith('/p/') || location.pathname.startsWith('/dia') ? '/' : location.pathname + location.search);
    window.scrollTo({ top: 0 });
  };

  const onAttempt = (ok: boolean) => {
    const p = getProgress(puzzle.id);
    const attempts = p.attempts + 1;

    if (isRun) {
      if (ok) {
        touchStreak();
        setBoom((b) => b + 1);
        navigator.vibrate?.(30);
        const cur = mode;
        window.setTimeout(() => setMode((m) => (m === cur ? { ...cur, step: cur.step + 1 } : m)), 750);
      } else {
        const record = endRun(mode.step);
        track('corrida_fim', { seguidos: mode.step, recorde: record });
        window.setTimeout(() => setRunOver({ reached: mode.step, record }), 700);
      }
      return;
    }

    setProgress(puzzle.id, { attempts });
    if (!ok) {
      if (mode.kind === 'nivel') breakCombo();
      return;
    }
    const before = s.level;
    track('puzzle_resolvido', { modo: mode.kind, nivel: puzzle.level, tipo: puzzle.kind, tentativas: attempts, dicas: p.hints });
    markSolved({ mode: mode.kind, level: puzzle.level, attempts, hints: p.hints });
    const combo = mode.kind === 'nivel' && attempts === 1 && p.hints === 0 ? s.combo + 1 : 0;
    const newTitle = mode.kind === 'nivel' && titleFor(puzzle.level + 1) !== titleFor(before) ? titleFor(puzzle.level + 1) : undefined;
    setBoom((b) => b + 1);
    if (combo >= 2) setComboPop((c) => c + 1);
    navigator.vibrate?.(30);
    window.setTimeout(() => setDone({ puzzle, attempts, hints: p.hints, newTitle, combo }), 650);
  };

  const askHint = () => {
    if (done || prog.hints >= 3) return;
    if (!consumeHint()) {
      track('loja_aberta');
      return setShop(true);
    }
    track('dica', { n: prog.hints + 1 });
    setProgress(puzzle.id, { hints: prog.hints + 1 });
  };

  const titleOf = (p: Puzzle, m: Mode) =>
    m.kind === 'diario'
      ? `Puzzle do dia #${dayNumber(day)}`
      : m.kind === 'link'
        ? `Desafio ${p.seed} · nível ${p.level}`
        : m.kind === 'corrida'
          ? `Corrida · puzzle ${m.step + 1}`
          : `Nível ${p.level}`;

  const share = async (info: Omit<ShareInfo, 'nota' | 'streak'>) => {
    const url = mode.kind === 'link' ? `${location.origin}/p/${puzzle.seed}?n=${puzzle.level}` : location.origin;
    try {
      track('compartilhar', { modo: mode.kind });
      const r = await shareResult({ ...info, nota: notaDeLogica(s), streak: liveStreak(s) }, url);
      if (r === 'downloaded') setToast('Imagem salva! Poste nos stories.');
    } catch {
      setToast('Não foi possível gerar a imagem.');
    }
  };

  const showDailyDone = mode.kind === 'diario' && dailyDone && !done;

  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={() => go({ kind: 'nivel' })} aria-label="Ir para o meu nível">
          Nível <span>Gênio</span>
        </button>
        <div className="chips">
          <span className="chip" title="Dias seguidos">
            🔥 {streak}
          </span>
          <button className="chip chip-btn" title="Dicas" onClick={() => setShop(true)}>
            💡 {free + paidLeft(s)}
          </button>
          <span className="chip" title="Nota de lógica">
            ✎ {nota}
          </span>
        </div>
      </header>

      <nav className="tabs">
        <button className={mode.kind === 'nivel' || mode.kind === 'link' ? 'tab on' : 'tab'} onClick={() => go({ kind: 'nivel' })}>
          Nível {s.level}
        </button>
        <button className={isRun ? 'tab on' : 'tab'} onClick={() => !isRun && go(newRun())}>
          Corrida
        </button>
        <button className={mode.kind === 'diario' ? 'tab on' : 'tab'} onClick={() => go({ kind: 'diario' })}>
          Do dia {!dailyDone && <i className="dot" aria-label="novo" />}
        </button>
      </nav>

      <main className="paper">
        {mode.kind === 'nivel' && (
          <div className="goal">
            <div className="goal-row">
              <b>{titleFor(s.level)}</b>
              {goal && (
                <span className="muted">
                  faltam {goal[0] - s.level} para <b>{goal[1]}</b>
                </span>
              )}
            </div>
            {goal && (
              <div className="goal-bar">
                <i style={{ width: `${((s.level - prevGoal) / (goal[0] - prevGoal)) * 100}%` }} />
              </div>
            )}
          </div>
        )}

        {isRun && (
          <div className="run-head">
            <div className="run-count" key={step}>
              {step}
              <small>{step === 1 ? 'seguido' : 'seguidos'}</small>
            </div>
            <div className="run-info">
              <span>
                Recorde: <b>{s.bestRun}</b>
              </span>
              <span className="muted tiny">Errou, volta pro início. Sem dicas.</span>
            </div>
          </div>
        )}

        <div className="meta">
          <span>{titleOf(puzzle, mode)}</span>
          <span className="kind">{KIND_LABEL[puzzle.kind]}</span>
        </div>

        {mode.kind === 'nivel' && s.combo >= 2 && !done && (
          <div className="combo" key={comboPop}>
            ⚡ Combo x{s.combo} <span className="muted tiny">acerte de primeira pra manter</span>
          </div>
        )}

        {showDailyDone ? (
          <div className="daily-done">
            <div className="big-check">✓</div>
            <h2>Puzzle do dia #{dayNumber(day)} resolvido!</h2>
            <p className="muted">O próximo chega em {fmtDuration(msToMidnight())}.</p>
            <div className="actions">
              <button
                className="btn"
                onClick={() =>
                  share({
                    title: `Puzzle do dia #${dayNumber(day)}`,
                    kindLabel: KIND_LABEL[current.kind],
                    attempts: s.dailyAttempts || 1,
                    hints: s.dailyHints,
                    level: s.level
                  })
                }
              >
                Compartilhar resultado
              </button>
              <button className="btn btn-primary" onClick={() => go(newRun())}>
                Jogar uma corrida
              </button>
            </div>
          </div>
        ) : (
          <>
            <Board
              key={puzzle.id}
              puzzle={puzzle}
              eliminated={elim}
              revealed={prog.hints >= 3}
              solved={!!done}
              failed={!!runOver}
              onAttempt={onAttempt}
            />

            {!isRun && prog.hints > 0 && (
              <ol className="hints">
                <li className="hint card-in">
                  <b>Tipo da regra:</b> {puzzle.ruleType}
                </li>
                {prog.hints >= 2 && <li className="hint card-in">Metade das opções erradas foi riscada.</li>}
                {prog.hints >= 3 && (
                  <li className="hint card-in">
                    <b>Resposta:</b> {puzzle.explanation}
                  </li>
                )}
              </ol>
            )}

            {!isRun && !done && (
              <div className="hint-bar">
                <button className="btn btn-hint" onClick={askHint} disabled={prog.hints >= 3}>
                  💡 {prog.hints >= 3 ? 'Sem mais dicas' : `Dica ${prog.hints + 1} de 3`}
                </button>
                <span className="tiny muted">
                  {free > 0 ? `${free} grátis hoje` : paidLeft(s) > 0 ? `${paidLeft(s)} no saldo` : 'grátis voltam à meia-noite'}
                </span>
                <button className="link buy-link" onClick={() => setShop(true)}>
                  + Comprar dicas
                </button>
              </div>
            )}
            {!done && !runOver && <p className="tiny muted center calm">Sem cronômetro. Pense com calma.</p>}
          </>
        )}
      </main>

      {legalReady && (
        <footer className="foot tiny muted">
          <a href="/privacidade">Privacidade</a> · <a href="/termos">Termos</a>
        </footer>
      )}

      {done && (
        <div className="result card-in" role="status">
          {done.newTitle && <div className="new-title">🏅 Novo título: {done.newTitle}!</div>}
          <h2>{done.attempts === 1 && done.hints === 0 ? 'De primeira! 🎯' : 'Acertou! ✓'}</h2>
          {done.combo >= 2 && <p className="combo-line">⚡ Combo x{done.combo}</p>}
          <p>{done.puzzle.explanation}</p>
          <p className="tiny muted">
            {done.attempts} {done.attempts === 1 ? 'tentativa' : 'tentativas'} · {done.hints} {done.hints === 1 ? 'dica' : 'dicas'} · nota de lógica {nota}
          </p>
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                share({
                  title: titleOf(done.puzzle, mode),
                  kindLabel: KIND_LABEL[done.puzzle.kind],
                  attempts: done.attempts,
                  hints: done.hints,
                  level: mode.kind === 'nivel' ? done.puzzle.level : s.level
                })
              }
            >
              Compartilhar
            </button>
            {mode.kind === 'nivel' ? (
              <button className="btn btn-primary" onClick={() => setDone(null)}>
                Nível {s.level} →
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => go({ kind: 'nivel' })}>
                Ir pro meu nível ({s.level}) →
              </button>
            )}
          </div>
        </div>
      )}

      {runOver && (
        <div className="result card-in run-over" role="status">
          <h2>{runOver.record && runOver.reached > 0 ? `Novo recorde: ${runOver.reached}! 🏆` : 'Fim da corrida'}</h2>
          <p>
            Você fez <b>{runOver.reached}</b> {runOver.reached === 1 ? 'seguido' : 'seguidos'}.{' '}
            {!runOver.record && s.bestRun > runOver.reached && <>Faltaram {s.bestRun - runOver.reached + 1} pro recorde.</>}
          </p>
          <p className="tiny muted">{puzzle.explanation}</p>
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                share({
                  title: `Corrida: ${runOver.reached} seguidos`,
                  kindLabel: 'Modo corrida · errou, volta pro início',
                  attempts: 1,
                  hints: 0,
                  level: s.level,
                  stats: [
                    [`${runOver.reached}`, 'nesta corrida'],
                    [`${Math.max(s.bestRun, runOver.reached)}`, 'recorde'],
                    [`${liveStreak(s)}`, 'dias seguidos']
                  ],
                  footer: `Consegue mais que ${runOver.reached} seguidos?`
                })
              }
            >
              Compartilhar
            </button>
            <button className="btn btn-primary btn-big" onClick={() => go(newRun())}>
              Tentar de novo ↻
            </button>
          </div>
        </div>
      )}

      {boom > 0 && <Confetti key={boom} />}
      {shop && (
        <Shop
          onClose={() => setShop(false)}
          outOfFree={free === 0}
          onBought={(qty) => {
            setBoom((b) => b + 1);
            setToast(`+${qty} dicas! Bom jogo 🧠`);
            track('compra', { qty });
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
