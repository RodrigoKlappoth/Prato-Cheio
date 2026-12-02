import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { entregadorDeArquivo, entregadorResend, enderecoDoSite } from '../src/email.js';

const MENSAGEM = { para: 'paulo@padaria.com', assunto: 'Assunto', texto: 'Corpo' };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('a camada enviarEmail() e os seus entregadores (ADR 0014)', () => {
  it('sem serviço configurado, grava cada e-mail numa linha do arquivo de log', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'emails-'));
    const arquivo = join(pasta, 'emails.log');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    try {
      await entregadorDeArquivo(arquivo)(MENSAGEM);
      await entregadorDeArquivo(arquivo)({ ...MENSAGEM, para: 'outra@ong.org' });

      const linhas = readFileSync(arquivo, 'utf8').trim().split('\n').map((linha) => JSON.parse(linha));
      expect(linhas.map((linha) => linha.para)).toEqual(['paulo@padaria.com', 'outra@ong.org']);
      expect(linhas[0]).toMatchObject(MENSAGEM);
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });

  it('com a chave do serviço, manda pela API do Resend com a chave no cabeçalho', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetch);

    await entregadorResend({ chave: 'chave-de-teste', remetente: 'Prato Cheio <avisos@prato.org>' })(MENSAGEM);

    const [endereco, pedido] = fetch.mock.calls[0];
    expect(endereco).toBe('https://api.resend.com/emails');
    expect(pedido.headers.Authorization).toBe('Bearer chave-de-teste');
    expect(JSON.parse(pedido.body)).toEqual({
      from: 'Prato Cheio <avisos@prato.org>',
      to: ['paulo@padaria.com'],
      subject: 'Assunto',
      text: 'Corpo'
    });
  });

  it('a recusa do serviço vira erro, para quem chamou decidir o que fazer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 422 }));

    await expect(entregadorResend({ chave: 'x', remetente: 'y' })(MENSAGEM)).rejects.toThrow(/HTTP 422/);
  });

  it('o link do e-mail usa o endereço configurado, e nunca o que veio no pedido', () => {
    vi.stubEnv('URL_DO_SITE', 'https://pratocheio.org/');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'prato-cheio-sigma.vercel.app');
    expect(enderecoDoSite()).toBe('https://pratocheio.org');

    vi.stubEnv('URL_DO_SITE', '');
    expect(enderecoDoSite()).toBe('https://prato-cheio-sigma.vercel.app');
  });
});
