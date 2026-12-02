# ADR 0015 — Limite de tentativas de login, guardado no banco

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-14). Revisa um risco do [ADR 0003](0003-identificacao-por-email-e-senha.md).

## Contexto

O [ADR 0003](0003-identificacao-por-email-e-senha.md) registrou: "*tentativas repetidas de adivinhar senha* → limite de tentativas entra no backlog antes de divulgar o endereço amplamente". O sistema está num endereço público ([ADR 0002](0002-hospedagem-na-vercel.md)), e até aqui uma pessoa podia testar senhas da conta do Banco de Alimentos sem limite nenhum — e a conta de ONG aprovada é exatamente a que tira a comida da lista de todas as outras (RN-02).

Duas restrições vêm da hospedagem: a função da Vercel **não guarda memória entre requisições**, e pode haver várias instâncias ao mesmo tempo. Um contador em memória zeraria a cada requisição fria e seria um por instância.

## Alternativas consideradas

**(a) Onde fica o contador?**

1. **Numa tabela do banco**, uma linha por chave.
   - Prós: vale para todas as instâncias; sobrevive à função dormir; nada novo para contratar.
   - Contras: uma leitura e uma escrita a mais em cada login errado.
2. **Em memória do processo.**
   - Contras: na Vercel, não funciona (ver contexto).
3. **Num serviço de cache (Redis, Vercel KV).**
   - Prós: feito para isso.
   - Contras: serviço e segredo novos, para um volume que o PostgreSQL atende sem notar.

**(b) O que identifica quem está tentando?**

1. **E-mail e IP juntos.**
   - Prós: quem tenta adivinhar uma conta de um lugar é barrado; a dona da conta, em outro lugar, continua entrando; uma escola inteira atrás do mesmo IP não bloqueia uns aos outros.
   - Contras: quem tem muitos IPs tenta de muitos lugares.
2. **Só o e-mail.**
   - Prós: o atacante com muitos IPs também para.
   - Contras: qualquer pessoa bloqueia a conta de qualquer outra errando a senha dela cinco vezes. Na véspera de uma doação grande, é sabotagem de graça.
3. **Só o IP.**
   - Contras: a ONG e o doador que dividem a rede do mesmo prédio se bloqueiam.

## Decisão

**(a) alternativa 1** e **(b) alternativa 1**, com estas regras:

- **Cinco falhas dentro de 15 minutos bloqueiam a chave por 15 minutos.** A janela começa na primeira falha. Para quem erra de verdade, cinco tentativas sobram, e o bloqueio indica a saída: "Esqueci minha senha".
- **Bloqueada, a chave recusa até a senha certa** — senão o bloqueio só atrasaria o palpite certo.
- **A resposta do bloqueio é `429` e genérica**, igual para e-mail com e sem conta. O contador existe para qualquer e-mail digitado, então o bloqueio não revela se a conta existe. Erro de senha continua `401` com "e-mail ou senha incorretos".
- **Entrar com a senha certa zera a chave.** Criar a senha nova pelo link do e-mail ([ADR 0014](0014-recuperacao-de-senha-por-email.md)) zera todas as chaves de login daquele e-mail: quem provou ser dono do e-mail não espera o bloqueio que outra pessoa causou.
- **O mesmo limite vale em dois outros lugares:** a senha atual na troca de e-mail e senha ([ADR 0013](0013-troca-de-email-e-senha-com-a-senha-atual.md)), com chave pela conta, porque ali quem tenta já tem uma sessão; e o "esqueci minha senha", que conta **cada pedido** — sem isso, a rota servia para encher de e-mails a caixa de alguém.
- **O IP é o da conexão**, exceto na Vercel, onde vem do `X-Forwarded-For` (`trust proxy` só quando `VERCEL` existe). A Vercel escreve esse cabeçalho por cima do que o cliente mandou; fora dela, confiar nele deixaria trocar de IP a cada palpite.
- **A tarefa diária apaga as chaves esquecidas** — fora do bloqueio e com a janela vencida ([ADR 0016](0016-liberacao-automatica-do-aceite.md)).

## Consequências

- **Positivas:** adivinhar a senha de uma conta cai de milhares de palpites por minuto para 20 por hora, por IP; o risco do ADR 0003 está mitigado antes de divulgar o endereço.
- **Negativas / o que abrimos mão:**
  - **Quem tem muitos IPs ainda tenta muitas vezes.** É o preço da alternativa (b)(1) para não abrir a sabotagem da (b)(2).
  - **A contagem é aproximada** quando dois palpites chegam no mesmo milissegundo: ler e gravar são duas instruções. O limite existe para tornar a adivinhação lenta, não para contar exato.
  - **Cada e-mail digitado errado cria uma linha**, até a tarefa diária limpar.
- **Riscos e o que fazer:**
  - *Ataque distribuído contra uma conta* → acrescentar uma segunda chave só por e-mail, com limite bem maior (por exemplo, 50 por hora), que bloqueie menos e avise a dona por e-mail.
  - *A Vercel deixar de sobrescrever o `X-Forwarded-For`* → cada palpite viria de um "IP" novo; o teste de deploy não pega isso, porque depende da plataforma.

## Rastreabilidade

- [ADR 0003](0003-identificacao-por-email-e-senha.md), risco "tentativas repetidas de adivinhar senha"; [ADR 0006](0006-cadastro-de-ong-com-aprovacao-da-cidade.md), pré-requisito para outras cidades.
- RN-02: a conta de ONG é o que tira a comida da lista das outras, e é a que vale atacar.
- História **H-14**, critérios **CA-14.1 a CA-14.8**, em `tests/tentativas.test.js`.
