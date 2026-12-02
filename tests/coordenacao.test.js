import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { banco } from '../src/db.js';
import { editarConta, revisarMudancaDeCidade } from '../src/usuarios.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { caixaDeSaida } from './configurar.js';
import {
  ESTADO,
  CIDADE,
  OUTRA_CIDADE,
  TERCEIRA_CIDADE,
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

function mudancas(coordenacao) {
  return coordenacao.get('/api/ongs/mudancas-de-cidade');
}

function revisar(agente, id) {
  return agente.post(`/api/ongs/${id}/revisar-mudanca`).send();
}

// ONG que passou pela fila e foi aprovada pela coordenação, com avaliada_em.
async function ongAprovadaPela(coordenacao) {
  const { ong, conta } = await cadastrarOngPelaTela(app);
  expect((await coordenacao.post(`/api/ongs/${conta.id}/aprovar`).send()).status).toBe(200);
  return { ong, conta };
}

describe('H-18 — a coordenação revisa o alerta de mudança de cidade sem reaprovar a conta (ADR 0018)', () => {
  it('CA-18.1 — revisar tira a conta da lista, e a aprovação continua a mesma', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { ong, conta } = await ongAprovadaPela(marta);
    const aprovadaAntes = await banco().usuario.findUnique({ where: { id: conta.id } });
    await mudarPara(ong, OUTRA_CIDADE);
    expect((await mudancas(marta)).body.map((alerta) => alerta.id)).toEqual([conta.id]);

    const res = await revisar(marta, conta.id);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: conta.id, revisada_por: 'Marta' });
    expect((await mudancas(marta)).body).toEqual([]);
    const depois = await banco().usuario.findUnique({ where: { id: conta.id } });
    expect(depois.situacao).toBe('aprovada');
    expect(depois.avaliada_em).toEqual(aprovadaAntes.avaliada_em);
    expect(depois.avaliada_por_id).toBe(aprovadaAntes.avaliada_por_id);
  });

  it('CA-18.2 — grava quem revisou e quando, e cada revisão fica guardada', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { ong, conta } = await ongAprovadaPela(marta);
    const antes = Date.now();

    await mudarPara(ong, OUTRA_CIDADE);
    await revisar(marta, conta.id);
    await mudarPara(ong, TERCEIRA_CIDADE);
    await revisar(marta, conta.id);

    const revisoes = await banco().revisaoDeLocalidade.findMany({ where: { conta_id: conta.id }, orderBy: { id: 'asc' } });
    const martaNoBanco = await banco().usuario.findUnique({ where: { email: 'marta@pratocheio.org' } });
    expect(revisoes).toHaveLength(2);
    for (const revisao of revisoes) {
      expect(revisao.revisada_por_id).toBe(martaNoBanco.id);
      expect(revisao.revisada_em.getTime()).toBeGreaterThanOrEqual(antes);
    }
  });

  it('CA-18.3 — mudança depois da revisão volta para a lista, de onde estava na revisão', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { ong, conta } = await ongAprovadaPela(marta);
    await mudarPara(ong, OUTRA_CIDADE);
    await revisar(marta, conta.id);

    await mudarPara(ong, TERCEIRA_CIDADE);

    const [alerta, ...outros] = (await mudancas(marta)).body;
    expect(outros).toEqual([]);
    expect(alerta).toMatchObject({ id: conta.id, cidade_anterior: OUTRA_CIDADE, cidade: TERCEIRA_CIDADE, mudancas: 1 });
  });

  it('CA-18.4 — recusa revisar conta sem alerta, conta que não é de ONG e id inválido', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);
    const doador = await entrarComoDoador(app);
    const idDoDoador = (await doador.get('/api/eu')).body.id;

    const semAlerta = await revisar(marta, conta.id);
    const deDoador = await revisar(marta, idDoDoador);
    const invalido = await revisar(marta, 'abc');

    expect(semAlerta.status).toBe(400);
    expect(semAlerta.body.erro).toMatch(/não tem mudança de cidade esperando revisão/);
    expect(deDoador.status).toBe(400);
    expect(deDoador.body.erro).toMatch(/conta de ONG não encontrada/);
    expect(invalido.status).toBe(400);
    expect(await banco().revisaoDeLocalidade.count()).toBe(0);
  });

  it('CA-18.5 — só a coordenação revisa: doador e ONG recebem 403, e sem login 401', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { ong, conta } = await ongAprovadaPela(marta);
    await mudarPara(ong, OUTRA_CIDADE);
    const doador = await entrarComoDoador(app);

    expect((await revisar(doador, conta.id)).status).toBe(403);
    expect((await revisar(ong, conta.id)).status).toBe(403);
    expect((await revisar(request(app), conta.id)).status).toBe(401);
    expect((await mudancas(marta)).body.map((alerta) => alerta.id)).toEqual([conta.id]);
  });
});

