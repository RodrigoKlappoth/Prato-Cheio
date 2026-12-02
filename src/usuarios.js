import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import * as repo from './repositorio.js';
import { falha, texto, identificador, exigirCampos, hojeNaRede, exigirLogin } from './regras.js';
import { estadoAtendido, cidadeAtendida } from './localidades.js';
import { enviarEmail, enderecoDoSite } from './email.js';
import * as tentativas from './tentativas.js';
import { liberarAceitesVencidos } from './liberacao.js';
import { avisarMudancaDeCidade } from './avisos.js';

const derivarChave = promisify(scrypt);

export const DURACAO_DA_SESSAO = 30 * 24 * 60 * 60 * 1000;
const TAMANHO_MINIMO_DA_SENHA = 8;
// Curta de propósito: o link passa pela caixa de e-mail, que é lida em celular
// compartilhado e encaminhada. Meia hora basta para quem pediu agora (ADR 0014).
export const VALIDADE_DA_RECUPERACAO = 30 * 60 * 1000;

const PORQUE_A_CONTA_NAO_ACEITA = {
  pendente: 'sua conta de ONG ainda aguarda a aprovação da coordenação',
  recusada: 'a coordenação não aprovou esta conta de ONG'
};

function semSenha({ id, nome, email, papel, estado, cidade, situacao }) {
  return { id, nome, email, papel, estado, cidade, situacao };
}

// A conta da sessão leva também as escolhas da própria pessoa, que só ela vê
// e muda em Minha conta (ADR 0017). O cadastro e o login respondem semSenha,
// como sempre.
function contaDaSessao(usuario) {
  return { ...semSenha(usuario), avisos_por_email: usuario.avisos_por_email };
}

function senhaDigitada(valor) {
  return typeof valor === 'string' ? valor : '';
}

async function gerarHashDaSenha(senha) {
  const sal = randomBytes(16).toString('hex');
  const chave = await derivarChave(senha, sal, 64);
  return `${sal}:${chave.toString('hex')}`;
}

async function senhaConfere(senha, hashGuardado) {
  const [sal, chaveGuardada] = hashGuardado.split(':');
  const chave = await derivarChave(senha, sal, 64);
  return timingSafeEqual(chave, Buffer.from(chaveGuardada, 'hex'));
}

async function abrirSessao(usuario, agora = new Date()) {
  const token = randomBytes(32).toString('hex');
  const expiraEm = new Date(agora.getTime() + DURACAO_DA_SESSAO);
  await repo.inserirSessao({ token, usuarioId: usuario.id, expiraEm });
  return token;
}

// A localidade vem de uma lista curada, e o servidor confere contra ela: o box
// da tela evita o erro de digitação, mas a tela não é a única porta da API
// (RN-06, ADR 0009). Vale no cadastro e na correção da conta (RN-07).
function localidadeDaConta(dados) {
  const estado = texto(dados.estado).toUpperCase();
  const cidade = texto(dados.cidade);
  exigirCampos({ estado, cidade }, ['estado', 'cidade']);

  if (!estadoAtendido(estado)) {
    throw falha(`a rede ainda não atende o estado ${estado}`);
  }
  if (!cidadeAtendida(estado, cidade)) {
    throw falha(`a rede ainda não atende ${cidade} em ${estado}. Escolha uma cidade da lista`);
  }
  return { estado, cidade };
}

// A mesma política vale no cadastro, na troca de senha e na recuperação: uma
// senha que o cadastro recusaria não pode entrar pela porta dos fundos.
function exigirSenhaValida(senha) {
  if (senha.length < TAMANHO_MINIMO_DA_SENHA) {
    throw falha(`a senha precisa ter pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres`);
  }
}

function exigirEmailValido(email) {
  if (!email.includes('@')) {
    throw falha('e-mail inválido');
  }
}

async function exigirEmailLivre(email) {
  if (await repo.buscarUsuarioPorEmail(email)) {
    throw falha('este e-mail já tem cadastro');
  }
}

