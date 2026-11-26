import { Rng, hash, rngFor } from './rng';

export type PuzzleKind = 'sequencia' | 'soma' | 'diferente';

export interface Puzzle {
  id: string;
  kind: PuzzleKind;
  seed: string;
  level: number;
  question: string;
  /** Só em "sequencia": termos exibidos; null = "?" */
  terms: (number | null)[];
  /** Cartas tocáveis */
  options: number[];
  /** Quantas cartas o jogador escolhe */
  pick: number;
  /** Índices corretos em options (ordenados) */
  answer: number[];
  target?: number;
  /** Dica 1 */
  ruleType: string;
  /** Dica 3 / revelação */
  explanation: string;
}

export const KIND_LABEL: Record<PuzzleKind, string> = {
  sequencia: 'Sequência numérica',
  soma: 'Cartas com soma',
  diferente: 'Qual é o diferente?'
};

export const MAIN_SEED = 'ng';

export const fmt = (n: number) => (n < 0 ? `−${Math.abs(n)}` : `${n}`);
const fmtSum = (vals: number[]) =>
  vals.map((v, i) => (i === 0 ? fmt(v) : v < 0 ? `− ${Math.abs(v)}` : `+ ${v}`)).join(' ');

/* ───────────────────────── Sequência ───────────────────────── */

interface SeqOut {
  terms: number[];
  next: number;
  why: string;
}
interface SeqRule {
  key: string;
  min: number;
  hint: string;
  make: (r: Rng, L: number) => SeqOut;
}

