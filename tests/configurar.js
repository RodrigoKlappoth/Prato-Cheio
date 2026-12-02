import { usarEntregadorDeEmail, caixaDeSaidaEmMemoria } from '../src/email.js';

// Roda antes de cada arquivo de teste (vitest.config.js). Nenhum teste manda
// e-mail de verdade nem grava emails.log: tudo cai nesta caixa de saída, que o
// teste lê para pegar o link de recuperação de senha, por exemplo.
const entregar = caixaDeSaidaEmMemoria();
usarEntregadorDeEmail(entregar);

export const caixaDeSaida = entregar.caixa;
