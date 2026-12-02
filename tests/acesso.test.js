import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { banco } from '../src/db.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { SENHA, entrarComoDoador } from './apoio.js';

const app = criarApp();

const EMAIL = 'paulo@padaria.com';
const SENHA_NOVA = 'outra-senha-boa';

beforeAll(criarBancoEmMemoria);

beforeEach(limparBanco);

afterAll(fecharBancoEmMemoria);

function trocar(agente, dados) {
  return agente.patch('/api/eu/acesso').send(dados);
}

function login(email, senha) {
  return request(app).post('/api/login').send({ email, senha });
}

describe('H-12 — a pessoa troca o e-mail e a senha da própria conta (ADR 0013)', () => {
  it('CA-12.1 — troca o e-mail com a senha atual, e a conta passa a entrar pelo novo', async () => {
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { email: '  Novo@Padaria.com ', senha_atual: SENHA });

    expect(res.status).toBe(200);
    expect(res.body.email).toBe('novo@padaria.com');
    expect(res.body).not.toHaveProperty('senha_hash');
    expect((await login('novo@padaria.com', SENHA)).status).toBe(200);
    expect((await login(EMAIL, SENHA)).status).toBe(401);
  });

  it('CA-12.2 — troca a senha: a nova entra, a antiga não, e a sessão de quem trocou continua', async () => {
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { senha_nova: SENHA_NOVA, senha_atual: SENHA });

    expect(res.status).toBe(200);
    expect((await login(EMAIL, SENHA_NOVA)).status).toBe(200);
    expect((await login(EMAIL, SENHA)).status).toBe(401);
    expect((await doador.get('/api/eu')).status).toBe(200);
  });

  it('CA-12.2 — trocar a senha derruba as outras sessões abertas da conta', async () => {
    const doador = await entrarComoDoador(app);
    const outroCelular = request.agent(app);
    expect((await outroCelular.post('/api/login').send({ email: EMAIL, senha: SENHA })).status).toBe(200);

    await trocar(doador, { senha_nova: SENHA_NOVA, senha_atual: SENHA });

    expect((await outroCelular.get('/api/eu')).status).toBe(401);
    expect((await doador.get('/api/eu')).status).toBe(200);
  });

  it('CA-12.3 — recusa a troca com a senha atual errada, e nada muda', async () => {
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { email: 'novo@padaria.com', senha_nova: SENHA_NOVA, senha_atual: 'errada-errada' });

    expect(res.status).toBe(403);
    expect(res.body.erro).toMatch(/senha atual não confere/);
    expect((await login(EMAIL, SENHA)).status).toBe(200);
    // 403, e não 401: a sessão de quem errou a senha continua aberta.
    expect((await doador.get('/api/eu')).status).toBe(200);
  });

  it('CA-12.3 — recusa a troca sem a senha atual', async () => {
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { email: 'novo@padaria.com' });

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/senha_atual/);
  });

  it('CA-12.4 — recusa o e-mail que já é de outra conta', async () => {
    await entrarComoDoador(app, { email: 'mercado@blumenau.com' });
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { email: 'MERCADO@blumenau.com', senha_atual: SENHA });

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/já tem cadastro/);
    expect((await login(EMAIL, SENHA)).status).toBe(200);
  });

  it('CA-12.4 — recusa e-mail inválido e senha nova curta, com a mesma regra do cadastro', async () => {
    const doador = await entrarComoDoador(app);

    const emailRuim = await trocar(doador, { email: 'sem-arroba', senha_atual: SENHA });
    const senhaCurta = await trocar(doador, { senha_nova: '1234567', senha_atual: SENHA });

    expect(emailRuim.status).toBe(400);
    expect(emailRuim.body.erro).toMatch(/e-mail inválido/);
    expect(senhaCurta.status).toBe(400);
    expect(senhaCurta.body.erro).toMatch(/pelo menos 8 caracteres/);
  });

  it('CA-12.4 — a senha nova curta barra também o e-mail que vinha no mesmo pedido', async () => {
    const doador = await entrarComoDoador(app);

    const res = await trocar(doador, { email: 'novo@padaria.com', senha_nova: 'curta', senha_atual: SENHA });

    expect(res.status).toBe(400);
    const conta = await banco().usuario.findUnique({ where: { email: EMAIL } });
    expect(conta).not.toBeNull();
  });

  it('CA-12.5 — recusa o pedido que não troca nada', async () => {
    const doador = await entrarComoDoador(app);

    const vazio = await trocar(doador, { senha_atual: SENHA });
    const mesmoEmail = await trocar(doador, { email: EMAIL, senha_atual: SENHA });

    expect(vazio.status).toBe(400);
    expect(vazio.body.erro).toMatch(/e-mail novo ou a senha nova/);
    expect(mesmoEmail.status).toBe(400);
  });

  it('CA-12.6 — recusa a troca sem login', async () => {
    const res = await trocar(request(app), { email: 'novo@padaria.com', senha_atual: SENHA });

    expect(res.status).toBe(401);
  });
});
