const $ = (id) => document.getElementById(id);

const TELAS = [
  'tela-carregando',
  'tela-entrar',
  'tela-doador',
  'tela-ong',
  'tela-coordenacao',
  'tela-minha-conta',
  'tela-avisos'
];

const TELA_DO_PAPEL = { doador: 'tela-doador', ong: 'tela-ong', coordenacao: 'tela-coordenacao' };
const reduzirAnimacoes = window.matchMedia('(prefers-reduced-motion: reduce)');

const PAPEL_NA_TELA = { doador: 'Doador', ong: 'ONG', coordenacao: 'Coordenação' };

const NOME_NO_CADASTRO = {
  doador: ['Nome do estabelecimento', 'Ex.: Padaria do Seu Paulo'],
  ong: ['Nome da ONG', 'Ex.: Banco de Alimentos']
};

let usuarioAtual;
let localidadesDaRede = [];

function mostrarTela(id) {
  for (const tela of TELAS) $(tela).hidden = tela !== id;
}

async function chamarApi(caminho, { metodo = 'GET', corpo } = {}) {
  try {
    const resposta = await fetch(caminho, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    const dados = await resposta.json().catch(() => ({}));
    return { ok: resposta.ok, status: resposta.status, dados };
  } catch {
    return { ok: false, status: 0, dados: { erro: 'sem conexão com o servidor. Confira a internet e tente de novo' } };
  }
}

function comoFrase(texto) {
  if (!texto) return '';
  const frase = texto.charAt(0).toUpperCase() + texto.slice(1);
  return /[.!?]$/.test(frase) ? frase : `${frase}.`;
}

function mostrarErro(formulario, texto) {
  const caixa = formulario.querySelector('.erro');
  caixa.textContent = comoFrase(texto);
  caixa.hidden = !texto;
}

function focarPrimeiroVazio(formulario) {
  // Fora os botões de escolha e os campos escondidos, como a cidade no cadastro
  // de doador: focar um campo invisível deixaria o teclado sem destino.
  const campos = [...formulario.querySelectorAll('input')]
    .filter((campo) => campo.type !== 'radio' && campo.offsetParent !== null);
  (campos.find((campo) => !campo.value.trim()) ?? campos[0]).focus();
}

let temporizadorDoAviso;

function avisar(texto, tipo = 'ok') {
  const aviso = $('aviso');
  aviso.textContent = comoFrase(texto);
  aviso.className = `aviso aviso-${tipo}`;
  aviso.hidden = false;
  clearTimeout(temporizadorDoAviso);
  temporizadorDoAviso = setTimeout(() => { aviso.hidden = true; }, 5000);
}

async function enviar(formulario, rotuloEnquantoEnvia, acao) {
  const botao = formulario.querySelector('button[type="submit"]');
  const rotulo = botao.textContent;
  mostrarErro(formulario, '');
  botao.disabled = true;
  botao.textContent = rotuloEnquantoEnvia;
  try {
    const erro = await acao();
    if (erro) {
      mostrarErro(formulario, erro);
      focarPrimeiroVazio(formulario);
    }
  } finally {
    botao.disabled = false;
    botao.textContent = rotulo;
  }
}

function dataLocal(diasAPartirDeHoje = 0) {
  const data = new Date();
  data.setDate(data.getDate() + diasAPartirDeHoje);
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

function prazoLegivel(validade) {
  if (validade === dataLocal(0)) return 'hoje';
  if (validade === dataLocal(1)) return 'amanhã';
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(validade);
  return partes ? `${partes[3]}/${partes[2]}` : validade;
}

function diaLegivel(momento) {
  const data = new Date(momento);
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function elemento(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

const FORMULARIOS_DE_ENTRADA = ['form-entrar', 'form-criar', 'form-esqueci', 'form-redefinir'];

// A tela de entrada tem quatro cartões e mostra um de cada vez.
function mostrarFormularioDeEntrada(id) {
  for (const formulario of FORMULARIOS_DE_ENTRADA) $(formulario).hidden = formulario !== id;
}

function alternarCadastro(criandoConta) {
  mostrarFormularioDeEntrada(criandoConta ? 'form-criar' : 'form-entrar');
}

function papelEscolhido() {
  return document.querySelector('input[name="papel"]:checked').value;
}

function ajustarCadastro() {
  const ehOng = papelEscolhido() === 'ong';
  const [rotulo, exemplo] = NOME_NO_CADASTRO[ehOng ? 'ong' : 'doador'];
  $('rotulo-nome').textContent = rotulo;
  $('criar-nome').placeholder = exemplo;
  $('dica-ong').hidden = !ehOng;
}

function opcao(valor, texto) {
  const item = document.createElement('option');
  item.value = valor;
  item.textContent = texto;
  return item;
}

// Estado e cidade são escolhidos numa lista, e não digitados: quando era texto
// livre, "Joinville" e "Joinvile" eram cidades diferentes para o sistema, e a
// ONG com um deslize de digitação não via doação nenhuma (ADR 0009).
// Os mesmos dois boxes aparecem em dois formulários — criar conta e corrigir a
// minha conta —, por isso o prefixo do id.
function mostrarCidadesDoEstado(prefixo) {
  const estado = localidadesDaRede.find((uf) => uf.sigla === $(`${prefixo}-estado`).value);
  $(`${prefixo}-cidade`).replaceChildren(...(estado ? estado.cidades.map((c) => opcao(c, c)) : []));
}

async function carregarLocalidades() {
  const { ok, status, dados } = await chamarApi('/api/localidades');

  // Falhar calado aqui deixa dois boxes vazios e ninguém sabendo por quê — é o
  // mesmo tipo de erro invisível que o ADR 0009 existe para eliminar.
  if (!ok || !Array.isArray(dados) || dados.length === 0) {
    console.error('Prato Cheio: /api/localidades não respondeu a lista de cidades.', { status, dados });
    mostrarErro(
      $('form-criar'),
      status === 404
        ? 'esta versão do servidor não conhece a lista de cidades. Reinicie o servidor e recarregue a página'
        : 'não foi possível carregar a lista de cidades. Recarregue a página'
    );
    return;
  }

  localidadesDaRede = dados;
  for (const prefixo of ['criar', 'minha']) {
    $(`${prefixo}-estado`).replaceChildren(...dados.map((uf) => opcao(uf.sigla, `${uf.sigla} — ${uf.nome}`)));
    mostrarCidadesDoEstado(prefixo);
  }
}

function mostrarEntrada(mensagem = '') {
  usuarioAtual = undefined;
  $('conta').hidden = true;
  $('form-criar').reset();
  ajustarCadastro();
  alternarCadastro(false);
  mostrarTela('tela-entrar');
  mostrarErro($('form-entrar'), mensagem);
}

function sessaoEncerrada() {
  mostrarEntrada('sua sessão terminou. Entre de novo');
}

function avisoDaConta({ situacao, cidade }) {
  if (situacao === 'pendente') {
    return `Sua conta aguarda a aprovação da coordenação. Você já vê as doações de ${cidade}; o aceite libera depois da aprovação.`;
  }
  if (situacao === 'recusada') {
    return 'A coordenação não aprovou esta conta. Fale com ela para entender o motivo.';
  }
  return '';
}

function entrouComo(usuario) {
  usuarioAtual = usuario;
  $('conta-nome').textContent = usuario.nome;
  $('conta-papel').textContent = PAPEL_NA_TELA[usuario.papel];
  $('conta').hidden = false;
  // O doador não recebe aviso nenhum hoje: o botão só apareceria vazio.
  $('ir-para-avisos').hidden = !RECEBE_AVISOS(usuario);
  carregarContagemDeAvisos();

  if (usuario.papel === 'coordenacao') {
    mostrarTela('tela-coordenacao');
    carregarPedidos();
    carregarMudancas();
    carregarIdasEVoltas();
  } else if (usuario.papel === 'ong') {
    const aviso = avisoDaConta(usuario);
    $('situacao-da-conta').textContent = aviso;
    $('situacao-da-conta').hidden = !aviso;
    mostrarTela('tela-ong');
    carregarDoacoes();
    carregarRecentes();
  } else {
    mostrarTela('tela-doador');
    prepararNovaDoacao();
    carregarRecentes();
  }
}

$('form-entrar').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  enviar(formulario, 'Entrando…', async () => {
    const { ok, dados } = await chamarApi('/api/login', {
      metodo: 'POST',
      corpo: { email: $('entrar-email').value, senha: $('entrar-senha').value }
    });
    if (!ok) return dados.erro;
    formulario.reset();
    entrouComo(dados);
  });
});

$('form-criar').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  enviar(formulario, 'Criando conta…', async () => {
    const { ok, dados } = await chamarApi('/api/cadastro', {
      metodo: 'POST',
      corpo: {
        nome: $('criar-nome').value,
        email: $('criar-email').value,
        senha: $('criar-senha').value,
        papel: papelEscolhido(),
        estado: $('criar-estado').value,
        cidade: $('criar-cidade').value
      }
    });
    if (!ok) return dados.erro;
    formulario.reset();
    ajustarCadastro();
    entrouComo(dados);
  });
});

