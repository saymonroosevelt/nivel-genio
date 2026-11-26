/**
 * Dados do responsável (controlador) — exigidos pela LGPD.
 * Preencha antes de publicar.
 */
export const LEGAL = {
  owner: '__RESPONSAVEL__', // nome completo ou razão social
  doc: '', // CPF/CNPJ (opcional na página; recomendado se for empresa)
  contact: '__EMAIL_CONTATO__', // e-mail para pedidos de privacidade e suporte
  city: '', // cidade/UF (opcional)
  updated: '26/11/2026'
};

export const legalReady = !LEGAL.owner.startsWith('__') && !LEGAL.contact.startsWith('__');