const SEQ_RULES: SeqRule[] = [
  {
    key: 'aritmetica',
    min: 1,
    hint: 'Progressão: a mesma quantidade é somada (ou subtraída) a cada passo.',
    make: (r, L) => {
      const step = r.int(2, 3 + Math.floor(L / 2));
      const k = L > 8 && r.chance(0.35) ? -step : step;
      const a = k < 0 ? r.int(5 * step + 5, 5 * step + 40 + L * 2) : r.int(1, 10 + L);
      const t = Array.from({ length: 6 }, (_, i) => a + i * k);
      return {
        terms: t.slice(0, 5),
        next: t[5],
        why: `Cada termo ${k > 0 ? 'soma' : 'subtrai'} ${Math.abs(k)}: ${fmt(t[4])} ${k > 0 ? '+' : '−'} ${Math.abs(k)} = ${fmt(t[5])}.`
      };
    }
  },
  {
    key: 'geometrica',
    min: 4,
    hint: 'Multiplicação: cada termo é o anterior vezes um mesmo número.',
    make: (r, L) => {
      const q = r.int(2, L > 15 ? 4 : 3);
      const a = r.int(1, q === 2 ? 9 : q === 3 ? 4 : 2);
      const t = Array.from({ length: 6 }, (_, i) => a * q ** i);
      return { terms: t.slice(0, 5), next: t[5], why: `Cada termo é o anterior × ${q}: ${t[4]} × ${q} = ${t[5]}.` };
    }
  },
  {
    key: 'diferencas',
    min: 7,
    hint: 'Olhe as diferenças entre os termos: elas seguem um padrão próprio.',
    make: (r, L) => {
      const a = r.int(1, 15);
      const d = r.int(1, 5);
      const c = r.int(1, 2 + Math.floor(L / 8));
      const t = [a];
      for (let i = 0; i < 5; i++) t.push(t[i] + d + i * c);
      const diffs = t.slice(1).map((x, i) => `+${x - t[i]}`);
      return {
        terms: t.slice(0, 5),
        next: t[5],
        why: `As diferenças crescem de ${c} em ${c} (${diffs.join(', ')}): ${t[4]} + ${t[5] - t[4]} = ${t[5]}.`
      };
    }
  },
  {
    key: 'alternada',
    min: 10,
    hint: 'Duas operações diferentes se alternam.',
    make: (r, L) => {
      const p = r.int(1, 6 + Math.floor(L / 6));
      const mult = r.chance(0.5);
      const q = mult ? 2 : r.int(1, p + 3);
      const a = r.int(1, mult ? 6 : 20);
      const t = [a];
      for (let i = 0; i < 6; i++) t.push(i % 2 === 0 ? t[i] + p : mult ? t[i] * q : t[i] - q);
      const op2 = mult ? `× ${q}` : `− ${q}`;
      return {
        terms: t.slice(0, 6),
        next: t[6],
        why: `Alterna "+ ${p}" e "${op2}". Depois de + ${p} vem ${op2}: ${t[5]} ${op2} = ${t[6]}.`
      };
    }
  },
  {
    key: 'quadrados',
    min: 11,
    hint: 'Números ao quadrado (n × n), talvez com um ajuste fixo.',
    make: (r, L) => {
      const o = r.int(1, 6);
      const k = L > 15 ? r.int(-3, 5) : 0;
      const t = Array.from({ length: 6 }, (_, i) => (o + i) ** 2 + k);
      const adj = k ? ` ${k > 0 ? '+' : '−'} ${Math.abs(k)}` : '';
      return {
        terms: t.slice(0, 5),
        next: t[5],
        why: `São quadrados${k ? ` com ajuste de ${fmt(k)}` : ''}: ${o + 5}²${adj} = ${t[5]}.`
      };
    }
  },
  {
    key: 'intercalada',
    min: 14,
    hint: 'São duas sequências misturadas: posições ímpares e posições pares.',
    make: (r) => {
      const a = r.int(1, 20);
      const b = r.int(1, 30);
      const ka = r.int(2, 7);
      let kb = r.int(-4, 9);
      if (kb === ka || kb === 0) kb = ka + 3;
      const t = Array.from({ length: 7 }, (_, i) => (i % 2 === 0 ? a + (i / 2) * ka : b + ((i - 1) / 2) * kb));
      return {
        terms: t.slice(0, 6),
        next: t[6],
        why: `Posições ímpares: ${t[0]}, ${t[2]}, ${t[4]} (+ ${ka}). Pares: ${t[1]}, ${t[3]}, ${t[5]} (${kb > 0 ? '+' : '−'} ${Math.abs(kb)}). O próximo é ímpar: ${t[4]} + ${ka} = ${t[6]}.`
      };
    }
  },
  {
    key: 'fibonacci',
    min: 18,
    hint: 'Cada termo depende dos dois anteriores.',
    make: (r) => {
      const a = r.int(1, 9);
      const b = r.int(a + 1, a + 9);
      const t = [a, b];
      for (let i = 2; i < 7; i++) t.push(t[i - 1] + t[i - 2]);
      return { terms: t.slice(0, 6), next: t[6], why: `Cada termo é a soma dos dois anteriores: ${t[4]} + ${t[5]} = ${t[6]}.` };
    }
  },
  {
    key: 'multsoma',
    min: 22,
    hint: 'Cada termo vem do anterior com uma multiplicação e depois uma soma (ou subtração).',
    make: (r) => {
      const m = r.int(2, 3);
      let c = r.int(-3, 5);
      if (c === 0) c = 1;
      const a = r.int(2, m === 2 ? 9 : 4);
      const t = [a];
      for (let i = 0; i < 5; i++) t.push(t[i] * m + c);
      return {
        terms: t.slice(0, 5),
        next: t[5],
        why: `Cada termo é o anterior × ${m} ${c > 0 ? '+' : '−'} ${Math.abs(c)}: ${t[4]} × ${m} ${c > 0 ? '+' : '−'} ${Math.abs(c)} = ${t[5]}.`
      };
    }
  }
];

const diffs = (a: number[]) => a.slice(1).map((x, i) => x - a[i]);