for (const escolha of document.querySelectorAll('input[name="papel"]')) {
  escolha.addEventListener('change', ajustarCadastro);
}

$('criar-estado').addEventListener('change', () => mostrarCidadesDoEstado('criar'));

$('minha-estado').addEventListener('change', () => mostrarCidadesDoEstado('minha'));

$('ir-para-cadastro').addEventListener('click', () => {
  alternarCadastro(true);
  $('criar-nome').focus();
});

$('ir-para-entrada').addEventListener('click', () => {
  alternarCadastro(false);
  $('entrar-email').focus();
});

// Recuperação de senha (ADR 0014). A resposta do servidor é a mesma exista a
// conta ou não, e a tela repete a frase dele em vez de dizer "enviamos".
$('ir-para-esqueci').addEventListener('click', () => {
  $('esqueci-email').value = $('entrar-email').value;
  $('esqueci-enviado').hidden = true;
  mostrarErro($('form-esqueci'), '');
  mostrarFormularioDeEntrada('form-esqueci');
  $('esqueci-email').focus();
});

for (const voltar of ['voltar-do-esqueci', 'voltar-do-redefinir']) {
  $(voltar).addEventListener('click', () => {
    mostrarFormularioDeEntrada('form-entrar');
    $('entrar-email').focus();
  });
}

