import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { criarApp } from '../src/app.js';
import { localidades, cidadeAtendida } from '../src/localidades.js';
import { criarBancoEmMemoria, limparBanco, fecharBancoEmMemoria } from './banco-em-memoria.js';
import { SENHA } from './apoio.js';

const app = criarApp();

// As 61 cidades da lista curada, antes do ADR 0019. Contas e doações já
// gravadas usam estes nomes: se um deles sumir ou mudar uma letra, a conta
// deixa de passar na conferência da cidade (RN-06) sem aviso nenhum.
const AS_61_DE_ANTES = [      'Araquari',       'Araranguá',       'Balneário Camboriú',       'Balneário Piçarras',       'Barra Velha',       'Biguaçu',       'Blumenau',       'Braço do Norte',       'Brusque',       'Caçador',       'Camboriú',       'Campos Novos',       'Canoinhas',       'Capivari de Baixo',       'Chapecó',       'Concórdia',       'Corupá',       'Criciúma',       'Curitibanos',       'Florianópolis',       'Forquilhinha',       'Fraiburgo',       'Garopaba',       'Garuva',       'Gaspar',       'Guaramirim',       'Içara',       'Imbituba',       'Indaial',       'Itajaí',       'Itapema',       'Ituporanga',       'Jaraguá do Sul',       'Joaçaba',       'Joinville',       'Lages',       'Laguna',       'Luiz Alves',       'Mafra',       'Massaranduba',       'Navegantes',       'Nova Veneza',       'Orleans',       'Palhoça',       'Penha',       'Pomerode',       'Porto União',       'Rio do Sul',       'Rio Negrinho',       'São Bento do Sul',       'São Francisco do Sul',       'São João Batista',       'São José',       'Schroeder',       'Siderópolis',       'Timbó',       'Tijucas',       'Tubarão',       'Urussanga',       'Videira',       'Xanxerê'];

beforeAll(criarBancoEmMemoria);

beforeEach(limparBanco);

afterAll(fecharBancoEmMemoria);

describe('H-20 — todas as 295 cidades de Santa Catarina (ADR 0019)', () => {
  it('CA-20.1 — a lista tem os 295 municípios, sem repetição e em ordem alfabética', () => {
    const [sc, ...outros] = localidades();
    expect(outros).toEqual([]);
    expect(sc.sigla).toBe('SC');
    expect(sc.cidades).toHaveLength(295);
    expect(new Set(sc.cidades).size).toBe(295);
    expect(sc.cidades).toEqual([...sc.cidades].sort(new Intl.Collator('pt-BR').compare));
  });

  it('CA-20.2 — nenhuma das 61 cidades de antes sumiu nem mudou de nome', () => {
    expect(AS_61_DE_ANTES).toHaveLength(61);
    expect(AS_61_DE_ANTES.filter((cidade) => !cidadeAtendida('SC', cidade))).toEqual([]);
  });

  it('CA-20.3 — a tela recebe as 295 cidades, e o cadastro aceita uma que acabou de entrar', async () => {
    const lista = await request(app).get('/api/localidades');
    expect(lista.body[0].cidades).toHaveLength(295);

    for (const cidade of ['Abdon Batista', "Herval d'Oeste", 'Zortéa']) {
      const res = await request(app)
        .post('/api/cadastro')
        .send({ nome: 'Padaria', email: `padaria@${cidade.length}.com`, senha: SENHA, estado: 'SC', cidade });
      expect(res.status).toBe(201);
      expect(res.body.cidade).toBe(cidade);
    }
  });

  it('CA-20.4 — a lista completa não afrouxa a conferência: nome errado continua recusado', async () => {
    const res = await request(app)
      .post('/api/cadastro')
      .send({ nome: 'Padaria', email: 'p@p.com', senha: SENHA, estado: 'SC', cidade: 'Herval do Oeste' });

    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/ainda não atende Herval do Oeste/);
  });
});
