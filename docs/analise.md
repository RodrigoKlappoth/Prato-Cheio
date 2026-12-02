# Documento de Análise — Prato Cheio

*Trabalho 1 · máximo 4 páginas · entrega na Aula 5*

## Problema central

A rede da Marta já funciona — por WhatsApp. O doador avisa no grupo quando sobra comida, as ONGs respondem quando veem, e a Marta arbitra quem retira. O canal só funciona enquanto ela está online, não guarda quem ficou com o quê e não deixa rastro para a vigilância sanitária.

**Enunciado:** comida boa e disponível vence antes de chegar a quem precisa porque a oferta e a demanda só se encontram por um canal informal, dependente de uma pessoa, sem registro do que foi combinado.

O que **não** é o problema: falta de comida excedente (ela existe), falta de ONGs (elas existem) e falta de vontade de doar (o doador doa, se for rápido). O gargalo é a **coordenação entre o momento em que a comida fica disponível e o momento em que alguém a busca** — é por isso que OBJ-01 mede horas, não cadastros.

## Incertezas

O que ainda não sabemos, e como cada coisa se resolve. Nem toda incerteza vira experimento: algumas se resolvem com uma conversa, outras só aparecem em operação real.

| # | Incerteza | Como se resolve |
|---|---|---|
| INC-01 | Quanto atrito de cadastro o doador tolera antes de simplesmente descartar a comida | **Experimento** — é a hipótese H1 desta análise |
| INC-02 | O que a vigilância sanitária exige *por norma* e o que é interpretação nossa da fala da Renata | Conversa com a vigilância + leitura da norma, antes da Unidade 3 |
| INC-03 | Se "quem chega primeiro leva" (RN-02) é aceito pelas ONGs ou favorece quem tem alguém sempre olhando o celular | Conversa com 3 ONGs da rede; se for problema, vira história de fila/rodízio na U2 |
| INC-04 | Volume real de doações por dia — define se uma lista única em tela basta ou se precisa de filtro/busca | Só em operação; medir nas duas primeiras semanas |
| INC-05 | O que acontece quando a ONG aceita e não retira | Fora do escopo da U1; entra no backlog como história de cancelamento/no-show. **Respondida na U2:** a ONG cancela o aceite e a doação volta para a lista (H-07, [ADR 0008](adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md)). **Fechada na U3:** a ONG que não cancela nem retira perde o aceite em 4 horas, e a doação volta sozinha (H-15, [ADR 0016](adr/0016-liberacao-automatica-do-aceite.md)) |

## Stakeholders

Todo mundo que afeta ou é afetado pela solução — não só quem usa a tela.

### Mapa por interesse × influência

|                    | **Influência alta**                                   | **Influência baixa**                                |
| ------------------ | ----------------------------------------------------- | --------------------------------------------------- |
| **Interesse alto** | *Gerenciar de perto:* Marta (coordenadora), ONGs e cozinhas comunitárias | *Manter informado:* voluntários entregadores, pessoas atendidas |
| **Interesse baixo**| *Manter satisfeito:* vigilância sanitária, patrocinador da rede, doadores | *Monitorar:* comunidade e imprensa local            |

**Por que os doadores estão em "interesse baixo, influência alta":** doar excedente não é o negócio deles, é o fim do expediente. O interesse é frágil e a qualquer atrito eles saem — mas sem eles não há produto. É exatamente essa combinação que produz o conflito registrado adiante.

### Detalhamento

| Stakeholder | Tipo | Interesse | Influência | O que espera |
|---|---|---|---|---|
| Marta — coordenadora da rede | Patrocinadora / operação | Alto | Alta | Que a rede funcione sem depender do WhatsApp dela; aceitar o máximo de doadores possível |
| ONGs e cozinhas comunitárias | Usuário | Alto | Média-alta | Saber com antecedência o que vem, em que quantidade e até quando pode ser retirado |
| Doadores — restaurantes, padarias, mercados | Usuário | Baixo-médio | Alta | Publicar a doação em segundos, sem burocracia e sem risco de responsabilização |
| Voluntários entregadores | Operação | Alto | Baixa | Endereço, horário e volume claros antes de sair para a coleta |
| Vigilância sanitária | Regulador | Baixo | Alta | Rastreabilidade: o que foi doado, por quem, quando e em que condição — pode barrar tudo |
| Pessoas atendidas | Usuário indireto / beneficiário | Alto | Baixa | Comida em condição segura, com regularidade |
| Patrocinador da rede (edital, prefeitura, doador financeiro) | Patrocinador | Baixo-médio | Alta | Números que provem impacto para justificar o financiamento |
| Comunidade e imprensa local | Externo | Baixo | Baixa | Transparência sobre o destino das doações |

**O que quase esquecemos:** a vigilância sanitária. Ela não usa o sistema, não paga por ele e não tem interesse no sucesso da rede — mas é a única que pode inviabilizar o produto inteiro.

## Objetivos de impacto

Resultado no mundo (*outcome*), não funcionalidade entregue (*output*). Linha de base a medir nas duas primeiras semanas de operação real; as metas são revisadas depois da primeira medição.

| # | Objetivo | Indicador | Meta | Prazo |
|---|---|---|---|---|
| OBJ-01 | Reduzir o tempo entre a comida ficar disponível e ser coletada | Mediana de horas entre a publicação da doação e a confirmação da retirada | ≤ 4 horas | 3 meses após entrar no ar |
| OBJ-02 | Reduzir o descarte de comida boa nos doadores da rede | % de doações publicadas que vencem sem nenhuma ONG aceitar | ≤ 10% | 3 meses |
| OBJ-03 | Aumentar as refeições que chegam a quem precisa | Porções coletadas por mês pelas ONGs da rede | +30% sobre a linha de base | 6 meses |

**Falsos objetivos que descartamos:** "lançar o app", "ter 10 telas prontas", "cadastrar 50 doadores". São entregas (*output*) — cabe cumprir os três e não mover nenhum dos indicadores acima.

## Conflitos de prioridade

### CONF-01 — Velocidade do cadastro × rastreabilidade sanitária

**Falas que se contradizem**

- **Seu Paulo, dono da padaria (doador):** "No fim do expediente eu tenho 30 segundos. Se tiver formulário para preencher, eu jogo fora e pronto."
- **Renata, fiscal da vigilância sanitária (regulador):** "Sem registro de tipo, quantidade, condição de conservação e prazo de consumo, essa doação não é rastreável. Se alguém passar mal, a rede responde."

**O conflito, por escrito:** cada campo obrigatório no cadastro aumenta a rastreabilidade exigida pelo regulador e, ao mesmo tempo, aumenta a chance de o doador desistir e descartar a comida. Um stakeholder de alta influência quer *menos* dado; outro, também de alta influência, quer *mais*. Não há solução que atenda os dois integralmente.

**Critério de decisão adotado:** um campo só é obrigatório se (a) for exigido por norma sanitária, ou (b) a ONG não conseguir decidir se aceita a doação sem ele. Todo o resto é opcional e pode ser preenchido depois da publicação. Na dúvida entre um campo a mais e um doador a menos, **o campo fica fora** — exceto quando cai em (a).

**Consequência concreta:** o cadastro fica com três campos obrigatórios — tipo, quantidade e prazo de retirada (RN-01). Origem, condição de conservação e observações entram como opcionais, com valores padrão por doador recorrente.

**Quem perde o quê:**
- O doador perde ~20 segundos que gostaria de não gastar.
- A vigilância não recebe, na primeira versão, o registro de temperatura e horário de preparo — assumimos esse risco de forma explícita e ele entra na seção de Riscos.
- A ONG perde a antecedência que gostaria de ter: só sabe o que vem quando é publicado.

**Como saberemos que erramos:** se mais de 20% dos cadastros iniciados forem abandonados antes de publicar, o critério pesou demais para o lado da rastreabilidade e precisa ser revisto. Se aparecer qualquer ocorrência sanitária, ele pesou de menos.

## Regras de negócio

Regras que ninguém enuncia — estão no hábito de quem opera. Aqui viram frase com sujeito, condição e efeito, e por isso viram teste.

