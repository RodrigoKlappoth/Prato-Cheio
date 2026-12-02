# ADR 0016 — Liberação automática do aceite em 4 horas: varredura em cada leitura e tarefa diária

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-15). Revisa o [ADR 0008](0008-retirada-confirmada-e-cancelamento-do-aceite.md), que deixou esta alternativa "como o passo seguinte".

## Contexto

O [ADR 0008](0008-retirada-confirmada-e-cancelamento-do-aceite.md) decidiu a D2 pelo cancelamento manual e registrou o que sobrava: "**a ONG que não cancelar nem retirar continua segurando a comida até o prazo vencer.** O risco da análise diminuiu, mas não acabou; só a liberação automática o fecha". A liberação ficou de fora por um motivo de infraestrutura, e não de produto: "exige algo que rode no tempo, sem ninguém pedir. A função da Vercel só acorda quando chega uma requisição".

Essa premissa continua verdadeira, e ficou mais estreita do que o ADR 0008 sabia: **no plano gratuito da Vercel, a tarefa agendada roda no máximo uma vez por dia**, e sem hora exata. Uma tarefa diária, sozinha, liberaria o aceite das 10h no dia seguinte — 20 horas depois, e não 4.

## Alternativas consideradas

1. **Só a tarefa agendada da Vercel.**
   - Prós: o lugar "certo" para algo que roda no tempo.
   - Contras: uma vez por dia, no plano gratuito. Não cumpre as 4 horas.
2. **Só a varredura preguiçosa:** toda regra que lê ou mexe em doações libera, antes, os aceites com mais de 4 horas.
   - Prós: não depende de serviço nenhum; para quem olha o sistema, o aceite vencido **nunca** aparece como se valesse — a lista da ONG, o aceite, a confirmação e a correção de cidade sempre veem o estado certo.
   - Contras: se ninguém abrir o sistema, nada acontece no banco. Para a pessoa não faz diferença (ninguém está olhando), mas uma consulta direta ao banco veria o aceite velho.
3. **As duas:** a varredura garante as 4 horas para quem olha; a tarefa diária garante que o banco não fique com aceite velho onde ninguém olha, e aproveita para limpar o que venceu.
4. **Agendador de fora** (GitHub Actions a cada 15 min, cron-job.org).
   - Contras: serviço e segredo novos; o GitHub Actions agendado atrasa e pausa em repositório sem atividade.

## Decisão

Alternativa **3**, com estas regras:

- **Aceite sem retirada confirmada em 4 horas volta para `disponivel`**, sem ONG, sem `ong_id` e sem `aceita_em` — igual ao cancelamento manual (RN-05). As 4 horas são a meta do OBJ-01, como o ADR 0008 já tinha escrito.
- **A liberação fica registrada** numa tabela nova, `eventos_de_doacao`: qual doação, que ONG tinha aceitado, quando ela aceitou e quando o aceite venceu. A doação esquece o aceite; o evento lembra.
- **É idempotente.** Cada doação é liberada numa transação, com uma escrita condicional que exige o mesmo `status` e o mesmo `aceita_em` que foram lidos. Rodar duas vezes, ou a tarefa e uma leitura ao mesmo tempo, libera e registra uma vez só; um aceite novo da mesma doação, feito no meio, não é liberado por engano.
- **A varredura roda no começo de** listar as disponíveis, listar o histórico, aceitar, confirmar a retirada, cancelar o aceite e mudar de cidade (RN-07: aceite vencido não prende a ONG na cidade). Um índice em `doacoes(status, aceita_em)` deixa a consulta barata quando não há nada para liberar, que é quase sempre.
- **A tarefa diária** é `GET /api/tarefas/diaria`, agendada no `vercel.json` para as 9h UTC (6h em São Paulo). Ela libera os aceites vencidos e apaga sessões vencidas, links de recuperação vencidos ([ADR 0014](0014-recuperacao-de-senha-por-email.md)) e contadores de tentativa esquecidos ([ADR 0015](0015-limite-de-tentativas-de-login.md)). A rota exige `Authorization: Bearer <CRON_SECRET>`, que é como a Vercel chama; **sem `CRON_SECRET` configurado, a rota responde `503`** em vez de ficar aberta. A mesma tarefa roda pelo terminal com `npm run tarefa:diaria`.
- **O fuso.** 4 horas são 4 horas em qualquer fuso, e a conta é feita com instantes. O fuso de São Paulo entra onde já entrava ([ADR 0007](0007-agora-como-parametro-e-dia-de-sao-paulo.md)): a doação liberada volta para a lista **só se o prazo de retirada, que é um dia de São Paulo, ainda não venceu**. Na tela, a ONG vê o horário-limite no relógio de São Paulo.
- **A ONG que perdeu o prazo e volta para confirmar** recebe "o seu aceite desta doação venceu: passaram 4 horas sem a retirada confirmada e ela voltou para a lista", e não "não está aceita por ninguém", que pareceria defeito. A ONG também é avisada no momento da liberação ([ADR 0017](0017-avisos-dentro-do-sistema.md)).

## Consequências

- **Positivas:** o risco "uma ONG aceita a doação e não retira" da análise está **fechado**, e não só reduzido; o OBJ-02 deixa de perder comida para aceite esquecido; o banco passa a ter onde registrar o que aconteceu com uma doação além do estado dela.
- **Negativas / o que abrimos mão:**
  - **A ONG que combinou buscar no dia seguinte perde o aceite** depois de 4 horas. É o contra que o ADR 0008 já tinha escrito, e continua de pé. A saída dela é aceitar de novo, se a doação ainda estiver na lista.
  - **A ONG que buscou e esqueceu de confirmar** perde o registro da retirada, e a doação reaparece para as outras. O OBJ-01 já tinha esse viés (ADR 0008); agora ele também pode mandar uma segunda ONG a uma porta onde não tem mais comida.
  - **Toda leitura de doações faz uma consulta a mais.**
- **Riscos e o que fazer:**
  - *Uma segunda ONG ir buscar comida já levada* → se aparecer, o prazo vira configuração por doação ("retirar até as 18h"), escolhida pelo doador, em vez de 4 horas fixas.
  - *A tarefa diária não rodar porque ninguém configurou `CRON_SECRET`* → a liberação continua pela varredura; só a limpeza para. O `503` no log da Vercel mostra.

## Rastreabilidade

- Revisa o [ADR 0008](0008-retirada-confirmada-e-cancelamento-do-aceite.md): a premissa "precisa de tarefa agendada" caiu por metade — a varredura em cada leitura cumpre as 4 horas sem ela, e a tarefa ficou só para o que ninguém lê.
- Decisão **D2**, alternativa A, de [`docs/decisoes-de-projeto.md`](../decisoes-de-projeto.md); risco "uma ONG aceita a doação e não retira"; **INC-05**; **OBJ-01** (4 horas) e **OBJ-02**.
- RN-03 e [ADR 0007](0007-agora-como-parametro-e-dia-de-sao-paulo.md) (dia de São Paulo); RN-05 (o aceite some da doação); RN-07 (aceite em aberto prende a cidade).
- História **H-15**, critérios **CA-15.1 a CA-15.10**, em `tests/liberacao.test.js`.
