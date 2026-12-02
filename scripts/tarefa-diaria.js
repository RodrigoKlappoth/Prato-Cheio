import { encerrar } from '../src/db.js';
import { rodarTarefaDiaria } from '../src/tarefas.js';

// A mesma tarefa que a Vercel roda uma vez por dia (ADR 0016), pelo terminal:
// para rodar à mão, ou de um agendador de fora (cron da máquina, GitHub
// Actions) se a rede precisar de mais de uma vez por dia sem plano pago.
try {
  const feito = await rodarTarefaDiaria();
  console.log(
    `Aceites liberados: ${feito.aceites_liberados}. Apagados: ${feito.sessoes_apagadas} sessões, ` +
      `${feito.recuperacoes_apagadas} links de recuperação e ${feito.limites_apagados} contadores de tentativa vencidos.`
  );
} catch (erro) {
  console.error(`Não deu para rodar a tarefa diária: ${erro.message}`);
  process.exitCode = 1;
} finally {
  await encerrar();
}
