import { createHash, timingSafeEqual } from 'node:crypto';
import * as repo from './repositorio.js';
import { falha } from './regras.js';
import { liberarAceitesVencidos } from './liberacao.js';
import { JANELA } from './tentativas.js';

// A tarefa agendada (ADR 0016). No plano gratuito da Vercel, ela roda uma vez
// por dia (vercel.json), e por isso não é ela que garante as 4 horas da
// liberação do aceite — é a varredura de cada leitura. Ela existe para o que
// ninguém lê: a doação aceita numa cidade onde ninguém abre o sistema até o dia
// seguinte, e as linhas que já venceram e só ocupam espaço.
//
// Tudo aqui é idempotente: rodar duas vezes seguidas não muda nada na segunda.
export async function rodarTarefaDiaria(agora = new Date()) {
  const liberadas = await liberarAceitesVencidos(agora);
  return {
    aceites_liberados: liberadas.length,
    sessoes_apagadas: await repo.apagarSessoesVencidas(agora),
    recuperacoes_apagadas: await repo.apagarRecuperacoesVencidas(agora),
    limites_apagados: await repo.apagarLimitesVencidos(agora, JANELA)
  };
}

function resumo(texto) {
  return createHash('sha256').update(texto).digest();
}

// A Vercel chama a tarefa com "Authorization: Bearer <CRON_SECRET>". Sem a
// variável configurada a rota fica desligada, e não aberta: uma rota que
// apaga sessões não pode ser chamada por qualquer um.
export function exigirChaveDaTarefa(cabecalho, segredo = process.env.CRON_SECRET) {
  if (!segredo) {
    throw falha('a tarefa agendada está desligada: falta configurar CRON_SECRET', 503);
  }
  // Compara os resumos, que têm sempre o mesmo tamanho, em tempo constante.
  if (!timingSafeEqual(resumo(cabecalho ?? ''), resumo(`Bearer ${segredo}`))) {
    throw falha('chave da tarefa agendada inválida', 401);
  }
}