/** Previsões de todas as regras conhecidas que se encaixam nos termos. */
function fittingPredictions(t: number[]): number[] {
  const n = t.length;
  const out: number[] = [];
  const d = diffs(t);
  if (d.every((x) => x === d[0])) out.push(t[n - 1] + d[0]);
  const dd = diffs(d);
  if (dd.length >= 2 && dd.every((x) => x === dd[0])) out.push(t[n - 1] + d[d.length - 1] + dd[0]);
  if (t.every((x) => x !== 0)) {
    const q = t[1] / t[0];
    if (Number.isInteger(q) && t.every((x, i) => i === 0 || x === t[i - 1] * q)) out.push(t[n - 1] * q);
  }
  if (n >= 4 && t.every((x, i) => i < 2 || x === t[i - 1] + t[i - 2])) out.push(t[n - 1] + t[n - 2]);
  if (n >= 5 && d.every((x, i) => i < 2 || x === d[i - 2])) out.push(t[n - 1] + d[d.length - 2]);
  if (t[1] !== t[0]) {
    const m = (t[2] - t[1]) / (t[1] - t[0]);
    const c = t[1] - m * t[0];
    if (Number.isInteger(m) && t.every((x, i) => i === 0 || x === m * t[i - 1] + c)) out.push(m * t[n - 1] + c);
  }
  return out;
}

function genSequencia(r: Rng, L: number) {
  const unlocked = SEQ_RULES.filter((s) => s.min <= L);
  // Peso maior para as regras recém-desbloqueadas
  const weighted = unlocked.flatMap((s, i) => Array(i + 1).fill(s) as SeqRule[]);
  for (let attempt = 0; attempt < 60; attempt++) {
    const rule = r.pick(weighted);
    const { terms, next, why } = rule.make(r, L);
    if (Math.max(...terms.map(Math.abs), Math.abs(next)) > 9999) continue;
    const fits = fittingPredictions(terms);
    if (fits.some((f) => f !== next)) continue; // ambígua
    const d = diffs(terms);
    const last = terms[terms.length - 1];
    const dl = d[d.length - 1] || 1;
    const nonNeg = terms.every((x) => x >= 0);
    const cand = [
      last + dl,
      next + dl,
      next - dl,
      next + 1,
      next - 1,
      next + 2,
      last * 2,
      next + 10,
      next - 2,
      last + d[0]
    ];
    const opts = new Set<number>();
    for (const c of r.shuffle(cand)) {
      if (opts.size >= 3) break;
      if (c === next || opts.has(c) || fits.includes(c) || (nonNeg && c < 0)) continue;
      opts.add(c);
    }
    let bump = 3;
    while (opts.size < 3) {
      const c = next + (r.chance(0.5) ? bump : -bump);
      if (c !== next && !(nonNeg && c < 0)) opts.add(c);
      bump++;
    }
    const options = r.shuffle([next, ...opts]);
    return {
      kind: 'sequencia' as const,
      question: 'Qual é o próximo número?',
      terms: [...terms, null],
      options,
      pick: 1,
      answer: [options.indexOf(next)],
      ruleType: rule.hint,
      explanation: why
    };
  }
  throw new Error('seq');
}

/* ───────────────────────── Soma ───────────────────────── */

function combos(n: number, k: number): number[][] {
  const out: number[][] = [];
  const rec = (start: number, acc: number[]) => {
    if (acc.length === k) return void out.push(acc.slice());
    for (let i = start; i < n; i++) {
      acc.push(i);
      rec(i + 1, acc);
      acc.pop();
    }
  };
  rec(0, []);
  return out;
}

