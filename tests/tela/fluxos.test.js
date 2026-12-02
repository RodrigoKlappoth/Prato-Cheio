import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach } from 'vitest';
import { criarApp } from '../../src/app.js';
import { banco } from '../../src/db.js';
import { cadastrarOng, cadastrarCoordenacao } from '../../src/usuarios.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from '../banco-em-memoria.js';
import { caixaDeSaida } from '../configurar.js';
import { SENHA, ESTADO, CIDADE } from '../apoio.js';
import { abrirAba } from './navegador.js';

// Os fluxos principais, feitos pela tela (ADR 0020): o teste preenche os
// campos e toca nos botões do public/index.html, e o public/tela.js conversa
// com o servidor de verdade. É o "a história funciona pela tela" da definição
// de pronto, que até aqui era conferido à mão.

let servidor;
let endereco;
const abas = [];

beforeAll(async () => {
  await criarBancoEmMemoria();
  servidor = criarApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => servidor.once('listening', resolve));
  endereco = `http://127.0.0.1:${servidor.address().port}`;
});

beforeEach(async () => {
  await limparBanco();
  caixaDeSaida.length = 0;
});

afterEach(async () => {
  while (abas.length) await abas.pop().fechar();
});

afterAll(async () => {
  await new Promise((resolve) => servidor.close(resolve));
  await fecharBancoEmMemoria();
});

async function aba(opcoes) {
  const nova = await abrirAba(endereco, opcoes);
  abas.push(nova);
  return nova;
}

async function doadorPelaTela() {
  const tela = await aba();
  expect(tela.visivel('form-entrar')).toBe(true);
  tela.clicar('ir-para-cadastro');
  tela.preencher('criar-nome', 'Padaria do Seu Paulo');
  tela.preencher('criar-estado', ESTADO);
  tela.preencher('criar-cidade', CIDADE);
  tela.preencher('criar-email', 'paulo@padaria.com');
  tela.preencher('criar-senha', SENHA);
  await tela.enviar('form-criar');
  await tela.esperar(() => tela.visivel('tela-doador'), { oQue: 'a tela do doador' });
  return tela;
}

async function publicarPelaTela(tela, tipo = 'Sopa') {
  tela.preencher('tipo', tipo);
  tela.preencher('quantidade', '10 porções');
  tela.clicar(tela.document.querySelector('[data-dias="1"]'));
  await tela.enviar('form-doacao');
  await tela.esperar(() => tela.visivel('confirmacao'), { oQue: 'a confirmação da publicação' });
}

async function ongPelaTela({ email = 'contato@bancodealimentos.org', nome = 'Banco de Alimentos' } = {}) {
  await cadastrarOng({ nome, email, senha: SENHA, estado: ESTADO, cidade: CIDADE });
  const tela = await aba();
  await tela.entrar(email, SENHA);
  await tela.esperar(() => tela.visivel('tela-ong'), { oQue: 'a tela da ONG' });
  return tela;
}

function comandas(tela, lista) {
  return [...tela.$(lista).querySelectorAll('.comanda')];
}