$('form-esqueci').addEventListener('submit', (evento) => {
  evento.preventDefault();
  enviar(evento.currentTarget, 'Mandando…', async () => {
    $('esqueci-enviado').hidden = true;
    const { ok, dados } = await chamarApi('/api/senha/esqueci', {
      metodo: 'POST',
      corpo: { email: $('esqueci-email').value }
    });
    if (!ok) return dados.erro;
    $('esqueci-enviado').textContent = comoFrase(dados.mensagem);
    $('esqueci-enviado').hidden = false;
  });
});

// O token chega no fragmento do endereço (#redefinir=...), que o navegador não
// manda a servidor nenhum. A tela o guarda e o tira da barra de endereço, para
// não ficar no histórico nem numa captura de tela.
let tokenDeRecuperacao;

function lerTokenDeRecuperacao() {
  const achado = /^#redefinir=([0-9a-f]+)$/.exec(window.location.hash);
  if (!achado) return undefined;
  history.replaceState(null, '', window.location.pathname + window.location.search);
  return achado[1];
}

function mostrarRedefinicao() {
  mostrarEntrada();
  mostrarFormularioDeEntrada('form-redefinir');
  $('redefinir-senha').focus();
}

$('form-redefinir').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  enviar(formulario, 'Salvando…', async () => {
    const { ok, dados } = await chamarApi('/api/senha/redefinir', {
      metodo: 'POST',
      corpo: { token: tokenDeRecuperacao, senha_nova: $('redefinir-senha').value }
    });
    if (!ok) return dados.erro;
    tokenDeRecuperacao = undefined;
    formulario.reset();
    mostrarEntrada();
    avisar('senha nova salva. Entre com ela');
    $('entrar-email').focus();
  });
});

$('sair').addEventListener('click', async () => {
  await chamarApi('/api/logout', { metodo: 'POST' });
  mostrarEntrada();
});

// Os avisos (decisão D3, ADR 0017). Ficam gravados no servidor, e a tela
// confere o contador ao entrar, ao voltar para a aba e a cada minuto.
const RECEBE_AVISOS = (usuario) => usuario?.papel === 'ong' || usuario?.papel === 'coordenacao';
const INTERVALO_DOS_AVISOS = 60 * 1000;

function mostrarContador(naoLidos) {
  const contador = $('avisos-contador');
  contador.textContent = String(naoLidos);
  contador.hidden = naoLidos === 0;
  $('ir-para-avisos').setAttribute(
    'aria-label',
    naoLidos === 0 ? 'Avisos' : `Avisos, ${naoLidos} ${naoLidos === 1 ? 'não lido' : 'não lidos'}`
  );
}

async function carregarContagemDeAvisos() {
  if (!RECEBE_AVISOS(usuarioAtual)) return;
  const { ok, dados } = await chamarApi('/api/avisos');
  if (ok) mostrarContador(dados.nao_lidos);
}

function momentoLegivel(momento) {
  const data = new Date(momento);
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo'
  });
}

function cartaoDoAviso(aviso, ordem) {
  const cartao = elemento('li', `comanda comanda-historico${aviso.lido_em ? '' : ' nao-lido'}`);
  cartao.style.setProperty('--ordem', ordem);
  const quando = elemento('p', 'comanda-prazo', momentoLegivel(aviso.criado_em));
  if (!aviso.lido_em) quando.append(elemento('span', 'comanda-numero', 'novo'));
  cartao.append(quando, elemento('p', 'aviso-texto', aviso.texto));
  return cartao;
}

