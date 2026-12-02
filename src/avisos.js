import * as repo from './repositorio.js';
import { exigirLogin } from './regras.js';
import { enviarEmail } from './email.js';

// Os avisos do sistema (decisão D3, ADR 0017). O aviso fica gravado na caixa da
// conta e aparece na tela, com um contador no topo; quem marcou "avisos por
// e-mail" recebe também por e-mail, pelo mesmo enviarEmail() da recuperação de
// senha (ADR 0014).
//
// Avisar nunca derruba quem avisou. A doação já está publicada quando o aviso
// sai: se o aviso falhasse e a publicação respondesse erro, o doador publicaria
// de novo, e a mesma comida apareceria duas vezes. Falha de aviso vai para o
// log do servidor, e a ação segue.

const QUANTOS_AVISOS_A_TELA_MOSTRA = 30;

function diaLegivel(validade) {
  const [ano, mes, dia] = validade.split('-');
  return ano && mes && dia ? `${dia}/${mes}` : validade;
}

async function entregar(contas, { tipo, texto, assunto, doacaoId }, agora) {
  if (contas.length === 0) return;
  await repo.inserirAvisos(contas.map((conta) => ({ contaId: conta.id, tipo, texto, doacaoId, criadoEm: agora })));

  const porEmail = contas.filter((conta) => conta.avisos_por_email);
  const envios = await Promise.allSettled(
    porEmail.map((conta) => enviarEmail({ para: conta.email, assunto, texto: `${texto}\n\nAbra o Prato Cheio para ver.` }))
  );
  envios.forEach((envio, i) => {
    if (envio.status === 'rejected') {
      console.error(`Prato Cheio: aviso por e-mail para a conta ${porEmail[i].id} não saiu: ${envio.reason?.message}`);
    }
  });
}

async function semDerrubar(oQue, avisar) {
  try {
    await avisar();
  } catch (erro) {
    console.error(`Prato Cheio: não deu para avisar ${oQue}: ${erro.message}`);
  }
}

// A doação nova avisa as ONGs aprovadas da cidade dela, e só elas: são as
// únicas que podem aceitar (RN-04, RN-06). O texto leva o que a análise diz que
// a ONG precisa saber — o que é, quanto e até quando.
export async function avisarDoacaoNova(doacao, doador, agora = new Date()) {
  await semDerrubar(`as ONGs da doação ${doacao.id}`, async () => {
    const ongs = await repo.listarOngsAprovadasDaCidade(doacao.estado, doacao.cidade);
    await entregar(
      ongs,
      {
        tipo: 'doacao_nova',
        doacaoId: doacao.id,
        assunto: `Prato Cheio: ${doacao.tipo} para retirar em ${doacao.cidade}`,
        texto: `Doação nova em ${doacao.cidade}: ${doacao.tipo}, ${doacao.quantidade}, retirar até ${diaLegivel(doacao.validade)}. Quem doa: ${doador.nome}.`
      },
      agora
    );
  });
}

// O aceite que venceu em 4 horas volta para a lista sem ninguém pedir
// (ADR 0016). A ONG que tinha aceitado precisa saber, senão vai buscar uma
// comida que já não é dela.
export async function avisarAceitesLiberados(liberadas, agora = new Date()) {
  for (const doacao of liberadas) {
    if (!doacao.ong_id) continue;
    await semDerrubar(`a ONG da doação ${doacao.id}`, async () => {
      const ong = await repo.buscarUsuarioPorId(doacao.ong_id);
      if (!ong) return;
      await entregar(
        [ong],
        {
          tipo: 'aceite_liberado',
          doacaoId: doacao.id,
          assunto: `Prato Cheio: o aceite de ${doacao.tipo} venceu`,
          texto: `O seu aceite de ${doacao.tipo} (${doacao.quantidade}, nº ${doacao.id}) venceu: passaram 4 horas sem a retirada confirmada, e a doação voltou para a lista das ONGs.`
        },
        agora
      );
    });
  }
}

// A ONG aprovada que muda de cidade (RN-08). A aprovação foi dada olhando uma
// cidade, e a coordenação precisa saber que a conta passou a dizer outra sem
// ter de abrir a tela para descobrir — era a dívida "ninguém é avisado" do
// ADR 0012 (ADR 0018). Vai para todas as contas de coordenação: a aprovação é
// central (ADR 0010).
export async function avisarMudancaDeCidade(conta, de, para, agora = new Date()) {
  await semDerrubar(`a coordenação da mudança da conta ${conta.id}`, async () => {
    const coordenacao = await repo.listarContasDeCoordenacao();
    await entregar(
      coordenacao,
      {
        tipo: 'mudanca_de_cidade',
        assunto: `Prato Cheio: ${conta.nome} mudou de cidade`,
        texto: `A ONG ${conta.nome} (${conta.email}), aprovada, mudou de ${de.cidade}/${de.estado} para ${para.cidade}/${para.estado}. Ela continua aprovada: confira em Mudaram de cidade.`
      },
      agora
    );
  });
}

export async function listarAvisos(usuario) {
  exigirLogin(usuario);
  const [avisos, naoLidos] = await Promise.all([
    repo.listarAvisosDa(usuario.id, QUANTOS_AVISOS_A_TELA_MOSTRA),
    repo.contarAvisosNaoLidos(usuario.id)
  ]);
  return { nao_lidos: naoLidos, avisos };
}

export async function marcarAvisosComoLidos(usuario, agora = new Date()) {
  exigirLogin(usuario);
  return { ok: true, marcados: await repo.marcarAvisosComoLidos(usuario.id, agora) };
}
