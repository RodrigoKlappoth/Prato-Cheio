import * as repo from './repositorio.js';
import { avisarAceitesLiberados } from './avisos.js';

// Liberação automática do aceite (ADR 0016, que revisa o ADR 0008). Aceite sem
// retirada confirmada em 4 horas volta para disponivel, e a doação reaparece
// para as outras ONGs da cidade. As 4 horas são a meta do OBJ-01.
//
// A duração é um intervalo de relógio, e não um dia: 4 horas são 4 horas em
// qualquer fuso, e a conta é feita com instantes. O fuso de São Paulo entra
// onde já entrava (ADR 0007): a doação liberada volta para a lista só se o
// prazo de retirada, que é um dia de São Paulo, ainda não venceu.
export const PRAZO_PARA_RETIRAR = 4 * 60 * 60 * 1000;

// Idempotente: cada doação só é liberada por uma escrita condicional que exige
// o mesmo aceite que foi lido (mesmo status e mesmo aceita_em). Rodar duas vezes
// seguidas, ou a tarefa diária e a varredura de uma leitura ao mesmo tempo,
// libera e registra cada aceite uma vez só.
//
// Chamada de dois jeitos: pela tarefa agendada (GET /api/tarefas/diaria), e no
// começo de toda regra que lê ou mexe em doações — a varredura preguiçosa. A
// função da Vercel só acorda quando chega requisição, e no plano gratuito a
// tarefa agendada roda uma vez por dia: é a varredura que garante que ninguém
// veja um aceite vencido como se valesse.
export async function liberarAceitesVencidos(agora = new Date()) {
  const limite = new Date(agora.getTime() - PRAZO_PARA_RETIRAR);
  const liberadas = await repo.liberarAceitesAceitosAte(limite, agora);
  await avisarAceitesLiberados(liberadas, agora);
  return liberadas;
}
