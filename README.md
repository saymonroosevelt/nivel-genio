# Nível Gênio

Puzzles de lógica infinitos — PWA em React + TypeScript + Vite.

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/
```

## Publicar (Vercel)

1. Suba este projeto para um repositório no GitHub.
2. Em vercel.com → **Add New → Project** → importe o repositório → **Deploy** (o Vite é detectado sozinho).
3. No projeto da Vercel → aba **Analytics** → **Enable**.

O `vercel.json` já faz as rotas `/clip/:seed`, `/p/:seed` e `/dia` funcionarem.

## Rotas

- `/` — modo nível
- `/dia` — puzzle do dia
- `/p/SEED?n=30` — joga um puzzle específico (link dos vídeos)
- `/clip/SEED?n=30&t=5&loop=1` — clipe 9:16 sem UI para gravar
- Também funcionam com hash: `/#/clip/SEED?n=30`

## Eventos de analytics

`puzzle_resolvido`, `corrida_fim`, `dica`, `loja_aberta`, `compartilhar`.
(Eventos personalizados exigem plano pago na Vercel; visitas são grátis.)
