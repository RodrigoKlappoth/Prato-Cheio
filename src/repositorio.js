import { banco } from './db.js';
import { falha } from './regras.js';

export async function inserir({ tipo, quantidade, validade, doadorId, estado, cidade }) {
  return banco().doacao.create({
    data: { tipo, quantidade, validade, doador_id: doadorId, estado, cidade }
  });
}

// A validade é texto no formato AAAA-MM-DD, e por isso comparar como texto dá a
// mesma ordem que comparar como data: '2026-10-09' < '2026-10-10' (ADR 0007).
//
// A localidade filtrada é a da própria doação, copiada da conta do doador na
// publicação (ADR 0011). Era a da conta, pela relação publicada_por: a conta
// passou a poder mudar de cidade (H-09), e ler pela relação moveria para a
// outra cidade a doação já publicada — e, no histórico, a já retirada.
export async function listarDisponiveis(hoje, { estado, cidade }) {
  const doacoes = await banco().doacao.findMany({
    where: {
      status: 'disponivel',
      validade: { gte: hoje },
      estado,
      cidade
    },
    orderBy: { id: 'asc' },
    include: { publicada_por: { select: { nome: true } } }
  });
  return doacoes.map(comNomeDoDoador);
}

export async function listarPublicadasPor(doadorId) {
  const doacoes = await banco().doacao.findMany({
    where: { doador_id: doadorId },
    orderBy: { id: 'desc' },
    include: { publicada_por: { select: { nome: true } } }
  });
  return doacoes.map(comNomeDoDoador);
}

export async function listarAceitasPor(ongId) {
  const doacoes = await banco().doacao.findMany({
    where: { ong_id: ongId },
    orderBy: { id: 'desc' },
    include: { publicada_por: { select: { nome: true } } }
  });
  return doacoes.map(comNomeDoDoador);
}

function comNomeDoDoador({ publicada_por, ...doacao }) {
  return { ...doacao, doador: publicada_por.nome };
}

export async function buscarPorId(id) {
  return banco().doacao.findUnique({ where: { id } });
}

// Doação que a conta ainda está segurando: o doador publicou e ninguém retirou;
// a ONG aceitou e ainda não confirmou a retirada. É o que impede a conta de
// mudar de cidade no meio do caminho (RN-07, ADR 0011).
export async function contarEmCirculacaoDoDoador(doadorId, hoje) {
  return banco().doacao.count({
    where: {
      doador_id: doadorId,
      OR: [{ status: 'disponivel', validade: { gte: hoje } }, { status: 'aceita' }]
    }
  });
}

export async function contarAceitesEmAbertoDaOng(ongId) {
  return banco().doacao.count({ where: { ong_id: ongId, status: 'aceita' } });
}

export async function aceitar(id, ong, hoje, agora) {
  const { count } = await banco().doacao.updateMany({
    where: { id, status: 'disponivel', validade: { gte: hoje } },
    data: { status: 'aceita', ong: ong.nome, ong_id: ong.id, aceita_em: agora }
  });
  return count === 1 ? buscarPorId(id) : undefined;
}

export async function registrarRetirada(id, agora) {
  return banco().doacao.update({
    where: { id },
    data: { status: 'retirada', retirada_em: agora }
  });
}

export async function devolverParaDisponivel(id) {
  return banco().doacao.update({
    where: { id },
    data: { status: 'disponivel', ong: null, ong_id: null, aceita_em: null }
  });
}

// A liberação automática (ADR 0016). Cada aceite é liberado numa transação com
// o registro do evento, e a escrita só acontece se a doação ainda está com o
// mesmo aceite que foi lido: se a ONG confirmou a retirada, cancelou, ou outra
// varredura chegou antes, o count é 0 e nada é registrado.
export async function liberarAceitesAceitosAte(limite, agora) {
  const vencidas = await banco().doacao.findMany({
    where: { status: 'aceita', aceita_em: { lte: limite } },
    select: { id: true, tipo: true, quantidade: true, ong_id: true, ong: true, aceita_em: true },
    orderBy: { id: 'asc' }
  });

  const liberadas = [];
  for (const doacao of vencidas) {
    const liberou = await banco().$transaction(async (tx) => {
      const { count } = await tx.doacao.updateMany({
        where: { id: doacao.id, status: 'aceita', aceita_em: doacao.aceita_em },
        data: { status: 'disponivel', ong: null, ong_id: null, aceita_em: null }
      });
      if (count !== 1) return false;
      await tx.eventoDeDoacao.create({
        data: {
          doacao_id: doacao.id,
          tipo: 'aceite_liberado',
          ong_id: doacao.ong_id,
          aceita_em: doacao.aceita_em,
          ocorrido_em: agora
        }
      });
      return true;
    });
    if (liberou) liberadas.push(doacao);
  }
  return liberadas;
}

export async function aceiteLiberadoDe(doacaoId, ongId) {
  return banco().eventoDeDoacao.findFirst({
    where: { doacao_id: doacaoId, ong_id: ongId, tipo: 'aceite_liberado' },
    orderBy: { id: 'desc' }
  });
}

