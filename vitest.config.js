export default {
  test: {
    // Os testes usam um PostgreSQL em memória (PGlite), criado em tests/banco-em-memoria.js.
    // DATABASE_URL vazia garante que nenhum teste chegue ao banco de verdade no Neon.
    env: { DATABASE_URL: '' },

    // Troca o entregador de e-mail por uma caixa de saída em memória (ADR 0014).
    setupFiles: ['tests/configurar.js'],

    // Cada arquivo sobe o próprio PostgreSQL em memória e cada conta criada
    // passa pelo scrypt da senha (ADR 0003). Na primeira rodada, com o cache
    // frio e todos os arquivos em paralelo, um teste chegava a 11 s e estourava
    // os 5 s padrão do Vitest. O teste derrubado no meio deixava a conta dele
    // no banco, e o seguinte caía com "e-mail já tem cadastro": eram 6 falhas
    // em cascata a partir de um só timeout, sem regra nenhuma errada.
    testTimeout: 30_000,
    hookTimeout: 30_000
  }
};