async function cadastrar(dados, papel, situacao = 'aprovada') {
  const conta = {
    nome: texto(dados.nome),
    email: texto(dados.email).toLowerCase(),
    senha: senhaDigitada(dados.senha)
  };
  exigirCampos(conta, ['nome', 'email', 'senha']);

  // Toda conta tem estado e cidade, inclusive a de doador: é a cidade do doador
  // que decide para quais ONGs a doação dele aparece (RN-06, ADR 0009).
  const { estado, cidade } = localidadeDaConta(dados);

  exigirEmailValido(conta.email);
  exigirSenhaValida(conta.senha);
  await exigirEmailLivre(conta.email);

  const usuario = await repo.inserirUsuario({
    nome: conta.nome,
    email: conta.email,
    senhaHash: await gerarHashDaSenha(conta.senha),
    papel,
    estado,
    cidade,
    situacao
  });
  return semSenha(usuario);
}

// Cadastro aberto na tela: o doador entra aprovado e a ONG entra pendente,
// esperando a coordenação da cidade dela (ADR 0006). Qualquer outro papel
// pedido no corpo da requisição vira doador.
export async function cadastrarPeloSite(dados = {}) {
  const usuario = texto(dados.papel) === 'ong'
    ? await cadastrar(dados, 'ong', 'pendente')
    : await cadastrar(dados, 'doador');
  return { usuario, token: await abrirSessao(usuario) };
}

// Usado pelo npm run ong:criar: a conta criada pela coordenação já nasce aprovada.
export async function cadastrarOng(dados = {}) {
  return cadastrar(dados, 'ong');
}

// Usado pelo npm run coordenacao:criar: é um comando por cidade, e não um por ONG.
export async function cadastrarCoordenacao(dados = {}) {
  return cadastrar(dados, 'coordenacao');
}

// Mudar de cidade com doação em circulação deixaria uma combinação pendente
// entre duas cidades: o doador esperando a ONG da cidade antiga, ou a ONG com
// uma comida aceita que está noutro lugar. A doação em circulação termina
// primeiro (RN-07, ADR 0011).
//
// "Em circulação" aqui é o mesmo que no resto do sistema: disponível e no prazo,
// ou aceita e não retirada. Doação com prazo vencido já saiu da lista (RN-03) e
// não prende ninguém.
async function exigirNadaEmCirculacao(usuario, agora) {
  // Aceite com mais de 4 horas já não está em circulação: foi liberado (ADR 0016).
  await liberarAceitesVencidos(agora);
  if (usuario.papel === 'doador' && (await repo.contarEmCirculacaoDoDoador(usuario.id, hojeNaRede(agora))) > 0) {
    throw falha(
      `você tem doação em circulação em ${usuario.cidade}. Espere a ONG retirar, ou o prazo vencer, antes de mudar de cidade`
    );
  }
  if (usuario.papel === 'ong' && (await repo.contarAceitesEmAbertoDaOng(usuario.id)) > 0) {
    throw falha(
      `você tem doação aceita e não retirada em ${usuario.cidade}. Confirme a retirada ou cancele o aceite antes de mudar de cidade`
    );
  }
}