async function abrirAvisos() {
  mostrarTela('tela-avisos');
  const { ok, status, dados } = await chamarApi('/api/avisos');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $('contagem-avisos').textContent = dados.nao_lidos === 0
    ? ''
    : `${dados.nao_lidos} ${dados.nao_lidos === 1 ? 'aviso novo' : 'avisos novos'}.`;
  $('lista-avisos').replaceChildren(
    ...(dados.avisos.length
      ? dados.avisos.map(cartaoDoAviso)
      : [cartaoVazio('Nenhum aviso por enquanto.', 'Quando surgir uma doação na sua cidade, ou algo precisar da sua atenção, aparece aqui.')])
  );
  // Abrir a caixa é ler: os novos continuam destacados nesta visita, e o
  // contador do topo zera.
  if (dados.nao_lidos > 0) {
    await chamarApi('/api/avisos/lidos', { metodo: 'POST' });
    mostrarContador(0);
  }
}

$('ir-para-avisos').addEventListener('click', abrirAvisos);

$('voltar-dos-avisos').addEventListener('click', () => entrouComo(usuarioAtual));

setInterval(() => {
  if (document.visibilityState === 'visible') carregarContagemDeAvisos();
}, INTERVALO_DOS_AVISOS);

// Corrigir a conta é a saída de quem escolheu a cidade errada no cadastro
// (H-09). Os dois boxes já vêm preenchidos com o que está gravado, para a
// correção ser uma escolha e não um preenchimento do zero.
function abrirMinhaConta() {
  const formulario = $('form-minha-conta');
  mostrarErro(formulario, '');
  $('rotulo-minha-nome').textContent = usuarioAtual.papel === 'ong' ? 'Nome da ONG' : 'Nome';
  $('minha-nome').value = usuarioAtual.nome;
  $('minha-estado').value = usuarioAtual.estado;
  mostrarCidadesDoEstado('minha');
  $('minha-cidade').value = usuarioAtual.cidade;
  $('dica-minha-cidade').hidden = usuarioAtual.papel === 'coordenacao';
  $('linha-avisos-por-email').hidden = !RECEBE_AVISOS(usuarioAtual);
  $('minha-avisos-por-email').checked = Boolean(usuarioAtual.avisos_por_email);
  $('form-acesso').reset();
  mostrarErro($('form-acesso'), '');
  $('acesso-email').value = usuarioAtual.email;
  mostrarTela('tela-minha-conta');
  $('minha-nome').focus();
}

$('ir-para-minha-conta').addEventListener('click', abrirMinhaConta);

$('voltar-da-minha-conta').addEventListener('click', () => {
  mostrarTela(TELA_DO_PAPEL[usuarioAtual.papel]);
});

$('form-minha-conta').addEventListener('submit', (evento) => {
  evento.preventDefault();
  enviar(evento.currentTarget, 'Salvando…', async () => {
    const { ok, status, dados } = await chamarApi('/api/eu', {
      metodo: 'PATCH',
      corpo: {
        nome: $('minha-nome').value,
        estado: $('minha-estado').value,
        cidade: $('minha-cidade').value,
        ...(RECEBE_AVISOS(usuarioAtual) ? { avisos_por_email: $('minha-avisos-por-email').checked } : {})
      }
    });
    if (status === 401) return sessaoEncerrada();
    if (!ok) return dados.erro;
    avisar('conta atualizada');
    // Volta pela mesma porta da entrada: a cidade pode ter mudado, e com ela as
    // listas da tela.
    entrouComo(dados);
  });
});

// E-mail e senha mudam num formulário separado, que pede a senha atual
// (ADR 0013). Senha atual errada volta 403, e não 401: a sessão continua.
$('form-acesso').addEventListener('submit', (evento) => {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  enviar(formulario, 'Trocando…', async () => {
    const corpo = { email: $('acesso-email').value, senha_atual: $('acesso-senha-atual').value };
    if ($('acesso-senha-nova').value) corpo.senha_nova = $('acesso-senha-nova').value;
    const { ok, status, dados } = await chamarApi('/api/eu/acesso', { metodo: 'PATCH', corpo });
    if (status === 401) return sessaoEncerrada();
    if (!ok) return dados.erro;
    usuarioAtual = { ...usuarioAtual, ...dados };
    formulario.reset();
    $('acesso-email').value = dados.email;
    avisar(corpo.senha_nova ? 'senha trocada. Os outros aparelhos vão pedir login de novo' : 'e-mail trocado');
  });
});

for (const alternador of document.querySelectorAll('[data-mostrar-senha]')) {
  alternador.addEventListener('click', () => {
    const campo = $(alternador.dataset.mostrarSenha);
    const vaiMostrar = campo.type === 'password';
    campo.type = vaiMostrar ? 'text' : 'password';
    alternador.textContent = vaiMostrar ? 'Ocultar' : 'Mostrar';
    alternador.setAttribute('aria-pressed', String(vaiMostrar));
  });
}