export async function listarEventosDaDoacao(doacaoId) {
  return banco().eventoDeDoacao.findMany({ where: { doacao_id: doacaoId }, orderBy: { id: 'asc' } });
}

// Limpeza da tarefa diária: o que já venceu e não serve para mais nada.
export async function apagarSessoesVencidas(agora) {
  const { count } = await banco().sessao.deleteMany({ where: { expira_em: { lte: agora } } });
  return count;
}

export async function apagarRecuperacoesVencidas(agora) {
  const { count } = await banco().recuperacaoDeSenha.deleteMany({ where: { expira_em: { lte: agora } } });
  return count;
}

// Os avisos (ADR 0017).
export async function listarOngsAprovadasDaCidade(estado, cidade) {
  return banco().usuario.findMany({
    where: { papel: 'ong', situacao: 'aprovada', estado, cidade },
    select: { id: true, email: true, avisos_por_email: true },
    orderBy: { id: 'asc' }
  });
}

export async function listarContasDeCoordenacao() {
  return banco().usuario.findMany({
    where: { papel: 'coordenacao' },
    select: { id: true, email: true, avisos_por_email: true },
    orderBy: { id: 'asc' }
  });
}

export async function inserirAvisos(avisos) {
  await banco().aviso.createMany({
    data: avisos.map(({ contaId, tipo, texto, doacaoId, criadoEm }) => ({
      conta_id: contaId,
      tipo,
      texto,
      doacao_id: doacaoId ?? null,
      criado_em: criadoEm
    }))
  });
}

export async function listarAvisosDa(contaId, quantos) {
  return banco().aviso.findMany({
    where: { conta_id: contaId },
    orderBy: [{ criado_em: 'desc' }, { id: 'desc' }],
    take: quantos,
    select: { id: true, tipo: true, texto: true, doacao_id: true, criado_em: true, lido_em: true }
  });
}

export async function contarAvisosNaoLidos(contaId) {
  return banco().aviso.count({ where: { conta_id: contaId, lido_em: null } });
}

export async function marcarAvisosComoLidos(contaId, agora) {
  const { count } = await banco().aviso.updateMany({ where: { conta_id: contaId, lido_em: null }, data: { lido_em: agora } });
  return count;
}

export async function inserirUsuario({ nome, email, senhaHash, papel, estado, cidade, situacao }) {
  return banco().usuario.create({
    data: { nome, email, senha_hash: senhaHash, papel, estado, cidade, situacao }
  });
}

export async function buscarUsuarioPorEmail(email) {
  return banco().usuario.findUnique({ where: { email } });
}

export async function buscarUsuarioPorId(id) {
  return banco().usuario.findUnique({ where: { id } });
}

// Atualiza só o que a pessoa pode corrigir na própria conta (RN-07, ADR 0011):
// e-mail, senha, papel e situação não entram nesta instrução.
export async function atualizarConta({ id, nome, estado, cidade, avisosPorEmail }) {
  return banco().usuario.update({ where: { id }, data: { nome, estado, cidade, avisos_por_email: avisosPorEmail } });
}

// E-mail e senha mudam só por aqui, numa instrução separada da correção de nome
// e cidade: a regra que chama esta função conferiu a senha atual (ADR 0013).
// Campo undefined fica como está — é o que o Prisma faz com undefined.
//
// O e-mail é único no banco, e a regra já conferiu antes; a conferência e a
// escrita são duas instruções, então duas contas pedindo o mesmo e-mail no
// mesmo milissegundo ainda podem chegar aqui juntas. Quem perde recebe a mesma
// mensagem que receberia da regra, e não um erro do Prisma.
export async function atualizarAcesso({ id, email, senhaHash }) {
  try {
    return await banco().usuario.update({ where: { id }, data: { email, senha_hash: senhaHash } });
  } catch (erro) {
    if (erro.code === 'P2002') throw falha('este e-mail já tem cadastro');
    throw erro;
  }
}

export async function apagarSessoesDaConta(usuarioId, { exceto } = {}) {
  await banco().sessao.deleteMany({
    where: { usuario_id: usuarioId, ...(exceto ? { token: { not: exceto } } : {}) }
  });
}

// Grava o pedido novo de recuperação e apaga os anteriores ainda não usados da
// mesma conta, numa transação: nunca existem dois links valendo (ADR 0014).
export async function substituirRecuperacao({ contaId, tokenHash, criadaEm, expiraEm }) {
  await banco().$transaction([
    banco().recuperacaoDeSenha.deleteMany({ where: { conta_id: contaId, usada_em: null } }),
    banco().recuperacaoDeSenha.create({
      data: { conta_id: contaId, token_hash: tokenHash, criada_em: criadaEm, expira_em: expiraEm }
    })
  ]);
}

// Marca o token como usado só se ele ainda não foi usado e não expirou, numa
// única instrução: é o mesmo desenho do aceite (RN-02), e é o que garante o uso
// único quando o mesmo link é aberto duas vezes ao mesmo tempo.
export async function usarRecuperacao(tokenHash, agora) {
  const { count } = await banco().recuperacaoDeSenha.updateMany({
    where: { token_hash: tokenHash, usada_em: null, expira_em: { gt: agora } },
    data: { usada_em: agora }
  });
  return count === 1 ? banco().recuperacaoDeSenha.findUnique({ where: { token_hash: tokenHash } }) : undefined;
}

