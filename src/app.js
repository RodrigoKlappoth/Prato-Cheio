import express from 'express';
import { fileURLToPath } from 'node:url';
import * as doacoes from './doacoes.js';
import * as usuarios from './usuarios.js';
import { localidades } from './localidades.js';
import * as tarefas from './tarefas.js';
import * as avisos from './avisos.js';

const COOKIE_DA_SESSAO = 'sessao';
const PAGINA_INICIAL = fileURLToPath(new URL('../public/index.html', import.meta.url));

function lerSessao(req) {
  const cookie = (req.headers.cookie ?? '')
    .split(';')
    .map((trecho) => trecho.trim())
    .find((trecho) => trecho.startsWith(`${COOKIE_DA_SESSAO}=`));
  return cookie ? decodeURIComponent(cookie.slice(COOKIE_DA_SESSAO.length + 1)) : undefined;
}

function gravarSessao(res, token) {
  res.cookie(COOKIE_DA_SESSAO, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: usuarios.DURACAO_DA_SESSAO
  });
}

function responder(acao, statusDeSucesso = 200) {
  return async (req, res) => {
    try {
      res.status(statusDeSucesso).json(await acao(req, res));
    } catch (erro) {
      res.status(erro.status ?? 400).json({ erro: erro.message });
    }
  };
}

export function criarApp() {
  const app = express();
  app.use(express.json());

  // O limite de tentativas de login conta por e-mail e IP (ADR 0015). Na Vercel,
  // o IP de quem pediu chega no X-Forwarded-For, que a própria Vercel escreve
  // por cima do que o cliente mandou. Fora dela, confiar nesse cabeçalho
  // deixaria qualquer um trocar de IP a cada palpite, e o req.ip fica sendo o
  // endereço da conexão.
  app.set('trust proxy', Boolean(process.env.VERCEL));

  // Na Vercel, o endereço / é sempre do Express, então a página inicial sai daqui.
  // O resto de public/ sai da CDN da Vercel e, localmente, do express.static.
  app.get('/', (req, res) => res.sendFile(PAGINA_INICIAL));
  app.use(express.static('public'));

  // Verificação de saúde: usada pelo CI para provar que a aplicação sobe.
  app.get('/api/saude', (req, res) => res.json({ ok: true }));

  // Onde a rede atende. Sem login, porque a tela precisa montar os dois boxes
  // do cadastro antes de existir conta (ADR 0009).
  app.get('/api/localidades', (req, res) => res.json(localidades()));

  // A tarefa agendada da Vercel (vercel.json, ADR 0016): libera os aceites com
  // mais de 4 horas e limpa o que venceu. A Vercel chama com GET.
  app.get('/api/tarefas/diaria', responder((req) => {
    tarefas.exigirChaveDaTarefa(req.headers.authorization);
    return tarefas.rodarTarefaDiaria();
  }));

  app.use('/api', async (req, res, next) => {
    try {
      req.usuario = await usuarios.pelaSessao(lerSessao(req));
      next();
    } catch (erro) {
      next(erro);
    }
  });

  app.post('/api/cadastro', responder(async (req, res) => {
    const { usuario, token } = await usuarios.cadastrarPeloSite(req.body);
    gravarSessao(res, token);
    return usuario;
  }, 201));

  app.post('/api/login', responder(async (req, res) => {
    const { usuario, token } = await usuarios.entrar(req.body, { ip: req.ip });
    gravarSessao(res, token);
    return usuario;
  }));

  app.post('/api/logout', responder(async (req, res) => {
    await usuarios.sair(lerSessao(req));
    res.clearCookie(COOKIE_DA_SESSAO);
    return { ok: true };
  }));

  // Recuperação de senha (ADR 0014). As duas rotas funcionam sem sessão: quem
  // esqueceu a senha não tem como entrar.
  app.post('/api/senha/esqueci', responder((req) => usuarios.pedirRecuperacao(req.body, new Date(), { ip: req.ip })));

  app.post('/api/senha/redefinir', responder((req) => usuarios.redefinirSenha(req.body)));

  app.get('/api/eu', responder((req) => usuarios.exigirLogin(req.usuario)));

  // PATCH, e não POST: o pedido muda parte da conta — nome, estado e cidade — e
  // o que não vem no corpo fica como está (H-09, ADR 0011).
  app.patch('/api/eu', responder((req) => usuarios.editarConta(req.usuario, req.body)));

  // E-mail e senha mudam por aqui, e não pelo PATCH /api/eu: esta rota exige a
  // senha atual (ADR 0013). A sessão de quem pediu é passada para sobreviver à
  // troca de senha, que encerra as outras.
  app.patch('/api/eu/acesso', responder((req) => usuarios.trocarAcesso(req.usuario, req.body, lerSessao(req))));

  // A caixa de avisos da conta (decisão D3, ADR 0017).
  app.get('/api/avisos', responder((req) => avisos.listarAvisos(req.usuario)));

  app.post('/api/avisos/lidos', responder((req) => avisos.marcarAvisosComoLidos(req.usuario)));

  app.get('/api/ongs/pendentes', responder((req) => usuarios.listarOngsPendentes(req.usuario)));

  // O rastro da mudança de cidade das contas de ONG aprovadas (H-11, ADR 0012).
  // A lista é só de leitura: manter a aprovação ou recusar a conta continua
  // sendo feito pelas duas rotas abaixo, que já existiam.
  app.get('/api/ongs/mudancas-de-cidade', responder((req) => usuarios.listarOngsQueMudaramDeCidade(req.usuario)));

  // As contas que saíram de uma cidade e voltaram para ela em até 30 dias (ADR 0018).
  app.get('/api/ongs/idas-e-voltas', responder((req) => usuarios.listarOngsQueForamEVoltaram(req.usuario)));

  // "Eu vi e está tudo bem": tira a conta da lista sem regravar a aprovação (ADR 0018).
  app.post('/api/ongs/:id/revisar-mudanca', responder((req) => usuarios.revisarMudancaDeCidade(req.usuario, req.params.id)));

  app.post('/api/ongs/:id/aprovar', responder((req) => usuarios.avaliarOng(req.usuario, req.params.id, 'aprovada')));

  app.post('/api/ongs/:id/recusar', responder((req) => usuarios.avaliarOng(req.usuario, req.params.id, 'recusada')));

  app.get('/api/doacoes', responder((req) => doacoes.listarDisponiveis(req.usuario)));

  app.get('/api/doacoes/recentes', responder((req) => doacoes.listarRecentes(req.usuario)));

  app.post('/api/doacoes', responder((req) => doacoes.criarDoacao(req.usuario, req.body), 201));

  app.post('/api/doacoes/:id/aceitar', responder((req) => doacoes.aceitar(req.usuario, req.params.id)));

  app.post('/api/doacoes/:id/retirar', responder((req) => doacoes.confirmarRetirada(req.usuario, req.params.id)));

  app.post('/api/doacoes/:id/cancelar', responder((req) => doacoes.cancelarAceite(req.usuario, req.params.id)));

  return app;
}

export default criarApp();
