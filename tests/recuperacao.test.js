import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { banco } from '../src/db.js';
import { pedirRecuperacao, redefinirSenha, VALIDADE_DA_RECUPERACAO } from '../src/usuarios.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { caixaDeSaida } from './configurar.js';
import { SENHA, entrarComoDoador } from './apoio.js';

const app = criarApp();

const EMAIL = 'paulo@padaria.com';
const SENHA_NOVA = 'senha-nova-boa';

beforeAll(criarBancoEmMemoria);

beforeEach(async () => {
  await limparBanco();
  caixaDeSaida.length = 0;
});

afterAll(fecharBancoEmMemoria);

function esqueci(email) {
  return request(app).post('/api/senha/esqueci').send({ email });
}

function redefinir(token, senhaNova = SENHA_NOVA) {
  return request(app).post('/api/senha/redefinir').send({ token, senha_nova: senhaNova });
}

function login(email, senha) {
  return request(app).post('/api/login').send({ email, senha });
}

// O token só existe no e-mail: o teste o tira de lá, como a pessoa faria.
function tokenDoUltimoEmail() {
  const ultimo = caixaDeSaida.at(-1);
  return /#redefinir=([0-9a-f]+)/.exec(ultimo.texto)[1];
}

describe('H-13 — quem esqueceu a senha cria outra pelo e-mail (ADR 0014)', () => {
  it('CA-13.1 — manda o link para o e-mail da conta, e o link troca a senha', async () => {
    await entrarComoDoador(app);

    const pedido = await esqueci(' PAULO@padaria.com ');

    expect(pedido.status).toBe(200);
    expect(caixaDeSaida).toHaveLength(1);
    expect(caixaDeSaida[0].para).toBe(EMAIL);
    expect(caixaDeSaida[0].texto).toMatch(/30 minutos/);

    const res = await redefinir(tokenDoUltimoEmail());

    expect(res.status).toBe(200);
    expect((await login(EMAIL, SENHA_NOVA)).status).toBe(200);
    expect((await login(EMAIL, SENHA)).status).toBe(401);
  });

  it('CA-13.2 — responde igual para e-mail com e sem conta, e só manda e-mail para quem tem', async () => {
    await entrarComoDoador(app);

    const comConta = await esqueci(EMAIL);
    const semConta = await esqueci('ninguem@lugar-nenhum.com');

    expect(semConta.status).toBe(comConta.status);
    expect(semConta.body).toEqual(comConta.body);
    expect(caixaDeSaida.map((email) => email.para)).toEqual([EMAIL]);
  });

  it('CA-13.3 — o banco guarda só o resumo do token, e nunca o token do link', async () => {
    await entrarComoDoador(app);
    await esqueci(EMAIL);

    const token = tokenDoUltimoEmail();
    const [guardado] = await banco().recuperacaoDeSenha.findMany();

    expect(guardado.token_hash).not.toBe(token);
    expect(JSON.stringify(guardado)).not.toContain(token);
  });

  it('CA-13.4 — o link vale uma vez só', async () => {
    await entrarComoDoador(app);
    await esqueci(EMAIL);
    const token = tokenDoUltimoEmail();

    expect((await redefinir(token)).status).toBe(200);
    const deNovo = await redefinir(token, 'mais-uma-senha');

    expect(deNovo.status).toBe(400);
    expect(deNovo.body.erro).toMatch(/não vale mais/);
    expect((await login(EMAIL, SENHA_NOVA)).status).toBe(200);
  });

  it('CA-13.5 — o link expira em 30 minutos', async () => {
    const doador = await entrarComoDoador(app);
    const { id } = (await doador.get('/api/eu')).body;
    const pedidoEm = new Date('2026-12-02T15:00:00Z');
    await pedirRecuperacao({ email: EMAIL }, pedidoEm);
    const token = tokenDoUltimoEmail();

    const umMinutoDepoisDoPrazo = new Date(pedidoEm.getTime() + VALIDADE_DA_RECUPERACAO + 60_000);
    await expect(redefinirSenha({ token, senha_nova: SENHA_NOVA }, umMinutoDepoisDoPrazo)).rejects.toThrow(/não vale mais/);

    const conta = await banco().usuario.findUnique({ where: { id } });
    expect((await login(EMAIL, SENHA)).status).toBe(200);
    expect(conta).not.toBeNull();
  });

  it('CA-13.5 — dentro dos 30 minutos o link ainda vale', async () => {
    await entrarComoDoador(app);
    const pedidoEm = new Date('2026-12-02T15:00:00Z');
    await pedirRecuperacao({ email: EMAIL }, pedidoEm);

    const quaseNoPrazo = new Date(pedidoEm.getTime() + VALIDADE_DA_RECUPERACAO - 60_000);
    await expect(redefinirSenha({ token: tokenDoUltimoEmail(), senha_nova: SENHA_NOVA }, quaseNoPrazo)).resolves.toEqual({ ok: true });
  });

  it('CA-13.6 — o pedido novo derruba o link anterior', async () => {
    await entrarComoDoador(app);
    await esqueci(EMAIL);
    const primeiro = tokenDoUltimoEmail();
    await esqueci(EMAIL);
    const segundo = tokenDoUltimoEmail();

    expect((await redefinir(primeiro)).status).toBe(400);
    expect((await redefinir(segundo)).status).toBe(200);
  });

  it('CA-13.7 — trocar a senha pelo link derruba todas as sessões abertas', async () => {
    const doador = await entrarComoDoador(app);
    await esqueci(EMAIL);

    await redefinir(tokenDoUltimoEmail());

    expect((await doador.get('/api/eu')).status).toBe(401);
  });

  it('CA-13.8 — recusa token inventado, senha nova curta e pedido sem os campos', async () => {
    await entrarComoDoador(app);
    await esqueci(EMAIL);

    const inventado = await redefinir('a'.repeat(64));
    const curta = await redefinir(tokenDoUltimoEmail(), '1234567');
    const vazio = await request(app).post('/api/senha/redefinir').send({});
    const semEmail = await esqueci('');

    expect(inventado.status).toBe(400);
    expect(curta.status).toBe(400);
    expect(curta.body.erro).toMatch(/pelo menos 8 caracteres/);
    expect(vazio.status).toBe(400);
    expect(vazio.body.erro).toMatch(/token, senha_nova/);
    expect(semEmail.status).toBe(400);
    // A senha curta foi recusada antes de gastar o link: ele ainda vale.
    expect((await redefinir(tokenDoUltimoEmail())).status).toBe(200);
  });
});