| # | Como aparece implícito | Enunciado explícito e verificável | Como se verifica | Situação |
|---|---|---|---|---|
| RN-01 | "A gente anota mais ou menos o que sobrou" | Toda doação publicada deve informar **tipo, quantidade e prazo de retirada**. Faltando qualquer um dos três, o sistema recusa a publicação e informa quais campos faltam. | `tests/doacoes.test.js` → "recusa doação sem os campos obrigatórios" | Implementada |
| RN-02 | "Quem chegar primeiro leva" | Uma doação **aceita por uma ONG deixa de estar disponível para as demais**: muda para o estado *aceita*, registra qual ONG aceitou e sai da lista de disponíveis. Uma segunda tentativa de aceite é recusada, informando quem já aceitou. | `tests/doacoes.test.js` → "remove a doação da lista de disponíveis depois de aceita" e "recusa aceitar uma doação que já foi aceita por outra ONG" | Implementada |
| RN-03 | "Se passou do horário, aquilo não presta mais" | Doação cujo **prazo de retirada já passou não aparece na lista de disponíveis e não pode ser aceita**. A tentativa de aceite é recusada com o motivo "prazo de retirada vencido". O limite é o dia de hoje em São Paulo, inclusive: o que vence hoje ainda circula. Publicar com prazo no passado também é recusado. | `tests/prazo.test.js` → "CA-03.1 — não mostra na lista a doação com prazo de ontem", "CA-03.2 — recusa o aceite de uma doação com o prazo vencido" e os dois testes do CA-03.3 | Implementada na U2 ([ADR 0007](adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md)) |
| RN-05 | "Se a ONG desistir, ela avisa no grupo e o doador publica de novo" | **Só a ONG que aceitou** confirma a retirada ou cancela o aceite. O cancelamento devolve a doação para `disponivel` e apaga o aceite; a retirada confirmada é o fim da linha e não pode ser desfeita. | `tests/historico.test.js` → "devolve a doação para a lista das outras ONGs, sem rastro do aceite", "recusa cancelar o aceite de outra ONG" e "recusa cancelar depois de a retirada estar confirmada" | Implementada na U2 ([ADR 0008](adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md)) |
| RN-04 | "Essas ONGs aí eu conheço" | Só **ONG com conta aprovada pela coordenação** aceita doações. ONG com conta pendente ou recusada entra e vê a lista, mas o aceite é recusado com o motivo, e a doação continua *disponivel*. Qualquer conta de coordenação aprova ONG de qualquer cidade da rede. | `tests/aprovacao.test.js` → "deixa a ONG pendente ver a lista, mas recusa o aceite dela", "recusa o aceite da ONG que a coordenação recusou" e "aprova uma ONG de outra cidade, porque a coordenação atende a rede toda" | Implementada na U2 ([ADR 0006](adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md) e [ADR 0010](adr/0010-aprovacao-central-da-conta-de-ong.md)) |
| RN-06 | "A gente atende aqui no bairro" | **Toda conta tem estado e cidade**, escolhidos numa lista, e a ONG **vê e aceita só as doações da sua cidade**. A doação fica na cidade em que foi publicada. Tentar aceitar doação de outra cidade é recusado com o motivo, mesmo com o número da doação em mãos. | `tests/localidade.test.js` → "separa as listas de duas ONGs em cidades diferentes" e "recusa o aceite de doação de outra cidade, mesmo sabendo o número dela" | Implementada na U2 ([ADR 0009](adr/0009-estado-e-cidade-escolhidos-em-lista.md)). A doação **herdava** a cidade pela conta de quem publicou; com a conta editável (RN-07) ela passou a guardar a própria cópia ([ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md)) |
| RN-07 | "Eu errei a cidade quando me cadastrei" | **Cada pessoa corrige o nome, o estado e a cidade da própria conta**, e a cidade nova é conferida contra a mesma lista do cadastro. E-mail, senha, papel e situação não mudam por aí. **A cidade não muda com doação em circulação**: doação do doador ainda disponível e no prazo, ou aceite da ONG ainda sem retirada confirmada, bloqueiam a troca com o motivo. | `tests/conta.test.js` → "CA-09.1 — corrige a cidade escolhida errada no cadastro", "CA-09.5 — ignora e-mail, senha, papel e situação vindos no corpo do pedido" e "CA-09.6 — recusa a mudança de cidade do doador com doação esperando uma ONG" | Implementada na U3 ([ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md)) |
| RN-08 | "Mas essa ONG não era de Joinville?" | **Toda mudança de estado ou cidade de uma conta fica gravada**: qual conta, de onde, para onde e quando. Correção só de nome não gera registro. A **coordenação vê as contas de ONG aprovadas cuja localidade mudou depois da aprovação**, de onde para onde, e decide se mantém a aprovação ou recusa a conta. A mudança, por si, não altera a situação da conta: quem aprova e recusa continua sendo a coordenação (RN-04). | `tests/rastro.test.js` → "CA-11.1 — grava de onde, para onde e quando a conta muda de localidade", "CA-11.3 — mostra a ONG aprovada que mudou de cidade, com de onde e para onde" e "CA-11.5 — manter aprovada regrava a aprovação e tira a conta da lista" | Implementada na U3 ([ADR 0012](adr/0012-rastro-da-mudanca-de-localidade.md)) |
| RN-09 | "Eu esqueci a senha e pedi para a Marta resetar" | **Só quem prova a senha atual troca o e-mail ou a senha da conta**, com a mesma política do cadastro (e-mail único e válido, senha de 8 caracteres). **Quem esqueceu a senha cria outra por um link de uso único, válido por 30 minutos**, mandado ao e-mail da conta; a resposta ao pedido é a mesma exista a conta ou não. Trocar a senha, por qualquer caminho, derruba as outras sessões. | `tests/acesso.test.js` → "CA-12.3 — recusa a troca com a senha atual errada, e nada muda"; `tests/recuperacao.test.js` → "CA-13.2 — responde igual para e-mail com e sem conta, e só manda e-mail para quem tem" e "CA-13.4 — o link vale uma vez só" | Implementada na U3 ([ADR 0013](adr/0013-troca-de-email-e-senha-com-a-senha-atual.md), [ADR 0014](adr/0014-recuperacao-de-senha-por-email.md)) |
| RN-10 | — (nasce do risco de quem adivinha senha) | **5 senhas erradas em 15 minutos, para o mesmo e-mail e IP, bloqueiam novas tentativas por 15 minutos** — inclusive a certa —, com a mesma resposta para conta que existe ou não. Entrar certo zera a contagem. | `tests/tentativas.test.js` → "CA-14.1 — depois de 5 senhas erradas, a sexta tentativa é bloqueada, mesmo com a senha certa" e "CA-14.2 — o bloqueio responde igual para e-mail com e sem conta" | Implementada na U3 ([ADR 0015](adr/0015-limite-de-tentativas-de-login.md)) |
| RN-11 | "Quem chegar primeiro leva" — e não vem | **Aceite sem retirada confirmada em 4 horas volta para a lista**, sem ONG, e a liberação fica registrada com a ONG e a hora do aceite. Só volta para a lista se o prazo de retirada ainda não venceu (RN-03). | `tests/liberacao.test.js` → "CA-15.1 — passadas as 4 horas, a doação reaparece para as outras ONGs, sem tarefa nenhuma rodar" e "CA-15.4 — liberar duas vezes libera e registra uma vez só" | Implementada na U3 ([ADR 0016](adr/0016-liberacao-automatica-do-aceite.md)) |
| RN-12 | "A Marta manda no grupo quando tem doação" | **Doação nova avisa as ONGs aprovadas da cidade dela**, e só elas, dentro do sistema e, para quem marcou, por e-mail. A falha do aviso nunca desfaz a publicação. | `tests/avisos.test.js` → "CA-16.1 — avisa a ONG aprovada da cidade, com o que é, quanto e até quando" e "CA-16.2 — não avisa ONG pendente, ONG de outra cidade, o doador nem a coordenação" | Implementada na U3 ([ADR 0017](adr/0017-avisos-dentro-do-sistema.md), decisão D3) |
| RN-13 | "Mas essa ONG não era de Joinville?" — de novo | **A mudança de cidade de ONG aprovada avisa a coordenação.** A coordenação **revisa** o alerta sem reaprovar: a revisão grava quem e quando e vira a nova referência da lista (RN-08). **A ONG aprovada que saiu e voltou à mesma localidade em até 30 dias** aparece numa lista própria. | `tests/coordenacao.test.js` → "CA-17.1 — avisa todas as contas de coordenação, com quem mudou, de onde e para onde", "CA-18.1 — revisar tira a conta da lista, e a aprovação continua a mesma" e "CA-19.1 — a ONG que saiu e voltou em 10 dias aparece, com o caminho e as datas, e fica fora de "Mudaram de cidade"" | Implementada na U3 ([ADR 0018](adr/0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md)) |

**Contraexemplo do que não vale como regra:** "o sistema deve ser rápido", "tratar os casos especiais". Não têm sujeito, condição nem efeito — ninguém consegue dizer se foram cumpridas.

## Histórias de usuário

