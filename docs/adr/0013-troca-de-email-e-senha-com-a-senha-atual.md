# ADR 0013 — Troca de e-mail e senha pela conta, com a senha atual

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-12)

## Contexto

A correção da conta (H-09, [ADR 0011](0011-conta-editavel-e-cidade-na-doacao.md)) deixou de fora, de propósito, o e-mail e a senha: "são a identificação ([ADR 0003](0003-identificacao-por-email-e-senha.md))". O README listava isso no backlog: quem trocou de e-mail, ou quer trocar uma senha que vazou, não tinha saída dentro do sistema.

Essas duas mudanças não são do mesmo tipo que corrigir a cidade. Corrigir a cidade com a sessão de outra pessoa é um estrago pequeno e visível (RN-08). Trocar o e-mail ou a senha com a sessão de outra pessoa é **tomar a conta**: a dona perde o acesso, e quem trocou passa a receber a recuperação de senha ([ADR 0014](0014-recuperacao-de-senha-por-email.md)). A sessão dura 30 dias, e o celular do balcão da padaria fica destravado.

## Alternativas consideradas

1. **Acrescentar e-mail e senha ao `PATCH /api/eu`.**
   - Prós: uma rota, um formulário.
   - Contras: a rota que hoje só pede a sessão passaria a pedir a senha atual às vezes, e o CA-09.5 — "a correção não é uma porta para o que ela não corrige" — teria de ser invertido.
2. **Rota própria, `PATCH /api/eu/acesso`, que exige a senha atual.**
   - Prós: a correção de nome e cidade continua sem senha, como a H-09 combinou; a troca de identificação passa a ter a prova que a sessão sozinha não dá.
   - Contras: mais uma rota e mais um formulário na tela.
3. **Trocar por link enviado ao e-mail**, sem senha atual.
   - Prós: funciona para quem esqueceu a senha.
   - Contras: quem esqueceu a senha já tem a recuperação ([ADR 0014](0014-recuperacao-de-senha-por-email.md)); para trocar o e-mail, o link teria de ir ao e-mail novo **e** ao antigo, e o doador desiste ao primeiro atrito (CONF-01).

## Decisão

Alternativa **2**, com estas regras:

- **A senha atual é obrigatória** em qualquer troca. Errada, a resposta é **`403`** com "a senha atual não confere" — e não `401`, porque a pessoa está identificada pela sessão; `401` faria a tela encerrar a sessão de quem só errou uma letra.
- **O e-mail novo passa pela mesma regra do cadastro**: em minúsculas, com `@`, e único. A unicidade é conferida pela regra e garantida pelo índice do banco: se dois pedidos chegarem juntos, quem perde recebe a mesma mensagem, "este e-mail já tem cadastro".
- **A senha nova passa pela mesma política do cadastro** (8 caracteres) e é guardada com o mesmo `scrypt` com sal. A política virou uma função só, `exigirSenhaValida`, usada no cadastro, aqui e na recuperação.
- **Tudo é conferido antes de qualquer escrita.** Um pedido com e-mail bom e senha nova curta não troca nada.
- **Trocar a senha derruba as outras sessões da conta**, e mantém a de quem trocou. Se a senha está sendo trocada porque vazou, a sessão que o outro já abriu precisa cair junto.
- **Pedido que não troca nada é recusado** (`400`), inclusive o que reenvia o e-mail que já está na conta.

## Consequências

- **Positivas:** a dívida do ADR 0011 sobre e-mail e senha está paga; a H-09 não muda; quem suspeita que a senha vazou tem como expulsar a outra sessão.
- **Negativas / o que abrimos mão:**
  - **O e-mail antigo não é avisado da troca.** Quem toma a conta sabendo a senha atual troca o e-mail sem que a dona saiba. O aviso ao e-mail antigo é uma linha com o `enviarEmail()` do ADR 0014, e ficou de fora para não mandar e-mail sem serviço configurado; está no backlog do README.
  - **O e-mail novo não é confirmado.** Um erro de digitação no e-mail novo deixa a conta sem recuperação de senha até a pessoa entrar e corrigir.
- **Riscos e o que fazer:**
  - *Adivinhar a senha atual com uma sessão roubada* → o limite de tentativas do [ADR 0015](0015-limite-de-tentativas-de-login.md) vale também para esta rota.

## Rastreabilidade

- [ADR 0003](0003-identificacao-por-email-e-senha.md) (identificação por e-mail e senha) e [ADR 0011](0011-conta-editavel-e-cidade-na-doacao.md) (a dívida "e-mail e senha não mudam por aí").
- RN-07 continua valendo inteira: o `PATCH /api/eu` não aprendeu nada novo.
- História **H-12**, critérios **CA-12.1 a CA-12.6**, em `tests/acesso.test.js`.
