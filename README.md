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

## Loja (Pix Mercado Pago)

Funções em `api/` (Vercel): `pix` cria o Pix, `webhook` recebe a confirmação do Mercado Pago,
`payment` consulta o status, `balance` guarda o saldo de dicas por jogador (ID anônimo).

Variáveis na Vercel (Settings → Environment Variables):

- `MP_ACCESS_TOKEN` — Access Token de **produção** do Mercado Pago
- Upstash Redis (Storage → Marketplace → Upstash → Connect) cria sozinho
  `KV_REST_API_URL` / `KV_REST_API_TOKEN` (ou `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`)

Depois de mudar variáveis, faça **Redeploy**.

### Diagnóstico e segurança

- Abra `/api/health` para ver se o banco e o Mercado Pago estão OK (não mostra segredos).
- Erros da loja agora dizem a causa (token errado, sem chave Pix, e-mail igual ao da conta etc.).
- Limite de tentativas por IP/jogador, bloqueio de outras origens, gasto de dicas atômico,
  crédito sempre conferido na API do Mercado Pago e cabeçalhos de segurança (CSP, HSTS…).
- Opcional: `MP_WEBHOOK_SECRET` (Mercado Pago → Webhooks → assinatura secreta) para validar as notificações.