| # | História (Como… quero… para…) | INVEST: o que falha |
|---|---|---|
| H-01 | Como **doador**, quero publicar uma doação informando tipo, quantidade e prazo de retirada, para que as ONGs saibam da comida antes que ela vença. | **N**egotiable é fraca: os três campos vêm de RN-01/CONF-01 e não são negociáveis com o time — negociá-los significa reabrir o conflito com a vigilância. **S**mall e **T**estable estão ok. |
| H-02 | Como **ONG**, quero aceitar uma doação disponível e que ela saia da lista das demais, para que duas ONGs não deslocem voluntários para a mesma comida. | **I**ndependent falha: sem H-01 não existe doação para aceitar, então H-02 não entra em sprint sozinha. Podia ser fatiada (aceitar / sumir da lista / bloquear 2º aceite), mas as três partes sem as outras entregam meia regra — mantivemos junta assumindo o custo. |
| H-03 | Como **ONG**, quero que doações com prazo de retirada vencido não apareçam nem possam ser aceitas, para não deslocar voluntário para comida que não pode mais ser distribuída. | **T**estable exigia uma decisão que a Unidade 1 não tomou: comparar o prazo com o relógio do sistema torna o teste dependente da data em que ele roda. Antes de implementar, o "agora" precisava ser injetável (ver nota abaixo). **E**stimable sofria com isso. **Resolvido na U2** pela decisão D1, registrada no [ADR 0007](adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md). |
| H-04 *(U2)* | Como **doador ou ONG**, quero entrar com meu e-mail e senha, para que o sistema saiba quem publicou e quem aceitou cada doação e ninguém aceite em nome de uma ONG. | **S**mall é a mais fraca: junta cadastro, login, sessão e a regra de quem pode o quê. Não fatiamos porque qualquer parte sozinha deixa o sistema tão aberto quanto antes. Nasce da Decisão de análise e do ADR 0003. |
| H-05 *(U2)* | Como **ONG**, quero criar minha própria conta informando a minha cidade, para entrar na rede sem esperar que alguém da equipe de desenvolvimento me cadastre. | **I**ndependent falha, e de propósito: a conta nasce pendente, então sem a H-06 ninguém a aprova e ela nunca aceita uma doação. **V**aluable sozinha é fraca pelo mesmo motivo. As duas entram juntas. Nasce do [ADR 0006](adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md). |
| H-06 *(U2)* | Como **coordenação da minha cidade**, quero ver os pedidos de conta de ONG da minha cidade e aprovar ou recusar cada um, para que só ONGs que eu conheço aceitem doações. | **S**mall é a mais fraca: traz um papel novo, uma tela nova e um estado novo na conta. Não fatiamos porque aprovar sem o cadastro da H-05 não tem o que aprovar. **T**estable é forte: cada decisão fica gravada com quem decidiu e quando. |
| H-07 *(U2)* | Como **ONG**, quero confirmar a retirada ou cancelar o aceite, e **como doador**, quero ver o que aconteceu com o que publiquei, para que a comida que uma ONG não vai buscar volte para a lista em vez de vencer reservada. | **I**ndependent é fraca: depende de H-01 e H-02 existirem. **V**aluable é a mais forte das três partes juntas, e é por isso que não fatiamos: o cancelamento sozinho resolveria o risco da ONG que não retira, mas sem a confirmação de retirada o OBJ-01 continuaria sem poder ser medido, e sem o histórico ninguém encontraria a doação para cancelar. Nasce da decisão D2 e do [ADR 0008](adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md). |
| H-08 *(U2)* | Como **ONG**, quero ver só as doações da minha cidade, e **como doador**, quero informar minha cidade ao criar a conta, para que ninguém desloque voluntário para outra cidade atrás de 10 porções de sopa. | **S**mall é boa, mas a história junta duas coisas por necessidade: informar a cidade sem filtrar a lista deixaria um campo obrigatório que não faz nada, e filtrar sem o doador informar a cidade é impossível, porque a doação herda a cidade de quem publicou. **T**estable é forte: duas ONGs em cidades diferentes veem listas diferentes, e isso se escreve num teste. Nasce do [ADR 0009](adr/0009-estado-e-cidade-escolhidos-em-lista.md). |
| H-09 *(U3)* | Como **doador ou ONG**, quero corrigir o nome e a cidade da minha conta, para não ficar fora da rede por ter escolhido a cidade errada no cadastro. | **I**ndependent e **S**mall são boas: a história é uma rota e um formulário. **V**aluable é maior do que parece — hoje quem erra a cidade não vê doação nenhuma e não tem saída dentro do sistema. A história obrigou uma decisão que a H-08 tinha deixado de pé: se a doação herda a cidade da conta, mudar a conta move a doação de ontem. Daí a cópia da localidade na doação, no [ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md). Era a primeira dívida registrada do [ADR 0009](adr/0009-estado-e-cidade-escolhidos-em-lista.md). |
| H-11 *(U3)* | Como **coordenação**, quero ver quais contas de ONG mudaram de cidade depois de eu aprovar, de onde para onde e quando, para decidir se a aprovação que eu dei continua valendo. | **I**ndependent é boa: depende da H-09 existir, mas não muda nada nela. **S**mall é razoável — uma tabela, uma consulta e uma lista na tela da coordenação. **V**aluable é o ponto fraco e o motivo da história: ninguém pediu, e ela não resolve dor de hoje. Ela fecha um buraco que nós mesmos abrimos na H-09 e registramos no [ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md) — "nada guarda o histórico da própria conta", e a coordenação aprovou uma ONG que dizia ser de outro lugar. **T**estable é forte: o rastro é dado no banco, e o alerta da coordenação é uma lista com ONG dentro e ONG fora. |
| H-12 *(U3)* | Como **doador ou ONG**, quero trocar meu e-mail e minha senha, confirmando com a senha atual, para não depender de ninguém quando troco de e-mail ou desconfio da senha. | **I**ndependent e **S**mall são boas: uma rota e um cartão em Minha conta. **N**egotiable foi exercida: a troca ficou fora da correção de conta (RN-07) porque a senha atual não cabe num formulário de nome e cidade ([ADR 0013](adr/0013-troca-de-email-e-senha-com-a-senha-atual.md)). |
| H-13 *(U3)* | Como **quem esqueceu a senha**, quero receber um link no meu e-mail e criar outra, para voltar a entrar sem pedir à coordenação. | **I**ndependent é a mais fraca: depende de um jeito de mandar e-mail, que o sistema não tinha. A história trouxe o `enviarEmail()`, e o serviço real depende de configuração fora do código ([ADR 0014](adr/0014-recuperacao-de-senha-por-email.md)). **T**estable é forte: os testes leem a caixa de saída em memória. |
| H-14 *(U3)* | Como **dona de uma conta**, quero que o sistema barre quem tenta adivinhar a minha senha, para que a ONG não aceite doação em nome de outra. | **V**aluable é invisível até o dia do ataque — ninguém pediu. **T**estable é forte com o "agora" como parâmetro: 15 minutos passam no teste sem esperar ([ADR 0015](adr/0015-limite-de-tentativas-de-login.md)). |
| H-15 *(U3)* | Como **ONG que precisa da comida**, quero que o aceite que outra ONG esqueceu volte para a lista em 4 horas, para a comida não vencer reservada. | **E**stimable foi o problema por duas unidades: parecia exigir tarefa agendada, que a Vercel gratuita roda uma vez por dia. A varredura em cada leitura resolveu sem ela ([ADR 0016](adr/0016-liberacao-automatica-do-aceite.md)). |
| H-16 *(U3)* | Como **ONG**, quero ser avisada quando aparece doação na minha cidade, para aceitar antes de vencer sem depender de alguém repassar no grupo. | **N**egotiable foi a mais exercida: a D3 ficou aberta duas unidades. A escolha foi uma terceira alternativa, mais simples que as duas da tabela ([ADR 0017](adr/0017-avisos-dentro-do-sistema.md)). |
| H-17 *(U3)* | Como **coordenação**, quero ser avisada quando uma ONG aprovada muda de cidade, para não depender de abrir a tela para saber. | **I**ndependent falha de propósito: depende da H-16 (o canal) e da H-11 (o rastro). **S**mall é boa: uma chamada a mais na correção de conta. |
| H-18 *(U3)* | Como **coordenação**, quero dizer "eu vi e está tudo bem" sem reaprovar a ONG, para não apagar quando e por quem ela foi aprovada. | **V**aluable veio de uma dívida nossa, registrada no [ADR 0012](adr/0012-rastro-da-mudanca-de-localidade.md). **T**estable é forte: a aprovação continua com a mesma data depois da revisão. |
| H-19 *(U3)* | Como **coordenação**, quero ver a ONG que saiu da cidade e voltou em pouco tempo, para que a ida e volta não sirva para escapar do alerta. | **N**egotiable decidiu a forma: uma lista própria, para não inverter o CA-11.7 ([ADR 0018](adr/0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md)). **E**stimable dependia da janela; 30 dias é uma constante, revisável. |
| H-20 *(U3)* | Como **doador ou ONG de uma cidade pequena de SC**, quero achar a minha cidade na lista, para conseguir me cadastrar. | **S**mall e **T**estable são as mais fortes do backlog: dados do IBGE e uma conferência de que as 61 de antes continuam iguais ([ADR 0019](adr/0019-todas-as-cidades-de-santa-catarina.md)). |

**Nota de implementação da H-03 (dívida já identificada):** o fixture `SOPA` em `tests/doacoes.test.js` usa `validade: '2026-08-01'` — uma data que **já passou**. No dia em que RN-03 for implementada, os testes hoje verdes de H-01 e H-02 quebram em bloco, porque a doação de teste passa a nascer vencida. A correção vem junto com a história: o prazo passa a ser calculado relativamente (`hoje + 1 dia`) ou o "agora" vira parâmetro das funções de `src/doacoes.js`. Registrar isso agora evita descobrir na véspera da entrega.

> **Dívida paga na Unidade 2, e a previsão estava certa.** Implementamos a RN-03 e corrigimos o fixture no mesmo passo, então não vimos a quebra acontecer — fomos medi-la de propósito. Com a RN-03 valendo e o fixture de volta para `validade: '2026-08-01'`, **23 testes quebram, em 4 dos 6 arquivos**: a doação de teste nasce vencida, não aparece na lista e não pode ser aceita, então tudo que depende dela cai. Fizemos as **duas** correções que a nota propunha, e não uma: o "agora" virou parâmetro ([ADR 0007](adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md)) **e** o prazo passou a ser relativo. O fixture, que estava copiado nos três arquivos de teste, virou um só em `tests/apoio.js`, calculado por `diaNaRede(1)`. Ter a dívida escrita na Unidade 1 transformou o que seria uma tarde de confusão em uma linha de plano.

**Fora do escopo da Unidade 1 (backlog):** autenticação de doador e de ONG, notificação às ONGs, cancelamento de aceite/no-show, campos opcionais de conservação, relatório de impacto para o patrocinador. Na Unidade 2, a autenticação saiu desta lista e virou a H-04 ([ADR 0003](adr/0003-identificacao-por-email-e-senha.md)), e a entrada de ONGs na rede virou as histórias H-05 e H-06 ([ADR 0006](adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md)).

## Critérios de aceite

Cada critério aponta para o teste que o prova. Nome do teste entre aspas = existe em `tests/doacoes.test.js` ou `tests/contas.test.js`; *(a escrever)* = ainda não.

### H-01 — Doador publica uma doação

- **CA-01.1 — publicação válida**
  **Dado** que sou doador e informei tipo `"Sopa"`, quantidade `"10 porções"` e prazo de retirada,
  **Quando** publico a doação,
  **Então** o sistema responde `201`, cria a doação com status `disponivel` e ela passa a aparecer na lista de disponíveis.
  → "mostra a doação publicada na lista de disponíveis"

- **CA-01.2 — campos obrigatórios faltando (RN-01)**
  **Dado** que informei apenas o tipo `"Pão"` e deixei quantidade em branco e prazo ausente,
  **Quando** tento publicar,
  **Então** o sistema responde `400`, a mensagem de erro nomeia *quantidade* e *validade*, e nada é gravado — a lista de disponíveis continua vazia.
  → "recusa doação sem os campos obrigatórios"