const UM_DIA = 24 * 60 * 60 * 1000;

function idasEVoltas(agente) {
  return agente.get('/api/ongs/idas-e-voltas');
}

// Muda a cidade pela regra, com o "agora" fixo (ADR 0007): é o que deixa o
// teste pôr dias entre a ida e a volta sem esperar.
let hoje;

function diaDepois(dias) {
  return new Date(hoje + dias * UM_DIA);
}

async function mudarNoDia(conta, cidade, dias) {
  const atual = await banco().usuario.findUnique({ where: { id: conta.id } });
  await editarConta(atual, { estado: ESTADO, cidade }, diaDepois(dias));
}

describe('H-19 — a coordenação vê a ONG que foi e voltou (ADR 0018)', () => {
  beforeEach(() => {
    hoje = Date.now();
  });

  it('CA-19.1 — a ONG que saiu e voltou em 10 dias aparece, com o caminho e as datas, e fica fora de "Mudaram de cidade"', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);

    await mudarNoDia(conta, OUTRA_CIDADE, 1);
    await mudarNoDia(conta, CIDADE, 11);

    const res = await idasEVoltas(marta);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ id: conta.id, cidade: CIDADE, passou_por: [OUTRA_CIDADE], mudancas: 2 });
    expect(Date.parse(res.body[0].voltou_em) - Date.parse(res.body[0].saiu_em)).toBe(10 * UM_DIA);
    expect((await mudancas(marta)).body).toEqual([]);
  });

  it('CA-19.2 — a volta depois da janela de 30 dias não é marcada', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);

    await mudarNoDia(conta, OUTRA_CIDADE, 1);
    await mudarNoDia(conta, CIDADE, 41);

    expect((await idasEVoltas(marta)).body).toEqual([]);
  });

  it('CA-19.3 — o caminho guarda as cidades do meio', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);

    await mudarNoDia(conta, OUTRA_CIDADE, 1);
    await mudarNoDia(conta, TERCEIRA_CIDADE, 3);
    await mudarNoDia(conta, CIDADE, 5);

    expect((await idasEVoltas(marta)).body[0].passou_por).toEqual([OUTRA_CIDADE, TERCEIRA_CIDADE]);
  });

  it('CA-19.4 — "está tudo bem" também tira a conta desta lista', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);
    await mudarNoDia(conta, OUTRA_CIDADE, 1);
    await mudarNoDia(conta, CIDADE, 2);

    // A revisão vem depois das mudanças, que estão no futuro do relógio de
    // verdade: por isso ela é gravada pela regra com o "agora" de depois.
    const martaNoBanco = await banco().usuario.findUnique({ where: { email: 'marta@pratocheio.org' } });
    await revisarMudancaDeCidade(martaNoBanco, conta.id, diaDepois(3));

    expect((await idasEVoltas(marta)).body).toEqual([]);
  });

  it('CA-19.5 — quem foi, voltou e mudou de novo fica em "Mudaram de cidade", com a marca de ida e volta', async () => {
    const marta = await entrarComoCoordenacao(app);
    const { conta } = await ongAprovadaPela(marta);

    await mudarNoDia(conta, OUTRA_CIDADE, 1);
    await mudarNoDia(conta, CIDADE, 2);
    await mudarNoDia(conta, TERCEIRA_CIDADE, 3);

    expect((await idasEVoltas(marta)).body).toEqual([]);
    const [alerta] = (await mudancas(marta)).body;
    expect(alerta).toMatchObject({ id: conta.id, cidade: TERCEIRA_CIDADE, ida_e_volta: true, mudancas: 3 });
  });

  it('CA-19.6 — o doador que foi e voltou e a ONG parada ficam fora', async () => {
    const marta = await entrarComoCoordenacao(app);
    await ongAprovadaPela(marta);
    const doador = await entrarComoDoador(app);
    const contaDoDoador = (await doador.get('/api/eu')).body;

    await mudarNoDia(contaDoDoador, OUTRA_CIDADE, 1);
    await mudarNoDia(contaDoDoador, CIDADE, 2);

    expect((await idasEVoltas(marta)).body).toEqual([]);
  });

  it('CA-19.7 — só a coordenação vê: doador e ONG recebem 403, e sem login 401', async () => {
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);

    expect((await idasEVoltas(doador)).status).toBe(403);
    expect((await idasEVoltas(ong)).status).toBe(403);
    expect((await idasEVoltas(request(app))).status).toBe(401);
  });
});
