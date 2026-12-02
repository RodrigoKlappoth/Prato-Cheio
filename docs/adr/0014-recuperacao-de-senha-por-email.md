# ADR 0014 — Recuperação de senha por e-mail, e a camada `enviarEmail()`

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-13). Revisa um risco do [ADR 0003](0003-identificacao-por-email-e-senha.md).

## Contexto

O [ADR 0003](0003-identificacao-por-email-e-senha.md) escolheu e-mail e senha e aceitou um preço: "não há 'esqueci minha senha' nesta versão", com o risco "*doador esquece a senha* → recuperação por e-mail entra no backlog; até lá, fala com a coordenação". O [ADR 0006](0006-cadastro-de-ong-com-aprovacao-da-cidade.md) pôs a recuperação como pré-requisito para a rede atender outras cidades: a coordenação de Joinville não tem como saber se quem liga pedindo a senha do Banco de Alimentos é o Banco de Alimentos.

O sistema não manda e-mail nenhum, e não tem serviço de e-mail contratado. Qualquer solução precisa funcionar **hoje, sem serviço**, na máquina de quem desenvolve e no CI, e passar a mandar de verdade quando a chave existir — sem mudar código.

## Alternativas consideradas

**(a) Como provar que quem pede é dono da conta?**

1. **Link com token de uso único, mandado ao e-mail da conta.**
   - Prós: é o que todo mundo já conhece; não depende da coordenação.
   - Contras: precisa de serviço de e-mail; o link vira uma senha temporária que passa pela caixa de entrada.
2. **A coordenação redefine a senha** por um comando de terminal.
   - Prós: nada de e-mail.
   - Contras: volta a fazer da coordenação o gargalo que o [ADR 0010](0010-aprovacao-central-da-conta-de-ong.md) tirou; e a coordenação não tem como conferir quem está ligando.
3. **Código de 6 dígitos por e-mail**, digitado na tela.
   - Prós: funciona quando o e-mail é lido num aparelho e o site está aberto em outro.
   - Contras: seis dígitos são adivinháveis sem limite de tentativas próprio; o link não tem esse problema.

**(b) Como o sistema manda e-mail sem serviço configurado?**

1. **Uma função só, `enviarEmail()`, com o entregador escolhido pelo ambiente**: serviço HTTP com chave; arquivo `emails.log` na máquina de quem desenvolve; caixa de saída em memória nos testes.
2. **Biblioteca SMTP (nodemailer)** e um servidor SMTP.
   - Contras: dependência nova, e SMTP de função serverless costuma ser bloqueado ou lento.

## Decisão

**(a) alternativa 1** e **(b) alternativa 1**, com estas regras:

- **A resposta de "esqueci minha senha" é a mesma** exista a conta ou não: `200` com "se este e-mail tiver conta no Prato Cheio, enviamos um link". Só a conta que existe recebe e-mail. Falha do serviço de e-mail não muda a resposta, e vai para o log do servidor — um erro só para a conta que existe revelaria que ela existe.
- **O token tem 32 bytes aleatórios e o banco guarda só o resumo SHA-256** dele, em `recuperacoes_de_senha`. Quem lê o banco não consegue usar o link. SHA-256 sem sal basta aqui, ao contrário da senha: o token é aleatório e longo, não há dicionário para testar.
- **Vale 30 minutos e uma vez só.** O uso é uma escrita condicional — só marca `usada_em` se o token não foi usado e não expirou —, o mesmo desenho do aceite (RN-02): de dois pedidos com o mesmo link, só um passa.
- **Um pedido novo apaga os anteriores ainda não usados.** O link que vale é o último que chegou.
- **A senha nova passa pela mesma política do cadastro**, e é conferida **antes** de gastar o link: senha curta não queima o token.
- **Trocar a senha pelo link encerra todas as sessões da conta.**
- **O link leva o token no fragmento** (`/#redefinir=…`), que o navegador nunca manda a servidor nenhum — nem ao nosso, nem às fontes do Google pelo cabeçalho `Referer`. A tela tira o token da barra de endereço assim que o lê.
- **O endereço do link vem da configuração** (`URL_DO_SITE`, ou o domínio de produção que a Vercel já informa), **nunca do cabeçalho `Host` do pedido**: quem pede a recuperação escolhe o `Host`, e um link montado com ele mandaria a vítima, com o token dela, para outro site.
- **Entregador por ambiente** (`src/email.js`): com `EMAIL_API_KEY`, a API HTTP do Resend por `fetch`, sem biblioteca nova; sem chave, na máquina de quem desenvolve, uma linha JSON por e-mail em `emails.log`; sem chave, na Vercel, só um aviso no log **sem o conteúdo** — o disco da função é só de leitura, e o conteúdo traria o link em texto puro para o painel. Os testes trocam o entregador por uma caixa de saída em memória (`tests/configurar.js`).

## Consequências

- **Positivas:** o risco "doador esquece a senha" do ADR 0003 tem saída que não passa pela coordenação; o sistema ganhou um jeito único de mandar e-mail, que os avisos às ONGs reaproveitam ([ADR 0017](0017-avisos-dentro-do-sistema.md)); os testes leem o e-mail como a pessoa leria, tirando o link do texto.
- **Negativas / o que abrimos mão:**
  - **Em produção, sem a chave, a recuperação não funciona** — o pedido responde igual, e o e-mail não sai. Configurar `EMAIL_API_KEY` e `EMAIL_REMETENTE` no painel da Vercel é passo de quem tem a conta do serviço.
  - **O Resend só manda de domínio verificado.** Sem domínio próprio, o remetente `onboarding@resend.dev` só entrega ao dono da conta do Resend: serve para demonstrar, não para a rede.
  - **O tempo de resposta ainda pode diferenciar conta existente de inexistente**, porque só a existente grava o token e chama o serviço. Fechar isso pede mandar o e-mail fora da requisição (fila), o que na Vercel é serviço novo.
  - **Pedidos repetidos enchem a caixa de alguém.** O limite de tentativas do [ADR 0015](0015-limite-de-tentativas-de-login.md) vale também para esta rota.
- **Riscos e o que fazer:**
  - *O e-mail da conta estar errado (digitado errado no cadastro)* → a recuperação vai para ninguém. A saída é a coordenação, como antes, e o [ADR 0013](0013-troca-de-email-e-senha-com-a-senha-atual.md) dá à pessoa logada o jeito de corrigir.
  - *O serviço cair* → o erro fica no log do servidor, com o id da conta e sem o token.

## Rastreabilidade

- [ADR 0003](0003-identificacao-por-email-e-senha.md), risco "doador esquece a senha"; [ADR 0006](0006-cadastro-de-ong-com-aprovacao-da-cidade.md), pré-requisito para outras cidades.
- CONF-01: o doador desiste ao primeiro atrito, e "fale com a coordenação" é atrito.
- História **H-13**, critérios **CA-13.1 a CA-13.8**, em `tests/recuperacao.test.js`; entregadores em `tests/email.test.js`.