- **CA-01.3 — espaço em branco não preenche campo**
  **Dado** que preenchi um campo obrigatório só com espaços (`"   "`),
  **Quando** tento publicar,
  **Então** o sistema trata o campo como não preenchido e recusa com `400`.
  → coberto pelo mesmo teste acima (o fixture usa `quantidade: '  '`)

### H-02 — ONG aceita uma doação (RN-02)

- **CA-02.1 — aceite válido**
  **Dado** que existe uma doação `disponivel`,
  **Quando** a ONG "Banco de Alimentos" a aceita,
  **Então** o sistema responde `200` e a doação passa a ter status `aceita` com a ONG registrada.
  → "marca a doação como aceita pela ONG"

- **CA-02.2 — sai da lista, e só ela**
  **Dado** que existem duas doações disponíveis,
  **Quando** uma delas é aceita,
  **Então** a lista de disponíveis passa a conter exatamente a outra.
  → "remove a doação da lista de disponíveis depois de aceita"

- **CA-02.3 — segundo aceite é recusado**
  **Dado** que a doação já foi aceita pelo "Banco de Alimentos",
  **Quando** a "Casa de Apoio" tenta aceitá-la,
  **Então** o sistema responde `400` e a mensagem informa **qual** ONG já aceitou.
  → "recusa aceitar uma doação que já foi aceita por outra ONG"

- **CA-02.4 — doação inexistente**
  **Dado** um identificador que não corresponde a nenhuma doação,
  **Quando** uma ONG tenta aceitá-lo,
  **Então** o sistema responde `400` com "não encontrada".
  → "recusa aceitar uma doação que não existe"

- **CA-02.5 — ONG precisa se identificar**
  **Dado** uma doação disponível,
  **Quando** chega um aceite de quem não entrou como ONG, mesmo que o pedido traga um nome de ONG,
  **Então** o sistema responde `401` e a doação continua `disponivel`.
  → "recusa aceite de quem não entrou como ONG". Na U1 o teste era "recusa aceitar sem informar a ONG" e esperava `400`: escrevê-lo revelou que a rota preenchia `"ONG"` como nome padrão, e o padrão foi removido. Com a H-04, o nome da ONG passou a vir da conta, e não do que é digitado.

### H-03 — Doação vencida não circula (RN-03) — Unidade 2

Testes em `tests/prazo.test.js`.

- **CA-03.1 — vencida não aparece**
  **Dado** que existe uma doação cujo prazo de retirada foi ontem,
  **Quando** a ONG consulta a lista de disponíveis,
  **Então** essa doação não aparece — mas continua gravada, e com o estado que tinha: a rastreabilidade prometida à vigilância depende de o registro não desaparecer.
  → "CA-03.1 — não mostra na lista a doação com prazo de ontem"

- **CA-03.2 — vencida não pode ser aceita**
  **Dado** uma doação com prazo de retirada vencido,
  **Quando** uma ONG tenta aceitá-la,
  **Então** o sistema responde `400` com o motivo "prazo de retirada vencido" e a doação **não** muda para `aceita`.
  → "CA-03.2 — recusa o aceite de uma doação com o prazo vencido"

- **CA-03.3 — o limite é inclusivo**
  **Dado** uma doação cujo prazo de retirada é **hoje**,
  **Quando** a ONG consulta a lista,
  **Então** a doação aparece e pode ser aceita normalmente.
  → "CA-03.3 — o limite é hoje, inclusive: o que vence hoje aparece e é aceito" e "CA-03.3 — 'vence hoje' e 'venceu ontem' não viram a mesma coisa". É a fronteira da regra: sem esse teste, "vencida" e "vence hoje" viram a mesma coisa por acidente. São dois testes porque um prova que hoje passa e o outro prova que hoje e ontem são tratados de forma diferente **na mesma lista**.

- **CA-03.4 — não se publica algo já vencido**
  **Dado** que sou doador e informei um prazo de retirada no passado,
  **Quando** tento publicar,
  **Então** o sistema responde `400` com "prazo de retirada já vencido" e nada é gravado.
  → "CA-03.4 — recusa publicar com o prazo no passado" e "CA-03.4 — recusa publicar com um prazo que não é um dia de verdade", que cobre `31/12/2026`, `2026-13-01`, `2026-02-31`, `amanhã` e `2026-2-3`

- **CA-03.5 — "hoje" é o dia de São Paulo, não o do servidor** *(novo na U2)*
  **Dado** que a função roda em UTC ([ADR 0002](adr/0002-hospedagem-na-vercel.md)) e são 23h de um dia em São Paulo,
  **Quando** a regra pergunta que dia é hoje,
  **Então** a resposta é o dia em São Paulo, e não o dia seguinte que o relógio do servidor já marca.
  → "às 23h de São Paulo ainda é o dia anterior ao do relógio em UTC". Sem este critério, uma doação publicada no fim do expediente para retirar "hoje" nasceria vencida ([ADR 0007](adr/0007-agora-como-parametro-e-dia-de-sao-paulo.md)).

### H-07 — Retirada confirmada e aceite cancelado (RN-05, ADR 0008) — Unidade 2

Testes em `tests/historico.test.js`.

- **CA-07.1 — o doador vê o que aconteceu com o que publicou**
  **Dado** que publiquei duas doações e uma ONG aceitou uma delas,
  **Quando** abro minhas doações recentes,
  **Então** vejo as duas, a mais recente primeiro, uma como `aceita` com o nome da ONG e a outra como `disponivel`.
  → "o doador vê o que publicou, com o estado e quem levou"

- **CA-07.2 — a ONG vê só o que ela aceitou**
  **Dado** que duas ONGs aceitaram uma doação cada,
  **Quando** cada uma abre o seu histórico,
  **Então** cada uma vê só a doação que ela mesma aceitou.
  → "a ONG vê só o que ela mesma aceitou"

- **CA-07.3 — confirmar a retirada grava a hora que o OBJ-01 mede**
  **Dado** uma doação que aceitei,
  **Quando** confirmo a retirada,
  **Então** o sistema responde `200`, a doação passa a `retirada`, e o banco guarda `aceita_em` e `retirada_em` — os dois instantes que, com o `criada_em`, fecham a conta do OBJ-01.
  → "registra a retirada com a hora, que é o que o OBJ-01 mede"

- **CA-07.4 — retirada é o fim da linha**
  **Dado** uma doação com retirada confirmada,
  **Quando** outra ONG tenta aceitá-la, ou eu tento confirmar de novo, ou tento cancelar,
  **Então** ela não volta para a lista e as três tentativas são recusadas com o motivo.
  → "a doação retirada não volta para a lista nem pode ser aceita por outra ONG", "recusa confirmar a mesma retirada duas vezes" e "recusa cancelar depois de a retirada estar confirmada"

- **CA-07.5 — cancelar devolve a doação para as outras ONGs**
  **Dado** uma doação que aceitei e não vou buscar,
  **Quando** cancelo o aceite,
  **Então** ela volta a `disponivel` sem rastro do aceite (sem ONG, sem `ong_id`, sem `aceita_em`), aparece na lista das outras ONGs com o mesmo `id` e outra ONG consegue aceitá-la.
  → "devolve a doação para a lista das outras ONGs, sem rastro do aceite"

- **CA-07.6 — só quem aceitou mexe no aceite**
  **Dado** uma doação aceita pelo "Banco de Alimentos",
  **Quando** a "Casa de Apoio" tenta confirmar a retirada ou cancelar, ou o doador tenta confirmar,
  **Então** o sistema responde `403` e a doação continua `aceita` com a ONG original.
  → "recusa confirmar a retirada de uma doação que não é sua", "recusa cancelar o aceite de outra ONG" e "recusa o doador confirmar a retirada da própria doação"

- **CA-07.7 — doação que ninguém aceitou, que não existe, e sem login**
  **Dado** uma doação `disponivel`, um id inexistente, um id que não é número, ou nenhum login,
  **Quando** tento confirmar a retirada ou cancelar,
  **Então** o sistema responde `400` com "não está aceita por ninguém", `400` com "não encontrada", `400` com "id de doação inválido" e `401` sem login.
  → "recusa confirmar a retirada de uma doação que ninguém aceitou" e "recusa cancelar e confirmar uma doação que não existe, e com id que não é número"

- **CA-07.8 — a coordenação não tem histórico de doações**
  **Dado** que entrei como coordenação,
  **Quando** abro as doações recentes,
  **Então** o sistema responde `403`: a coordenação decide sobre contas, não sobre comida.
  → "a coordenação não tem histórico de doações, porque a doação não tem cidade"

### H-08 — Estado e cidade em toda conta, e a lista por cidade (RN-06, ADR 0009) — Unidade 2

Testes em `tests/localidade.test.js`.

- **CA-08.1 — a rede diz onde atende, antes do login**
  **Dado** que ainda não tenho conta,
  **Quando** a tela do cadastro carrega,
  **Então** ela recebe a lista de estados e cidades atendidos sem precisar de login, porque é com ela que os dois boxes são montados.
  → "entrega a lista de estados e cidades sem exigir login, porque o cadastro precisa dela antes"

- **CA-08.2 — nenhuma conta sem estado e cidade**
  **Dado** um cadastro de doador sem estado e sem cidade,
  **Quando** é enviado,
  **Então** o sistema responde `400` nomeando os dois campos, e nada é gravado.
  → "recusa o cadastro de doador sem estado e sem cidade"

- **CA-08.3 — a cidade vem da lista, e não da digitação**
  **Dado** a cidade `"Joinvile"`, com uma letra a menos, ou o estado `"SP"`,
  **Quando** tento criar a conta,
  **Então** o sistema responde `400` dizendo que a rede não atende, e nada é gravado.
  → "recusa cidade que não está na lista, mesmo com o estado certo" e "recusa estado que a rede não atende". É o critério que fecha o erro silencioso: antes, `"Joinvile"` criava uma conta que simplesmente não encontrava a rede. A sigla do estado é aceita em minúsculo → "aceita a sigla do estado em minúsculo".

