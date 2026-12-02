# ADR 0020 — Testes automatizados da tela: jsdom contra o servidor de verdade

- **Data:** 2026-12-02
- **Status:** aceito e implementado

## Contexto

Até aqui, todos os testes cobriam regras e rotas, e o README dizia: "`public/tela.js` é conferido à mão". A definição de pronto do grupo pede que "o que a história promete acontece **pela tela**, de ponta a ponta" — e isso não tinha teste nenhum. A tela tem quase mil linhas e cresceu nesta entrega (troca de senha, recuperação, avisos, revisão do alerta).

As restrições: rodar no CI **sem internet** além do `npm ci`, sem mudar a arquitetura da tela (JavaScript puro, sem framework, um script comum) e sem acrescentar minutos ao CI.

## Alternativas consideradas

1. **Playwright com o navegador de verdade** e o servidor local.
   - Prós: é o navegador; pega o que o jsdom não pega (layout, CSS, foco real).
   - Contras: baixa um navegador de ~150 MB na instalação, o que exige internet no CI e cache próprio; mais lento; mais uma ferramenta para os dois integrantes aprenderem na última unidade.
2. **jsdom com o `fetch` simulado**, respondendo JSON fixo.
   - Prós: rápido.
   - Contras: testa a tela contra respostas que nós inventamos; se a rota mudar, o teste continua verde.
3. **jsdom com o `tela.js` de verdade, falando com o servidor Express de verdade**, numa porta local, com o PostgreSQL em memória que os outros testes já usam.
   - Prós: nada é simulado entre a tela e a regra; uma dependência nova só de desenvolvimento (`jsdom`), sem navegador para baixar; roda no mesmo `vitest`.
   - Contras: o jsdom não calcula layout nem aplica CSS: um botão escondido por CSS, e não por `hidden`, passaria por visível.

## Decisão

Alternativa **3**. `tests/tela/navegador.js` abre uma "aba": carrega `public/index.html` no jsdom, roda `public/tela.js` sem mudar uma linha, e troca o `fetch` da janela por um que vai ao servidor local guardando o cookie da sessão — uma aba por pessoa, como as janelas do README. O teste preenche campos e toca em botões; nunca chama a API por fora para fazer o que a tela faria.

Duas adaptações do ambiente, e só delas: o `matchMedia` diz "movimento reduzido", o que tira as esperas das animações; e o `offsetParent`, que o jsdom sempre devolve vazio, passa a dizer "visível" para o que não está dentro de um `hidden`.

- **`npm run test:tela`** roda só os testes da tela; **`npm run test:regras`**, o resto; **`npm test`** roda os dois. O CI roda os dois grupos em passos separados, para dizer qual quebrou.
- **Os fluxos cobertos:** criar conta e publicar; erro visível ao publicar sem os campos; aceitar e confirmar a retirada; cancelar o aceite; cadastrar ONG e a coordenação aprovar; trocar a senha (com a senha atual errada antes); recuperar a senha pelo link; o contador de avisos; a senha errada na entrada. E as funções puras do `tela.js` (frase, prazo, hora de São Paulo, lista de cidades).

## Consequências

- **Positivas:**
  - **O primeiro teste da tela achou um defeito que estava em produção:** depois de aceitar, a lista "Suas doações aceitas" não se atualizava, e o botão **Confirmar retirada** só aparecia recarregando a página. Nem o botão Atualizar resolvia, porque ele só recarregava a lista de disponíveis. A correção está no mesmo commit, e o teste falha sem ela.
  - A definição de pronto "funciona pela tela" passou a ter teste, e não só conferência à mão.
- **Negativas / o que abrimos mão:** layout, CSS e o comportamento real do navegador (teclado do celular, calendário do `<input type="date">`) continuam conferidos à mão.
- **Riscos e o que fazer:**
  - *Um defeito de CSS esconder um botão na tela de verdade* → se acontecer, somar um teste de fumaça com Playwright, só para os fluxos principais, num job separado do CI.

## Rastreabilidade

- Definição de pronto do README, item 1 ("a história funciona pela tela").
- README, backlog: "Teste automatizado da tela. Os 96 testes cobrem regras e rotas; `public/tela.js` é conferido à mão."
- `tests/tela/fluxos.test.js` e `tests/tela/funcoes.test.js`; `.github/workflows/ci.yml`.