function genSoma(r: Rng, L: number) {
  const n = Math.min(4 + Math.floor(L / 4), 9);
  const k = Math.min(L < 6 ? 2 : L < 14 ? 3 : 4, n - 2);
  const max = Math.min(9 + L * 2, 99);
  const min = L >= 20 ? -Math.floor(max / 3) : 1;
  const all = combos(n, k);
  for (let attempt = 0; attempt < 400; attempt++) {
    const vals = new Set<number>();
    while (vals.size < n) {
      const v = r.int(min, max);
      if (v !== 0) vals.add(v);
    }
    const options = [...vals];
    const ans = r.pick(all);
    const target = ans.reduce((s, i) => s + options[i], 0);
    const hits = all.filter((c) => c.reduce((s, i) => s + options[i], 0) === target);
    if (hits.length !== 1) continue;
    return {
      kind: 'soma' as const,
      question: `Toque em ${k} cartas que somam ${fmt(target)}`,
      terms: [],
      options,
      pick: k,
      answer: ans,
      target,
      ruleType: `Soma exata de ${k} cartas — só uma combinação fecha ${fmt(target)}. Comece testando a maior carta que cabe.`,
      explanation: `${fmtSum(ans.map((i) => options[i]))} = ${fmt(target)}. Nenhuma outra combinação de ${k} cartas dá esse total.`
    };
  }
  throw new Error('soma');
}

/* ───────────────────────── Qual é o diferente ───────────────────────── */

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
};
const digits = (n: number) => String(n).split('').map(Number);

interface Prop {
  key: string;
  min: number;
  cat: string;
  desc: string;
  test: (n: number) => boolean;
}

const PROPS: Prop[] = [
  { key: 'par', min: 1, cat: 'Paridade (par ou ímpar)', desc: 'pares', test: (n) => n % 2 === 0 },
  { key: 'impar', min: 1, cat: 'Paridade (par ou ímpar)', desc: 'ímpares', test: (n) => n % 2 === 1 },
  { key: 'mult5', min: 1, cat: 'Divisibilidade', desc: 'múltiplos de 5', test: (n) => n % 5 === 0 },
  { key: 'mult10', min: 3, cat: 'Divisibilidade', desc: 'múltiplos de 10', test: (n) => n % 10 === 0 },
  { key: 'mult3', min: 5, cat: 'Divisibilidade', desc: 'múltiplos de 3', test: (n) => n % 3 === 0 },
  { key: 'mult4', min: 6, cat: 'Divisibilidade', desc: 'múltiplos de 4', test: (n) => n % 4 === 0 },
  { key: 'quadrado', min: 8, cat: 'Números especiais', desc: 'quadrados perfeitos', test: (n) => Number.isInteger(Math.sqrt(n)) },
  { key: 'palindromo', min: 10, cat: 'Dígitos', desc: 'palíndromos (leem igual de trás pra frente)', test: (n) => n >= 10 && String(n) === String(n).split('').reverse().join('') },
  { key: 'mult9', min: 12, cat: 'Divisibilidade', desc: 'múltiplos de 9', test: (n) => n % 9 === 0 },
  { key: 'primo', min: 12, cat: 'Números especiais', desc: 'números primos', test: isPrime },
  { key: 'mult7', min: 14, cat: 'Divisibilidade', desc: 'múltiplos de 7', test: (n) => n % 7 === 0 },
  { key: 'crescente', min: 16, cat: 'Dígitos', desc: 'números com dígitos em ordem crescente', test: (n) => n >= 10 && digits(n).every((d, i, a) => i === 0 || d > a[i - 1]) },
  { key: 'soma10', min: 18, cat: 'Dígitos', desc: 'números cuja soma dos dígitos é 10', test: (n) => digits(n).reduce((s, d) => s + d, 0) === 10 },
  { key: 'cubo', min: 20, cat: 'Números especiais', desc: 'cubos perfeitos', test: (n) => Math.round(Math.cbrt(n)) ** 3 === n }
];

function singled(items: number[], test: (n: number) => boolean): number {
  const t = items.map(test);
  const cnt = t.filter(Boolean).length;
  if (cnt === items.length - 1) return t.indexOf(false);
  if (cnt === 1) return t.indexOf(true);
  return -1;
}

