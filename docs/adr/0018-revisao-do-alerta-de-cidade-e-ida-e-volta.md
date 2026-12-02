# ADR 0018 — A coordenação é avisada da mudança de cidade, revisa o alerta sem reaprovar e vê a ida e volta

- **Data:** 2026-12-02
- **Status:** aceito e implementado (histórias H-17, H-18 e H-19). Revisa três consequências do [ADR 0012](0012-rastro-da-mudanca-de-localidade.md), cuja decisão continua valendo.

## Contexto

O [ADR 0012](0012-rastro-da-mudanca-de-localidade.md) gravou o rastro da mudança de localidade e deu à coordenação a lista "Mudaram de cidade". Ele mesmo registrou três coisas que ficaram de fora, e esta decisão trata das três:

1. "**Ninguém é avisado ativamente.** A coordenação precisa abrir a tela. O aviso depende da decisão D3, que continua em aberto." — A D3 foi decidida no [ADR 0017](0017-avisos-dentro-do-sistema.md).
2. "**'Eu vi e está tudo bem' não existe como ação própria:** a coordenação resolve o alerta regravando a aprovação, o que sobrescreve `avaliada_em`. A data da primeira aprovação se perde."
3. "**A ida e volta não aparece na lista** (CA-11.7)" — com o risco "*uma ONG usar a ida e volta para escapar do alerta* → o rastro mostra, a lista não".

## (a) O aviso à coordenação — história H-17

**Alternativas:** avisar toda mudança de cidade de qualquer conta; avisar só a de ONG aprovada; não avisar e manter só a lista.

**Decisão:** avisar **só a mudança de cidade de ONG aprovada**, a todas as contas de coordenação, pelo canal do [ADR 0017](0017-avisos-dentro-do-sistema.md) (na tela e, para quem marcou, por e-mail). É a mesma regra da lista do ADR 0012: a ONG aprovada é a única cuja mudança pede uma decisão. Doador e ONG pendente mudando de cidade encheriam de ruído a caixa de quem precisa ler cada aviso — é o argumento que o ADR 0012 usou para não gravar correção só de nome. O aviso sai **depois** da escrita da conta e do rastro, então mudança recusada (por doação em circulação, RN-07) não avisa ninguém. A volta para a cidade da aprovação também avisa: é uma mudança, e é ela que forma a ida e volta da seção (c).

## (b) "Eu vi e está tudo bem" — história H-18

**Alternativas:**

1. **Continuar resolvendo pela reaprovação** — perde a data da aprovação original, como o ADR 0012 registrou.
2. **Duas colunas na conta**, `localidade_revisada_em` e `localidade_revisada_por_id`.
   - Contras: a revisão seguinte apaga a anterior — é o mesmo defeito do `avaliada_em` que esta decisão existe para corrigir.
3. **Uma tabela própria, `revisoes_de_localidade`**, uma linha por revisão, com a conta, quem revisou e quando.

**Decisão:** alternativa **3**. A ação é `POST /api/ongs/:id/revisar-mudanca`, só para a coordenação, e **não toca na situação nem na aprovação da conta**: `avaliada_em` e `avaliada_por_id` continuam dizendo quem aprovou e quando. A lista passa a comparar a partir da **referência** da conta, que é a mais recente entre a aprovação e a última revisão: o que mudou antes dela já foi visto. Mudança depois da revisão volta para a lista, de onde a conta estava na revisão. Revisar conta sem alerta pendente é recusado (`400`), para a tabela não encher de revisão de nada. Na tela, o botão "Manter aprovada" virou "**Está tudo bem**"; aprovar e recusar continuam existindo, e os testes do CA-11.5 continuam passando por elas.

## (c) A ida e volta — história H-19

O ADR 0012 escolheu, na pergunta (c), comparar "a localidade da aprovação com a de hoje", e deixou a alternativa (c)(2) — "existe mudança registrada depois da aprovação" — pronta "se virar caso real". O critério **CA-11.7** fixou a escolha: a conta que foi e voltou **sai** da lista "Mudaram de cidade".

**Alternativas:**

1. **Trocar para a (c)(2) do ADR 0012**: toda mudança depois da referência entra na lista.
   - Contras: inverte o CA-11.7, e a lista volta a pedir decisão sobre conta que está onde foi aprovada — o motivo que o ADR 0012 deu para não escolhê-la continua de pé.
2. **Uma marca na mesma lista**, para a conta que voltou.
   - Contras: é a alternativa 1 com outro nome: a conta que voltou passaria a ocupar a lista de novo.
3. **Uma lista própria, "Foram e voltaram"**, ao lado da outra, para a ida e volta **dentro de uma janela de tempo**.

**Decisão:** alternativa **3**, em `GET /api/ongs/idas-e-voltas`:

- **Ida e volta é sair de uma localidade e voltar a ela em até 30 dias**, entre as mudanças depois da referência (aprovação ou última revisão). Trinta dias pegam quem foi à cidade vizinha na semana de uma doação grande e voltou; não pegam quem se mudou de verdade e voltou meses depois. A janela é uma constante, `JANELA_DA_IDA_E_VOLTA`.
- **A lista mostra as ONGs aprovadas que estão de volta à localidade da referência** e fizeram uma ida e volta na janela, com o caminho (as cidades do meio), quando saíram e quando voltaram.
- **A conta que foi, voltou e mudou de novo** já está na lista "Mudaram de cidade"; lá, ela ganha a marca `ida_e_volta`, e na tela "foi e voltou no caminho".
- **As saídas são as mesmas**: "Está tudo bem" (revisão) ou recusar. Revisar tira a conta das duas listas.
- **O CA-11.7 continua valendo inteiro**, e o teste dele não mudou.

## Consequências

- **Positivas:** a coordenação fica sabendo sem abrir a tela; "eu vi" virou uma ação que não apaga a história da aprovação; cada revisão fica registrada com quem e quando; o risco "uma ONG usar a ida e volta para escapar do alerta" do ADR 0012 passou a ter lista, sem tirar da lista principal a pergunta que ela faz.
- **Negativas / o que abrimos mão:**
  - A conta de coordenação nova não recebe os avisos antigos; a ONG que muda três vezes gera três avisos.
  - A tabela de revisões cresce sem poda, como a do rastro.
  - **A ida e volta mais lenta que 30 dias não aparece em lista nenhuma.** O rastro continua guardando.
  - **A ida e volta não diz o que a conta fez fora.** Ligar a ida e volta às doações aceitas na outra cidade é a pergunta seguinte, e não está feita.
- **Riscos e o que fazer:**
  - *Uma ONG aprender a janela e voltar no 31º dia* → a janela é uma constante; se aparecer o caso, aumentar, ou trocar a janela pela pergunta "aceitou doação na outra cidade?".

## Rastreabilidade

- [ADR 0012](0012-rastro-da-mudanca-de-localidade.md), consequência "ninguém é avisado ativamente"; RN-08; [ADR 0017](0017-avisos-dentro-do-sistema.md) (D3).
- [ADR 0012](0012-rastro-da-mudanca-de-localidade.md), consequência "'eu vi e está tudo bem' não existe como ação própria".
- [ADR 0012](0012-rastro-da-mudanca-de-localidade.md), consequência "a ida e volta não aparece na lista" e risco "uma ONG usar a ida e volta para escapar do alerta"; critério **CA-11.7**, que continua valendo.
- Histórias **H-17**, **H-18** e **H-19**, critérios **CA-17.1 a CA-17.5**, **CA-18.1 a CA-18.5** e **CA-19.1 a CA-19.7**, em `tests/coordenacao.test.js`.