function prepararNovaDoacao() {
  const formulario = $('form-doacao');
  formulario.reset();
  mostrarErro(formulario, '');
  // Doação com prazo no passado é recusada pelo servidor (RN-03). O min deixa o
  // calendário do celular recusar antes, sem gastar uma viagem de ida e volta.
  $('validade').min = dataLocal(0);
  formulario.hidden = false;
  $('confirmacao').hidden = true;
  $('tipo').focus();
}

function mostrarConfirmacao(doacao) {
  $('confirmacao-resumo').textContent = `${doacao.tipo} · ${doacao.quantidade} · retirar até ${prazoLegivel(doacao.validade)}`;
  $('form-doacao').hidden = true;
  $('confirmacao').hidden = false;
  $('confirmacao-titulo').focus();
}

$('form-doacao').addEventListener('submit', (evento) => {
  evento.preventDefault();
  enviar(evento.currentTarget, 'Publicando…', async () => {
    const { ok, status, dados } = await chamarApi('/api/doacoes', {
      metodo: 'POST',
      corpo: { tipo: $('tipo').value, quantidade: $('quantidade').value, validade: $('validade').value }
    });
    if (status === 401) return sessaoEncerrada();
    if (!ok) return dados.erro;
    mostrarConfirmacao(dados);
    carregarRecentes();
  });
});

for (const atalho of document.querySelectorAll('[data-dias]')) {
  atalho.addEventListener('click', () => {
    $('validade').value = dataLocal(Number(atalho.dataset.dias));
  });
}

$('publicar-outra').addEventListener('click', prepararNovaDoacao);

function atualizarContagem() {
  const total = $('lista').querySelectorAll('.comanda:not(.aceita)').length;
  $('contagem').textContent = total === 0 ? '' : `${total} ${total === 1 ? 'doação esperando' : 'doações esperando'} uma ONG.`;
}

function cartaoVazio(titulo, explicacao) {
  const item = elemento('li', 'vazio');
  item.append(elemento('p', 'vazio-titulo', titulo), elemento('p', null, explicacao));
  return item;
}

function listaVazia() {
  // A cidade aparece na mensagem de propósito: a lista mostra só as doações da
  // cidade da conta (RN-06), e lista vazia sem essa explicação parece defeito.
  return cartaoVazio(
    `Nenhuma doação esperando em ${usuarioAtual?.cidade ?? 'sua cidade'} agora.`,
    'Quando um doador da sua cidade publicar, ela aparece aqui. Toque em Atualizar para conferir.'
  );
}

function comandaDaDoacao(doacao, ordem) {
  const comanda = elemento('li', 'comanda');
  comanda.style.setProperty('--ordem', ordem);

  const prazo = elemento('p', 'comanda-prazo', `Retirar até ${prazoLegivel(doacao.validade)}`);
  prazo.append(elemento('span', 'comanda-numero', `nº ${doacao.id}`));

  const carimbo = elemento('span', 'carimbo', 'Aceita');
  carimbo.setAttribute('aria-hidden', 'true');

  comanda.append(
    prazo,
    elemento('h2', 'comanda-tipo', doacao.tipo),
    elemento('p', 'comanda-quantidade', doacao.quantidade),
    elemento('p', 'comanda-origem', doacao.doador ?? 'Doador sem cadastro')
  );

  // Conta de ONG ainda não aprovada vê a doação, mas não ganha o botão: a tela
  // não oferece o que a regra recusa (RN-04, ADR 0006).
  if (usuarioAtual?.situacao === 'aprovada') {
    const botao = elemento('button', 'botao botao-cheio', 'Aceitar doação');
    botao.type = 'button';
    botao.addEventListener('click', () => aceitarDoacao(doacao, comanda, botao));

    const rodape = elemento('div', 'comanda-rodape');
    rodape.append(botao);
    comanda.append(rodape);
  }

  comanda.append(carimbo);
  return comanda;
}

async function carregarDoacoes() {
  const { ok, status, dados } = await chamarApi('/api/doacoes');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $('lista').replaceChildren(...(dados.length ? dados.map(comandaDaDoacao) : [listaVazia()]));
  atualizarContagem();
}

