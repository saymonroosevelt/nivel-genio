import { useState, type ReactNode } from 'react';
import { LEGAL } from '../lib/legal';

const back = () => {
  if (history.length > 1) history.back();
  else location.href = '/';
};

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="/">
          Nível <span>Gênio</span>
        </a>
        <button className="btn" onClick={back}>
          ← Voltar
        </button>
      </header>
      <main className="paper legal">
        <h1>{title}</h1>
        <p className="tiny muted">Atualizado em {LEGAL.updated}</p>
        {children}
        <p className="legal-links">
          <a href="/privacidade">Política de Privacidade</a> · <a href="/termos">Termos de Uso</a>
        </p>
      </main>
    </div>
  );
}

const Owner = () => (
  <>
    <b>{LEGAL.owner}</b>
    {LEGAL.doc && <> ({LEGAL.doc})</>}
    {LEGAL.city && <>, {LEGAL.city}</>}
  </>
);
const Mail = () => <a href={`mailto:${LEGAL.contact}`}>{LEGAL.contact}</a>;

export function Privacy() {
  const [cleared, setCleared] = useState(false);
  const wipe = () => {
    if (!confirm('Apagar todos os dados do Nível Gênio deste aparelho? Seu nível, streak e saldo local serão zerados. Guarde antes o código de recuperação (na loja) se tiver dicas compradas.')) return;
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('nivel-genio'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    setCleared(true);
    setTimeout(() => (location.href = '/'), 1200);
  };

  return (
    <Shell title="Política de Privacidade">
      <p>
        Esta política explica como o <b>Nível Gênio</b> trata dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD). O
        responsável (controlador) é <Owner />. Contato para qualquer assunto de privacidade: <Mail />.
      </p>

      <h2>Resumo</h2>
      <ul>
        <li>Você joga sem cadastro e sem login.</li>
        <li>Seu progresso fica salvo <b>no seu próprio aparelho</b>.</li>
        <li>Só pedimos e-mail na hora de comprar dicas, porque o Mercado Pago exige para emitir o Pix.</li>
        <li>Não vendemos dados e não usamos seus dados para publicidade.</li>
      </ul>

      <h2>1. Quais dados tratamos</h2>
      <ul>
        <li>
          <b>Progresso do jogo</b> (nível, streak, recordes, dicas usadas, e-mail digitado na loja para preencher da próxima vez): armazenados apenas no
          armazenamento local do seu navegador (localStorage). Não enviamos isso para nossos servidores.
        </li>
        <li>
          <b>Identificador anônimo</b>: um código aleatório criado no seu aparelho. Ele não contém nome, e-mail ou telefone. Serve para guardar no servidor
          seu saldo de dicas compradas e permitir restaurá-lo em outro aparelho (o "código de recuperação").
        </li>
        <li>
          <b>Dados de compra</b>: ao comprar, enviamos ao Mercado Pago o valor, a descrição do pacote, seu identificador anônimo e o e-mail que você informar.
          Em nosso servidor guardamos apenas o número do pagamento, o pacote e o saldo de dicas ligados ao identificador anônimo —{' '}
          <b>não guardamos seu e-mail nem dados bancários</b>. O pagamento é processado pelo Mercado Pago, conforme a política de privacidade dele.
        </li>
        <li>
          <b>Endereço IP</b>: usado de forma temporária para segurança (limite de tentativas contra abuso), descartado em até cerca de 15 minutos, e registrado
          nos logs técnicos da hospedagem.
        </li>
        <li>
          <b>Estatísticas de uso</b>: usamos o Vercel Web Analytics, que mede visitas de forma agregada e anônima, <b>sem cookies</b> e sem identificar você.
        </li>
      </ul>

      <h2>2. Para que usamos e com qual base legal</h2>
      <ul>
        <li>Processar a compra e creditar as dicas — execução de contrato (art. 7º, V).</li>
        <li>Prevenir fraudes e abusos e manter o serviço seguro — legítimo interesse (art. 7º, IX).</li>
        <li>Entender o uso do jogo de forma agregada e melhorá-lo — legítimo interesse (art. 7º, IX).</li>
        <li>Cumprir obrigações legais e fiscais relativas às vendas — obrigação legal (art. 7º, II).</li>
      </ul>

      <h2>3. Com quem compartilhamos</h2>
      <p>Apenas com fornecedores necessários para o funcionamento do jogo (operadores):</p>
      <ul>
        <li>
          <b>Mercado Pago</b> — processamento do pagamento Pix.
        </li>
        <li>
          <b>Vercel</b> — hospedagem do site, servidores e estatísticas anônimas.
        </li>
        <li>
          <b>Upstash</b> — banco de dados do saldo de dicas.
        </li>
      </ul>
      <p>
        Alguns desses fornecedores podem armazenar dados fora do Brasil (por exemplo, nos EUA), com garantias contratuais de proteção, conforme o art. 33 da
        LGPD. Também podemos compartilhar dados se exigido por lei ou ordem judicial.
      </p>

      <h2>4. Por quanto tempo guardamos</h2>
      <ul>
        <li>Dados no seu aparelho: até você apagá-los (botão abaixo ou limpando os dados do navegador).</li>
        <li>Saldo de dicas e registros de compra: enquanto houver saldo e pelo prazo exigido pela legislação fiscal e de consumo (em geral, até 5 anos).</li>
        <li>Dados de segurança (IP para limite de tentativas): minutos. Logs técnicos da hospedagem: conforme a política da Vercel.</li>
      </ul>

      <h2>5. Seus direitos</h2>
      <p>
        Pela LGPD (art. 18), você pode pedir: confirmação de que tratamos seus dados, acesso, correção, anonimização, bloqueio ou eliminação, portabilidade,
        informação sobre compartilhamento e revisão de decisões. Envie seu pedido para <Mail />, informando seu código de recuperação (se tiver feito compras)
        para localizarmos seus dados. Respondemos em até 15 dias. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>6. Crianças e adolescentes</h2>
      <p>
        O jogo pode ser usado por todas as idades e não exige dados pessoais para jogar. <b>Compras devem ser feitas por um adulto</b> ou com o consentimento
        dos pais ou responsáveis.
      </p>

      <h2>7. Segurança</h2>
      <p>
        Usamos conexão criptografada (HTTPS), não guardamos e-mail nem dados bancários em nossos servidores, conferimos cada pagamento diretamente com o
        Mercado Pago e limitamos tentativas para evitar abusos. Nenhum sistema é 100% invulnerável; se ocorrer um incidente relevante, avisaremos os afetados e
        a ANPD, conforme a lei.
      </p>

      <h2>8. Mudanças</h2>
      <p>Podemos atualizar esta política. A data no topo indica a versão mais recente.</p>

      <h2>Apagar meus dados deste aparelho</h2>
      <p className="muted">Para pedir a exclusão dos dados no servidor (saldo de dicas), escreva para <Mail />.</p>
      <button className="btn" onClick={wipe} disabled={cleared}>
        {cleared ? 'Dados apagados ✓' : 'Apagar dados deste aparelho'}
      </button>
    </Shell>
  );
}