function genDiferente(r: Rng, L: number) {
  const n = L < 8 ? 4 : L < 16 ? 5 : 6;
  const max = Math.min(20 + L * 8, 999);
  const lo = L < 5 ? 1 : 2;
  const range = Array.from({ length: max - lo + 1 }, (_, i) => lo + i);
  const unlocked = PROPS.filter((p) => p.min <= L);
  const weighted = unlocked.flatMap((p, i) => Array(Math.ceil((i + 1) / 2)).fill(p) as Prop[]);
  for (let attempt = 0; attempt < 400; attempt++) {
    const P = r.pick(weighted);
    const yes = range.filter(P.test);
    const no = range.filter((x) => !P.test(x));
    if (yes.length < n + 2 || !no.length) continue;
    const members = r.shuffle(yes).slice(0, n - 1);
    let pool = no;
    if (L >= 10) {
      // Diferente "parecido": mesma paridade e mesmo nº de dígitos que a maioria
      const par = members.filter((x) => x % 2 === 0).length * 2 >= members.length ? 0 : 1;
      const len = String(r.pick(members)).length;
      const near = no.filter((x) => x % 2 === par && String(x).length === len);
      if (near.length) pool = near;
    }
    const odd = r.pick(pool);
    const items = r.shuffle([...members, odd]);
    const ans = items.indexOf(odd);
    if (PROPS.some((Q) => Q.key !== P.key && singled(items, Q.test) !== -1 && singled(items, Q.test) !== ans)) continue;
    const lenOdd = singled(items, (x) => String(x).length === String(items[ans === 0 ? 1 : 0]).length);
    if (lenOdd !== -1 && lenOdd !== ans) continue;
    return {
      kind: 'diferente' as const,
      question: 'Qual número não segue a regra dos outros?',
      terms: [],
      options: items,
      pick: 1,
      answer: [ans],
      ruleType: `A regra é do tipo: ${P.cat}.`,
      explanation: `Todos são ${P.desc}, menos o ${odd}.`
    };
  }
  throw new Error('dif');
}

/* ───────────────────────── API ───────────────────────── */

const KINDS: PuzzleKind[] = ['sequencia', 'soma', 'diferente'];

export function generatePuzzle(seed: string, level: number): Puzzle {
  const L = Math.max(1, Math.floor(level));
  const r = rngFor(seed, L);
  const kind: PuzzleKind = L <= 3 ? KINDS[L - 1] : r.pick(KINDS);
  const order = [kind, ...KINDS.filter((k) => k !== kind)];
  for (const k of order) {
    try {
      const body = k === 'sequencia' ? genSequencia(r, L) : k === 'soma' ? genSoma(r, L) : genDiferente(r, L);
      return { id: `${seed}:${L}`, seed, level: L, ...body };
    } catch {
      /* tenta outro tipo */
    }
  }
  throw new Error('Não foi possível gerar o puzzle');
}

/** Metade das opções erradas, determinístico por puzzle. */
export function eliminated(p: Puzzle): Set<number> {
  const r = rngFor(p.id, 'dica2');
  const wrong = p.options.map((_, i) => i).filter((i) => !p.answer.includes(i));
  const count = Math.min(wrong.length, Math.floor(p.options.length / 2));
  return new Set(r.shuffle(wrong).slice(0, count));
}

export const LAUNCH_DAY = '2026-11-26';

export function dayNumber(day: string): number {
  const ms = Date.parse(`${day}T12:00:00`) - Date.parse(`${LAUNCH_DAY}T12:00:00`);
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

export function dailyPuzzle(day: string): Puzzle {
  return generatePuzzle(`dia-${day}`, 6 + (hash(day) % 25));
}

export function isAnswer(p: Puzzle, picked: number[]): boolean {
  if (picked.length !== p.answer.length) return false;
  const s = [...picked].sort((a, b) => a - b);
  return s.every((x, i) => x === p.answer[i]);
}