async function aceitarDoacao(doacao, comanda, botao) {
  botao.disabled = true;
  botao.textContent = 'Aceitando…';
  const { ok, status, dados } = await chamarApi(`/api/doacoes/${doacao.id}/aceitar`, { metodo: 'POST' });
  if (status === 401) return sessaoEncerrada();
  if (!ok) {
    avisar(dados.erro, 'erro');
    return carregarDoacoes();
  }
  botao.textContent = 'Aceita por você';
  comanda.classList.add('aceita');
  atualizarContagem();
  // A doação aceita passa a ser da lista de baixo, onde a ONG confirma a
  // retirada. Sem recarregar, o botão de retirada só aparecia depois de
  // recarregar a página — o teste da tela achou isso (ADR 0020).
  carregarRecentes();
  avisar(`você aceitou ${doacao.tipo} (${doacao.quantidade}). Ela saiu da lista das outras ONGs`);
  setTimeout(() => {
    comanda.remove();
    if (!$('lista').querySelector('.comanda')) $('lista').replaceChildren(listaVazia());
  }, reduzirAnimacoes.matches ? 0 : 900);
}

// Atualizar traz as duas listas da tela da ONG: o que está disponível e o que
// ela aceitou, porque o aceite de uma muda a outra.
$('atualizar').addEventListener('click', () => {
  carregarDoacoes();
  carregarRecentes();
});

function atualizarContagemDePedidos() {
  const total = $('pedidos').querySelectorAll('.comanda:not(.avaliada)').length;
  $('contagem-pedidos').textContent = total === 0
    ? ''
    : `${total} ${total === 1 ? 'ONG esperando' : 'ONGs esperando'} sua aprovação.`;
}

function semPedidos() {
  return cartaoVazio(
    'Nenhum pedido esperando.',
    'Quando uma ONG da sua cidade criar conta, o pedido aparece aqui.'
  );
}

function cartaoDoPedido(pedido, ordem) {
  const cartao = elemento('li', 'comanda');
  cartao.style.setProperty('--ordem', ordem);

  const quando = elemento('p', 'comanda-prazo', `Pedido de ${diaLegivel(pedido.criado_em)}`);
  quando.append(elemento('span', 'comanda-numero', `nº ${pedido.id}`));

  const aprovar = elemento('button', 'botao botao-cheio', 'Aprovar');
  aprovar.type = 'button';
  const recusar = elemento('button', 'botao botao-contorno', 'Recusar');
  recusar.type = 'button';

  const rodape = elemento('div', 'comanda-rodape duas-acoes');
  rodape.append(aprovar, recusar);
  for (const [acao, botao] of [['aprovar', aprovar], ['recusar', recusar]]) {
    botao.addEventListener('click', () => avaliarPedido(pedido, acao, cartao, [aprovar, recusar]));
  }

  cartao.append(
    quando,
    elemento('h2', 'comanda-tipo', pedido.nome),
    elemento('p', 'comanda-quantidade', pedido.email),
    elemento('p', 'comanda-origem', `${pedido.cidade}/${pedido.estado}`),
    rodape
  );
  return cartao;
}

async function carregarPedidos() {
  const { ok, status, dados } = await chamarApi('/api/ongs/pendentes');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $('pedidos').replaceChildren(...(dados.length ? dados.map(cartaoDoPedido) : [semPedidos()]));
  atualizarContagemDePedidos();
}

async function avaliarPedido(pedido, acao, cartao, botoes) {
  for (const botao of botoes) botao.disabled = true;
  const { ok, status, dados } = await chamarApi(`/api/ongs/${pedido.id}/${acao}`, { metodo: 'POST' });
  if (status === 401) return sessaoEncerrada();
  if (!ok) {
    avisar(dados.erro, 'erro');
    return carregarPedidos();
  }
  cartao.classList.add('avaliada');
  atualizarContagemDePedidos();
  avisar(acao === 'aprovar'
    ? `${pedido.nome} já pode aceitar doações`
    : `${pedido.nome} continua sem poder aceitar doações`);
  setTimeout(() => {
    cartao.remove();
    if (!$('pedidos').querySelector('.comanda')) $('pedidos').replaceChildren(semPedidos());
  }, reduzirAnimacoes.matches ? 0 : 900);
}

$('atualizar-pedidos').addEventListener('click', carregarPedidos);

function atualizarContagemDeMudancas() {
  const total = $('mudancas').querySelectorAll('.comanda:not(.avaliada)').length;
  $('contagem-mudancas').textContent = total === 0
    ? ''
    : `${total} ${total === 1 ? 'conta mudou' : 'contas mudaram'} de cidade depois de aprovada.`;
}

function semMudancas() {
  return cartaoVazio(
    'Nenhuma conta mudou de cidade depois de aprovada.',
    'Se uma ONG aprovada corrigir o estado ou a cidade, ela aparece aqui para você revisar.'
  );
}