- **CA-08.4 — cada ONG vê a sua cidade**
  **Dado** uma doação publicada em Joinville e uma em Blumenau,
  **Quando** a ONG de Joinville e a de Blumenau consultam a lista,
  **Então** cada uma vê exatamente a doação da sua cidade.
  → "separa as listas de duas ONGs em cidades diferentes"

- **CA-08.5 — esconder não é proteger**
  **Dado** uma doação de Joinville, que não aparece na lista da ONG de Blumenau,
  **Quando** essa ONG chama a rota de aceite direto, com o número da doação,
  **Então** o sistema responde `403` nomeando as duas cidades, e a doação continua `disponivel`.
  → "recusa o aceite de doação de outra cidade, mesmo sabendo o número dela". A lista filtrada é conveniência; a regra no servidor é o que protege.

### H-04 — Doador e ONG entram com e-mail e senha (RN-02, ADR 0003) — Unidade 2

Testes em `tests/contas.test.js`, exceto quando indicado.

- **CA-04.1 — o doador cria a própria conta**
  **Dado** que informei nome, e-mail e uma senha com pelo menos 8 caracteres,
  **Quando** crio minha conta,
  **Então** o sistema responde `201`, já me deixa conectado como doador e a resposta não traz a senha.
  → "cria a conta e já deixa o doador conectado"

- **CA-04.2 — o cadastro da tela cria doador ou ONG, e mais nada**
  **Dado** um pedido de cadastro que diz ser de coordenação,
  **Quando** ele é enviado,
  **Então** a conta criada é de doador, sem cidade.
  → "cria conta de doador quando o pedido pede um papel que a tela não cria". Até o [ADR 0006](adr/0006-cadastro-de-ong-com-aprovacao-da-cidade.md), este critério dizia que o cadastro da tela criava **só** doador, e o teste se chamava "cria sempre conta de doador, mesmo que o pedido diga ONG". O ADR 0006 previu esta mudança: a tela passou a criar ONG pendente (H-05), e o que o critério protege agora é a fronteira que sobrou — ninguém vira coordenação preenchendo o formulário.

- **CA-04.3 — cadastro inválido é recusado com o motivo**
  **Dado** um e-mail que já tem cadastro, ou uma senha com menos de 8 caracteres,
  **Quando** tento criar a conta,
  **Então** o sistema responde `400` dizendo o motivo.
  → "recusa e-mail que já tem cadastro" e "recusa senha com menos de 8 caracteres"

- **CA-04.4 — senha errada não entra**
  **Dado** uma conta existente,
  **Quando** alguém tenta entrar com a senha errada,
  **Então** o sistema responde `401` com "e-mail ou senha incorretos", sem dizer qual dos dois errou, e a pessoa continua desconectada.
  → "recusa entrar com a senha errada"

- **CA-04.5 — cada um só faz a sua parte**
  **Dado** que não entrei, ou que entrei com o papel errado,
  **Quando** tento publicar sem entrar, publicar como ONG ou aceitar como doador,
  **Então** o sistema responde `401` sem login e `403` com o papel errado, e a doação continua `disponivel`.
  → "recusa publicar sem entrar", "recusa publicação feita por ONG" e "recusa aceite feito por doador"; o aceite sem login é o CA-02.5

- **CA-04.6 — o sistema registra quem fez**
  **Dado** que a Padaria do Seu Paulo publicou e o Banco de Alimentos aceitou,
  **Quando** a doação é listada e depois aceita,
  **Então** a lista mostra quem doou e o aceite grava o nome da conta da ONG, mesmo que o pedido traga outro nome.
  → "registra quem publicou e quem aceitou"

- **CA-04.7 — a senha nunca é guardada como texto**
  **Dado** uma conta criada,
  **Quando** olhamos o banco,
  **Então** existe só o resumo (hash) da senha, e não a senha.
  → "guarda só o hash da senha, nunca a senha"

- **CA-04.8 — a sessão termina**
  **Dado** que entrei,
  **Quando** saio, ou quando se passam 30 dias,
  **Então** a próxima ação pede login de novo.
  → "sair encerra a sessão" e "a sessão expira depois de 30 dias"

### H-05 — A ONG cria a própria conta (RN-04, ADR 0006) — Unidade 2

Testes em `tests/aprovacao.test.js`.

- **CA-05.1 — a conta de ONG nasce pendente**
  **Dado** que informei nome, e-mail, senha e a cidade da minha ONG,
  **Quando** crio a conta pela tela,
  **Então** o sistema responde `201`, a conta vem com papel `ong` e situação `pendente`, e eu já fico conectada.
  → "cria a conta pendente e já deixa a ONG entrar"

- **CA-05.2 — ONG sem cidade é recusada**
  **Dado** um cadastro de ONG com a cidade em branco (ou só com espaços),
  **Quando** tento criar a conta,
  **Então** o sistema responde `400` nomeando *cidade*, e nenhuma conta é gravada.
  → "recusa ONG sem cidade", em `tests/localidade.test.js`. O critério nasceu porque a cidade definia **qual** coordenação decidia sobre a conta; com o [ADR 0010](adr/0010-aprovacao-central-da-conta-de-ong.md) a aprovação deixou de ser por cidade, e a cidade continua obrigatória por outro motivo, mais forte: é ela que define quais doações a ONG vê (RN-06).

- **CA-05.3 — pendente vê, mas não aceita**
  **Dado** que minha conta de ONG está pendente e existe uma doação disponível,
  **Quando** consulto a lista e tento aceitar,
  **Então** a lista mostra a doação, o aceite responde `403` dizendo que a conta aguarda a aprovação da coordenação da minha cidade, e a doação continua `disponivel`.
  → "deixa a ONG pendente ver a lista, mas recusa o aceite dela"

- **CA-05.4 — recusada também não aceita**
  **Dado** que a coordenação recusou minha conta,
  **Quando** tento aceitar uma doação,
  **Então** o sistema responde `403` dizendo que a coordenação da minha cidade não aprovou a conta.
  → "recusa o aceite da ONG que a coordenação recusou"

- **CA-05.5 — a ONG cadastrada pela coordenação não espera nada**
  **Dado** que a coordenação criou a conta pelo terminal (`npm run ong:criar`),
  **Quando** a ONG entra,
  **Então** a conta já está `aprovada` e ela aceita doações na hora.
  → "nasce aprovada e aceita doações na hora". É a regra "as ONGs que já existem continuam aprovadas" do ADR 0006.

### H-06 — A coordenação da cidade aprova ou recusa (RN-04, ADR 0006) — Unidade 2

Testes em `tests/aprovacao.test.js`.

- **CA-06.1 — a coordenação vê os pendentes de toda a rede** *(invertido na própria U2)*
  **Dado** que existem um pedido pendente em Joinville, um pedido pendente em Blumenau e uma ONG já aprovada,
  **Quando** abro os pedidos,
  **Então** vejo os **dois** pendentes, com a cidade de cada um, e a ONG já aprovada fica fora.
  → "mostra os pedidos pendentes de todas as cidades da rede". **Este critério já existiu ao contrário:** na primeira versão da H-06 ele dizia "cada coordenação vê só a sua cidade" e o teste se chamava "mostra só os pedidos pendentes da cidade de quem coordena". O [ADR 0010](adr/0010-aprovacao-central-da-conta-de-ong.md) substituiu a regra, porque a rede tem uma coordenação só e o pedido de uma cidade sem coordenador ficava parado sem ninguém que pudesse decidir.

- **CA-06.2 — aprovar libera o aceite e deixa rastro**
  **Dado** um pedido pendente da minha cidade,
  **Quando** aprovo,
  **Então** o sistema responde `200` com a situação `aprovada`, a ONG passa a aceitar doações **sem precisar entrar de novo**, e o banco guarda quem aprovou e quando.
  → "aprovar deixa a ONG aceitar e registra quem aprovou e quando"

- **CA-06.3 — a aprovação pode ser desfeita**
  **Dado** uma ONG que eu já aprovei,
  **Quando** eu a recuso,
  **Então** ela volta a não aceitar doações, e a doação que ela tentar aceitar continua `disponivel`.
  → "desfaz uma aprovação, e a ONG volta a não aceitar". É a saída prevista no ADR 0006 para o risco "um coordenador aprova quem não é ONG".

- **CA-06.4 — só a coordenação decide**
  **Dado** que entrei como doador ou como ONG,
  **Quando** tento aprovar um pedido ou abrir a lista de pedidos,
  **Então** o sistema responde `403` e o pedido continua `pendente`.
  → "recusa quem não é da coordenação, mesmo entrando como doador ou ONG"

- **CA-06.5 — a coordenação decide fora da própria cidade** *(invertido na própria U2)*
  **Dado** que a conta de coordenação é de Joinville e o pedido é de Blumenau,
  **Quando** aprovo,
  **Então** o sistema responde `200` e a ONG de Blumenau passa a aceitar doações da cidade dela.
  → "aprova uma ONG de outra cidade, porque a coordenação atende a rede toda". **Também já existiu ao contrário:** o critério dizia "ninguém decide fora da sua cidade" e o teste esperava `403`. Mesmo motivo do CA-06.1: [ADR 0010](adr/0010-aprovacao-central-da-conta-de-ong.md).

- **CA-06.6 — pedido que não existe, conta que não é ONG, e sem login**
  **Dado** o id de um doador, um id inexistente, um id que não é número, ou nenhum login,
  **Quando** tento aprovar,
  **Então** o sistema responde `400` com "conta de ONG não encontrada" nos dois primeiros, `400` com "id de conta inválido" no terceiro e `401` sem login — e nada muda.
  → "recusa aprovar uma conta que não é de ONG", "recusa aprovar uma conta que não existe e um id que não é número" e "recusa aprovar e ver os pedidos sem entrar"