describe('a tela, do cadastro à retirada (ADR 0020)', () => {
  it('o doador cria a conta e publica, e a doação aparece nas recentes dele', async () => {
    const doador = await doadorPelaTela();

    await publicarPelaTela(doador);

    expect(doador.$('confirmacao-resumo').textContent).toMatch(/Sopa · 10 porções · retirar até amanhã/);
    await doador.esperar(() => comandas(doador, 'lista-minhas').length === 1, { oQue: 'a doação nas recentes' });
    expect(comandas(doador, 'lista-minhas')[0].textContent).toContain('Esperando uma ONG');
  });

  it('publicar sem os campos mostra o erro na tela, e nada é gravado', async () => {
    const doador = await doadorPelaTela();

    await doador.enviar('form-doacao');

    expect(doador.erroDe('form-doacao')).toMatch(/Campos obrigatórios não preenchidos: tipo, quantidade, validade\./);
    expect(await banco().doacao.count()).toBe(0);
  });

  it('a ONG vê a doação, aceita, e confirma a retirada', async () => {
    const doador = await doadorPelaTela();
    await publicarPelaTela(doador);
    const ong = await ongPelaTela();

    await ong.esperar(() => comandas(ong, 'lista').length === 1, { oQue: 'a doação na lista da ONG' });
    ong.clicar(ong.botaoComTexto('Aceitar doação', 'lista'));
    await ong.esperar(() => ong.$('aviso').textContent.includes('Você aceitou Sopa'), { oQue: 'o aviso do aceite' });
    await ong.esperar(() => comandas(ong, 'lista').length === 0);

    // Sem tocar em Atualizar: o aceite já traz a doação para a lista de baixo.
    // Até o teste existir, isso só acontecia recarregando a página.
    await ong.esperar(() => ong.botaoComTexto('Confirmar retirada', 'lista-aceitas'), { oQue: 'o botão de retirada' });
    // O horário-limite das 4 horas aparece no cartão (ADR 0016).
    expect(ong.$('lista-aceitas').textContent).toMatch(/confirme a retirada até \d\d:\d\d/);

    ong.clicar(ong.botaoComTexto('Confirmar retirada', 'lista-aceitas'));
    await ong.esperar(() => ong.$('lista-aceitas').textContent.includes('Retirada por você'), { oQue: 'a retirada confirmada' });
    expect((await banco().doacao.findFirst()).status).toBe('retirada');
  });

  it('a ONG cancela o aceite, e a doação volta para a lista', async () => {
    const doador = await doadorPelaTela();
    await publicarPelaTela(doador);
    const ong = await ongPelaTela();
    await ong.esperar(() => ong.botaoComTexto('Aceitar doação', 'lista'));
    ong.clicar(ong.botaoComTexto('Aceitar doação', 'lista'));
    await ong.esperar(() => comandas(ong, 'lista').length === 0);
    ong.clicar('atualizar');
    await ong.esperar(() => ong.botaoComTexto('Cancelar aceite', 'lista-aceitas'));

    ong.clicar(ong.botaoComTexto('Cancelar aceite', 'lista-aceitas'));

    await ong.esperar(() => ong.botaoComTexto('Aceitar doação', 'lista'), { oQue: 'a doação de volta na lista' });
    expect((await banco().doacao.findFirst()).status).toBe('disponivel');
  });

  it('a coordenação aprova a ONG que se cadastrou pela tela', async () => {
    const ong = await aba();
    ong.clicar('ir-para-cadastro');
    ong.escolher('input[name="papel"][value="ong"]');
    expect(ong.$('rotulo-nome').textContent).toBe('Nome da ONG');
    ong.preencher('criar-nome', 'Cozinha da Vila');
    ong.preencher('criar-cidade', CIDADE);
    ong.preencher('criar-email', 'contato@cozinhadavila.org');
    ong.preencher('criar-senha', SENHA);
    await ong.enviar('form-criar');
    await ong.esperar(() => ong.visivel('tela-ong'));
    expect(ong.$('situacao-da-conta').textContent).toMatch(/aguarda a aprovação/);

    await cadastrarCoordenacao({ nome: 'Marta', email: 'marta@pratocheio.org', senha: SENHA, estado: ESTADO, cidade: CIDADE });
    const marta = await aba();
    await marta.entrar('marta@pratocheio.org', SENHA);
    await marta.esperar(() => marta.botaoComTexto('Aprovar', 'pedidos'), { oQue: 'o pedido da ONG' });
    expect(marta.$('pedidos').textContent).toContain('Cozinha da Vila');

    marta.clicar(marta.botaoComTexto('Aprovar', 'pedidos'));

    await marta.esperar(() => marta.$('aviso').textContent.includes('Cozinha da Vila já pode aceitar doações'));
    const conta = await banco().usuario.findUnique({ where: { email: 'contato@cozinhadavila.org' } });
    expect(conta.situacao).toBe('aprovada');
  });

  it('a pessoa troca a senha em Minha conta, e a nova passa a entrar', async () => {
    const doador = await doadorPelaTela();
    doador.clicar('ir-para-minha-conta');
    expect(doador.visivel('form-acesso')).toBe(true);
    expect(doador.$('acesso-email').value).toBe('paulo@padaria.com');

    doador.preencher('acesso-senha-nova', 'senha-nova-boa');
    doador.preencher('acesso-senha-atual', 'senha-errada');
    await doador.enviar('form-acesso');
    expect(doador.erroDe('form-acesso')).toMatch(/A senha atual não confere\./);
    // 403, e não 401: errar a senha atual não encerra a sessão.
    expect(doador.visivel('tela-minha-conta')).toBe(true);

    doador.preencher('acesso-senha-nova', 'senha-nova-boa');
    doador.preencher('acesso-senha-atual', SENHA);
    await doador.enviar('form-acesso');
    expect(doador.erroDe('form-acesso')).toBe('');
    expect(doador.$('aviso').textContent).toMatch(/Senha trocada/);

    const outraAba = await aba();
    await outraAba.entrar('paulo@padaria.com', 'senha-nova-boa');
    await outraAba.esperar(() => outraAba.visivel('tela-doador'));
  });

  it('quem esqueceu a senha pede o link, abre o link e cria outra', async () => {
    await doadorPelaTela();
    const tela = await aba();
    tela.preencher('entrar-email', 'paulo@padaria.com');
    tela.clicar('ir-para-esqueci');
    expect(tela.$('esqueci-email').value).toBe('paulo@padaria.com');

    await tela.enviar('form-esqueci');
    expect(tela.$('esqueci-enviado').textContent).toMatch(/Se este e-mail tiver conta/);

    const link = /(#redefinir=[0-9a-f]+)/.exec(caixaDeSaida.at(-1).texto)[1];
    const peloLink = await aba({ fragmento: link });
    expect(peloLink.visivel('form-redefinir')).toBe(true);
    // O token sai da barra de endereço assim que a tela o lê (ADR 0014).
    expect(peloLink.window.location.hash).toBe('');

    peloLink.preencher('redefinir-senha', 'senha-nova-boa');
    await peloLink.enviar('form-redefinir');
    expect(peloLink.erroDe('form-redefinir')).toBe('');
    expect(peloLink.visivel('form-entrar')).toBe(true);

    await peloLink.entrar('paulo@padaria.com', 'senha-nova-boa');
    await peloLink.esperar(() => peloLink.visivel('tela-doador'));
  });

  it('a ONG vê o contador de avisos quando surge doação na cidade, e abrir a caixa zera', async () => {
    const ong = await ongPelaTela();
    expect(ong.visivel('ir-para-avisos')).toBe(true);
    expect(ong.$('avisos-contador').hidden).toBe(true);
    const doador = await doadorPelaTela();
    expect(doador.visivel('ir-para-avisos')).toBe(false);
    await publicarPelaTela(doador);

    ong.document.dispatchEvent(new ong.window.Event('visibilitychange'));
    await ong.esperar(() => !ong.$('avisos-contador').hidden, { oQue: 'o contador de avisos' });
    expect(ong.$('avisos-contador').textContent).toBe('1');

    ong.clicar('ir-para-avisos');
    await ong.esperar(() => ong.$('lista-avisos').textContent.includes('Doação nova em Joinville: Sopa'));
    await ong.esperar(() => ong.$('avisos-contador').hidden, { oQue: 'o contador zerar' });
  });

  it('a senha errada mostra o erro e a pessoa continua na entrada', async () => {
    await doadorPelaTela();
    const tela = await aba();

    tela.preencher('entrar-email', 'paulo@padaria.com');
    tela.preencher('entrar-senha', 'senha-errada');
    await tela.enviar('form-entrar');

    expect(tela.erroDe('form-entrar')).toBe('E-mail ou senha incorretos.');
    expect(tela.visivel('tela-entrar')).toBe(true);
  });
});