// A saída de quem escolheu a cidade errada no cadastro. Era a primeira dívida do
// [ADR 0009]: até aqui a conta não tinha como ser corrigida, e quem errava a
// cidade ficava preso — a saída era criar outra conta, ou alguém corrigir no
// banco (história H-09, RN-07, ADR 0011).
//
// Muda nome, estado, cidade e a escolha dos avisos por e-mail (ADR 0017), e
// nada mais: e-mail e senha são a identificação
// (ADR 0003), o papel define o que a conta pode fazer e a situação é decisão da
// coordenação (RN-04). Campo que não vem no pedido fica como está.
export async function editarConta(usuario, dados = {}, agora = new Date()) {
  exigirLogin(usuario);

  const nome = dados.nome === undefined ? usuario.nome : texto(dados.nome);
  exigirCampos({ nome }, ['nome']);

  const { estado, cidade } = localidadeDaConta({
    estado: dados.estado ?? usuario.estado,
    cidade: dados.cidade ?? usuario.cidade
  });

  // A escolha de receber os avisos também por e-mail (ADR 0017) é da própria
  // conta, como o nome. Só true ou false: "sim" no corpo não liga nada. Sem o
  // campo no pedido, ela fica como está no banco — e não como está no objeto
  // da conta que chamou, que pode ter vindo sem ele (o npm run semear chama
  // esta regra com a conta que avaliarOng devolve).
  const avisosPorEmail = dados.avisos_por_email;
  if (avisosPorEmail !== undefined && typeof avisosPorEmail !== 'boolean') {
    throw falha('avisos_por_email precisa ser verdadeiro ou falso');
  }

  const mudouDeLocalidade = estado !== usuario.estado || cidade !== usuario.cidade;
  if (mudouDeLocalidade) {
    await exigirNadaEmCirculacao(usuario, agora);
  }

  const conta = contaDaSessao(await repo.atualizarConta({ id: usuario.id, nome, estado, cidade, avisosPorEmail }));

  // A mudança de localidade fica gravada: de onde, para onde e quando (RN-08,
  // ADR 0012). Só a de localidade: gravar a correção de nome, ou o pedido que
  // reenvia a mesma cidade, encheria de ruído a única lista que existe para ser
  // olhada com atenção — a da coordenação.
  //
  // Depois da escrita da conta, e não antes: rastro de uma mudança que a regra
  // ainda podia recusar é pior do que rastro nenhum.
  if (mudouDeLocalidade) {
    const de = { estado: usuario.estado, cidade: usuario.cidade };
    await repo.inserirMudancaDeLocalidade({ contaId: usuario.id, de, para: { estado, cidade }, mudadaEm: agora });

    // Só a ONG aprovada vira aviso: é a única cuja mudança pede decisão da
    // coordenação, e é a mesma regra da lista "Mudaram de cidade" (ADR 0018).
    // Doador e ONG pendente mudando de cidade seriam ruído na caixa de quem
    // precisa ler cada aviso.
    if (usuario.papel === 'ong' && usuario.situacao === 'aprovada') {
      await avisarMudancaDeCidade(conta, de, { estado, cidade }, agora);
    }
  }

  return conta;
}

// E-mail e senha são a identificação da conta (ADR 0003), e por isso mudam por
// uma porta separada da correção de nome e cidade (RN-07): esta pede a senha
// atual. Quem pegou o celular destravado de alguém, com a sessão aberta, corrige
// a cidade, mas não toma a conta trocando o e-mail (ADR 0013).
//
// Senha atual errada é 403, e não 401: a pessoa está identificada pela sessão;
// o que falta é a prova para esta ação. 401 faria a tela encerrar a sessão de
// quem só errou uma letra.
export async function trocarAcesso(usuario, dados = {}, tokenDaSessao) {
  exigirLogin(usuario);

  const email = dados.email === undefined ? undefined : texto(dados.email).toLowerCase();
  const senhaNova = dados.senha_nova === undefined ? undefined : senhaDigitada(dados.senha_nova);
  const trocaEmail = email !== undefined && email !== usuario.email;
  const trocaSenha = senhaNova !== undefined && senhaNova !== '';

  if (!trocaEmail && !trocaSenha) {
    throw falha('informe o e-mail novo ou a senha nova');
  }
  if (!senhaDigitada(dados.senha_atual)) {
    throw falha('campos obrigatórios não preenchidos: senha_atual');
  }

  // Tudo é conferido antes de qualquer escrita: trocar o e-mail e depois recusar
  // a senha nova deixaria a pessoa sem saber qual das duas valeu.
  if (trocaEmail) {
    exigirCampos({ email }, ['email']);
    exigirEmailValido(email);
  }
  if (trocaSenha) exigirSenhaValida(senhaNova);

  // A senha atual também tem limite de tentativas (ADR 0015): sem ele, quem
  // pegou uma sessão aberta adivinharia a senha por esta rota, sem bloqueio.
  const chave = `senha-atual:${usuario.id}`;
  await tentativas.exigirForaDoBloqueio(chave);
  const conta = await repo.buscarUsuarioPorId(usuario.id);
  if (!(await senhaConfere(senhaDigitada(dados.senha_atual), conta.senha_hash))) {
    await tentativas.registrarFalha(chave);
    throw falha('a senha atual não confere', 403);
  }
  await tentativas.zerar(chave);
  if (trocaEmail) await exigirEmailLivre(email);

  const atualizada = await repo.atualizarAcesso({
    id: usuario.id,
    email: trocaEmail ? email : undefined,
    senhaHash: trocaSenha ? await gerarHashDaSenha(senhaNova) : undefined
  });

  // Senha trocada encerra as outras sessões: se a troca é porque alguém
  // descobriu a senha, a sessão que essa pessoa já abriu precisa cair junto.
  // A sessão de quem trocou continua, para a tela não pedir login de novo.
  if (trocaSenha) await repo.apagarSessoesDaConta(usuario.id, { exceto: tokenDaSessao });

  return semSenha(atualizada);
}

function resumoDoToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

const RESPOSTA_DA_RECUPERACAO = {
  ok: true,
  mensagem: 'se este e-mail tiver conta no Prato Cheio, enviamos um link para criar uma senha nova. Ele vale por 30 minutos'
};

// "Esqueci minha senha" (H-13, ADR 0014). A resposta é a mesma exista a conta
// ou não: dizer "este e-mail não tem cadastro" entregaria a lista de quem usa a
// rede a quem quisesse perguntar, um e-mail por vez.
//
// O token vai só no e-mail; o banco guarda o resumo dele. Um pedido novo
// derruba os anteriores ainda não usados: o link que vale é o último que chegou.
export async function pedirRecuperacao(dados = {}, agora = new Date(), { ip = 'desconhecido' } = {}) {
  const email = texto(dados.email).toLowerCase();
  exigirCampos({ email }, ['email']);

  // Cada pedido conta, com ou sem conta (ADR 0015): sem isso, a rota servia
  // para encher de e-mails a caixa de alguém.
  await tentativas.contarPedido(`recuperacao:${email}|${ip}`, agora);

  const conta = await repo.buscarUsuarioPorEmail(email);
  if (!conta) return RESPOSTA_DA_RECUPERACAO;

  const token = randomBytes(32).toString('hex');
  await repo.substituirRecuperacao({
    contaId: conta.id,
    tokenHash: resumoDoToken(token),
    criadaEm: agora,
    expiraEm: new Date(agora.getTime() + VALIDADE_DA_RECUPERACAO)
  });

  // Falha do serviço de e-mail não vira erro na resposta: só a conta que existe
  // chega aqui, e um erro só para ela revelaria que ela existe.
  try {
    await enviarEmail({
      para: conta.email,
      assunto: 'Prato Cheio: crie uma senha nova',
      texto: [
        `Olá, ${conta.nome}.`,
        '',
        'Alguém pediu uma senha nova para a sua conta no Prato Cheio. Para criar, abra o link abaixo em até 30 minutos:',
        '',
        `${enderecoDoSite()}/#redefinir=${token}`,
        '',
        'Se não foi você, ignore este e-mail: a senha de agora continua valendo.'
      ].join('\n')
    });
  } catch (erro) {
    console.error(`Prato Cheio: não deu para enviar a recuperação de senha da conta ${conta.id}: ${erro.message}`);
  }

  return RESPOSTA_DA_RECUPERACAO;
}