### H-09 — A pessoa corrige a própria conta (RN-07, ADR 0011) — Unidade 3

Testes em `tests/conta.test.js`.

- **CA-09.1 — a cidade errada tem correção dentro do sistema**
  **Dado** que me cadastrei em Blumenau por engano, sendo de Joinville,
  **Quando** corrijo o estado e a cidade na minha conta,
  **Então** o sistema responde `200`, a conta continua sendo a mesma (mesmo id, mesma sessão) e o que eu publico passa a aparecer para as ONGs de Joinville, e não para as de Blumenau.
  → "CA-09.1 — corrige a cidade escolhida errada no cadastro" e "CA-09.1 — depois da correção, o doador publica para as ONGs da cidade certa"

- **CA-09.2 — o nome também se corrige, e o pedido muda só o que traz**
  **Dado** que o nome do estabelecimento mudou,
  **Quando** envio só o nome novo,
  **Então** o sistema responde `200`, as doações passam a mostrar o nome novo e a cidade continua a mesma — campo que não vem no pedido fica como está.
  → "CA-09.2 — corrige o nome do estabelecimento, e ele aparece na doação publicada" e "CA-09.2 — muda só o que vem no pedido: corrigir o nome não apaga a cidade"

- **CA-09.3 — a correção passa pela mesma lista do cadastro**
  **Dado** a cidade `"Joinvile"`, o estado `"SP"` ou um nome em branco,
  **Quando** tento salvar,
  **Então** o sistema responde `400` com o motivo e a conta fica como estava.
  → "CA-09.3 — recusa cidade que não está na lista da rede", "CA-09.3 — recusa estado que a rede não atende" e "CA-09.3 — recusa nome em branco". A regra é a mesma função do cadastro: a lista não pode valer numa porta e não valer na outra.

- **CA-09.4 — ninguém corrige a conta de outra pessoa**
  **Dado** que não entrei,
  **Quando** chamo a rota de correção,
  **Então** o sistema responde `401` e nenhuma conta muda. A rota não recebe id: ela só mexe na conta da sessão.
  → "CA-09.4 — recusa corrigir conta sem estar logado"

- **CA-09.5 — a correção não é uma porta para o que ela não corrige**
  **Dado** um pedido que, além da cidade, traz e-mail, senha, papel `coordenacao` e situação `aprovada`,
  **Quando** ele é enviado por uma ONG pendente,
  **Então** o sistema responde `200` com a cidade corrigida, e e-mail, papel e situação continuam como estavam — a senha antiga continua entrando, e o pedido segue na fila da coordenação.
  → "CA-09.5 — ignora e-mail, senha, papel e situação vindos no corpo do pedido" e "CA-09.5 — a conta de ONG pendente corrige a cidade sem virar aprovada". É o critério que mantém a RN-04 de pé: aprovação é decisão da coordenação, não campo de formulário.

- **CA-09.6 — a cidade não muda no meio de uma combinação (doador)**
  **Dado** que publiquei uma doação que ainda está esperando uma ONG,
  **Quando** tento mudar de cidade,
  **Então** o sistema responde `400` dizendo que tenho doação em circulação, e a conta fica como estava. Corrigir só o nome continua liberado.
  → "CA-09.6 — recusa a mudança de cidade do doador com doação esperando uma ONG" e "CA-09.6 — deixa o doador corrigir o nome mesmo com doação em circulação"

- **CA-09.7 — a cidade não muda no meio de uma combinação (ONG)**
  **Dado** que aceitei uma doação e ainda não confirmei a retirada,
  **Quando** tento mudar de cidade,
  **Então** o sistema responde `400` dizendo que tenho doação aceita e não retirada.
  → "CA-09.7 — recusa a mudança de cidade da ONG com aceite em aberto"

- **CA-09.8 — fora de circulação, a cidade muda**
  **Dado** que a retirada foi confirmada — ou que o aceite foi cancelado e o prazo venceu,
  **Quando** mudo de cidade,
  **Então** o sistema responde `200`. "Em circulação" é o mesmo que no resto do sistema: disponível e no prazo, ou aceita e não retirada (RN-02, RN-03).
  → "CA-09.8 — libera a mudança de cidade depois da retirada confirmada" e "CA-09.8 — libera a mudança de cidade depois de a ONG cancelar o aceite e o prazo vencer"

- **CA-09.9 — a doação não muda de cidade junto com a conta**
  **Dado** uma doação publicada e retirada em Joinville,
  **Quando** o doador muda a conta para Blumenau e publica outra,
  **Então** a doação antiga continua registrada em Joinville, no histórico das duas pontas, e só a nova aparece para as ONGs de Blumenau.
  → "CA-09.9 — a doação já retirada mantém a cidade de origem no histórico" e "CA-09.9 — a doação esperando continua na lista da cidade em que foi publicada". É o critério que prova a cópia da localidade na doação ([ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md)): sem ela, o histórico de ontem mudaria de lugar hoje.


### H-11 — O rastro da mudança de cidade (RN-08, ADR 0012) — Unidade 3

Testes em `tests/rastro.test.js`.

- **CA-11.1 — a mudança de localidade fica gravada**
  **Dado** que minha conta é de Blumenau,
  **Quando** corrijo a conta para Joinville,
  **Então** o sistema responde `200` e o banco guarda um registro com a minha conta, **de** Blumenau/SC, **para** Joinville/SC e o instante da mudança.
  → "CA-11.1 — grava de onde, para onde e quando a conta muda de localidade"

- **CA-11.2 — o que não é mudança de localidade não vira registro**
  **Dado** que minha conta é de Joinville,
  **Quando** corrijo só o nome, ou reenvio a mesma cidade que já está gravada,
  **Então** o pedido é atendido e **nada** é acrescentado ao rastro.
  → "CA-11.2 — corrigir só o nome não grava mudança de localidade" e "CA-11.2 — reenviar a mesma cidade não grava mudança de localidade"

- **CA-11.3 — a coordenação vê a ONG que mudou de cidade depois de aprovada**
  **Dado** que aprovei uma ONG em Joinville e ela corrigiu a conta para Blumenau, e que existem também uma ONG aprovada que não mudou e um doador que mudou de cidade,
  **Quando** abro a lista de mudanças,
  **Então** vejo **só** a ONG que mudou, com nome, e-mail, de onde, para onde e quando — a ONG parada e o doador ficam fora.
  → "CA-11.3 — mostra a ONG aprovada que mudou de cidade, com de onde e para onde" e "CA-11.3 — deixa fora a ONG que não mudou e o doador que mudou"

- **CA-11.4 — mudança antes da aprovação não é alerta**
  **Dado** uma ONG que corrigiu a cidade enquanto o pedido dela estava pendente, e que eu aprovei **depois**,
  **Quando** abro a lista de mudanças,
  **Então** ela não aparece: eu aprovei a conta já na cidade em que ela está.
  → "CA-11.4 — a ONG que mudou de cidade antes da aprovação não entra na lista"

- **CA-11.5 — a coordenação resolve o alerta pelas duas saídas**
  **Dado** uma ONG na lista de mudanças,
  **Quando** escolho **manter aprovada**,
  **Então** a aprovação é regravada com a data de hoje e a conta sai da lista, continuando a aceitar doações;
  **Quando** escolho **recusar**,
  **Então** a conta sai da lista e volta a não aceitar doações (RN-04).
  → "CA-11.5 — manter aprovada regrava a aprovação e tira a conta da lista" e "CA-11.5 — recusar tira a conta da lista e barra o aceite"

- **CA-11.6 — o rastro é da coordenação, e só dela**
  **Dado** que entrei como doador, como ONG, ou que não entrei,
  **Quando** abro a lista de mudanças,
  **Então** o sistema responde `403` para doador e ONG e `401` sem login — e a lista não vaza em nenhum dos três casos.
  → "CA-11.6 — recusa a lista de mudanças a quem não é da coordenação" e "CA-11.6 — recusa a lista de mudanças sem login"

Os dois critérios abaixo **não estavam escritos** quando a história foi para o Pull Request: eles apareceram ao escrever os testes dos seis de cima, numa pergunta que nenhum critério respondia — *e se a mesma conta mexer na cidade mais de uma vez?* Os seis primeiros tratam de uma mudança só. Registramos os dois aqui, com o resto, em vez de resolver no código e deixar a pergunta sem dono.

- **CA-11.7 — a conta que foi e voltou não é alerta** *(caso limite que o critério original não previa)*
  **Dado** uma ONG que eu aprovei em Joinville, mudou para Blumenau e **voltou** para Joinville,
  **Quando** abro a lista de mudanças,
  **Então** ela não aparece — a conta está na cidade em que eu a aprovei —, e as **duas** mudanças continuam gravadas no rastro.
  → "CA-11.7 — a conta que volta para a cidade da aprovação sai da lista, e o rastro guarda as duas viagens". É o critério que decide o que a lista compara: a localidade da aprovação com a de hoje, e não "existe mudança depois da aprovação". A outra leitura também era defensável, e está nas alternativas do [ADR 0012](adr/0012-rastro-da-mudanca-de-localidade.md).

- **CA-11.8 — duas mudanças, uma linha** *(caso limite que o critério original não previa)*
  **Dado** uma ONG que eu aprovei em Joinville e que mudou para Blumenau e depois para Itajaí,
  **Quando** abro a lista de mudanças,
  **Então** ela aparece **uma vez**, de Joinville (onde eu aprovei) para Itajaí (onde ela está), com a contagem de 2 mudanças e a data da mais recente.
  → "CA-11.8 — a ONG que mudou duas vezes aparece uma vez, de onde foi aprovada para onde está". Uma linha por mudança faria a mesma ONG pedir decisão duas vezes, e decidir duas vezes sobre a mesma conta é o jeito mais fácil de aprovar sem ler.

