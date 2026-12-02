import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { entrar } from '../src/usuarios.js';
import { MAXIMO_DE_FALHAS, JANELA, BLOQUEIO } from '../src/tentativas.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { caixaDeSaida } from './configurar.js';
import { SENHA, entrarComoDoador } from './apoio.js';

const app = criarApp();

const EMAIL = 'paulo@padaria.com';
const IP = '200.100.50.1';
const AGORA = new Date('2026-12-02T15:00:00Z');

beforeAll(criarBancoEmMemoria);

beforeEach(async () => {
  await limparBanco();
  caixaDeSaida.length = 0;
});

afterAll(fecharBancoEmMemoria);

function login(senha, email = EMAIL) {
  return request(app).post('/api/login').send({ email, senha });
}

async function errarVezes(vezes, email = EMAIL) {
  for (let i = 0; i < vezes; i += 1) {
    expect((await login('senha-errada', email)).status).toBe(401);
  }
}

function minutosDepois(minutos) {
  return new Date(AGORA.getTime() + minutos * 60_000);
}

// Pela regra direto, com o "agora" e o IP fixos (ADR 0007): é o que deixa o
// teste andar no relógio sem esperar 15 minutos de verdade.
function tentar(senha, { email = EMAIL, ip = IP, agora = AGORA } = {}) {
  return entrar({ email, senha }, { ip, agora });
}

async function errarPelaRegra(vezes, opcoes) {
  for (let i = 0; i < vezes; i += 1) {
    await expect(tentar('senha-errada', opcoes)).rejects.toMatchObject({ status: 401 });
  }
}

describe('H-14 — limite de tentativas de login (ADR 0015)', () => {
  it('CA-14.1 — depois de 5 senhas erradas, a sexta tentativa é bloqueada, mesmo com a senha certa', async () => {
    await entrarComoDoador(app);

    await errarVezes(MAXIMO_DE_FALHAS);
    const res = await login(SENHA);

    expect(res.status).toBe(429);
    expect(res.body.erro).toMatch(/muitas tentativas/);
  });

  it('CA-14.2 — o bloqueio responde igual para e-mail com e sem conta', async () => {
    await entrarComoDoador(app);

    await errarVezes(MAXIMO_DE_FALHAS);
    await errarVezes(MAXIMO_DE_FALHAS, 'ninguem@lugar-nenhum.com');
    const comConta = await login(SENHA);
    const semConta = await login(SENHA, 'ninguem@lugar-nenhum.com');

    expect(semConta.status).toBe(comConta.status);
    expect(semConta.body).toEqual(comConta.body);
  });

  it('CA-14.3 — entrar com a senha certa zera a contagem', async () => {
    await entrarComoDoador(app);

    await errarVezes(MAXIMO_DE_FALHAS - 1);
    expect((await login(SENHA)).status).toBe(200);
    await errarVezes(MAXIMO_DE_FALHAS - 1);

    expect((await login(SENHA)).status).toBe(200);
  });

  it('CA-14.4 — a chave é e-mail e IP: outro IP e outro e-mail continuam entrando', async () => {
    await entrarComoDoador(app);
    await entrarComoDoador(app, { email: 'mercado@blumenau.com' });

    await errarPelaRegra(MAXIMO_DE_FALHAS);

    await expect(tentar(SENHA)).rejects.toMatchObject({ status: 429 });
    await expect(tentar(SENHA, { ip: '177.1.2.3' })).resolves.toHaveProperty('token');
    await expect(tentar(SENHA, { email: 'mercado@blumenau.com' })).resolves.toHaveProperty('token');
  });

  it('CA-14.5 — o bloqueio dura 15 minutos', async () => {
    await entrarComoDoador(app);
    await errarPelaRegra(MAXIMO_DE_FALHAS);

    const antesDoFim = minutosDepois(BLOQUEIO / 60_000 - 1);
    const depoisDoFim = minutosDepois(BLOQUEIO / 60_000 + 1);

    await expect(tentar(SENHA, { agora: antesDoFim })).rejects.toMatchObject({ status: 429 });
    await expect(tentar(SENHA, { agora: depoisDoFim })).resolves.toHaveProperty('token');
  });

  it('CA-14.5 — erros espalhados em mais de 15 minutos não somam', async () => {
    await entrarComoDoador(app);

    await errarPelaRegra(MAXIMO_DE_FALHAS - 1);
    await errarPelaRegra(MAXIMO_DE_FALHAS - 1, { agora: minutosDepois(JANELA / 60_000 + 1) });

    await expect(tentar(SENHA, { agora: minutosDepois(JANELA / 60_000 + 2) })).resolves.toHaveProperty('token');
  });

  it('CA-14.6 — a senha atual da troca de acesso também tem limite', async () => {
    const doador = await entrarComoDoador(app);

    for (let i = 0; i < MAXIMO_DE_FALHAS; i += 1) {
      const res = await doador.patch('/api/eu/acesso').send({ senha_nova: 'outra-senha', senha_atual: 'errada-errada' });
      expect(res.status).toBe(403);
    }
    const res = await doador.patch('/api/eu/acesso').send({ senha_nova: 'outra-senha', senha_atual: SENHA });

    expect(res.status).toBe(429);
  });

  it('CA-14.7 — o "esqueci minha senha" conta cada pedido, e o sexto é recusado', async () => {
    await entrarComoDoador(app);

    for (let i = 0; i < MAXIMO_DE_FALHAS - 1; i += 1) {
      expect((await request(app).post('/api/senha/esqueci').send({ email: EMAIL })).status).toBe(200);
    }
    const quinto = await request(app).post('/api/senha/esqueci').send({ email: EMAIL });
    const sexto = await request(app).post('/api/senha/esqueci').send({ email: EMAIL });

    expect(quinto.status).toBe(200);
    expect(sexto.status).toBe(429);
    expect(caixaDeSaida).toHaveLength(MAXIMO_DE_FALHAS);
  });

  it('CA-14.8 — criar a senha nova pelo link do e-mail tira o bloqueio do login', async () => {
    await entrarComoDoador(app);
    await errarVezes(MAXIMO_DE_FALHAS);
    expect((await login(SENHA)).status).toBe(429);

    await request(app).post('/api/senha/esqueci').send({ email: EMAIL });
    const token = /#redefinir=([0-9a-f]+)/.exec(caixaDeSaida.at(-1).texto)[1];
    await request(app).post('/api/senha/redefinir').send({ token, senha_nova: 'senha-nova-boa' });

    expect((await login('senha-nova-boa')).status).toBe(200);
  });
});
