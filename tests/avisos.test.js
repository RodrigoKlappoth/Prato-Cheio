import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { banco } from '../src/db.js';
import { usarEntregadorDeEmail } from '../src/email.js';
import { liberarAceitesVencidos, PRAZO_PARA_RETIRAR } from '../src/liberacao.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { caixaDeSaida } from './configurar.js';
import {
  SOPA,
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

async function publicar(doador, doacao = SOPA) {
  const res = await doador.post('/api/doacoes').send(doacao);
  expect(res.status).toBe(201);
  return res.body;
}

function avisosDe(agente) {
  return agente.get('/api/avisos');
}

describe('H-16 — as ONGs da cidade ficam sabendo da doação nova (D3, ADR 0017)', () => {
  it('CA-16.1 — avisa a ONG aprovada da cidade, com o que é, quanto e até quando', async () => {
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);

    const doacao = await publicar(doador);
    const res = await avisosDe(ong);

    expect(res.status).toBe(200);
    expect(res.body.nao_lidos).toBe(1);
    expect(res.body.avisos).toHaveLength(1);
    const [aviso] = res.body.avisos;
    expect(aviso).toMatchObject({ tipo: 'doacao_nova', doacao_id: doacao.id, lido_em: null });
    const [ano, mes, dia] = SOPA.validade.split('-');
    expect(aviso.texto).toContain('Sopa');
    expect(aviso.texto).toContain('10 porções');
    expect(aviso.texto).toContain(`${dia}/${mes}`);
    expect(aviso.texto).toContain('Padaria do Seu Paulo');
    expect(ano).toBeTruthy();
  });

  it('CA-16.2 — não avisa ONG pendente, ONG de outra cidade, o doador nem a coordenação', async () => {
    const doador = await entrarComoDoador(app);
    const { ong: pendente } = await cadastrarOngPelaTela(app);
    const deBlumenau = await entrarComoOng(app, { email: 'ong@blumenau.org', cidade: OUTRA_CIDADE });
    const coordenacao = await entrarComoCoordenacao(app);

    await publicar(doador);

    for (const agente of [pendente, deBlumenau, doador, coordenacao]) {
      const res = await avisosDe(agente);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ nao_lidos: 0, avisos: [] });
    }
  });

  it('CA-16.3 — marcar como lidos zera o contador da conta, e só dela', async () => {
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);
    const outraOng = await entrarComoOng(app, { nome: 'Casa de Apoio', email: 'contato@casadeapoio.org' });
    await publicar(doador);
    await publicar(doador, { ...SOPA, tipo: 'Pão' });

    const marcar = await ong.post('/api/avisos/lidos').send();

    expect(marcar.status).toBe(200);
    expect(marcar.body.marcados).toBe(2);
    const daOng = (await avisosDe(ong)).body;
    expect(daOng.nao_lidos).toBe(0);
    expect(daOng.avisos.every((aviso) => aviso.lido_em)).toBe(true);
    expect((await avisosDe(outraOng)).body.nao_lidos).toBe(2);
  });

  it('CA-16.4 — o e-mail é opcional: só a ONG que pediu recebe', async () => {
    const doador = await entrarComoDoador(app);
    const querEmail = await entrarComoOng(app);
    await entrarComoOng(app, { nome: 'Casa de Apoio', email: 'contato@casadeapoio.org' });
    const escolha = await querEmail.patch('/api/eu').send({ avisos_por_email: true });
    expect(escolha.status).toBe(200);
    expect(escolha.body.avisos_por_email).toBe(true);

    await publicar(doador);

    expect(caixaDeSaida.map((email) => email.para)).toEqual(['contato@bancodealimentos.org']);
    expect(caixaDeSaida[0].texto).toContain('Sopa');
  });

  it('CA-16.5 — o serviço de e-mail fora do ar não impede a publicação nem o aviso na tela', async () => {
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);
    await ong.patch('/api/eu').send({ avisos_por_email: true });
    const erroNoLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    usarEntregadorDeEmail(async () => {
      throw new Error('serviço fora do ar');
    });

    try {
      const res = await doador.post('/api/doacoes').send(SOPA);

      expect(res.status).toBe(201);
      expect((await avisosDe(ong)).body.nao_lidos).toBe(1);
      expect(erroNoLog).toHaveBeenCalled();
    } finally {
      usarEntregadorDeEmail(async (mensagem) => caixaDeSaida.push(mensagem));
      erroNoLog.mockRestore();
    }
  });

  it('CA-16.6 — a ONG que perdeu o aceite em 4 horas é avisada', async () => {
    const doador = await entrarComoDoador(app);
    const ong = await entrarComoOng(app);
    const doacao = await publicar(doador);
    await ong.post(`/api/doacoes/${doacao.id}/aceitar`).send();
    await ong.post('/api/avisos/lidos').send();

    await liberarAceitesVencidos(new Date(Date.now() + PRAZO_PARA_RETIRAR + 60_000));

    const { body } = await avisosDe(ong);
    expect(body.nao_lidos).toBe(1);
    expect(body.avisos[0]).toMatchObject({ tipo: 'aceite_liberado', doacao_id: doacao.id });
    expect(body.avisos[0].texto).toMatch(/venceu: passaram 4 horas/);
  });

  it('CA-16.7 — recusa ver e marcar avisos sem login', async () => {
    expect((await request(app).get('/api/avisos')).status).toBe(401);
    expect((await request(app).post('/api/avisos/lidos')).status).toBe(401);
  });

  it('CA-16.7 — recusa a escolha de e-mail que não é verdadeiro ou falso, e nada muda', async () => {
    const ong = await entrarComoOng(app);

    const res = await ong.patch('/api/eu').send({ avisos_por_email: 'sim' });

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/verdadeiro ou falso/);
    const conta = await banco().usuario.findUnique({ where: { email: 'contato@bancodealimentos.org' } });
    expect(conta.avisos_por_email).toBe(false);
  });
});

describe('a escolha dos avisos por e-mail não se perde', () => {
  it('corrigir a cidade sem mandar a escolha mantém a que estava gravada, mesmo com a conta sem o campo', async () => {
    const { editarConta } = await import('../src/usuarios.js');
    const ong = await entrarComoOng(app);
    await ong.patch('/api/eu').send({ avisos_por_email: true });
    const conta = await banco().usuario.findUnique({ where: { email: 'contato@bancodealimentos.org' } });
    const { avisos_por_email: _semOCampo, ...comoOSemearPassa } = conta;

    const editada = await editarConta(comoOSemearPassa, { estado: conta.estado, cidade: OUTRA_CIDADE });

    expect(editada.avisos_por_email).toBe(true);
  });
});