// O alerta da RN-08: a coordenação aprovou uma conta que dizia ser de uma
// cidade, e ela passou a dizer outra (ADR 0012). As duas saídas são "está tudo
// bem", que registra a revisão sem regravar a aprovação (ADR 0018), e recusar a
// conta. O cartão é o da fila de pedidos, com o de-onde-para-onde no lugar da
// cidade única.
function cartaoDaMudanca(conta, ordem) {
  const cartao = elemento('li', 'comanda');
  cartao.style.setProperty('--ordem', ordem);

  const quando = elemento('p', 'comanda-prazo', `Mudou em ${diaLegivel(conta.mudada_em)}`);
  quando.append(elemento('span', 'comanda-numero', `nº ${conta.id}`));

  const revisar = elemento('button', 'botao botao-cheio', 'Está tudo bem');
  revisar.type = 'button';
  const recusar = elemento('button', 'botao botao-contorno', 'Recusar');
  recusar.type = 'button';

  const rodape = elemento('div', 'comanda-rodape duas-acoes');
  rodape.append(revisar, recusar);
  for (const [acao, botao] of [['revisar-mudanca', revisar], ['recusar', recusar]]) {
    botao.addEventListener('click', () => decidirSobreMudanca(conta, acao, cartao, [revisar, recusar]));
  }

  cartao.append(
    quando,
    elemento('h2', 'comanda-tipo', conta.nome),
    elemento('p', 'comanda-quantidade', conta.email),
    elemento(
      'p',
      'comanda-origem',
      `${conta.cidade_anterior}/${conta.estado_anterior} → ${conta.cidade}/${conta.estado}`
        + (conta.mudancas > 1 ? ` · ${conta.mudancas} mudanças` : '')
        + (conta.ida_e_volta ? ' · foi e voltou no caminho' : '')
    ),
    rodape
  );
  return cartao;
}

async function carregarMudancas() {
  const { ok, status, dados } = await chamarApi('/api/ongs/mudancas-de-cidade');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $('mudancas').replaceChildren(...(dados.length ? dados.map(cartaoDaMudanca) : [semMudancas()]));
  atualizarContagemDeMudancas();
}

async function decidirSobreMudanca(conta, acao, cartao, botoes) {
  for (const botao of botoes) botao.disabled = true;
  const { ok, status, dados } = await chamarApi(`/api/ongs/${conta.id}/${acao}`, { metodo: 'POST' });
  if (status === 401) return sessaoEncerrada();
  if (!ok) {
    avisar(dados.erro, 'erro');
    return carregarMudancas();
  }
  cartao.classList.add('avaliada');
  atualizarContagemDeMudancas();
  avisar(acao === 'revisar-mudanca'
    ? `${conta.nome} continua aprovada, agora em ${conta.cidade}. A revisão ficou registrada`
    : `${conta.nome} volta a não aceitar doações`);
  // O mesmo cartão serve às duas listas da coordenação: depois da decisão,
  // as duas se recarregam.
  setTimeout(() => {
    cartao.remove();
    carregarMudancas();
    carregarIdasEVoltas();
  }, reduzirAnimacoes.matches ? 0 : 900);
}

$('atualizar-mudancas').addEventListener('click', carregarMudancas);

// A ida e volta (ADR 0018): a conta está onde foi aprovada, mas passou por
// outra cidade. As saídas são as mesmas da lista de cima.
function cartaoDaIdaEVolta(conta, ordem) {
  const cartao = cartaoDaMudanca(
    { ...conta, cidade_anterior: conta.cidade, estado_anterior: conta.estado, mudada_em: conta.voltou_em },
    ordem
  );
  cartao.querySelector('.comanda-prazo').firstChild.textContent = `Voltou em ${diaLegivel(conta.voltou_em)}`;
  cartao.querySelector('.comanda-origem').textContent =
    `${[conta.cidade, ...conta.passou_por, conta.cidade].join(' → ')} · saiu em ${diaLegivel(conta.saiu_em)}`;
  return cartao;
}

async function carregarIdasEVoltas() {
  const { ok, status, dados } = await chamarApi('/api/ongs/idas-e-voltas');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $('idas-e-voltas').replaceChildren(
    ...(dados.length
      ? dados.map(cartaoDaIdaEVolta)
      : [cartaoVazio('Nenhuma ida e volta.', 'Se uma ONG aprovada sair da cidade e voltar em até 30 dias, ela aparece aqui.')])
  );
}

$('atualizar-idas-e-voltas').addEventListener('click', carregarIdasEVoltas);

const HISTORICO = {
  doador: {
    lista: 'lista-minhas',
    vazio: ['Você ainda não publicou nada.', 'O que você publicar aparece aqui, com o que aconteceu com cada doação.']
  },
  ong: {
    lista: 'lista-aceitas',
    vazio: ['Você ainda não aceitou nenhuma doação.', 'O que você aceitar aparece aqui, para confirmar a retirada depois.']
  }
};