export function Terms() {
  return (
    <Shell title="Termos de Uso">
      <p>
        Ao usar o <b>Nível Gênio</b> você concorda com estes termos. O serviço é oferecido por <Owner />. Dúvidas e suporte: <Mail />.
      </p>

      <h2>1. O jogo</h2>
      <p>
        O Nível Gênio é um jogo de puzzles de lógica gerados por computador, gratuito para jogar. A "nota de lógica" é apenas uma pontuação do próprio jogo,
        para diversão: <b>não é teste de QI nem avaliação psicológica</b> ou de inteligência.
      </p>

      <h2>2. Dicas grátis e pagas</h2>
      <ul>
        <li>Todo dia você recebe 3 dicas grátis, que renovam à meia-noite (horário do seu aparelho) e não acumulam.</li>
        <li>
          Pacotes de dicas pagas (por exemplo, 30 dicas por R$ 19,90 e 100 dicas por R$ 29,90) são itens digitais usados somente dentro do jogo, sem valor em
          dinheiro, não transferíveis e não trocáveis por dinheiro.
        </li>
        <li>As dicas compradas não expiram enquanto o serviço estiver disponível.</li>
        <li>O pagamento é feito por Pix via Mercado Pago. As dicas são creditadas automaticamente após a confirmação do pagamento.</li>
        <li>
          Seu saldo fica ligado a um código de recuperação anônimo. Se você limpar os dados do navegador ou trocar de aparelho sem guardar esse código, podemos
          não conseguir localizar suas compras — guarde-o (ele aparece na loja).
        </li>
      </ul>

      <h2>3. Arrependimento e reembolso</h2>
      <p>
        Conforme o Código de Defesa do Consumidor (art. 49), você pode desistir da compra em até <b>7 dias</b> após o pagamento. Basta escrever para{' '}
        <Mail /> com o código de recuperação. Devolvemos o valor pago, descontadas proporcionalmente as dicas já usadas do pacote, e removemos do saldo as
        dicas restantes. Se as dicas não forem creditadas por falha nossa, devolvemos o valor integral.
      </p>

      <h2>4. Uso correto</h2>
      <p>
        Não é permitido tentar fraudar pagamentos, explorar falhas, sobrecarregar os servidores ou usar o jogo de forma ilegal. Podemos bloquear saldos obtidos
        de forma fraudulenta.
      </p>

      <h2>5. Disponibilidade</h2>
      <p>
        O jogo é fornecido "como está". Podemos alterar, melhorar ou descontinuar recursos. Se o serviço de dicas pagas for encerrado, avisaremos com
        antecedência e ofereceremos reembolso proporcional do saldo não usado comprado nos últimos 12 meses.
      </p>

      <h2>6. Conteúdo e marca</h2>
      <p>
        O nome, o visual e o código do Nível Gênio pertencem ao responsável. Você pode compartilhar livremente seus resultados, vídeos e imagens do jogo.
      </p>

      <h2>7. Privacidade</h2>
      <p>
        O tratamento de dados está descrito na <a href="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>8. Lei e foro</h2>
      <p>Estes termos seguem as leis brasileiras. Fica eleito o foro do domicílio do consumidor.</p>
    </Shell>
  );
}
