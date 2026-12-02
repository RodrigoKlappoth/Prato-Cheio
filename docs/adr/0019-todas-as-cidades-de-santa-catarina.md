# ADR 0019 — A lista de cidades passa a ter os 295 municípios de Santa Catarina

- **Data:** 2026-12-02
- **Status:** aceito e implementado (história H-20). Revisa uma regra do [ADR 0009](0009-estado-e-cidade-escolhidos-em-lista.md), cuja decisão principal — cidade escolhida numa lista, conferida no servidor — continua inteira.

## Contexto

O [ADR 0009](0009-estado-e-cidade-escolhidos-em-lista.md) escolheu uma **lista curada** de cidades, e não os municípios do IBGE: "oferecer uma cidade onde a rede não tem doador nem ONG só produz conta que não serve para nada. Acrescentar uma cidade é uma linha aqui, e o PR fica como registro de 'a rede chegou nesta cidade'". A lista chegou a 61 das 295 cidades de SC, e o README registrou o custo: "crescer depende de um PR nosso".

A premissa que caiu: **a lista curada não diz onde a rede está — diz onde nós lembramos de acrescentar.** Um doador de Pomerode existia antes de Pomerode entrar na lista, e o sistema dizia a ele "a rede ainda não atende Pomerode", o que era falso: era o cadastro que não o atendia. E com o cadastro de ONG aberto (ADR 0006) e os avisos às ONGs da cidade ([ADR 0017](0017-avisos-dentro-do-sistema.md)), a primeira conta numa cidade nova é justamente o que faz a rede chegar lá — e ela dependia de um Pull Request nosso para existir.

## Alternativas consideradas

1. **Manter a lista curada** e acrescentar cidades por Pull Request.
   - Contras: a rede só cresce na velocidade do nosso PR; o doador da cidade que falta desiste no cadastro (CONF-01).
2. **Os 295 municípios copiados no código**, com os nomes do IBGE.
   - Prós: nenhuma dependência nova; o teste continua sem internet; a conferência no servidor continua igual.
   - Contras: um arquivo maior; a lista muda se o IBGE criar município (raro, e sabido com antecedência).
3. **Buscar no IBGE na hora**, pela API.
   - Contras: o cadastro passa a depender da API do IBGE estar no ar; o teste passaria a depender de internet.

## Decisão

Alternativa **2**. `src/localidades.js` tem os 295 municípios de Santa Catarina, como o IBGE escreve, em ordem alfabética (português), na mesma estrutura de antes — nem a rota `/api/localidades`, nem a tela, nem a conferência do servidor mudaram.

- **As 61 cidades antigas foram conferidas contra o IBGE, letra por letra, antes da troca**, e nenhuma mudou. Contas e doações gravadas guardam o nome da cidade, e a comparação é por igualdade (RN-06): um nome diferente deixaria a conta fora da lista sem erro nenhum. Um teste guarda as 61 e falha se uma delas sumir.
- **A conferência não afrouxou:** "Herval do Oeste" continua recusado; a cidade é "Herval d'Oeste".
- **O que o ADR 0009 dizia sobre "conta que não serve para nada"** continua verdade em parte: numa cidade sem ONG, o doador publica e ninguém aceita. Mas agora a ONG daquela cidade pode chegar sem pedir nada a ninguém, e é avisada das doações assim que é aprovada.

## Consequências

- **Positivas:** ninguém em SC ouve "a rede ainda não atende" a própria cidade; a rede cresce sem PR nosso.
- **Negativas / o que abrimos mão:** o PR de "a rede chegou nesta cidade" deixou de existir como registro; a lista do celular ficou longa (295 itens num `<select>`, que o celular já mostra com rolagem e busca pela primeira letra).
- **Riscos e o que fazer:**
  - *Doador numa cidade sem ONG publicar e ninguém aceitar* → a coordenação vê, na fila de pedidos, de que cidades chegam ONGs; um aviso ao doador "ainda não há ONG aprovada na sua cidade" é o passo seguinte, se aparecer o caso.
  - *O IBGE criar ou renomear município* → é uma linha neste arquivo, e o teste das 61 protege as cidades que já têm conta.

## Rastreabilidade

- Revisa o [ADR 0009](0009-estado-e-cidade-escolhidos-em-lista.md), regra "a lista é curada e cresce por Pull Request"; RN-06; CONF-01.
- História **H-20**, critérios **CA-20.1 a CA-20.4**, em `tests/cidades.test.js`. Os testes de seleção estado→cidade de `tests/localidade.test.js` continuam como estavam.
