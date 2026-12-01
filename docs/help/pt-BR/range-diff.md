---
title: O que mudou desde
category: Lendo mudanças
order: 23
summary: Alguém deu force-push na branch que você revisou. Veja o que realmente mudou e revise par a par.
keywords: range-diff force push rebase reescrito rewritten revisão review interdiff reflog atualização forçada revisado posições anteriores
source: 6273b0f3b350125a25099ba037b56def07855ede
---

# O que mudou desde

Você revisou uma branch. Alguém fez rebase nela e deu force-push. Um diff normal
agora não vale nada: depois de um rebase, todo commit é um commit novo, então
tudo parece novo.

O `git range-diff` pareia as duas versões commit a commit, e o GitHuttBr lê as
posições antigas direto do **reflog**, então nada precisou ser registrado com
antecedência para isso funcionar. A comparação abre como uma página na aba do
repositório, montada para revisão: o que se moveu, o que ler e quanto você já
avançou.

![A página com um par reescrito selecionado na aba Interdiff](../../screenshots/range-diff.webp)

| Veredito | Significado |
|---|---|
| **Reescrito** | Mesmo commit, alterado. A linha diz se mudou o **código**, a **mensagem** ou **os dois**. |
| **Novo** | Adicionado desde a última vez que você olhou. |
| **Removido** | Sumiu desde a última vez que você olhou. Continua na lista onde estava antes. |
| **Inalterado** | Mesmo patch e mesma mensagem; só o SHA é novo, porque algo antes dele foi reescrito. |

## Como chegar lá

- **Um fetch que encontra histórico reescrito avisa você.** O toast nomeia a
  branch e tem o link *Ver o que mudou*, e a linha dela em Remotes ganha um
  **⟳**: os dois abrem a comparação exatamente no commit para onde ela apontava.
- Clique com o botão direito em qualquer branch → *O que mudou desde…*
- <kbd>⌘K</kbd> → *O que mudou desde*

## Antes, Depois e Base

O cabeçalho compara **Antes** com **Depois**. Depois é a branch; Antes é
qualquer ref, SHA ou seletor do reflog (`feature@{1}`). Deixe **Base** vazia e
a comparação começa no ancestral comum das duas versões; informe uma base
(`main`) quando a branch foi rebaseada sobre algo mais novo e você quer só os
commits dela. Um ref digitado roda quando você aperta Enter ou o escolhe na lista,
não enquanto ainda está digitando; *Comparar* roda de novo. O botão **⇄** entre
Antes e Depois inverte os dois e compara na hora.

A página guarda os três refs da última comparação: vá para outra página e volte,
e ela reabre neles, e não na posição anterior da branch.

## Posições anteriores

A trilha embaixo do cabeçalho é o reflog da branch, da mais antiga à esquerda:
os últimos cinco lugares por onde ela passou, mais onde está agora. Cada ponto
tem a cor de como a branch chegou ali (atualização forçada, rebase ou amend,
fetch ou commit, reset) e mostra o `@{n}`, o commit, o que a moveu e quando. O
Antes atual fica com um anel. Clique num ponto, ou chegue nele com Tab e
aperte Enter, e ele vira o Antes e a comparação roda de novo. Quando a trilha
é estreita, os rótulos se revezam em vez de se sobrepor; passe o mouse num
ponto para ver a entrada inteira.

## Revisando par a par

O resumo conta cada veredito, e a barra mostra quantos dos pares que mudaram
você já marcou como revisados. Só contam os reescritos, novos e removidos: um
commit inalterado é o que você já leu.

A lista da esquerda filtra por *Todos*, *Precisam de revisão* (mudaram e ainda
não foram marcados), *Reescritos*, *Novos* ou *Removidos*. Marque a caixa da
linha, ou use **Marcar revisado e ir ao próximo** no inspetor, que também leva
você ao próximo par que ainda espera. <kbd>↑</kbd> e <kbd>↓</kbd> percorrem a
lista.

O inspetor da direita mostra o par selecionado: os dois SHAs com as datas, o
que mudou e quatro formas de ver isso.

| Aba | O que mostra |
|---|---|
| **Interdiff** | Só o que mudou no patch deste commit entre as duas versões, arquivo por arquivo. Uma linha `+` entrou no patch novo e uma `−` saiu dele, então `−+  if (x > 5)` acima de `++  if (x > MAX)` é uma linha adicionada que mudou, não duas edições no arquivo. |
| **Lado a lado** | O patch do commit antigo ao lado do novo, arquivo por arquivo. |
| **Mensagem** | As mensagens antiga e nova, com as linhas diferentes marcadas. |
| **Diff inteiro antes → depois** | O `git diff` entre as duas pontas: a branch inteira como um diff comum a vê, incluindo o que o rebase trouxe. Os arquivos alterados ficam listados ao lado, como caminhos ou como árvore de pastas — a mesma escolha **Caminho / Árvore** da página do pull request, e mudar aqui muda lá — e escolher um rola até o diff dele. |

![A aba Diff inteiro: os arquivos alterados em árvore de pastas ao lado dos diffs](../../screenshots/range-diff-files.webp)

**Copiar resumo** põe na área de transferência uma linha sobre o par (tipo,
assunto, os dois SHAs, o que mudou e o tamanho do interdiff) para colar num
comentário de revisão. **Abrir commit novo** mostra o commit no grafo. Arquivos
de segredo ficam mascarados em todas as visões, como no resto do app.

## Limites

- **As marcas de revisado são locais.** Ficam nesta máquina, para este
  repositório, esta branch e este par exato de Antes/Depois. Nada vai para o
  host, e escolher outro Antes começa uma revisão do zero.
- **O reflog também é local.** Um clone novo não tem posições anteriores: a
  trilha fica vazia até a branch se mover nesta máquina. Você ainda pode digitar
  qualquer SHA ou ref como Antes.
- **O pareamento é heurístico.** O `git range-diff` casa commits pela semelhança
  dos patches, com um fator de criação (o GitHuttBr usa 85, um pouco mais
  ansioso que os 60 do git). Um commit reescrito a ponto de ficar irreconhecível
  aparece como um removido e um novo; dois commits sem relação mas parecidos
  podem ser pareados. O interdiff está lá para você julgar cada par.

**Veja também:** [Radar de conflitos](conflict-radar.md) · [Recuperação e reflog](recovery.md)