**Os testes da H-11 têm dente, e a medição corrigiu dois deles.** A definição de pronto exige desligar a regra e ver o teste falhar. Fizemos isso com as duas regras da RN-08, com os 96 testes rodando:

| Regra desligada | Como | Vermelhos | Verdes |
|---|---|:--:|:--:|
| O rastro grava a mudança de localidade (`src/usuarios.js`, em `editarConta`) | gravar quando a cidade **não** muda | **11**, todos em `tests/rastro.test.js` | 85 |
| A lista é das mudanças **depois** da aprovação (`listarOngsQueMudaramDeCidade`) | trocar `<` por `>=` na comparação com a data da aprovação | **7**, todos em `tests/rastro.test.js` | 89 |

Duas coisas que a medição mostrou, e que não dariam para adivinhar:

1. **Na primeira rodada, dois testes do CA-11.5 ficaram verdes com a regra desligada** — eles esperavam a lista vazia *depois* da decisão da coordenação, e sem rastro a lista já nascia vazia: passavam pelo motivo errado. O arranjo dos dois passou a conferir que o alerta apareceu **antes**, e aí os dois passaram a falhar junto com os outros. Foi o único jeito de descobrir isso: os dois testes estavam verdes, no código certo e no errado.
2. **Nenhum dos 84 testes anteriores notou qualquer uma das duas inversões.** Era esperado — a RN-08 só acrescenta escrita e leitura novas —, e é também o lembrete de que a regra nova está protegida por um arquivo só: se `tests/rastro.test.js` for apagado, o sistema continua "verde" sem rastro nenhum.

### H-12 a H-20 — Unidade 3, segunda entrega

Os critérios das histórias novas seguem o formato dos de cima; aqui, para não repetir o Dado/Quando/Então de cada um, ficam o que cada critério exige e o teste que o prova. O nome do teste começa pelo número do critério, e o Dado/Quando/Então está no corpo de cada teste.

**H-12 — trocar e-mail e senha (RN-09, [ADR 0013](adr/0013-troca-de-email-e-senha-com-a-senha-atual.md))**, em `tests/acesso.test.js`:
- **CA-12.1** o e-mail novo passa a entrar → "CA-12.1 — troca o e-mail com a senha atual, e a conta passa a entrar pelo novo"
- **CA-12.2** a senha nova entra, a antiga não, e as outras sessões caem → os dois testes "CA-12.2"
- **CA-12.3** senha atual errada ou ausente: `403`/`400`, e nada muda → os dois testes "CA-12.3"
- **CA-12.4** mesma política do cadastro, e-mail de outra conta recusado → os três testes "CA-12.4"
- **CA-12.5** pedido que não troca nada é recusado → "CA-12.5 — recusa o pedido que não troca nada"
- **CA-12.6** sem login, `401` → "CA-12.6 — recusa a troca sem login"

**H-13 — recuperar a senha (RN-09, [ADR 0014](adr/0014-recuperacao-de-senha-por-email.md))**, em `tests/recuperacao.test.js`:
- **CA-13.1** o link chega e troca a senha · **CA-13.2** a resposta não revela se a conta existe · **CA-13.3** o banco guarda só o resumo do token · **CA-13.4** uso único · **CA-13.5** 30 minutos, e dentro deles vale · **CA-13.6** o pedido novo derruba o anterior · **CA-13.7** derruba todas as sessões · **CA-13.8** token inventado, senha curta e campos faltando são recusados → um teste com o número de cada critério.

**H-14 — limite de tentativas (RN-10, [ADR 0015](adr/0015-limite-de-tentativas-de-login.md))**, em `tests/tentativas.test.js`:
- **CA-14.1** a sexta tentativa é bloqueada, mesmo certa, com `429` · **CA-14.2** a mesma resposta com e sem conta · **CA-14.3** entrar certo zera · **CA-14.4** a chave é e-mail e IP · **CA-14.5** o bloqueio dura 15 minutos, e erros espalhados não somam · **CA-14.6** a senha atual da troca também tem limite · **CA-14.7** o "esqueci minha senha" também · **CA-14.8** criar senha nova pelo link tira o bloqueio → um teste por critério (dois no CA-14.5).

**H-15 — liberação do aceite em 4 horas (RN-11, [ADR 0016](adr/0016-liberacao-automatica-do-aceite.md))**, em `tests/liberacao.test.js`:
- **CA-15.1** passadas 4 h, a doação reaparece sem tarefa nenhuma rodar · **CA-15.2** antes disso, o aceite vale · **CA-15.3** volta sem rastro do aceite, e o evento guarda quem e quando · **CA-15.4** idempotente · **CA-15.5** retirada e cancelamento não são liberados · **CA-15.6** a ONG que perdeu o prazo recebe o motivo · **CA-15.7** com o prazo de retirada vencido, não volta para a lista · **CA-15.8** aceite vencido não prende a cidade (RN-07) · **CA-15.9** a tarefa diária libera e limpa · **CA-15.10** a tarefa recusa chave errada (`401`) e fica desligada sem `CRON_SECRET` (`503`).

**H-16 — avisos (RN-12, [ADR 0017](adr/0017-avisos-dentro-do-sistema.md))**, em `tests/avisos.test.js`:
- **CA-16.1** a ONG aprovada da cidade recebe o que é, quanto e até quando · **CA-16.2** ONG pendente, de outra cidade, doador e coordenação não · **CA-16.3** marcar como lidos zera só a própria conta · **CA-16.4** e-mail só para quem marcou · **CA-16.5** e-mail fora do ar não impede a publicação · **CA-16.6** a ONG que perdeu o aceite é avisada · **CA-16.7** sem login `401`, escolha inválida `400`.
- Um caso que nenhum critério previa e que o `npm run semear` achou: corrigir a conta **sem mandar** a escolha de e-mail não pode apagá-la → "corrigir a cidade sem mandar a escolha mantém a que estava gravada, mesmo com a conta sem o campo".

**H-17, H-18 e H-19 — a coordenação (RN-13, [ADR 0018](adr/0018-revisao-do-alerta-de-cidade-e-ida-e-volta.md))**, em `tests/coordenacao.test.js`:
- **CA-17.1** toda a coordenação é avisada, com quem, de onde e para onde · **CA-17.2** por e-mail para quem marcou · **CA-17.3** doador, ONG pendente e correção de nome não avisam · **CA-17.4** mudança recusada não avisa · **CA-17.5** a ONG não vê o aviso da coordenação.
- **CA-18.1** revisar tira da lista e não mexe na aprovação · **CA-18.2** cada revisão fica gravada com quem e quando · **CA-18.3** mudança depois da revisão volta para a lista, a partir de onde estava na revisão · **CA-18.4** revisar conta sem alerta, que não é ONG, ou id inválido: `400` · **CA-18.5** `403` para doador e ONG, `401` sem login.
- **CA-19.1** ida e volta em 10 dias aparece com o caminho e as datas, e continua fora de "Mudaram de cidade" (o CA-11.7 vale inteiro) · **CA-19.2** a volta depois de 30 dias não é marcada · **CA-19.3** o caminho guarda as cidades do meio · **CA-19.4** a revisão tira desta lista também · **CA-19.5** quem foi, voltou e mudou de novo fica na outra lista, com a marca · **CA-19.6** doador e ONG parada ficam fora · **CA-19.7** `403`/`401`.

**H-20 — as 295 cidades ([ADR 0019](adr/0019-todas-as-cidades-de-santa-catarina.md))**, em `tests/cidades.test.js`:
- **CA-20.1** 295, sem repetição e em ordem · **CA-20.2** nenhuma das 61 de antes sumiu ou mudou de nome · **CA-20.3** a tela recebe todas, e o cadastro aceita uma das novas · **CA-20.4** nome errado continua recusado.

**Pela tela ([ADR 0020](adr/0020-testes-da-tela-com-jsdom.md))**, em `tests/tela/fluxos.test.js`: publicar, aceitar e retirar, cancelar o aceite, aprovar a ONG, trocar a senha, recuperar pelo link e ver o contador de avisos, cada um feito tocando nos botões do `public/index.html`. O fluxo do aceite achou um defeito que nenhum teste de rota via: depois de aceitar, o botão de confirmar a retirada só aparecia recarregando a página.

**Os testes novos têm dente.** Durante a implementação, cada regra nova foi desligada uma vez, e os testes da sua história ficaram vermelhos antes de voltarem a passar com a regra ligada.

