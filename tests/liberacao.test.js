import { describe, it, expect, beforeAll, beforeEach, afterAll, vi, afterEach } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { banco } from '../src/db.js';
import { liberarAceitesVencidos, PRAZO_PARA_RETIRAR } from '../src/liberacao.js';
import { listarDisponiveis } from '../src/doacoes.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { SOPA, ESTADO, OUTRA_CIDADE, diaNaRede, entrarComoDoador, entrarComoOng } from './apoio.js';

const app = criarApp();

const CASA_DE_APOIO = { nome: 'Casa de Apoio', email: 'contato@casadeapoio.org' };
const UM_MINUTO = 60_000;

let doador;
let ong;
let casaDeApoio;

beforeAll(criarBancoEmMemoria);

beforeEach(async () => {
  await limparBanco();
  doador = await entrarComoDoador(app);
  ong = await entrarComoOng(app);
  casaDeApoio = await entrarComoOng(app, CASA_DE_APOIO);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(fecharBancoEmMemoria);

async function publicarEAceitar(doacao = SOPA) {
  const publicada = await doador.post('/api/doacoes').send(doacao);
  expect(publicada.status).toBe(201);
  const aceita = await ong.post(`/api/doacoes/${publicada.body.id}/aceitar`).send();
  expect(aceita.status).toBe(200);
  return aceita.body;
}

// Faz o aceite ter acontecido há tanto tempo. É o único jeito de testar a
// varredura pelas rotas, que usam o relógio de verdade.
async function aceiteFoiHa(id, milissegundos) {
  await banco().doacao.update({ where: { id }, data: { aceita_em: new Date(Date.now() - milissegundos) } });
}

function idsDaLista(res) {
  return res.body.map((doacao) => doacao.id);
}

describe('H-15 — o aceite sem retirada em 4 horas volta para a lista (ADR 0016)', () => {
  it('CA-15.1 — passadas as 4 horas, a doação reaparece para as outras ONGs, sem tarefa nenhuma rodar', async () => {
    const aceita = await publicarEAceitar();
    expect(idsDaLista(await casaDeApoio.get('/api/doacoes'))).toEqual([]);

    await aceiteFoiHa(aceita.id, PRAZO_PARA_RETIRAR + UM_MINUTO);
    const lista = await casaDeApoio.get('/api/doacoes');

    expect(idsDaLista(lista)).toEqual([aceita.id]);
    expect((await casaDeApoio.post(`/api/doacoes/${aceita.id}/aceitar`).send()).status).toBe(200);
  });

  it('CA-15.2 — antes das 4 horas, o aceite continua valendo', async () => {
    const aceita = await publicarEAceitar();

    await aceiteFoiHa(aceita.id, PRAZO_PARA_RETIRAR - UM_MINUTO);

    expect(idsDaLista(await casaDeApoio.get('/api/doacoes'))).toEqual([]);
    expect((await ong.post(`/api/doacoes/${aceita.id}/retirar`).send()).status).toBe(200);
  });

  it('CA-15.3 — a doação volta sem rastro do aceite, e o histórico de eventos guarda quem tinha aceitado e quando', async () => {
    const aceita = await publicarEAceitar();
    const agora = new Date(Date.parse(aceita.aceita_em) + PRAZO_PARA_RETIRAR + UM_MINUTO);

    await liberarAceitesVencidos(agora);

    const doacao = await banco().doacao.findUnique({ where: { id: aceita.id } });
    expect(doacao).toMatchObject({ status: 'disponivel', ong: null, ong_id: null, aceita_em: null });
    const eventos = await banco().eventoDeDoacao.findMany({ where: { doacao_id: aceita.id } });
    expect(eventos).toHaveLength(1);
    expect(eventos[0]).toMatchObject({ tipo: 'aceite_liberado', ong_id: aceita.ong_id });
    expect(eventos[0].aceita_em.toISOString()).toBe(aceita.aceita_em);
    expect(eventos[0].ocorrido_em).toEqual(agora);
  });

  it('CA-15.4 — liberar duas vezes libera e registra uma vez só', async () => {
    const aceita = await publicarEAceitar();
    const agora = new Date(Date.now() + PRAZO_PARA_RETIRAR + UM_MINUTO);

    const [primeira, segunda] = await Promise.all([liberarAceitesVencidos(agora), liberarAceitesVencidos(agora)]);
    const terceira = await liberarAceitesVencidos(agora);

    expect(primeira.length + segunda.length).toBe(1);
    expect(terceira).toEqual([]);
    expect(await banco().eventoDeDoacao.count({ where: { doacao_id: aceita.id } })).toBe(1);
  });

  it('CA-15.5 — a retirada confirmada e o aceite cancelado não são liberados', async () => {
    const retirada = await publicarEAceitar();
    await ong.post(`/api/doacoes/${retirada.id}/retirar`).send();
    const cancelada = await publicarEAceitar();
    await ong.post(`/api/doacoes/${cancelada.id}/cancelar`).send();

    const liberadas = await liberarAceitesVencidos(new Date(Date.now() + PRAZO_PARA_RETIRAR + UM_MINUTO));

    expect(liberadas).toEqual([]);
    expect((await banco().doacao.findUnique({ where: { id: retirada.id } })).status).toBe('retirada');
    expect(await banco().eventoDeDoacao.count()).toBe(0);
  });

  it('CA-15.6 — a ONG que perdeu o prazo não confirma mais, e a mensagem diz por quê', async () => {
    const aceita = await publicarEAceitar();
    await aceiteFoiHa(aceita.id, PRAZO_PARA_RETIRAR + UM_MINUTO);

    const retirar = await ong.post(`/api/doacoes/${aceita.id}/retirar`).send();
    const cancelar = await ong.post(`/api/doacoes/${aceita.id}/cancelar`).send();

    expect(retirar.status).toBe(400);
    expect(retirar.body.erro).toMatch(/aceite desta doação venceu: passaram 4 horas/);
    expect(cancelar.status).toBe(400);
    // Para outra ONG, que nunca aceitou, a mensagem continua a de sempre.
    expect((await casaDeApoio.post(`/api/doacoes/${aceita.id}/retirar`).send()).body.erro).toMatch(/não está aceita por ninguém/);
  });

  it('CA-15.7 — liberada depois de o prazo vencer, a doação não volta para a lista (RN-03, dia de São Paulo)', async () => {
    const aceita = await publicarEAceitar({ ...SOPA, validade: diaNaRede(0) });
    const amanhaAoMeioDia = new Date(`${diaNaRede(1)}T15:00:00Z`);
    const ongDeJoinville = await banco().usuario.findUnique({ where: { email: CASA_DE_APOIO.email } });

    const lista = await listarDisponiveis(ongDeJoinville, amanhaAoMeioDia);

    expect(lista).toEqual([]);
    expect((await banco().doacao.findUnique({ where: { id: aceita.id } })).status).toBe('disponivel');
  });

  it('CA-15.8 — o aceite vencido não prende a ONG na cidade (RN-07)', async () => {
    const aceita = await publicarEAceitar();
    const presa = await ong.patch('/api/eu').send({ estado: ESTADO, cidade: OUTRA_CIDADE });
    expect(presa.status).toBe(400);

    await aceiteFoiHa(aceita.id, PRAZO_PARA_RETIRAR + UM_MINUTO);

    expect((await ong.patch('/api/eu').send({ estado: ESTADO, cidade: OUTRA_CIDADE })).status).toBe(200);
  });
});

describe('H-15 — a tarefa diária da Vercel (ADR 0016)', () => {
  it('CA-15.9 — com a chave certa, libera os aceites vencidos e limpa o que venceu', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-da-tarefa');
    const aceita = await publicarEAceitar();
    await aceiteFoiHa(aceita.id, PRAZO_PARA_RETIRAR + UM_MINUTO);
    await banco().sessao.create({
      data: { token: 'sessao-vencida', usuario_id: aceita.ong_id, expira_em: new Date(Date.now() - UM_MINUTO) }
    });

    const primeira = await request(app).get('/api/tarefas/diaria').set('Authorization', 'Bearer segredo-da-tarefa');
    const segunda = await request(app).get('/api/tarefas/diaria').set('Authorization', 'Bearer segredo-da-tarefa');

    expect(primeira.status).toBe(200);
    expect(primeira.body).toMatchObject({ aceites_liberados: 1, sessoes_apagadas: 1 });
    expect(segunda.body).toMatchObject({ aceites_liberados: 0, sessoes_apagadas: 0 });
  });

  it('CA-15.10 — recusa a chave errada e a falta de chave, sem mexer em nada', async () => {
    vi.stubEnv('CRON_SECRET', 'segredo-da-tarefa');
    const aceita = await publicarEAceitar();
    await banco().doacao.update({ where: { id: aceita.id }, data: { aceita_em: new Date(0) } });

    const errada = await request(app).get('/api/tarefas/diaria').set('Authorization', 'Bearer chute');
    const semChave = await request(app).get('/api/tarefas/diaria');

    expect(errada.status).toBe(401);
    expect(semChave.status).toBe(401);
    expect((await banco().doacao.findUnique({ where: { id: aceita.id } })).status).toBe('aceita');
  });

  it('CA-15.10 — sem CRON_SECRET configurado, a rota fica desligada', async () => {
    vi.stubEnv('CRON_SECRET', '');

    const res = await request(app).get('/api/tarefas/diaria').set('Authorization', 'Bearer ');

    expect(res.status).toBe(503);
  });
});
