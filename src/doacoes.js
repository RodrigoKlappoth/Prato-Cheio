import * as repo from './repositorio.js';
import { falha, texto, identificador, exigirCampos, hojeNaRede, diaValido } from './regras.js';
import { exigirLogin, exigirPapel, exigirOngAprovada } from './usuarios.js';
import { liberarAceitesVencidos } from './liberacao.js';
import { avisarDoacaoNova } from './avisos.js';

const CAMPOS_OBRIGATORIOS = ['tipo', 'quantidade', 'validade'];

// Toda conta tem estado e cidade obrigatórios desde o ADR 0009, e a conta
// editável não afrouxou isso (RN-07). A conferência existe porque uma conta sem
// cidade seguiria calada: a ONG veria doação de outra cidade e a doação nasceria
// sem lugar nenhum.
function exigirLocalidade(usuario) {
  if (!usuario.estado || !usuario.cidade) {
    throw falha('sua conta está sem cidade registrada. Fale com a coordenação');
  }
  return usuario;
}

// Todas as funções recebem o "agora" como parâmetro, com o relógio do servidor
// como valor padrão (decisão D1, ADR 0007). É o que deixa a RN-03 testável sem
// que o teste dependa do dia em que ele roda.
export async function criarDoacao(usuario, dados = {}, agora = new Date()) {
  exigirPapel(usuario, 'doador', 'só doadores publicam doações');
  exigirLocalidade(usuario);

  const doacao = {
    tipo: texto(dados.tipo),
    quantidade: texto(dados.quantidade),
    validade: texto(dados.validade)
  };
  exigirCampos(doacao, CAMPOS_OBRIGATORIOS);

  if (!diaValido(doacao.validade)) {
    throw falha('prazo de retirada inválido: informe um dia, como 2026-10-28');
  }
  if (doacao.validade < hojeNaRede(agora)) {
    throw falha('prazo de retirada já vencido');
  }

  // A doação nasce com a localidade de quem publicou, copiada agora (ADR 0011).
  // A cópia é o que mantém a doação na cidade em que a comida está, mesmo que o
  // doador corrija a cidade da conta depois (RN-07).
  const publicada = await repo.inserir({
    ...doacao,
    doadorId: usuario.id,
    estado: usuario.estado,
    cidade: usuario.cidade
  });

  // As ONGs da cidade ficam sabendo sem depender de o doador avisar no grupo
  // (decisão D3, ADR 0017).
  await avisarDoacaoNova(publicada, usuario, agora);
  return publicada;
}

// A ONG vê as doações da cidade dela, e nada mais (RN-06, ADR 0009): voluntário
// não atravessa o estado para buscar 10 porções de sopa.
export async function listarDisponiveis(usuario, agora = new Date()) {
  exigirLogin(usuario);
  exigirLocalidade(usuario);
  await liberarAceitesVencidos(agora);

  return repo.listarDisponiveis(hojeNaRede(agora), { estado: usuario.estado, cidade: usuario.cidade });
}

// O que já aconteceu: o doador vê o que publicou e quem levou; a ONG vê o que
// aceitou e o que já retirou (H-07).
export async function listarRecentes(usuario, agora = new Date()) {
  exigirLogin(usuario);
  await liberarAceitesVencidos(agora);
  if (usuario.papel === 'doador') return repo.listarPublicadasPor(usuario.id);
  if (usuario.papel === 'ong') return repo.listarAceitasPor(usuario.id);
  throw falha('só doador e ONG têm histórico de doações', 403);
}

export async function aceitar(usuario, id, agora = new Date()) {
  exigirOngAprovada(usuario);
  const doacaoId = identificador(id, 'doação');
  await liberarAceitesVencidos(agora);

  // A cidade é conferida antes da escrita, e não dentro dela, porque a cidade da
  // doação não muda depois de publicada (ADR 0011): não há corrida a proteger
  // aqui. A corrida que importa é a de duas ONGs aceitando ao mesmo tempo, e
  // quem resolve essa continua sendo a única instrução condicional abaixo (RN-02).
  const ondeEsta = await repo.buscarPorId(doacaoId);
  if (!ondeEsta) {
    throw falha('doação não encontrada');
  }
  if (ondeEsta.estado !== usuario.estado || ondeEsta.cidade !== usuario.cidade) {
    throw falha(`esta doação é de ${ondeEsta.cidade}, e sua ONG atende ${usuario.cidade}`, 403);
  }

  const aceita = await repo.aceitar(doacaoId, usuario, hojeNaRede(agora), agora);
  if (aceita) return aceita;

  // O aceite é uma única instrução, que só altera a doação se ela ainda estiver
  // disponível e no prazo (RN-02, RN-03). Se não alterou nada, descobrimos por
  // quê — relendo, porque entre a conferência acima e a escrita outra ONG pode
  // ter aceitado.
  const doacao = await repo.buscarPorId(doacaoId);
  if (doacao.status === 'aceita') {
    throw falha(`esta doação já foi aceita por ${doacao.ong}`);
  }
  if (doacao.status === 'retirada') {
    throw falha(`esta doação já foi retirada por ${doacao.ong}`);
  }
  throw falha('prazo de retirada vencido');
}

// A ordem destas três verificações importa. A doação disponível vem primeiro
// porque ela não tem ONG nenhuma, e cair na verificação de dono daria a mensagem
// errada; depois vem o dono, para não contar a uma ONG o que aconteceu com a
// doação de outra; e só então o estado.
async function exigirDoacaoAceitaPor(ong, id, agora) {
  const doacaoId = identificador(id, 'doação');
  await liberarAceitesVencidos(agora);
  const doacao = await repo.buscarPorId(doacaoId);
  if (!doacao) {
    throw falha('doação não encontrada');
  }
  if (doacao.status === 'disponivel') {
    // A ONG que deixou passar as 4 horas e volta para confirmar merece saber o
    // que aconteceu, e não um "não está aceita por ninguém" que parece defeito.
    if (await repo.aceiteLiberadoDe(doacao.id, ong.id)) {
      throw falha('o seu aceite desta doação venceu: passaram 4 horas sem a retirada confirmada e ela voltou para a lista. Se ela ainda estiver lá, aceite de novo');
    }
    throw falha('esta doação não está aceita por ninguém');
  }
  if (doacao.ong_id !== ong.id) {
    throw falha('esta doação não foi aceita por você', 403);
  }
  if (doacao.status === 'retirada') {
    throw falha('esta retirada já foi confirmada');
  }
  return doacao;
}

// Confirmar a retirada fecha a conta do OBJ-01: é dela que sai a mediana de
// horas entre a publicação e a comida sair da porta do doador (ADR 0008).
export async function confirmarRetirada(usuario, id, agora = new Date()) {
  exigirOngAprovada(usuario);
  const doacao = await exigirDoacaoAceitaPor(usuario, id, agora);
  return repo.registrarRetirada(doacao.id, agora);
}

// A saída para a ONG que aceitou e não vai buscar: a doação volta para a lista
// das outras em vez de vencer reservada (risco da análise, INC-05).
// Aqui basta ser a ONG que aceitou, sem exigir conta aprovada: se a coordenação
// desaprovar a conta depois do aceite, ela ainda precisa poder devolver a
// comida para a lista, que é o que interessa ao OBJ-02.
export async function cancelarAceite(usuario, id, agora = new Date()) {
  exigirPapel(usuario, 'ong', 'só a ONG que aceitou cancela o aceite');
  const doacao = await exigirDoacaoAceitaPor(usuario, id, agora);
  return repo.devolverParaDisponivel(doacao.id);
}
