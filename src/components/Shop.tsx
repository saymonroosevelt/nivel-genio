import { useEffect, useRef, useState } from 'react';
import { legalReady } from '../lib/legal';
import { applyBalance, fmtDuration, msToMidnight, paidLeft, restoreUid, update, useStore } from '../lib/store';

const PACKS = [
  { id: 'dicas-30', qty: 30, price: 'R$ 19,90', tag: '' },
  { id: 'dicas-100', qty: 100, price: 'R$ 29,90', tag: 'Melhor valor' }
] as const;
type Pack = (typeof PACKS)[number];

interface Pix {
  id: string;
  qrCode: string;
  qrCodeBase64?: string;
  ticketUrl?: string;
}

type View = { k: 'packs' } | { k: 'email'; pack: Pack } | { k: 'pix'; pack: Pack; pix: Pix } | { k: 'paid'; pack: Pack };

interface Props {
  onClose: () => void;
  outOfFree: boolean;
  onBought: (qty: number) => void;
}

export function Shop({ onClose, outOfFree, onBought }: Props) {
  const s = useStore();
  const [view, setView] = useState<View>({ k: 'packs' });
  const [email, setEmail] = useState(s.email);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [showRestore, setShowRestore] = useState(false);
  const [code, setCode] = useState('');
  const [restoreMsg, setRestoreMsg] = useState('');
  const bought = useRef(false);
  const onBoughtRef = useRef(onBought);
  onBoughtRef.current = onBought;

  // Aguarda a confirmação do Pix
  useEffect(() => {
    if (view.k !== 'pix') return;
    let alive = true;
    let tries = 0;
    const tick = async () => {
      if (!alive) return;
      tries++;
      try {
        const r = await fetch(`/api/payment?id=${view.pix.id}&uid=${encodeURIComponent(s.uid)}`, { cache: 'no-store' });
        if (r.ok) {
          const d = (await r.json()) as { status: string; purchased: number; spent: number };
          if (d.status === 'approved') {
            applyBalance(d);
            if (!bought.current) {
              bought.current = true;
              onBoughtRef.current(view.pack.qty);
            }
            setView({ k: 'paid', pack: view.pack });
            return;
          }
          if (d.status === 'rejected' || d.status === 'cancelled') {
            setErr('O pagamento não foi concluído. Tente de novo.');
            setView({ k: 'packs' });
            return;
          }
        }
      } catch {
        /* rede instável: tenta de novo */
      }
      if (alive && tries < 400) setTimeout(tick, tries < 60 ? 3000 : 8000);
    };
    const t = setTimeout(tick, 3000);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [view, s.uid]);

  const createPix = async (pack: Pack) => {
    setErr('');
    setBusy(true);
    try {
      update(() => ({ email: email.trim() }));
      const r = await fetch('/api/pix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: s.uid, pack: pack.id, email: email.trim() })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.qrCode) throw new Error(d.error || 'Não foi possível gerar o Pix agora.');
      setView({ k: 'pix', pack, pix: d as Pix });
    } catch (e) {
      setErr(navigator.onLine ? (e as Error).message : 'Você está offline. Conecte-se para comprar.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const doRestore = async () => {
    setRestoreMsg('Verificando…');
    const ok = await restoreUid(code);
    setRestoreMsg(ok ? 'Compras restauradas! ✓' : 'Código não encontrado ou sem compras.');
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="shop-title" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fechar">
          ×
        </button>

        {view.k === 'packs' && (
          <>
            <h2 id="shop-title">Loja de dicas</h2>
            <p className="muted">
              {outOfFree ? 'Suas dicas grátis de hoje acabaram. ' : ''}
              As 3 grátis voltam em <b>{fmtDuration(msToMidnight())}</b>.
              {paidLeft(s) > 0 && (
                <>
                  {' '}
                  Saldo: <b>{paidLeft(s)} dicas</b>.
                </>
              )}
            </p>
            <div className="packs">
              {PACKS.map((p, i) => (
                <div key={p.id} className="pack card-in" style={{ ['--i' as string]: i }}>
                  {p.tag && <span className="pack-tag">{p.tag}</span>}
                  <div className="pack-qty">{p.qty}</div>
                  <div className="pack-label">dicas</div>
                  <div className="pack-price">{p.price}</div>
                  <button className="btn btn-primary" onClick={() => setView({ k: 'email', pack: p })}>
                    Comprar
                  </button>
                </div>
              ))}
            </div>
            {err && <p className="err">{err}</p>}
            <p className="tiny muted">
              Pagamento por Pix via Mercado Pago. As dicas compradas não expiram.
              {legalReady && (
                <>
                  {' '}
                  Arrependimento em até 7 dias (
                  <a href="/termos" target="_blank" rel="noopener">
                    termos
                  </a>
                  ).
                </>
              )}
            </p>
            <button className="link" onClick={() => setShowRestore((v) => !v)}>
              Trocou de celular? Restaurar compras
            </button>
            {showRestore && (
              <div className="restore">
                <p className="tiny muted">
                  Seu código de recuperação (guarde-o): <code onClick={() => copy(s.uid)}>{s.uid}</code>
                </p>
                <div className="row">
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Cole o código do outro aparelho" />
                  <button className="btn" onClick={doRestore} disabled={code.trim().length < 16}>
                    Restaurar
                  </button>
                </div>
                {restoreMsg && <p className="tiny">{restoreMsg}</p>}
              </div>
            )}
          </>
        )}

        {view.k === 'email' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void createPix(view.pack);
            }}
          >
            <h2 id="shop-title">
              {view.pack.qty} dicas · {view.pack.price}
            </h2>
            <p className="muted">Seu e-mail (o Mercado Pago pede para emitir o Pix e enviar o comprovante):</p>
            <input
              className="input"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              autoFocus
            />
            {err && <p className="err">{err}</p>}
            {legalReady && (
            <p className="tiny muted consent">
              Ao gerar o Pix você confirma ser maior de idade (ou ter autorização dos responsáveis) e concorda com os{' '}
              <a href="/termos" target="_blank" rel="noopener">
                Termos de Uso
              </a>{' '}
              e a{' '}
              <a href="/privacidade" target="_blank" rel="noopener">
                Política de Privacidade
              </a>
              . Seu e-mail vai só para o Mercado Pago; não o guardamos.
            </p>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={() => setView({ k: 'packs' })}>
                Voltar
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Gerando Pix…' : 'Gerar Pix'}
              </button>
            </div>
          </form>
        )}

        {view.k === 'pix' && (
          <div className="pix">
            <h2 id="shop-title">Pague com Pix</h2>
            <p className="muted">
              {view.pack.qty} dicas · <b>{view.pack.price}</b>
            </p>
            {view.pix.qrCodeBase64 && <img className="qr" src={`data:image/png;base64,${view.pix.qrCodeBase64}`} alt="QR code do Pix" />}
            <button className="btn btn-primary wide" onClick={() => copy(view.pix.qrCode)}>
              {copied ? 'Copiado! ✓' : 'Copiar código Pix (copia e cola)'}
            </button>
            <p className="waiting">
              <span className="spinner" /> Aguardando pagamento… as dicas entram sozinhas.
            </p>
            <p className="tiny muted">Abra o app do seu banco → Pix → Copia e cola. Pode deixar esta tela aberta.</p>
          </div>
        )}

        {view.k === 'paid' && (
          <div className="paid center">
            <div className="big-check">✓</div>
            <h2>Pagamento confirmado!</h2>
            <p>
              <b>+{view.pack.qty} dicas</b> no seu saldo. Total: {paidLeft(s)}.
            </p>
            <button className="btn btn-primary wide" onClick={onClose}>
              Voltar pro jogo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