// O aceite sem retirada confirmada volta para a lista 4 horas depois (ADR 0016).
// A regra é do servidor; a tela só mostra o horário, para a ONG não ser pega de
// surpresa. O horário é o de São Paulo, o mesmo fuso do prazo de retirada.
const PRAZO_PARA_RETIRAR = 4 * 60 * 60 * 1000;

function horaNaRede(momento) {
  return new Date(momento).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo'
  });
}

function estadoDaDoacao(doacao) {
  if (doacao.status === 'disponivel') return 'Esperando uma ONG';
  const quem = usuarioAtual.papel === 'doador' ? doacao.ong : 'você';
  if (doacao.status === 'retirada') return `Retirada por ${quem}`;
  if (usuarioAtual.papel === 'ong' && doacao.aceita_em) {
    const limite = horaNaRede(Date.parse(doacao.aceita_em) + PRAZO_PARA_RETIRAR);
    return `Aceita por você · confirme a retirada até ${limite}, ou ela volta para a lista`;
  }
  return `Aceita por ${quem}`;
}

function cartaoDoHistorico(doacao, ordem) {
  // Sem a classe "aceita": ela é a animação de sair da lista, e aqui o cartão
  // de uma doação aceita precisa ficar na tela.
  const cartao = elemento('li', 'comanda comanda-historico');
  cartao.style.setProperty('--ordem', ordem);
  cartao.dataset.estado = doacao.status;

  const prazo = elemento('p', 'comanda-prazo', `Retirar até ${prazoLegivel(doacao.validade)}`);
  prazo.append(elemento('span', 'comanda-numero', `nº ${doacao.id}`));

  cartao.append(
    prazo,
    elemento('h2', 'comanda-tipo', doacao.tipo),
    elemento('p', 'comanda-quantidade', doacao.quantidade),
    elemento('p', 'comanda-estado', estadoDaDoacao(doacao))
  );

  if (usuarioAtual.papel === 'ong' && doacao.status === 'aceita') {
    const retirar = elemento('button', 'botao botao-cheio', 'Confirmar retirada');
    retirar.type = 'button';
    const cancelar = elemento('button', 'botao botao-contorno', 'Cancelar aceite');
    cancelar.type = 'button';

    const rodape = elemento('div', 'comanda-rodape duas-acoes');
    rodape.append(retirar, cancelar);
    for (const [acao, botao] of [['retirar', retirar], ['cancelar', cancelar]]) {
      botao.addEventListener('click', () => mudarAceite(doacao, acao, [retirar, cancelar]));
    }
    cartao.append(rodape);
  }

  return cartao;
}

async function carregarRecentes() {
  const historico = HISTORICO[usuarioAtual?.papel];
  if (!historico) return;

  const { ok, status, dados } = await chamarApi('/api/doacoes/recentes');
  if (status === 401) return sessaoEncerrada();
  if (!ok) return avisar(dados.erro, 'erro');
  $(historico.lista).replaceChildren(
    ...(dados.length ? dados.map(cartaoDoHistorico) : [cartaoVazio(...historico.vazio)])
  );
}

async function mudarAceite(doacao, acao, botoes) {
  for (const botao of botoes) botao.disabled = true;
  const { ok, status, dados } = await chamarApi(`/api/doacoes/${doacao.id}/${acao}`, { metodo: 'POST' });
  if (status === 401) return sessaoEncerrada();

  if (!ok) avisar(dados.erro, 'erro');
  else if (acao === 'retirar') avisar(`retirada de ${doacao.tipo} confirmada`);
  else avisar(`${doacao.tipo} voltou para a lista das ONGs da rede`);

  // O cancelamento devolve a doação para a lista de disponíveis, então as duas
  // listas da tela mudam juntas.
  await carregarDoacoes();
  await carregarRecentes();
}

$('atualizar-minhas').addEventListener('click', carregarRecentes);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  carregarContagemDeAvisos();
  if (!$('tela-ong').hidden) {
    carregarDoacoes();
    carregarRecentes();
  }
  if (!$('tela-coordenacao').hidden) {
    carregarPedidos();
    carregarMudancas();
    carregarIdasEVoltas();
  }
});

async function iniciar() {
  // A lista de localidades vem antes de qualquer tela: ela monta os dois boxes
  // do cadastro, e o cadastro acontece sem login.
  await carregarLocalidades();

  tokenDeRecuperacao = lerTokenDeRecuperacao();
  if (tokenDeRecuperacao) return mostrarRedefinicao();

  const { ok, dados } = await chamarApi('/api/eu');
  if (ok) entrouComo(dados);
  else mostrarEntrada();
}

iniciar();