// O link do e-mail chega aqui com a senha nova. O token vale uma vez: a marca
// de uso é uma escrita condicional, e de dois pedidos com o mesmo link só um
// consegue. Depois da troca, todas as sessões da conta caem — se a senha foi
// trocada porque outra pessoa a sabia, a sessão dessa pessoa cai junto.
export async function redefinirSenha(dados = {}, agora = new Date()) {
  const token = texto(dados.token);
  const senhaNova = senhaDigitada(dados.senha_nova);
  exigirCampos({ token, senha_nova: senhaNova }, ['token', 'senha_nova']);
  exigirSenhaValida(senhaNova);

  const recuperacao = await repo.usarRecuperacao(resumoDoToken(token), agora);
  if (!recuperacao) {
    throw falha('este link de recuperação não vale mais: ele expira em 30 minutos e serve uma vez só. Peça outro');
  }

  const conta = await repo.atualizarAcesso({ id: recuperacao.conta_id, senhaHash: await gerarHashDaSenha(senhaNova) });
  await repo.apagarSessoesDaConta(recuperacao.conta_id);
  // Quem provou ser dono do e-mail não precisa esperar o bloqueio que alguém
  // pode ter causado tentando adivinhar a senha antiga (ADR 0015).
  await repo.apagarLimitesComPrefixo(`login:${conta.email}|`);
  return { ok: true };
}

// O limite de tentativas vem antes de tudo, até da busca da conta: a chave é o
// e-mail digitado e o IP, exista a conta ou não, e o bloqueio responde igual
// nos dois casos (ADR 0015). Bloqueada, a chave recusa até a senha certa.
export async function entrar(dados = {}, { ip = 'desconhecido', agora = new Date() } = {}) {
  const email = texto(dados.email).toLowerCase();
  const chave = tentativas.chaveDoLogin(email, ip);
  await tentativas.exigirForaDoBloqueio(chave, agora);

  const usuario = email ? await repo.buscarUsuarioPorEmail(email) : undefined;

  if (!usuario || !(await senhaConfere(senhaDigitada(dados.senha), usuario.senha_hash))) {
    await tentativas.registrarFalha(chave, agora);
    throw falha('e-mail ou senha incorretos', 401);
  }

  await tentativas.zerar(chave);
  return { usuario: semSenha(usuario), token: await abrirSessao(usuario, agora) };
}

export async function sair(token) {
  if (token) await repo.apagarSessao(token);
}

export async function pelaSessao(token, agora = new Date()) {
  if (!token) return undefined;
  const usuario = await repo.buscarUsuarioPelaSessao(token, agora);
  return usuario ? contaDaSessao(usuario) : undefined;
}

export { exigirLogin };

export function exigirPapel(usuario, papel, mensagem) {
  exigirLogin(usuario);
  if (usuario.papel !== papel) {
    throw falha(mensagem, 403);
  }
  return usuario;
}

// Aceitar é o ponto sensível: tira a doação da lista de todas as outras ONGs
// (RN-02). Por isso o aceite exige conta de ONG aprovada (RN-04, ADR 0006).
export function exigirOngAprovada(usuario) {
  exigirPapel(usuario, 'ong', 'só ONGs aceitam doações');
  if (usuario.situacao !== 'aprovada') {
    throw falha(PORQUE_A_CONTA_NAO_ACEITA[usuario.situacao], 403);
  }
  return usuario;
}

// A coordenação vê e decide os pedidos de qualquer cidade da rede, e não só os
// da cidade dela (ADR 0010, que substitui essa regra do ADR 0006). A cidade da
// conta de coordenação registra onde a pessoa está, e não o que ela pode.
export async function listarOngsPendentes(coordenador) {
  exigirPapel(coordenador, 'coordenacao', 'só a coordenação vê os pedidos de conta de ONG');
  return repo.listarOngsPorSituacao('pendente');
}

