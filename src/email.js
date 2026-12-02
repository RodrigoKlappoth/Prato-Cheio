import { appendFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// O único jeito de o sistema mandar e-mail (ADR 0014). As regras chamam
// enviarEmail({ para, assunto, texto }) e não sabem quem entrega: é o mesmo
// desenho do src/db.js, em que as regras não sabem qual é o banco.
//
// Três entregadores, escolhidos pelo ambiente:
//
// - EMAIL_API_KEY configurada: manda de verdade, pela API HTTP do Resend. É um
//   fetch, e não uma biblioteca: a função da Vercel continua sem dependência
//   nova e o teste nunca chega perto da internet.
// - Sem chave, rodando na máquina de quem desenvolve: grava cada e-mail numa
//   linha de emails.log (o git ignora *.log) e diz no terminal onde está. É de
//   lá que sai o link de recuperação de senha quando não há serviço de e-mail.
// - Sem chave, na Vercel: o disco da função é só de leitura, e gravar o e-mail
//   no log da Vercel poria o link de recuperação de senha em texto puro num
//   painel. O entregador só avisa que o e-mail não saiu, sem o conteúdo.
//
// Os testes trocam o entregador por uma caixa de saída em memória
// (tests/configurar.js), com usarEntregadorDeEmail.

export function entregadorResend({ chave, remetente }) {
  return async ({ para, assunto, texto }) => {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: remetente, to: [para], subject: assunto, text: texto })
    });
    if (!resposta.ok) {
      throw new Error(`o serviço de e-mail recusou o envio (HTTP ${resposta.status})`);
    }
  };
}

export function entregadorDeArquivo(caminho) {
  return async (mensagem) => {
    await appendFile(caminho, `${JSON.stringify({ em: new Date().toISOString(), ...mensagem })}\n`);
    console.info(`E-mail para ${mensagem.para} gravado em ${caminho} (sem serviço de e-mail configurado).`);
  };
}

function entregadorDesligado() {
  return async ({ para }) => {
    console.warn(`E-mail para ${para} não enviado: EMAIL_API_KEY não configurada.`);
  };
}

export function caixaDeSaidaEmMemoria() {
  const caixa = [];
  const entregar = async (mensagem) => {
    caixa.push(mensagem);
  };
  entregar.caixa = caixa;
  return entregar;
}

function entregadorDoAmbiente() {
  if (process.env.EMAIL_API_KEY) {
    return entregadorResend({
      chave: process.env.EMAIL_API_KEY,
      remetente: process.env.EMAIL_REMETENTE || 'Prato Cheio <onboarding@resend.dev>'
    });
  }
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') return entregadorDesligado();
  return entregadorDeArquivo(resolve(process.env.EMAIL_ARQUIVO || 'emails.log'));
}

let entregador;

export async function enviarEmail({ para, assunto, texto }) {
  entregador ??= entregadorDoAmbiente();
  await entregador({ para, assunto, texto });
}

export function usarEntregadorDeEmail(novo) {
  entregador = novo;
}

// Endereço do site para montar links em e-mail. Vem da configuração, e nunca do
// cabeçalho Host do pedido: quem pede a recuperação escolhe o Host, e um link
// montado com ele mandaria a vítima, com o token dela, para o site de outra
// pessoa. Na Vercel, VERCEL_PROJECT_PRODUCTION_URL já vem preenchida.
export function enderecoDoSite() {
  if (process.env.URL_DO_SITE) return process.env.URL_DO_SITE.replace(/\/+$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}