// Limite de tentativas (ADR 0015). Ler e depois gravar são duas instruções:
// dois palpites no mesmo milissegundo podem contar como um. O limite é para
// tornar a adivinhação lenta, não exata, e o upsert pelo menos não falha
// quando os dois criam a mesma chave ao mesmo tempo.
export async function buscarLimite(chave) {
  return banco().limiteDeTentativas.findUnique({ where: { chave } });
}

export async function gravarLimite({ chave, falhas, janelaDesde, bloqueadaAte }) {
  const dados = { falhas, janela_desde: janelaDesde, bloqueada_ate: bloqueadaAte };
  await banco().limiteDeTentativas.upsert({ where: { chave }, create: { chave, ...dados }, update: dados });
}

export async function apagarLimite(chave) {
  await banco().limiteDeTentativas.deleteMany({ where: { chave } });
}

export async function apagarLimitesComPrefixo(prefixo) {
  await banco().limiteDeTentativas.deleteMany({ where: { chave: { startsWith: prefixo } } });
}

// Chave que não está bloqueada e cuja janela já passou não conta mais nada: é
// só uma linha esquecida. A tarefa diária apaga essas linhas.
export async function apagarLimitesVencidos(agora, janela) {
  const { count } = await banco().limiteDeTentativas.deleteMany({
    where: {
      janela_desde: { lte: new Date(agora.getTime() - janela) },
      OR: [{ bloqueada_ate: null }, { bloqueada_ate: { lte: agora } }]
    }
  });
  return count;
}

// O rastro da mudança de localidade da conta (RN-08, ADR 0012). Fica ao lado da
// atualização da conta porque as duas escritas contam a mesma mudança por dois
// lados: onde a pessoa está agora, e de onde ela saiu.
export async function inserirMudancaDeLocalidade({ contaId, de, para, mudadaEm }) {
  return banco().mudancaDeLocalidade.create({
    data: {
      conta_id: contaId,
      estado_anterior: de.estado,
      cidade_anterior: de.cidade,
      estado_novo: para.estado,
      cidade_novo: para.cidade,
      mudada_em: mudadaEm
    }
  });
}

// Mudanças de localidade das contas de ONG aprovadas, da mais antiga para a mais
// nova, com a conta de cada uma. Quais delas são alerta para a coordenação é
// decisão da regra, e não desta consulta: "depois da aprovação" compara duas
// colunas de tabelas diferentes, e o banco não sabe o que a frase significa.
export async function listarMudancasDeOngsAprovadas() {
  return banco().mudancaDeLocalidade.findMany({
    where: { conta: { papel: 'ong', situacao: 'aprovada' } },
    orderBy: [{ mudada_em: 'asc' }, { id: 'asc' }],
    include: {
      conta: {
        select: {
          id: true,
          nome: true,
          email: true,
          estado: true,
          cidade: true,
          avaliada_em: true,
          criado_em: true,
          revisoes: { orderBy: [{ revisada_em: 'desc' }, { id: 'desc' }], take: 1, select: { revisada_em: true } }
        }
      }
    }
  });
}

// A revisão do alerta de mudança de cidade (ADR 0018): uma linha por revisão.
export async function inserirRevisaoDeLocalidade({ contaId, revisadaPorId, revisadaEm }) {
  return banco().revisaoDeLocalidade.create({
    data: { conta_id: contaId, revisada_por_id: revisadaPorId, revisada_em: revisadaEm }
  });
}

export async function listarOngsPorSituacao(situacao) {
  return banco().usuario.findMany({
    where: { papel: 'ong', situacao },
    // Mais antigo primeiro, dentro de cada cidade: quem está esperando há mais
    // tempo aparece antes, e os pedidos da mesma cidade ficam juntos na tela.
    orderBy: [{ estado: 'asc' }, { cidade: 'asc' }, { criado_em: 'asc' }],
    select: {
      id: true,
      nome: true,
      email: true,
      estado: true,
      cidade: true,
      situacao: true,
      criado_em: true
    }
  });
}

export async function avaliarConta({ id, situacao, avaliadaEm, avaliadaPorId }) {
  return banco().usuario.update({
    where: { id },
    data: { situacao, avaliada_em: avaliadaEm, avaliada_por_id: avaliadaPorId }
  });
}

export async function inserirSessao({ token, usuarioId, expiraEm }) {
  await banco().sessao.create({ data: { token, usuario_id: usuarioId, expira_em: expiraEm } });
}

export async function buscarUsuarioPelaSessao(token, agora) {
  const sessao = await banco().sessao.findFirst({
    where: { token, expira_em: { gt: agora } },
    include: { usuario: true }
  });
  return sessao?.usuario;
}

export async function apagarSessao(token) {
  await banco().sessao.deleteMany({ where: { token } });
}