## Riscos

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| A vigilância sanitária exigir registro de conservação e horário de preparo que a primeira versão não coleta (decisão CONF-01) | Média | Alto | Levar o critério de CONF-01 a uma conversa com a vigilância antes da Unidade 3; campos opcionais já previstos no modelo |
| Uma ONG aceita a doação e não retira. Pela RN-02 a doação some da lista das outras no instante do aceite e não existe cancelamento (INC-05): a comida fica reservada para quem não vem e vence — exatamente o que OBJ-02 mede | ~~Média~~ Baixa | Alto | **U1, sem código:** combinado com a Marta — a ONG que desistir avisa no grupo e o doador publica de novo. **U2, implementado (H-07, [ADR 0008](adr/0008-retirada-confirmada-e-cancelamento-do-aceite.md)):** a ONG cancela o aceite e a doação volta para `disponivel` na hora, e o modelo passou a registrar `aceita_em` e `retirada_em` — os dois campos que a U1 já tinha previsto por nome. ~~Risco reduzido, não fechado~~ **U3, fechado (H-15, [ADR 0016](adr/0016-liberacao-automatica-do-aceite.md)):** o aceite sem retirada em 4 horas volta sozinho para a lista, verificado em cada leitura de doações, sem depender da tarefa agendada |
| A ONG que buscou a comida e esqueceu de confirmar perde o aceite em 4 horas, e a doação reaparece: uma segunda ONG pode ir a uma porta onde não tem mais comida (efeito colateral do ADR 0016) | Média | Médio | O aviso à ONG que perdeu o aceite (H-16) lembra de confirmar. Se acontecer, o prazo vira escolha do doador por doação ([ADR 0016](adr/0016-liberacao-automatica-do-aceite.md)) |
| As ONGs não abrirem o sistema, e o aviso dentro dele não chegar a ninguém (OBJ-02 sem melhora) | Média | Alto | E-mail opcional em Minha conta; se não bastar, push no celular, usando a mesma caixa de avisos como registro ([ADR 0017](adr/0017-avisos-dentro-do-sistema.md)) |
| O serviço de e-mail não estar configurado em produção: a recuperação de senha responde normalmente e o e-mail não sai | Alta até a configuração | Médio | `EMAIL_API_KEY` e `EMAIL_REMETENTE` no painel da Vercel, com domínio verificado no Resend; o log da função diz quando o e-mail não sai ([ADR 0014](adr/0014-recuperacao-de-senha-por-email.md)) |
| Alguém tomar uma conta trocando o e-mail dela depois de descobrir a senha | Baixa | Alto | A troca exige a senha atual e tem limite de tentativas (H-12, H-14). Falta avisar o e-mail antigo e confirmar o novo ([ADR 0013](adr/0013-troca-de-email-e-senha-com-a-senha-atual.md)) |
| Ataque de senha a partir de muitos IPs, que o limite por e-mail e IP não pega | Baixa | Alto | Somar um limite só por e-mail, mais frouxo, se aparecer no log ([ADR 0015](adr/0015-limite-de-tentativas-de-login.md)) |

## Hipótese e experimento

**Suposição escolhida (INC-01):** decidimos em CONF-01 que três campos obrigatórios são "rápidos o bastante" para o Seu Paulo. Ninguém mediu isso — é uma suposição nossa apoiada em uma única fala. Se ela estiver errada, o produto perde doadores em silêncio: eles não reclamam, apenas jogam a comida fora.

**Por que esta e não outra:** é a suposição que sustenta o critério de decisão de CONF-01 e afeta diretamente OBJ-02. As outras incertezas se resolvem com conversa (INC-02, INC-03) ou só com operação real (INC-04).

**Hipótese H1 (falsificável):**
> Acreditamos que, com o cadastro reduzido a três campos obrigatórios (tipo, quantidade e prazo de retirada), um doador consegue publicar uma doação sozinho, pelo celular, em **até 30 segundos**, e **menos de 20%** dos cadastros iniciados são abandonados antes da publicação.
> Saberemos que estamos certos quando, em 8 doadores reais observados, a **mediana** do tempo entre o primeiro toque no formulário e a tela de confirmação for **≤ 30 s** e a taxa de abandono for **≤ 20%**.
> Saberemos que estamos errados se a mediana passar de **60 s** ou o abandono passar de **20%**.

**Hipótese nula que aceitamos rejeitar:** o número de campos obrigatórios não afeta a conclusão do cadastro dentro dessa faixa.

**Experimento (resumo):** teste de usabilidade cronometrado com 8 doadores da rede da Marta, no balcão deles, no fim do expediente, no celular deles, sem ajuda. Tarefa única: "sobraram 10 porções de sopa, publique para as ONGs". Métrica primária: mediana do tempo até o `201`. Secundária: taxa de abandono. *Guardrail:* % de doações que a ONG não consegue decidir sem ligar de volta — protege contra "ficou rápido porque ficou inútil". Duas tardes, custo zero.

**O que muda conforme o resultado:**

| Resultado | Decisão |
|---|---|
| Mediana ≤ 30 s **e** abandono ≤ 20% | Mantemos os três campos; CONF-01 fica fechado e a análise segue |
| Mediana > 60 s **ou** abandono > 20% | Quantidade vira opcional (fica só tipo + prazo), e reabrimos CONF-01 com a vigilância antes da U2 |
| Zona cinzenta (30–60 s, abandono 10–20%) | Não mexemos em nada por sensação: mantemos e re-medimos com telemetria nas duas primeiras semanas de operação |

O protocolo completo — participantes, roteiro, instrumentação, ameaças à validade — está em [`docs/experimento-h1.md`](experimento-h1.md).

## Decisão de análise

- **Problema:** por onde cortar a primeira fatia (walking skeleton da Unidade 1), sabendo que ela precisa atravessar a arquitetura inteira e ainda assim caber no prazo.
- **Alternativas:**
  1. Começar por cadastro e autenticação de doadores e ONGs.
  2. Começar pelo fluxo publicar → listar → aceitar, sem autenticação.
  3. Começar pela notificação (avisar as ONGs quando surge doação).
- **Decisão e justificativa:** alternativa **2**. É a menor fatia que sai da tela, passa pelas regras (`src/doacoes.js`), pelo SQL (`src/repositorio.js`) e chega ao banco — e é a única das três que mexe em OBJ-01, o indicador que define o problema. A (1) constrói infraestrutura antes de existir o que proteger; a (3) só faz sentido depois que existe doação publicada para notificar.
- **Riscos e limitações:** sem autenticação, qualquer pessoa aceita em nome de qualquer ONG e o campo `ong` é texto livre, sujeito a erro de digitação — aceitável enquanto a rede é a da Marta, com ONGs conhecidas, mas vira história obrigatória na U2 (atendido na U2 pela H-04 e pelo [ADR 0003](adr/0003-identificacao-por-email-e-senha.md)). RN-03 fica de fora da U1 (vira H-03), então doação vencida ainda circula. O modelo não guarda o doador que publicou, o que limita a rastreabilidade prometida à vigilância — decisão consciente, ligada ao risco já registrado.

## Uso de IA

O que geramos com IA, o que verificamos e o que alteramos.

| Trecho | Ferramenta | O que fizemos depois |
|---|---|---|
| Rascunho das histórias H-01 a H-03, dos critérios de aceite e do protocolo do experimento | Claude (Anthropic) | Verificamos toda a informação, alteramos alguns pontos das histórias, excluimos alguns critérios |
| Teste do CA-02.5 ("recusa aceitar sem informar a ONG"), remoção do nome padrão `"ONG"` na rota de aceite, segundo risco da tabela e atualização do README | Claude Code (Anthropic) | Revisamos o teste novo e a linha alterada na rota, rodamos `npm test` (8 passando) e ajustamos a redação do segundo risco |
| História H-04, critérios CA-04.1 a CA-04.8 e atualização do CA-02.5 | Claude Code (Anthropic) | Escolhemos e-mail e senha como identificação; revisamos os critérios e conferimos cada um contra o teste correspondente |
| Histórias H-05 e H-06, regra RN-04, critérios CA-05.1 a CA-06.6 e reescrita do CA-04.2 | Claude Code (Anthropic) | A decisão já estava tomada por nós no ADR 0006; conferimos cada critério contra o nome do teste em `tests/aprovacao.test.js` e verificamos que os 13 testes novos têm dente, desligando a regra do aceite e vendo 3 deles falharem |
| História H-07, regras RN-03 e RN-05, critérios CA-03.1 a CA-03.5 e CA-07.1 a CA-07.8 | Claude Code (Anthropic) | Escolhemos as alternativas das decisões D1 e D2; medimos a quebra que a nota de implementação da H-03 previa, em vez de escrever o número de memória (23 testes em 4 arquivos); conferimos o fuso de São Paulo com datas reais antes de aceitar a regra |
| História H-08, regra RN-06, critérios CA-08.1 a CA-08.5 e a reescrita de CA-05.2, CA-06.1 e CA-06.5 | Claude Code (Anthropic) | A mudança partiu de nós, ao usar o sistema: a cidade digitada deixava a rede quebrar com um typo, o doador não tinha cidade e a aprovação por cidade travava pedido de cidade sem coordenador. A IA tinha justificado "doador sem cidade" com o CONF-01, e **nós mandamos conferir**: o CONF-01 trata dos campos da doação, não dos da conta. A premissa errada está registrada no [ADR 0009](adr/0009-estado-e-cidade-escolhidos-em-lista.md) em vez de apagada |
| História H-09, regra RN-07, critérios CA-09.1 a CA-09.9, o [ADR 0011](adr/0011-conta-editavel-e-cidade-na-doacao.md), o código da correção de conta e a migration da cidade na doação | Claude Code (Anthropic) | A história saiu do nosso backlog: era a primeira dívida que o ADR 0009 registrou. A IA levantou a consequência que não estava escrita em lugar nenhum — com a doação herdando a cidade pela conta, corrigir a cidade moveria a doação de ontem — e propôs as duas regras do ADR 0011; **nós decidimos** manter as duas e não só uma, porque a cópia sozinha deixaria comida esperando numa cidade onde o doador já não está. Conferimos a migration aplicando-a num banco com dados antigos e vendo cada doação receber a cidade do seu próprio doador, e não um valor único |
| H-12 a H-20, regras RN-09 a RN-13, critérios CA-12.1 a CA-20.4, ADRs 0013 a 0020, o código, as 6 migrations e os testes de tela | Claude Code (Anthropic) | O backlog e as restrições eram nossos: migration nova para toda mudança de schema, nenhum segredo no repositório, a D3 decidida pela opção mais simples. A IA tomou sozinha as decisões reversíveis e registrou cada uma num ADR para revisarmos; conferimos as migrations num banco vazio e num banco com dados do formato antigo, rodamos `npm run semear` e percorremos os fluxos com o servidor de pé. O primeiro teste de tela achou um defeito real em produção (o aceite não aparecia na lista de baixo sem recarregar) |
