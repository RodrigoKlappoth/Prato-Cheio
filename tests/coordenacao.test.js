import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { caixaDeSaida } from './configurar.js';
import {
  ESTADO,
  CIDADE,
  OUTRA_CIDADE,
  entrarComoDoador,
  entrarComoOng,
  entrarComoCoordenacao,
  cadastrarOngPelaTela
} from './apoio.js';

const app = criarApp();

beforeAll(criarBancoEmMemoria);

beforeEach(async () => {
  await limparBanco();
  caixaDeSaida.length = 0;
});

afterAll(fecharBancoEmMemoria);

function mudarPara(agente, cidade) {
  return agente.patch('/api/eu').send({ estado: ESTADO, cidade });
}

async function avisosDe(agente) {
  const res = await agente.get('/api/avisos');
  expect(res.status).toBe(200);
  return res.body;
}

describe('H-17 — a coordenação é avisada quando uma ONG aprovada muda de cidade (ADR 0018)', () => {
  it('CA-17.1 — avisa todas as contas de coordenação, com quem mudou, de onde e para onde', async () => {
    const marta = await entrarComoCoordenacao(app);
    const outra = await entrarComoCoordenacao(app, { nome: 'Joana', email: 'joana@pratocheio.org', cidade: OUTRA_CIDADE });
    const ong = await entrarComoOng(app);

    expect((await mudarPara(ong, OUTRA_CIDADE)).status).toBe(200);

    for (const coordenacao of [marta, outra]) {
      const { nao_lidos, avisos } = await avisosDe(coordenacao);
      expect(nao_lidos).toBe(1);
      expect(avisos[0].tipo).toBe('mudanca_de_cidade');
      expect(avisos[0].texto).toContain('Banco de Alimentos');
      expect(avisos[0].texto).toContain('contato@bancodealimentos.org');
      expect(avisos[0].texto).toContain(`de ${CIDADE}/${ESTADO} para ${OUTRA_CIDADE}/${ESTADO}`);
    }
  });

  it('CA-17.2 — a coordenação que marcou e-mail recebe também por e-mail', async () => {
    const marta = await entrarComoCoordenacao(app);
    await marta.patch('/api/eu').send({ avisos_por_email: true });
    const ong = await entrarComoOng(app);

    await mudarPara(ong, OUTRA_CIDADE);

    expect(caixaDeSaida.map((email) => email.para)).toEqual(['marta@pratocheio.org']);
    expect(caixaDeSaida[0].assunto).toMatch(/Banco de Alimentos mudou de cidade/);
  });

  it('CA-17.3 — não avisa a mudança do doador, da ONG pendente, nem a correção só do nome', async () => {
    const marta = await entrarComoCoordenacao(app);
    const doador = await entrarComoDoador(app);
    const { ong: pendente } = await cadastrarOngPelaTela(app);
    const aprovada = await entrarComoOng(app);

    await mudarPara(doador, OUTRA_CIDADE);
    await mudarPara(pendente, OUTRA_CIDADE);
    await aprovada.patch('/api/eu').send({ nome: 'Banco de Alimentos de Joinville' });
    await aprovada.patch('/api/eu').send({ estado: ESTADO, cidade: CIDADE });

    expect(await avisosDe(marta)).toEqual({ nao_lidos: 0, avisos: [] });
  });

  it('CA-17.4 — a mudança recusada por doação em circulação não avisa ninguém', async () => {
    const marta = await entrarComoCoordenacao(app);
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);
    const doacao = await doador.post('/api/doacoes').send({ tipo: 'Sopa', quantidade: '10 porções', validade: '2099-01-01' });
    await ong.post(`/api/doacoes/${doacao.body.id}/aceitar`).send();

    expect((await mudarPara(ong, OUTRA_CIDADE)).status).toBe(400);

    expect((await avisosDe(marta)).nao_lidos).toBe(0);
  });

  it('CA-17.5 — a ONG não vê o aviso que foi para a coordenação', async () => {
    await entrarComoCoordenacao(app);
    const ong = await entrarComoOng(app);

    await mudarPara(ong, OUTRA_CIDADE);

    expect((await avisosDe(ong)).nao_lidos).toBe(0);
    expect((await request(app).get('/api/avisos')).status).toBe(401);
  });
});
