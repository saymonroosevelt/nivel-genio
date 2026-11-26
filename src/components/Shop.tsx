import { fmtDuration, msToMidnight } from '../lib/store';

const PACKS = [
  { id: 'dicas-30', qty: 30, price: 'R$ 19,90', tag: '' },
  { id: 'dicas-100', qty: 100, price: 'R$ 29,90', tag: 'Melhor valor' }
];

export function Shop({ onClose, outOfFree }: { onClose: () => void; outOfFree: boolean }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="shop-title" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fechar">
          ×
        </button>
        <h2 id="shop-title">Loja de dicas</h2>
        <p className="muted">
          {outOfFree ? 'Suas dicas grátis de hoje acabaram. ' : ''}
          As 3 dicas grátis voltam em <b>{fmtDuration(msToMidnight())}</b> (meia-noite).
        </p>
        <div className="packs">
          {PACKS.map((p, i) => (
            <div key={p.id} className="pack card-in" style={{ ['--i' as string]: i }}>
              {p.tag && <span className="pack-tag">{p.tag}</span>}
              <div className="pack-qty">{p.qty}</div>
              <div className="pack-label">dicas</div>
              <div className="pack-price">{p.price}</div>
              <button className="btn btn-primary" disabled>
                Em breve
              </button>
            </div>
          ))}
        </div>
        <p className="tiny muted">Pagamentos ainda não disponíveis. Dicas compradas não expiram.</p>
      </div>
    </div>
  );
}