// O ponto a partir do qual a mudança de cidade de uma ONG aprovada pede a
// atenção da coordenação: a aprovação ou, se houver, a última revisão — o
// "eu vi e está tudo bem" (ADR 0018). Mudança antes desse ponto já foi vista.
//
// A ONG criada no terminal nasce aprovada e não tem avaliada_em (ADR 0003):
// para ela, a aprovação é o próprio cadastro.
function referenciaDaConta(conta) {
  const aprovadaEm = conta.avaliada_em ?? conta.criado_em;
  const revisadaEm = conta.revisoes[0]?.revisada_em;
  return revisadaEm && revisadaEm > aprovadaEm ? revisadaEm : aprovadaEm;
}

// As mudanças de cada ONG aprovada depois da referência, da mais antiga para a
// mais nova, agrupadas por conta. É a base das duas listas da coordenação: a
// de quem mudou de cidade e a de quem foi e voltou.
async function mudancasDepoisDaReferencia() {
  const porConta = new Map();
  for (const mudanca of await repo.listarMudancasDeOngsAprovadas()) {
    const { conta } = mudanca;
    // Empate de milissegundo com a referência conta como depois: esconder uma
    // mudança custa mais do que mostrar uma a mais.
    if (mudanca.mudada_em < referenciaDaConta(conta)) continue;
    const grupo = porConta.get(conta.id) ?? { conta, mudancas: [] };
    grupo.mudancas.push(mudanca);
    porConta.set(conta.id, grupo);
  }
  return [...porConta.values()];
}

// Uma linha por conta, e não por mudança: a coordenação decide sobre a conta.
// De onde é a localidade na referência — de onde saiu a primeira mudança depois
// dela —, para onde é a localidade de agora, e quando é a mudança mais recente.
function alertaDa({ conta, mudancas }) {
  const [primeira] = mudancas;
  return {
    id: conta.id,
    nome: conta.nome,
    email: conta.email,
    estado_anterior: primeira.estado_anterior,
    cidade_anterior: primeira.cidade_anterior,
    estado: conta.estado,
    cidade: conta.cidade,
    mudancas: mudancas.length,
    mudada_em: mudancas.at(-1).mudada_em
  };
}

function voltouParaOndeEstava(alerta) {
  return alerta.estado === alerta.estado_anterior && alerta.cidade === alerta.cidade_anterior;
}

// A coordenação aprovou uma conta que dizia ser de uma cidade; esta lista mostra
// as que, depois disso, passaram a dizer outra (RN-08, ADR 0012). O alerta não
// muda nada por si: quem decide continua sendo a coordenação (RN-04), que revisa
// o alerta (ADR 0018), mantém a aprovação ou recusa a conta.
//
// A comparação é entre a localidade da referência e a de hoje, e não "existe
// mudança registrada depois da referência": a conta que mudou e voltou está
// onde foi aprovada, e ocupar esta lista com ela gastaria atenção com nada. A
// ida e volta tem a lista dela (ADR 0018).
export async function listarOngsQueMudaramDeCidade(coordenador) {
  exigirPapel(coordenador, 'coordenacao', 'só a coordenação vê as mudanças de cidade das contas de ONG');

  // A conta que está noutra cidade e, no caminho, também foi e voltou de
  // alguma, leva a marca: é a mesma pergunta da outra lista, dentro desta.
  return (await mudancasDepoisDaReferencia())
    .map((grupo) => ({ ...alertaDa(grupo), ida_e_volta: Boolean(primeiraIdaEVolta(grupo.mudancas)) }))
    .filter((alerta) => !voltouParaOndeEstava(alerta));
}

// A ida e volta que o ADR 0012 deixou passar (ADR 0018): sair de uma cidade e
// voltar para ela em até 30 dias. Janela curta o bastante para não marcar quem
// se mudou de verdade e voltou meses depois, e longa o bastante para pegar quem
// foi à cidade vizinha na semana de uma doação grande e voltou.
export const JANELA_DA_IDA_E_VOLTA = 30 * 24 * 60 * 60 * 1000;

function mesmaLocalidade(a, b) {
  return a.estado === b.estado && a.cidade === b.cidade;
}

