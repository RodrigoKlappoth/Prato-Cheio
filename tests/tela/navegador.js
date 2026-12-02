import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { expect } from 'vitest';

// Um "navegador" para testar a tela sem navegador (ADR 0020). Carrega o
// public/index.html no jsdom e roda o public/tela.js de verdade, sem mudar uma
// linha dele. O fetch da tela vai para o servidor Express de verdade, que o
// teste sobe numa porta local com o PostgreSQL em memória — nada sai da
// máquina, e nada é simulado entre a tela e a regra.
//
// Cada abrirAba() é uma aba com o seu próprio cookie: doador, ONG e
// coordenação ficam em abas diferentes, como na janela anônima do README.

const HTML = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8');
const TELA = readFileSync(new URL('../../public/tela.js', import.meta.url), 'utf8');

export async function abrirAba(enderecoDoServidor, { fragmento = '' } = {}) {
  const dom = new JSDOM(HTML, {
    url: `${enderecoDoServidor}/${fragmento}`,
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const { window } = dom;
  const cookies = new Map();
  // Pedidos da tela ainda no ar. Fechar a aba espera por eles: o teste
  // seguinte limpa o banco, e um pedido atrasado voltaria 401 e mexeria numa
  // página que já fechou.
  const noAr = new Set();
  let fechada = false;

  // A tela só lê "prefers-reduced-motion": dizer que sim tira as esperas das
  // animações, e o teste não precisa dormir 900 ms a cada aceite.
  window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });

  // O jsdom não calcula layout, e offsetParent é sempre null. A tela usa
  // offsetParent para achar o campo visível que recebe o foco depois de um
  // erro; aqui, "visível" é não estar dentro de nada com hidden.
  Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', {
    get() {
      return this.closest('[hidden]') ? null : this.parentElement;
    }
  });

  window.fetch = (caminho, opcoes) => {
    // Aba fechada: o pedido nunca responde, como numa aba de verdade.
    if (fechada) return new Promise(() => {});
    const pedido = buscar(caminho, opcoes);
    noAr.add(pedido);
    pedido.finally(() => noAr.delete(pedido)).catch(() => {});
    return pedido;
  };

  async function buscar(caminho, opcoes = {}) {
    const cookie = [...cookies].map(([nome, valor]) => `${nome}=${valor}`).join('; ');
    const resposta = await fetch(new URL(caminho, enderecoDoServidor), {
      ...opcoes,
      headers: { ...(opcoes.headers ?? {}), ...(cookie ? { cookie } : {}) }
    });
    for (const linha of resposta.headers.getSetCookie()) {
      const [par] = linha.split(';');
      const [nome, ...valor] = par.split('=');
      const apagado = /expires=thu, 01 jan 1970/i.test(linha) || valor.join('=') === '';
      if (apagado) cookies.delete(nome.trim());
      else cookies.set(nome.trim(), valor.join('='));
    }
    return resposta;
  }

  window.eval(TELA);
  const aba = criarControles(window, async () => {
    fechada = true;
    while (noAr.size) {
      await Promise.allSettled([...noAr]);
      // deixa a tela terminar de tratar a resposta antes de a janela sumir
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    window.close();
  });
  // A tela começa em "Carregando…" e decide sozinha para onde ir.
  await aba.esperar(() => window.document.getElementById('tela-carregando').hidden);
  return aba;
}

function criarControles(window, fecharAba) {
  const { document } = window;
  const $ = (id) => {
    const el = document.getElementById(id);
    if (!el) throw new Error(`não existe #${id} na página`);
    return el;
  };

  async function esperar(condicao, { ate = 5000, oQue = 'a tela mudar' } = {}) {
    const fim = Date.now() + ate;
    for (;;) {
      try {
        const resultado = await condicao();
        if (resultado) return resultado;
      } catch {
        // a condição pode ler um elemento que ainda não existe
      }
      if (Date.now() > fim) throw new Error(`esperei ${ate} ms por ${oQue}`);
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
  }

  return {
    window,
    document,
    $,
    esperar,

    visivel(id) {
      const el = $(id);
      return !el.closest('[hidden]');
    },

    preencher(id, valor) {
      const campo = $(id);
      campo.value = valor;
      campo.dispatchEvent(new window.Event('input', { bubbles: true }));
      campo.dispatchEvent(new window.Event('change', { bubbles: true }));
    },

    escolher(seletor) {
      const opcao = document.querySelector(seletor);
      opcao.checked = true;
      opcao.dispatchEvent(new window.Event('change', { bubbles: true }));
    },

    clicar(alvo) {
      const el = typeof alvo === 'string' ? $(alvo) : alvo;
      el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    },

    // O envio passa pelo botão de enviar, como o toque da pessoa: o
    // requestSubmit dispara o submit que a tela escuta.
    async enviar(idDoFormulario) {
      const formulario = $(idDoFormulario);
      formulario.requestSubmit();
      const botao = formulario.querySelector('button[type="submit"]');
      await esperar(() => !botao.disabled, { oQue: `o envio de #${idDoFormulario} terminar` });
    },

    erroDe(idDoFormulario) {
      const caixa = $(idDoFormulario).querySelector('.erro');
      return caixa.hidden ? '' : caixa.textContent;
    },

    botaoComTexto(texto, dentroDe = document) {
      const raiz = typeof dentroDe === 'string' ? $(dentroDe) : dentroDe;
      return [...raiz.querySelectorAll('button')].find((botao) => botao.textContent.trim() === texto);
    },

    async entrar(email, senha) {
      this.preencher('entrar-email', email);
      this.preencher('entrar-senha', senha);
      await this.enviar('form-entrar');
      expect(this.erroDe('form-entrar')).toBe('');
    },

    fechar() {
      return fecharAba();
    }
  };
}
