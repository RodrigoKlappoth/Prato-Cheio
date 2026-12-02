# ADR 0017 — Como as ONGs ficam sabendo de uma doação nova: aviso dentro do sistema, com e-mail opcional (decisão D3)

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-16). **Fecha a decisão D3** de [`docs/decisoes-de-projeto.md`](../decisoes-de-projeto.md), a última das três da Unidade 2 que estava em aberto.

## Contexto

A D3 pergunta "como as ONGs ficam sabendo de uma doação nova" e comparou duas alternativas na tabela de trade-offs: **A — aviso no grupo de WhatsApp**, com um botão que abre o aplicativo com a mensagem pronta, e **B — notificação no celular da ONG**, por push do navegador. A decisão ficou em aberto nas duas entregas, e duas outras decisões ficaram esperando por ela: o aviso à coordenação quando uma conta muda de cidade ([ADR 0012](0012-rastro-da-mudanca-de-localidade.md): "o aviso depende da decisão D3") e o aviso à ONG que perde o aceite em 4 horas ([ADR 0016](0016-liberacao-automatica-do-aceite.md)).

O que mudou desde a tabela: o sistema passou a ter um jeito de mandar e-mail ([ADR 0014](0014-recuperacao-de-senha-por-email.md)). E o pedido desta entrega foi a opção **mais simples que funcione hoje**.

## Alternativas consideradas

1. **A — botão "Avisar no WhatsApp"** depois de publicar.
   - Prós: nenhuma mudança de hábito; implementação de um link.
   - Contras: depende de o doador tocar no botão a cada doação — é o "dependente de uma pessoa" do problema central, trocando a Marta pelo doador; o aviso some na conversa do grupo; não serve para avisar a coordenação nem a ONG que perdeu o aceite, porque nesses casos não há pessoa nenhuma para tocar no botão.
2. **B — push no celular da ONG** (Web Push).
   - Prós: chega na hora, sem o doador.
   - Contras: chave VAPID, service worker, cadastro de aparelho por conta, e no iPhone só funciona com o site adicionado à tela de início. A tabela já dava "facilidade de implementação: **baixa**". E sem registro, push perdido é aviso perdido.
3. **C — aviso dentro do sistema, gravado no banco, com e-mail opcional.** Cada aviso vira uma linha na caixa da conta; a tela mostra o contador no topo e a lista; quem quiser recebe também por e-mail, pelo `enviarEmail()` que já existe.
   - Prós: não depende de ninguém lembrar; não depende de serviço novo para funcionar — o e-mail é um extra; o mesmo canal serve às três necessidades (ONG, coordenação, aceite perdido); o aviso fica registrado, e "a ONG foi avisada?" tem resposta no banco.
   - Contras: dentro do sistema, a ONG só vê o aviso quando abre o site. O e-mail cobre parte disso, para quem marcar.

## Decisão

Alternativa **C**, com estas regras:

- **A doação nova avisa as ONGs aprovadas da cidade dela, e só elas.** São as únicas que podem aceitar (RN-04, RN-06). ONG pendente, ONG de outra cidade, doador e coordenação não recebem.
- **O aviso leva o que a análise diz que a ONG precisa saber** — o que é, quanto e até quando — e quem doa. O texto é gravado pronto, para o aviso dizer o que dizia no momento em que foi dado.
- **O aviso nunca derruba a ação que o gerou.** A doação já está gravada quando o aviso sai; se o aviso falhasse e a publicação respondesse erro, o doador publicaria de novo, e a mesma comida apareceria duas vezes. Falha de aviso ou de e-mail vai para o log, e a publicação responde `201`.
- **O e-mail é escolha de cada conta**, desligado por padrão, em Minha conta (`avisos_por_email`). Ligar o e-mail para todo mundo, num serviço que ainda não está configurado em produção, seria prometer o que não chega.
- **A tela confere o contador ao entrar, ao voltar para a aba e a cada minuto.** Abrir a caixa marca todos como lidos.
- **O mesmo canal avisa a ONG que perdeu o aceite em 4 horas** ([ADR 0016](0016-liberacao-automatica-do-aceite.md)), e é o canal que a coordenação passa a usar para mudança de cidade ([ADR 0018](0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md)).

## Por que não A, de novo

A tabela de trade-offs da D3 dava a A como a mais fácil e a sem mudança de hábito, e isso continua certo. O que pesou contra foi o critério "**não depende de alguém lembrar**", que vem do problema central e que a A não cumpre — e o fato de que, depois da Unidade 2, o sistema passou a ter avisos que **não têm doador nenhum por trás** (a coordenação, o aceite perdido). Um link de WhatsApp não serve a esses dois. Nada impede somar a A depois, como atalho opcional para o doador.

## Consequências

- **Positivas:** a D3 está fechada; o aviso à ONG não depende do doador nem da Marta; as dívidas "ninguém é avisado" do [ADR 0012](0012-rastro-da-mudanca-de-localidade.md) e "a ONG não sabe que perdeu o aceite" do [ADR 0016](0016-liberacao-automatica-do-aceite.md) passam a ter canal; o OBJ-01 ganha o que faltava para a ONG ver a doação a tempo.
- **Negativas / o que abrimos mão:**
  - **O aviso dentro do sistema só é visto por quem abre o sistema.** Sem e-mail marcado, a ONG continua dependendo de olhar.
  - **Justiça entre ONGs (INC-03)**: o aviso chega a todas ao mesmo tempo, mas quem tem alguém olhando o celular continua aceitando primeiro.
  - **Publicar ficou mais lento** na proporção das ONGs da cidade com e-mail marcado, porque o e-mail sai dentro da requisição.
  - **A caixa não tem poda**: um aviso por ONG por doação.
- **Riscos e o que fazer:**
  - *As ONGs não abrirem o sistema e as doações vencerem sem aceite (OBJ-02 piorando)* → somar o push (alternativa B) para quem pedir, usando a mesma caixa de avisos como registro.
  - *Muitas ONGs com e-mail numa cidade grande deixarem a publicação lenta* → mandar os e-mails fora da requisição, pela tarefa agendada ou por fila.

## Rastreabilidade

- **Decisão D3** de [`docs/decisoes-de-projeto.md`](../decisoes-de-projeto.md), com a tabela de trade-offs da seção 2.
- Problema central ("dependente de uma pessoa"); Decisão de análise, alternativa 3 ("começar pela notificação"), adiada desde a Unidade 1; **OBJ-01** e **OBJ-02**; expectativa das ONGs de saber "o que vem, em que quantidade e até quando"; **INC-03**.
- [ADR 0012](0012-rastro-da-mudanca-de-localidade.md) e [ADR 0016](0016-liberacao-automatica-do-aceite.md), que esperavam um canal de aviso; [ADR 0014](0014-recuperacao-de-senha-por-email.md), que deu o `enviarEmail()`.
- História **H-16**, critérios **CA-16.1 a CA-16.7**, em `tests/avisos.test.js`.
