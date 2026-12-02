# Prato Cheio — Rodrigo e Henrique

Projeto da disciplina **Análise, Projeto e Desenvolvimento Ágil**.
Conecta doadores de alimentos excedentes a ONGs, antes que a comida se perca.

> Este repositório é a base do produto que evolui nas três unidades:
> walking skeleton (U1) → incremento guiado pelo projeto (U2) → produto refatorado (U3).

## Integrantes
- Rodrigo Xavier — @RodrigoKLappoth
- Henrique Xavier — @Ikeew

## Como rodar

Requisitos: **Node.js 22.13 ou superior** e um banco **PostgreSQL no Neon** (o plano gratuito basta).

> Esta é a **stack preferencial** da disciplina. Se o seu grupo optar por outra, registre o ADR de justificativa e garanta os mesmos compromissos: repositório público com CI verde, rota de saúde, testes por um comando, os três comandos documentados aqui no README e banco relacional migrado para PostgreSQL na Unidade 3.

**1. Configure o banco.** Copie o `.env.example` para `.env` e cole os dois endereços do seu banco, que o painel do Neon mostra no botão *Connect*:

- `DATABASE_URL`: a conexão com `-pooler` no host, usada pelo sistema;
- `DATABASE_URL_UNPOOLED`: a conexão direta, o mesmo host sem `-pooler`, usada pelas migrations.

O `.env` fica só na sua máquina, porque o git ignora esse arquivo. Nunca coloque a senha real no `.env.example`, que vai para o repositório público.

As outras variáveis do `.env.example` são opcionais na sua máquina:

| Variável | Para quê | Sem ela |
|---|---|---|
| `EMAIL_API_KEY` | chave do [Resend](https://resend.com), para mandar e-mail de verdade ([ADR 0014](docs/adr/0014-recuperacao-de-senha-por-email.md)) | na sua máquina, cada e-mail vai para `emails.log` (o git ignora); na Vercel, o e-mail não sai e o log diz por quê |
| `EMAIL_REMETENTE` | remetente dos e-mails; o Resend só aceita domínio verificado | `Prato Cheio <onboarding@resend.dev>`, que só entrega ao dono da conta do Resend |
| `EMAIL_ARQUIVO` | onde gravar os e-mails sem serviço | `emails.log` |
| `URL_DO_SITE` | endereço usado no link do e-mail de recuperação | na Vercel, o domínio de produção; na sua máquina, `http://localhost:3000` |
| `CRON_SECRET` | chave da tarefa diária que a Vercel chama ([ADR 0016](docs/adr/0016-liberacao-automatica-do-aceite.md)) | `GET /api/tarefas/diaria` responde `503`. A liberação do aceite em 4 h não depende dela |

**Para recuperar a senha na sua máquina**, sem serviço de e-mail: peça o link em *Esqueci minha senha* e copie-o da última linha do `emails.log`.

**2. Rode:**

```bash
npm install          # instala e gera o cliente do Prisma
npm run db:migrar    # cria ou atualiza as tabelas no Neon
npm run coordenacao:criar -- "Marta" marta@pratocheio.org senha-segura SC "Joinville"
npm start            # sobe em http://localhost:3000
npm test             # roda todos os testes, sem usar o Neon
npm run test:regras  # só regras e rotas
npm run test:tela    # só a tela (jsdom contra o servidor local, sem navegador)
npm run dev          # sobe recarregando a cada alteração
npm run tarefa:diaria   # libera aceites com mais de 4 h e limpa o que venceu (a Vercel roda 1x por dia)
```

**Quem cria cada conta.** Doadores e ONGs criam a própria conta na tela, escolhendo *Sou doador* ou *Sou ONG* e informando **estado e cidade** numa lista ([ADR 0009](docs/adr/0009-estado-e-cidade-escolhidos-em-lista.md)). A conta de ONG nasce **pendente** e só aceita doações depois que a coordenação aprova ([ADR 0006](docs/adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md)) — por isso o comando acima, que cria uma conta de coordenação, é o único cadastro que precisa do terminal.

Para criar uma ONG já aprovada, sem passar pela fila:

```bash
npm run ong:criar -- "Banco de Alimentos" contato@banco.org senha-segura SC "Joinville"
```

**Para demonstrar o sistema**, o comando abaixo deixa o banco num estado pronto: uma coordenação, dois doadores em cidades diferentes, duas ONGs aprovadas — uma delas mudou de cidade depois de aprovada —, duas ONGs pendentes e seis doações em estados diferentes do ciclo de vida, todas com a senha `12345678`.

```bash
npm run semear -- --confirmar   # ATENÇÃO: apaga todas as contas e doações do banco do .env
```

Ele cria tudo chamando as mesmas funções que a tela chama, e não por `INSERT` direto — então não consegue montar um estado que o sistema não produziria.

Para ver os três papéis ao mesmo tempo, use uma janela normal, uma anônima e uma de outro navegador.

Os testes rodam num **PostgreSQL em memória** (PGlite), criado a partir das mesmas migrations que vão para o Neon. Eles não precisam de internet nem de senha e nunca tocam no banco de verdade.

## O banco: PostgreSQL no Neon, com Prisma

| Unidade | Banco | Como |
|---|---|---|
| 1 — Análise | SQLite (`node:sqlite`, embutido) | walking skeleton, sem nada para instalar |
| 2 — Projeto | **PostgreSQL no Neon** | Prisma com migrations versionadas. A troca, prevista para a U3, foi antecipada porque o deploy na Vercel depende dela |
| 3 — Construção | PostgreSQL no Neon | — |

- **O modelo** das tabelas está em `prisma/schema.prisma`: usuários, sessões, doações, as mudanças de localidade das contas e as revisões delas, os eventos da doação, os avisos, os links de recuperação de senha e os contadores de tentativa de login.
- **Cada mudança** no modelo vira uma pasta em `prisma/migrations/` com o SQL, que entra no Pull Request junto com o código.
- **Para mudar o modelo:** edite o `schema.prisma` e rode `npm run db:nova-migration -- nome-da-mudanca`. Faça isso com um branch de desenvolvimento do Neon no `.env`, nunca com o banco que a rede usa. No Prisma 7 esse comando não regenera mais o cliente: rode `npx prisma generate` em seguida (ou `npm install`). Depois, `npm run db:migrar` aplica a mudança em cada banco.
- **Para ver o que falta aplicar:** `npx prisma migrate status`.
- **As consultas** ficam só em `src/repositorio.js`: as regras de negócio não sabem qual é o banco.

Os porquês estão nos ADRs [0005](docs/adr/0005-postgresql-no-lugar-do-sqlite.md) (PostgreSQL no lugar do SQLite), [0001](docs/adr/0001-banco-postgresql-no-neon.md) (Neon) e [0004](docs/adr/0004-prisma-e-migrations.md) (Prisma e migrations). A troca de banco está registrada em [`docs/refatoracoes.md`](docs/refatoracoes.md).

## Estrutura

```
src/server.js          entrypoint (npm start)
src/app.js             página inicial, rotas da API e cookie da sessão
src/doacoes.js         regras das doações: publicar, listar, aceitar, retirar e cancelar (RN-01 a RN-05)
src/usuarios.js        regras de conta: cadastro, login, sessão, papéis, aprovação da ONG, correção da própria conta, troca de e-mail e senha, recuperação de senha, o rastro da mudança de cidade, a revisão e a ida e volta (H-04 a H-06, H-09, H-11 a H-13, H-17 a H-19)
src/tentativas.js      limite de tentativas de login (H-14)
src/liberacao.js       liberação automática do aceite em 4 h (H-15)
src/avisos.js          avisos dentro do sistema, com e-mail opcional (H-16, H-17)
src/email.js           enviarEmail(): Resend, emails.log ou caixa de saída dos testes
src/tarefas.js         a tarefa diária da Vercel
src/regras.js          peças comuns: erro com status, login exigido, id válido, campos obrigatórios e o dia de hoje em São Paulo
src/localidades.js     onde a rede atende: estados e cidades (RN-06)
src/repositorio.js     acesso ao banco (Prisma Client)
src/db.js              conexão com o PostgreSQL
prisma/schema.prisma   modelo das tabelas
prisma/migrations/     SQL de cada mudança no banco
prisma.config.js       configuração do Prisma (lê o .env)
scripts/criar-ong.js   cria conta de ONG já aprovada (npm run ong:criar)
scripts/criar-coordenacao.js  cria a coordenação de uma cidade (npm run coordenacao:criar)
scripts/criar-conta.js parte comum dos dois comandos acima
scripts/semear.js      apaga e recria contas e doações para demonstração (npm run semear)
scripts/tarefa-diaria.js  a tarefa diária pelo terminal (npm run tarefa:diaria)
public/                interface para celular: index.html, estilo.css e tela.js
vercel.json            região da função (gru1, São Paulo) e a tarefa diária
tests/                 testes automatizados (PostgreSQL em memória)
tests/tela/            testes da tela: jsdom rodando o tela.js contra o servidor local
docs/analise.md        documento de análise   (Trabalho 1)
docs/experimento-h1.md protocolo do experimento H1 (Trabalho 1)
docs/projeto.md        documento de projeto   (Trabalho 2): resumo de todas as decisões
docs/decisoes-de-projeto.md decisões da U2: alternativas, trade-offs e justificativa
docs/adr/              decisões arquiteturais (Trabalho 2)
docs/validacao.md      validação e testes     (Trabalho 3)
docs/refatoracoes.md   refatorações feitas    (Trabalho 3)
docs/demo.md           roteiro da demo        (Trabalho 3)
docs/retrospectivas/   retrospectiva de cada iteração
.github/workflows/     pipeline de CI
```

## Como trabalhar (fluxo de Pull Request)

A partir da Unidade 2, **nada entra direto na `main`**:

```bash
git checkout -b historia/ong-aceita-doacao
# ... implementa, escreve o teste, roda npm test ...
git commit -m "ONG aceita uma doação e ela sai da lista"
git push -u origin historia/ong-aceita-doacao
```

Abra o Pull Request no GitHub, preencha o template, espere o **CI ficar verde** e
peça a revisão de **outro integrante**. Só então faça o merge.

Mudou o banco? A pasta nova em `prisma/migrations/` entra no mesmo Pull Request, e depois do merge alguém roda `npm run db:migrar` para aplicar a mudança no Neon.

## Definição de pronto

Nosso acordo sobre o que "pronto" significa. Vale para cada história, e é a lista que o revisor confere antes do merge. Ela não tem meio-termo: se falta uma linha, a história **não está pronta** — fica no Pull Request, e não na `main`.

Ela nasceu das três coisas que mais nos custaram caro até agora: regra combinada e não escrita (a RN-03 ficou uma unidade inteira sem código), critério de aceite sem teste com nome, e dívida percebida e não registrada.

**A história funciona**

1. O que a história promete acontece **pela tela**, de ponta a ponta, entrando com o papel de quem vai usar — e não só pela API.
2. **Cada critério de aceite tem um teste automatizado**, e o nome desse teste está escrito ao lado do critério em [`docs/analise.md`](docs/analise.md). Critério sem teste com nome não conta.
3. **O teste novo tem dente:** antes de aceitá-lo, desligamos a regra que ele cobre e vimos o teste falhar. Teste que passa com a regra desligada não está testando nada.
4. **A recusa é parte da história:** o que a regra proíbe tem teste, com o status certo — `400` para regra de negócio, `401` sem login, `403` para papel, conta ou cidade sem permissão — e a mensagem diz à pessoa o que fazer.

**O código entra pelo caminho combinado**

5. `npm test` passa **inteiro** na máquina de quem escreveu, e não só o arquivo novo.
6. Branch, Pull Request com o template preenchido, **CI verde** e **revisão do outro integrante**. Nada entra direto na `main`.
7. Mudou o modelo? A pasta da migration está **no mesmo Pull Request**, e o PR diz como aplicá-la.
8. Os comentários no código explicam **por que**, não o que; não sobrou código morto, `console.log` de depuração nem trecho comentado "para depois".

**O que decidimos fica registrado**

9. Decisão que tinha alternativa virou **ADR**, com as alternativas e o que abrimos mão. Se ela substitui uma decisão anterior, o ADR antigo é revisado dizendo **qual premissa caiu** — a decisão velha não é apagada.
10. O **README está atualizado**: o que ficou pronto, o que saiu do backlog e o que entrou nele.
11. **Dívida que descobrimos e não pagamos está escrita** — no backlog daqui ou nas consequências do ADR. Dívida lembrada de cabeça não existe.
12. **Uso de IA registrado no Pull Request:** o que ela gerou, o que mantivemos, o que mudamos e por quê.

**Está no ar**

13. Depois do merge, a versão publicada na Vercel sobe e `/api/saude` responde.
14. A migration foi aplicada no Neon (`npm run db:migrar`) e `npx prisma migrate status` não mostra nada pendente.

## O que já está pronto e o que falta

**Pronto no Trabalho 1 (walking skeleton):** a história zero funciona ponta a ponta —
**um doador publica uma doação → uma ONG vê a doação → a ONG a aceita e ela sai da lista.**

**Pronto na Unidade 2:**
- **Identificação por e-mail e senha** (H-04, [ADR 0003](docs/adr/0003-identificacao-por-email-e-senha.md)). Cada pessoa tem conta, a senha é guardada só como hash, a sessão dura 30 dias, e cada doação registra quem publicou e quem aceitou.
- **Banco PostgreSQL no Neon, com Prisma** ([ADR 0001](docs/adr/0001-banco-postgresql-no-neon.md), [ADR 0004](docs/adr/0004-prisma-e-migrations.md)).
- **No ar na Vercel:** [prato-cheio-sigma.vercel.app](https://prato-cheio-sigma.vercel.app) ([ADR 0002](docs/adr/0002-hospedagem-na-vercel.md)). Cada merge na `main` publica uma versão nova.
- **Cadastro de ONG com aprovação da coordenação** (H-05 e H-06, [ADR 0006](docs/adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md) e [ADR 0010](docs/adr/0010-aprovacao-central-da-conta-de-ong.md)). A ONG se cadastra na tela e a conta nasce pendente: ela entra, vê as doações, mas o aceite só libera depois da aprovação (RN-04). A coordenação é um papel novo, que vê os pedidos de **qualquer cidade da rede**, aprova ou recusa, e cada decisão fica gravada com quem decidiu e quando.
- **Estado e cidade em toda conta, escolhidos numa lista** (H-08, RN-06, [ADR 0009](docs/adr/0009-estado-e-cidade-escolhidos-em-lista.md)). A ONG vê e aceita só as doações da cidade dela, e a doação herda a cidade de quem publicou. A cidade deixou de ser digitada: antes, `"Joinvile"` com uma letra a menos criava uma conta que não encontrava a rede, sem erro nenhum.
- **Doação vencida não circula** (H-03, RN-03, [ADR 0007](docs/adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md)). Era a última regra de negócio escrita na Unidade 1 e sem código. Quem vence hoje ainda aparece o dia inteiro; "hoje" é o dia em **São Paulo**, e não o do servidor, que roda em UTC. O prazo no passado é recusado na publicação.
- **Retirada confirmada e aceite cancelado** (H-07, RN-05, [ADR 0008](docs/adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md)). A ONG confirma a retirada ou devolve a doação para a lista das outras, e cada papel vê o seu histórico. Com `aceita_em` e `retirada_em`, o **OBJ-01 passou a ser calculável** — era o indicador que define o problema do projeto e que nenhuma versão anterior conseguia medir.
- **Tela nova, pensada para o celular.** Tem entrar e criar conta — escolhendo doador ou ONG —, publicar com confirmação e erro visível, as doações recentes do doador, a lista da ONG com o botão de aceitar e o que ela já aceitou, e a tela de pedidos da coordenação.
- **Decisões de projeto** em [`docs/decisoes-de-projeto.md`](docs/decisoes-de-projeto.md): três decisões que o caso exige, cada uma com duas alternativas, a tabela de trade-offs da D3 e a justificativa ligada à nossa análise. O resumo de todas as decisões, inclusive as que já tomamos, está em [`docs/projeto.md`](docs/projeto.md).
- **Dez ADRs em `docs/adr/`.** O [0005](docs/adr/0005-postgresql-no-lugar-do-sqlite.md) registra por que trocamos o SQLite pelo PostgreSQL e foi **revisado nesta entrega** com as evidências de três mudanças de modelo feitas depois da migração. O [0006](docs/adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md) revisa o [0003](docs/adr/0003-identificacao-por-email-e-senha.md) e agora está implementado. São quatro novos: [0007](docs/adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md) e [0008](docs/adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md) fecham as decisões D1 e D2; [0009](docs/adr/0009-estado-e-cidade-escolhidos-em-lista.md) põe estado e cidade em toda conta; e [0010](docs/adr/0010-aprovacao-central-da-conta-de-ong.md) **substitui uma regra do 0006 no mesmo dia em que a implementamos** — a aprovação deixou de ser por cidade, porque a rede tem uma coordenação só e o pedido de uma cidade sem coordenador ficava esperando ninguém.
- **Documento da entrega** em [`docs/projeto.md`](docs/projeto.md): histórias implementadas, decisões, os três requisitos não funcionais e os critérios de validação. A retrospectiva está em [`docs/retrospectivas/2.md`](docs/retrospectivas/2.md), e a v3 do diagrama de estados, em [`docs/diagramas/`](docs/diagramas/README.md).

**Pronto na Unidade 3:**
- **A conta é editável, e a doação guarda a cidade em que foi publicada** (H-09, RN-07, [ADR 0011](docs/adr/0011-conta-editavel-e-cidade-na-doacao.md)). Quem escolheu a cidade errada no cadastro corrige na própria tela, em **Conta**: era a primeira dívida registrada do [ADR 0009](docs/adr/0009-estado-e-cidade-escolhidos-em-lista.md), e até aqui a saída era criar outra conta ou alguém corrigir no banco. E-mail, senha, papel e situação **não** mudam por aí, e a cidade não muda com doação em circulação. A história derrubou uma premissa do ADR 0009: a doação **herdava** a cidade pela conta de quem publicou, e com a conta editável isso faria a doação da semana passada trocar de cidade hoje — agora ela guarda `estado` e `cidade` próprios, copiados no instante da publicação.
- **O rastro da mudança de cidade** (H-11, RN-08, [ADR 0012](docs/adr/0012-rastro-da-mudanca-de-localidade.md)). Toda mudança de estado ou cidade de uma conta fica gravada — de onde, para onde e quando —, e a coordenação vê, na tela dela, as contas de ONG **aprovadas** que mudaram de cidade **depois** da aprovação, para manter a aprovação ou recusar a conta. Era a dívida que o [ADR 0011](docs/adr/0011-conta-editavel-e-cidade-na-doacao.md) registrou na própria entrega da conta editável: a aprovação é dada olhando uma cidade, e a conta podia passar a dizer outra sem deixar marca. Corrigir a cidade continua livre; o que mudou é que não é mais invisível.
- **Definição de pronto do grupo**, [acima](#definição-de-pronto), escrita a partir do que nos custou caro nas duas primeiras unidades.
- **Trocar o e-mail e a senha** em Minha conta, confirmando com a senha atual (H-12, [ADR 0013](docs/adr/0013-troca-de-email-e-senha-com-a-senha-atual.md)). Trocar a senha derruba as outras sessões.
- **Recuperar a senha por e-mail** (H-13, [ADR 0014](docs/adr/0014-recuperacao-de-senha-por-email.md)): link de uso único, válido por 30 minutos, com o token guardado só como resumo. A resposta é a mesma exista a conta ou não. O sistema ganhou uma camada só para mandar e-mail, `enviarEmail()`.
- **Limite de tentativas de login** (H-14, [ADR 0015](docs/adr/0015-limite-de-tentativas-de-login.md)): 5 erros em 15 minutos, pelo mesmo e-mail e IP, bloqueiam por 15 minutos, com `429` e a mesma mensagem para conta que existe ou não. O contador fica no banco, porque a função da Vercel não tem memória.
- **O aceite sem retirada em 4 horas volta para a lista** (H-15, [ADR 0016](docs/adr/0016-liberacao-automatica-do-aceite.md)). Era a alternativa A da D2. A varredura acontece em toda leitura de doações, e uma tarefa diária da Vercel cobre o que ninguém lê. Cada liberação fica em `eventos_de_doacao`, e a ONG é avisada.
- **A D3 está decidida: as ONGs da cidade são avisadas da doação nova** (H-16, [ADR 0017](docs/adr/0017-avisos-dentro-do-sistema.md)), por um aviso gravado no sistema, com contador no topo da tela, e por e-mail para quem marcar. Nenhuma das duas alternativas da tabela: a terceira serve também aos avisos sem doador por trás.
- **A coordenação é avisada da mudança de cidade, revisa o alerta sem reaprovar e vê a ida e volta** (H-17 a H-19, [ADR 0018](docs/adr/0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md)): "Está tudo bem" grava quem revisou e quando sem mexer na aprovação, e a ONG que saiu e voltou em até 30 dias aparece em **Foram e voltaram**.
- **Os 295 municípios de Santa Catarina na lista** (H-20, [ADR 0019](docs/adr/0019-todas-as-cidades-de-santa-catarina.md)), com os nomes do IBGE; as 61 de antes foram conferidas letra por letra.
- **Testes da tela** ([ADR 0020](docs/adr/0020-testes-da-tela-com-jsdom.md)): o `tela.js` roda no jsdom contra o servidor de verdade. O primeiro deles achou um defeito em produção — depois do aceite, o botão de confirmar a retirada só aparecia recarregando a página.
- **A função da Vercel roda em São Paulo** (`gru1`, no `vercel.json`), a mesma região do banco ([ADR 0002](docs/adr/0002-hospedagem-na-vercel.md)).

A fatia atravessa todas as camadas de propósito — é isso que faz dela um *walking skeleton*:

| Passo da história | Tela (`public/`) | Rota (`src/app.js`) | Regra | Banco (`src/repositorio.js`) |
|---|---|---|---|---|
| Doador entra ou cria a conta | formulários **Entrar** e **Criar conta** | `POST /api/login`, `POST /api/cadastro` | `src/usuarios.js` — senha com hash, sessão de 30 dias, e o cadastro da tela cria só doador ou ONG (H-04) | tabelas `usuarios` e `sessoes` |
| Doador publica | formulário **Publicar doação** | `POST /api/doacoes` | `criarDoacao` — só doador; exige tipo, quantidade e validade (RN-01) | `inserir` — grava quem publicou |
| ONG vê a lista | lista **Doações disponíveis** | `GET /api/doacoes` | `listarDisponiveis` — exige login, e filtra pela cidade da conta (RN-06) | `listarDisponiveis` — só `disponivel`, no prazo e da mesma cidade do doador |
| ONG aceita | botão **Aceitar doação** | `POST /api/doacoes/:id/aceitar` | `aceitar` — só ONG **aprovada**, doação **no prazo** e **da mesma cidade**; o nome vem da conta | `aceitar` — altera só se ainda estiver `disponivel` e `validade >= hoje`, numa única instrução (RN-02, RN-03) |
| ONG cria a conta | escolha **Sou ONG** + estado e cidade | `POST /api/cadastro`, `GET /api/localidades` | `cadastrarPeloSite` — conta de ONG nasce pendente (RN-04) e a localidade é validada contra a lista (RN-06) | `inserirUsuario` — grava estado, cidade e situação |
| Coordenação aprova | tela **Pedidos de conta** | `GET /api/ongs/pendentes`, `POST /api/ongs/:id/aprovar` e `/recusar` | `listarOngsPendentes` e `avaliarOng` — só a coordenação, de qualquer cidade da rede | `listarOngsPorSituacao` e `avaliarConta` — grava quem decidiu e quando |
| ONG retira ou devolve | botões **Confirmar retirada** e **Cancelar aceite** | `POST /api/doacoes/:id/retirar` e `/cancelar` | `confirmarRetirada` e `cancelarAceite` — só a ONG que aceitou (RN-05) | `registrarRetirada` grava `retirada_em`; `devolverParaDisponivel` apaga o aceite |
| Cada um corrige a própria conta | tela **Minha conta** | `PATCH /api/eu` | `editarConta` — muda nome, estado e cidade; confere a cidade na lista, barra a troca com doação em circulação (RN-07) e grava a mudança de localidade (RN-08) | `atualizarConta` grava só esses três campos; `inserirMudancaDeLocalidade` grava de onde, para onde e quando |
| Coordenação vê quem mudou de cidade | bloco **Mudaram de cidade**, na tela da coordenação | `GET /api/ongs/mudancas-de-cidade` | `listarOngsQueMudaramDeCidade` — ONG aprovada cuja cidade de hoje é diferente da cidade em que foi aprovada; uma linha por conta (RN-08) | `listarMudancasDeOngsAprovadas` — o rastro das contas de ONG aprovadas |
| Cada um troca e-mail e senha | cartão **E-mail e senha**, em Minha conta | `PATCH /api/eu/acesso` | `trocarAcesso` — exige a senha atual (403 se errada), mesma política do cadastro, derruba as outras sessões | `atualizarAcesso`, `apagarSessoesDaConta` |
| Quem esqueceu a senha cria outra | **Esqueci minha senha** e o link `/#redefinir=…` | `POST /api/senha/esqueci`, `POST /api/senha/redefinir` | `pedirRecuperacao` e `redefinirSenha` — mesma resposta com ou sem conta, token de uso único por 30 min | tabela `recuperacoes_de_senha`, só com o resumo do token |
| Ninguém adivinha senha | mensagem de bloqueio no **Entrar** | `POST /api/login` | `src/tentativas.js` — 5 falhas em 15 min por e-mail e IP bloqueiam por 15 min (429) | tabela `limites_de_tentativa` |
| Aceite esquecido volta para a lista | horário-limite no cartão da ONG | toda rota de doações; `GET /api/tarefas/diaria` | `liberarAceitesVencidos` — 4 h depois do aceite, idempotente | `liberarAceitesAceitosAte` grava em `eventos_de_doacao` |
| As ONGs ficam sabendo | botão **Avisos** com contador, e o e-mail opcional em Minha conta | `GET /api/avisos`, `POST /api/avisos/lidos` | `src/avisos.js` — doação nova para as ONGs aprovadas da cidade; aceite liberado; mudança de cidade para a coordenação | tabela `avisos` |
| A coordenação revisa e vê a ida e volta | **Está tudo bem** e o bloco **Foram e voltaram** | `POST /api/ongs/:id/revisar-mudanca`, `GET /api/ongs/idas-e-voltas` | `revisarMudancaDeCidade` e `listarOngsQueForamEVoltaram` — referência é a última entre aprovação e revisão; janela de 30 dias | tabela `revisoes_de_localidade` |
| Cada um vê o que já passou | listas **Suas doações recentes** e **Suas doações aceitas** | `GET /api/doacoes/recentes` | `listarRecentes` — o doador vê o que publicou, a ONG o que aceitou | `listarPublicadasPor` e `listarAceitasPor` |

Cada critério de aceite em `docs/analise.md` aponta para um teste com nome. São **183 testes**, todos passando — eram 96 no começo da última entrega:

- **170 de regras e rotas** (`npm run test:regras`): 8 em `tests/doacoes.test.js`, 12 em `tests/contas.test.js`, 13 em `tests/aprovacao.test.js`, 7 em `tests/prazo.test.js`, 14 em `tests/historico.test.js`, 9 em `tests/localidade.test.js`, 18 em `tests/conta.test.js`, 12 em `tests/rastro.test.js`, 10 em `tests/acesso.test.js`, 9 em `tests/recuperacao.test.js`, 4 em `tests/email.test.js`, 9 em `tests/tentativas.test.js`, 11 em `tests/liberacao.test.js`, 9 em `tests/avisos.test.js`, 17 em `tests/coordenacao.test.js`, 4 em `tests/cidades.test.js` e 4 em `tests/deploy.test.js`, que conferem o que a Vercel exige.
- **13 da tela** (`npm run test:tela`): 9 fluxos em `tests/tela/fluxos.test.js` e 4 em `tests/tela/funcoes.test.js`.

**83 deles verificam que o sistema recusa algo:** erro de regra vira `400`, falta de login vira `401`, papel, conta, cidade ou senha atual sem permissão vira `403`, tentativa demais vira `429`, e a tarefa diária sem chave configurada vira `503`.

**Falta (backlog):**
- **Configurar no painel da Vercel** o que o código já espera: `EMAIL_API_KEY` e `EMAIL_REMETENTE` (com um domínio verificado no Resend), `CRON_SECRET`, e conferir que a região da função ficou `gru1` depois do próximo deploy. Sem a chave de e-mail, a recuperação de senha responde normalmente e o e-mail não sai.
- **Aplicar as 6 migrations novas no Neon** (`npm run db:migrar`) depois do merge.
- **Executar o experimento H1** com 8 doadores reais. O requisito de publicar em 30 segundos ainda é uma suposição ([`docs/experimento-h1.md`](docs/experimento-h1.md)).
- **Avisar o e-mail antigo quando o e-mail da conta é trocado**, e confirmar o e-mail novo antes de valer ([ADR 0013](docs/adr/0013-troca-de-email-e-senha-com-a-senha-atual.md)).
- **Mandar os e-mails fora da requisição.** Hoje o aviso por e-mail e a recuperação saem dentro do pedido: publicar fica mais lento com muitas ONGs marcando e-mail, e o tempo de resposta do "esqueci minha senha" ainda difere entre conta que existe e que não existe ([ADR 0014](docs/adr/0014-recuperacao-de-senha-por-email.md), [ADR 0017](docs/adr/0017-avisos-dentro-do-sistema.md)).
- **Push no celular**, para a ONG que não abre o sistema nem marca e-mail (alternativa B da D3, [ADR 0017](docs/adr/0017-avisos-dentro-do-sistema.md)).
- **Ligar a ida e volta às doações aceitas na outra cidade** — a lista diz que a conta saiu e voltou, não o que ela fez fora ([ADR 0018](docs/adr/0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md)).
- **Aprovação por cidade de volta**, quando a rede tiver pessoa de coordenação em mais de uma cidade ([ADR 0010](docs/adr/0010-aprovacao-central-da-conta-de-ong.md)).

**Limitações conhecidas:**
- O limite de tentativas é por e-mail **e** IP: quem tem muitos IPs ainda tenta muitas vezes ([ADR 0015](docs/adr/0015-limite-de-tentativas-de-login.md)).
- A ONG que combinou buscar no dia seguinte perde o aceite depois de 4 horas, e a que buscou sem confirmar também ([ADR 0016](docs/adr/0016-liberacao-automatica-do-aceite.md)).
- Os testes da tela não veem CSS nem layout; isso continua conferido à mão no celular ([ADR 0020](docs/adr/0020-testes-da-tela-com-jsdom.md)).

Detalhes em "Fora do escopo" e "Riscos" de `docs/analise.md`.

## Uso de IA

A IA pode participar da produção, mas o grupo é responsável por verificar, testar,
corrigir e **defender** o resultado. Registre em cada Pull Request o que foi gerado
com IA e o que vocês alteraram.
