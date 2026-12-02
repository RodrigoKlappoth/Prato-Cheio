import * as repo from './repositorio.js';
import { falha } from './regras.js';

// Limite de tentativas (ADR 0015). Cinco falhas dentro de 15 minutos bloqueiam
// a mesma chave por 15 minutos. Para quem erra a senha de verdade, cinco
// tentativas sobram; para quem tenta adivinhar, viram 20 palpites por hora em
// vez de milhares.
export const MAXIMO_DE_FALHAS = 5;
export const JANELA = 15 * 60 * 1000;
export const BLOQUEIO = 15 * 60 * 1000;

// A mensagem não diz se a conta existe, nem quantas tentativas sobraram: as
// duas coisas ajudariam quem tenta adivinhar, e nenhuma ajuda quem esqueceu.
const MENSAGEM_DO_BLOQUEIO = 'muitas tentativas seguidas. Espere 15 minutos e tente de novo, ou use "Esqueci minha senha"';

export function chaveDoLogin(email, ip) {
  return `login:${email}|${ip}`;
}

export async function exigirForaDoBloqueio(chave, agora = new Date()) {
  const limite = await repo.buscarLimite(chave);
  if (limite?.bloqueada_ate && limite.bloqueada_ate > agora) {
    throw falha(MENSAGEM_DO_BLOQUEIO, 429);
  }
}

// Conta mais uma falha. A janela é fixa: começa na primeira falha e, passados
// 15 minutos dela, a contagem recomeça. Ao chegar no máximo, a chave fica
// bloqueada e a contagem zera, para o bloqueio seguinte também pedir cinco.
export async function registrarFalha(chave, agora = new Date()) {
  const limite = await repo.buscarLimite(chave);
  const janelaVencida = !limite || limite.janela_desde.getTime() <= agora.getTime() - JANELA;
  const falhas = janelaVencida ? 1 : limite.falhas + 1;

  if (falhas >= MAXIMO_DE_FALHAS) {
    await repo.gravarLimite({ chave, falhas: 0, janelaDesde: agora, bloqueadaAte: new Date(agora.getTime() + BLOQUEIO) });
  } else {
    await repo.gravarLimite({ chave, falhas, janelaDesde: janelaVencida ? agora : limite.janela_desde, bloqueadaAte: null });
  }
}

export async function zerar(chave) {
  await repo.apagarLimite(chave);
}

// Para o que conta cada pedido, e não só os errados, como o "esqueci minha
// senha": o pedido passa se a chave não está bloqueada, e conta.
export async function contarPedido(chave, agora = new Date()) {
  await exigirForaDoBloqueio(chave, agora);
  await registrarFalha(chave, agora);
}