// A primeira ida e volta dentro da janela entre as mudanças da conta: a saída
// de uma localidade e a primeira volta a ela, com as cidades do meio.
function primeiraIdaEVolta(mudancas) {
  for (const [i, saida] of mudancas.entries()) {
    const origem = { estado: saida.estado_anterior, cidade: saida.cidade_anterior };
    const volta = mudancas
      .slice(i + 1)
      .find((mudanca) => mesmaLocalidade({ estado: mudanca.estado_novo, cidade: mudanca.cidade_novo }, origem));
    if (volta && volta.mudada_em - saida.mudada_em <= JANELA_DA_IDA_E_VOLTA) {
      const caminho = mudancas.slice(i, mudancas.indexOf(volta)).map((mudanca) => mudanca.cidade_novo);
      return { origem, caminho, saiu_em: saida.mudada_em, voltou_em: volta.mudada_em };
    }
  }
  return undefined;
}

// A lista das contas que foram e voltaram (ADR 0018). É uma lista separada da
// de quem mudou de cidade, e não uma linha a mais nela: lá, a pergunta é "a
// conta ainda está onde eu aprovei?", e para estas a resposta é sim (CA-11.7).
// A pergunta aqui é outra — "por que ela saiu e voltou?" —, e a resposta pode
// ser uma doação aceita em outra cidade com a aprovação desta.
export async function listarOngsQueForamEVoltaram(coordenador) {
  exigirPapel(coordenador, 'coordenacao', 'só a coordenação vê as mudanças de cidade das contas de ONG');

  const idasEVoltas = [];
  for (const grupo of await mudancasDepoisDaReferencia()) {
    const alerta = alertaDa(grupo);
    if (!voltouParaOndeEstava(alerta)) continue;
    const idaEVolta = primeiraIdaEVolta(grupo.mudancas);
    if (!idaEVolta) continue;
    idasEVoltas.push({
      id: alerta.id,
      nome: alerta.nome,
      email: alerta.email,
      estado: alerta.estado,
      cidade: alerta.cidade,
      passou_por: idaEVolta.caminho,
      saiu_em: idaEVolta.saiu_em,
      voltou_em: idaEVolta.voltou_em,
      mudancas: alerta.mudancas
    });
  }
  return idasEVoltas;
}

// "Eu vi a mudança e está tudo bem" (ADR 0018). Tira a conta da lista sem
// regravar a aprovação: avaliada_em continua dizendo quando a conta foi
// aprovada, e a revisão fica gravada com quem revisou e quando. Mudança que
// acontecer depois da revisão volta a aparecer.
export async function revisarMudancaDeCidade(coordenador, id, agora = new Date()) {
  exigirPapel(coordenador, 'coordenacao', 'só a coordenação revisa as mudanças de cidade das contas de ONG');

  const contaId = identificador(id, 'conta');
  const conta = await repo.buscarUsuarioPorId(contaId);
  if (!conta || conta.papel !== 'ong') {
    throw falha('conta de ONG não encontrada');
  }
  const pendente = (await mudancasDepoisDaReferencia()).some((grupo) => grupo.conta.id === contaId);
  if (!pendente) {
    throw falha('esta conta não tem mudança de cidade esperando revisão');
  }

  const revisao = await repo.inserirRevisaoDeLocalidade({ contaId, revisadaPorId: coordenador.id, revisadaEm: agora });
  return { id: contaId, revisada_em: revisao.revisada_em, revisada_por: coordenador.nome };
}

export async function avaliarOng(coordenador, id, situacao, agora = new Date()) {
  exigirPapel(coordenador, 'coordenacao', 'só a coordenação aprova ou recusa contas de ONG');

  const conta = await repo.buscarUsuarioPorId(identificador(id, 'conta'));
  if (!conta || conta.papel !== 'ong') {
    throw falha('conta de ONG não encontrada');
  }

  return semSenha(await repo.avaliarConta({
    id: conta.id,
    situacao,
    avaliadaEm: agora,
    avaliadaPorId: coordenador.id
  }));
}
