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

## Consequências

- **Positivas:** a coordenação fica sabendo sem abrir a tela; a primeira dívida listada acima está paga.
- **Negativas:** a conta de coordenação nova não recebe os avisos antigos; a ONG que muda três vezes gera três avisos.

## Rastreabilidade

- [ADR 0012](0012-rastro-da-mudanca-de-localidade.md), consequência "ninguém é avisado ativamente"; RN-08; [ADR 0017](0017-avisos-dentro-do-sistema.md) (D3).
- História **H-17**, critérios **CA-17.1 a CA-17.5**, em `tests/coordenacao.test.js`.
