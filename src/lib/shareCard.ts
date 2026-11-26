export interface ShareInfo {
  title: string; // "Nível 12" | "Puzzle do dia #3"
  kindLabel: string;
  nota: number;
  streak: number;
  attempts: number;
  hints: number;
  level: number;
  /** Substitui os 3 números de baixo (ex.: corrida) */
  stats?: [string, string][];
  footer?: string;
}

const INK = '#1f2a44';
const RED = '#e2483d';
const BLUE = '#2f6fd6';
const GREEN = '#1f9d63';

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export async function renderResultCard(d: ShareInfo): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  try {
    await Promise.all([document.fonts.load('700 120px Kalam'), document.fonts.load('400 60px Kalam')]);
  } catch {
    /* fallback */
  }
  const F = (w: number, s: number) => `${w} ${s}px Kalam, "Comic Sans MS", cursive`;

  // Papel quadriculado
  g.fillStyle = '#fbfaf5';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(70,120,200,0.16)';
  g.lineWidth = 2;
  for (let x = 0; x <= W; x += 54) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += 54) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  g.strokeStyle = 'rgba(226,72,61,0.45)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(120, 0);
  g.lineTo(120, H);
  g.stroke();

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';

  // Título
  g.fillStyle = INK;
  g.font = F(700, 120);
  g.fillText('Nível Gênio', W / 2, 250);
  g.strokeStyle = BLUE;
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(290, 290);
  g.quadraticCurveTo(540, 270, 800, 292);
  g.stroke();

  // Carta central
  g.save();
  g.translate(W / 2, 760);
  g.rotate(-0.05);
  g.shadowColor = 'rgba(31,42,68,0.22)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 18;
  g.fillStyle = '#fff';
  roundRect(g, -330, -330, 660, 660, 48);
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = INK;
  g.lineWidth = 8;
  g.stroke();
  g.fillStyle = BLUE;
  g.font = F(700, 64);
  g.fillText(d.title, 0, -200);
  g.fillStyle = INK;
  g.font = F(400, 46);
  g.fillText(d.kindLabel, 0, -130);
  g.fillStyle = GREEN;
  g.font = F(700, 300);
  g.fillText('✓', 0, 170);
  g.fillStyle = INK;
  g.font = F(700, 56);
  g.fillText('Resolvido!', 0, 270);
  g.restore();

  // Nota de lógica
  g.fillStyle = INK;
  g.font = F(400, 58);
  g.fillText('Minha nota de lógica', W / 2, 1250);
  g.fillStyle = RED;
  g.font = F(700, 220);
  g.fillText(String(d.nota), W / 2, 1460);

  // Stats
  const stats = d.stats ?? [
    [`${d.streak}`, d.streak === 1 ? 'dia seguido' : 'dias seguidos'],
    [`${d.attempts}`, d.attempts === 1 ? 'tentativa' : 'tentativas'],
    [`${d.hints}`, d.hints === 1 ? 'dica' : 'dicas']
  ];
  stats.forEach(([v, l], i) => {
    const x = 240 + i * 300;
    g.fillStyle = INK;
    g.font = F(700, 90);
    g.fillText(v, x, 1600);
    g.font = F(400, 40);
    g.fillText(l, x, 1655);
  });

  if (!d.stats && d.attempts === 1 && d.hints === 0) {
    g.save();
    g.translate(800, 420);
    g.rotate(0.22);
    g.strokeStyle = RED;
    g.lineWidth = 8;
    roundRect(g, -170, -62, 340, 124, 20);
    g.stroke();
    g.fillStyle = RED;
    g.font = F(700, 64);
    g.fillText('De primeira!', 0, 22);
    g.restore();
  }

  g.fillStyle = INK;
  g.font = F(400, 48);
  g.fillText(d.footer ?? `Consegue passar do nível ${d.level}?`, W / 2, 1790);
  g.fillStyle = BLUE;
  g.font = F(700, 48);
  g.fillText(location.host, W / 2, 1860);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));
}

export async function shareResult(d: ShareInfo, url: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await renderResultCard(d);
  const file = new File([blob], 'nivel-genio.png', { type: 'image/png' });
  const text = `${d.title} resolvido no Nível Gênio! Minha nota de lógica: ${d.nota}. Consegue?`;
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Nível Gênio', text: `${text} ${url}` });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'nivel-genio.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
