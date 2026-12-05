---
title: Radar de conflitos
category: Branches e cirurgia
order: 44
summary: Veja quais branches vão conflitar e, dentro de uma branch, quais arquivos, linhas e funções colidem, antes de fazer merge ou rebase de qualquer coisa.
keywords: radar de conflitos conflict radar merge prévia preview colisão risco branches merge-tree sobreposição hunk simular simulação dry run rebase revisado pontos quentes monorepo escopo apps libs arquivos disputados filtro cruzado limpar mescladas
source: 2e53b101a0e1e7aefdb331619bc0ae6615aba4da
---

# Radar de conflitos

Descobrir que uma branch conflita fazendo o merge dela é um jeito caro de fazer
uma pergunta. Você já está no meio da operação, a árvore de trabalho está cheia
de marcadores e a única volta é um abort. O radar faz a mesma pergunta ao git
antes, sem tocar em nada.

O GitHuttBr faz o merge **dentro do banco de objetos** (`git merge-tree
--write-tree`): sem checkout, sem mudança no índice, sem mudança na árvore de
trabalho, nada para limpar depois. Seu trabalho não commitado fica onde está
enquanto o radar roda.

Ele responde em dois níveis:

- **Todas as branches** — cada branch contra um destino, um veredito para cada.
- **Uma branch** — essa branch contra o destino, arquivo por arquivo: em quais
  arquivos o git vai parar, quais os dois lados tocaram, e onde.

![Uma branch contra a main, arquivo por arquivo](../../screenshots/conflict-radar.webp)

## Como abrir

O radar é uma página na aba do repositório.

| De onde | Abre |
|---|---|
| Barra de ferramentas → menu de ferramentas, ou <kbd>⌘K</kbd> → *Radar de conflitos* | Todas as branches contra a branch em checkout |
| Clique direito numa branch → *Radar de conflitos* | Essa branch contra a branch em checkout, arquivo por arquivo |
| Clique direito na branch em checkout | Todas as branches contra ela |
| `githuttbr conflicts` | Todas as branches contra a branch em checkout |

O par que você está vendo fica na página: troque de aba e volte, e ele continua
lá. Cada mudança do par escaneia de novo; *Escanear* escaneia na mão.

## Todas as branches

Escolha **Todas as branches** e o escopo — locais, remotas ou as duas. Cada
branch é mesclada no destino e recebe um veredito:

| Veredito | Significado |
|---|---|
| **Vai conflitar** | O merge vai precisar de você. Os caminhos em conflito aparecem listados. |
| **Merge limpo** | Ela entraria sem briga. |
| **Já incluída** | O destino já contém a branch — não há o que mesclar. |
| **Falhou** | O git recusou: históricos sem relação, uma ref que não existe. O motivo aparece. |

Os vereditos acima da lista também são filtros: escolha **Vai conflitar** para
ficar só com elas. A linha sobre os arquivos diz quantas vão conflitar e quantas
já estão no destino, com o botão **Limpar mescladas…**, que abre a [limpeza de
branches](branch-cleanup.md) — as branches que o destino já contém são as que ela
apaga. Todas as branches aparecem, por mais antigas que sejam: a idade é mostrada,
nunca usada para escondê-las.

Cada linha ocupa uma linha só: local ou remota, o nome, o veredito, quem fez o
último commit e quando. Os arquivos em conflito não se repetem em cada linha —
ficam à direita. Ordene por **Mais conflitos**, **Atividade recente** ou **Nome**.

Ao lado da lista, **Arquivos disputados** ordena os caminhos por quantas branches
conflitariam neles. Duas branches brigando por um arquivo é uma conversa a ter
agora; cinco é um problema de design. Cada linha mostra duas dessas branches e um
**+N branches** que abre as demais; um chip de branch abre aquele par já no
arquivo. Clique na linha do arquivo e a lista fica só com as branches que
conflitam nele.

Num monorepo (`apps/…`, `libs/…`, `packages/…`), essa mesma linha lista os
projetos onde os conflitos caem. Escolha um e as contagens, a lista e os arquivos
disputados ficam só com aquele projeto.

Clique numa branch para abri-la arquivo por arquivo — a lista **continua à
esquerda**, então a próxima branch está a um clique, sem varrer todas de novo.
*Comparar* abre a [comparação de branches](merging.md).

![Todas as branches contra a main, com os arquivos que disputam](../../screenshots/conflict-radar-overview.webp)

Depois de um escaneamento, as linhas de branch na barra lateral ganham um ponto:
vermelho vai conflitar, verde está limpa, âmbar é uma branch que o git recusou.
Branches já incluídas no destino não ganham ponto.

## Uma branch, arquivo por arquivo

A lista traz cada arquivo que a branch de origem mudou desde que saiu do destino
(a base de merge), mais qualquer outro caminho em que o git reporte conflito. Um
arquivo que só o destino mudou não aparece: o merge da origem não leva nada a
ele. Cada arquivo recebe um nível de risco:

| Nível | Quando |
|---|---|
| **Alto** | O `git merge-tree` reporta conflito no arquivo. |
| **Médio** | As duas branches mudaram o arquivo, e mesmo assim o git faz o merge limpo. |
| **Seguro** | Só uma branch mudou o arquivo. |

Todo nível vem do git. As mudanças de cada lado são lidas como hunks contra a
base de merge (`git diff -U0`), então os dois lados são medidos nos mesmos
números de linha — os da base de merge. Dentro do *médio*, o radar separa três
casos:

| Caso médio | O que significa |
|---|---|
| Sobreposto | Os dois lados reescreveram algumas das mesmas linhas da base, e o git mesmo assim fez o merge. Leia o resultado: um merge limpo nem sempre é correto. |
| Próximo | As duas edições estão a no máximo três linhas inalteradas uma da outra. |
| Separado | As edições estão em lugares diferentes. |

Uma linha acima dos arquivos resume o par: o **risco de colisão** — o pior nível
entre os arquivos, sem nota nem fórmula por trás —, as contagens, os filtros por
nível e uma barra de como os arquivos se dividem. **Conflitos ativos** conta os
arquivos da lista que um merge ou rebase interrompido deixou em conflito na
árvore de trabalho, e os marcadores `<<<<<<<` neles (lidos do disco, nunca
alterados).

Filtre por nível ou por *Conflitos ativos*, e busque por caminho, nome de função
ou autor. Os arquivos aparecem na lista de sempre do app — em **árvore** ou por
**caminho**, o mesmo seletor de todo lugar —, cada um com um ponto do seu nível
e, quando um merge interrompido deixou marcadores, a contagem deles. Na visão
por caminho vêm do pior para o melhor: nível, depois marcadores ativos, depois a
proximidade das edições.

**⇄** entre as duas branches inverte o par: a mesma pergunta pelo outro lado, o
que o destino traria para a origem.

### O inspetor

Escolha um arquivo para ver por que ele tem esse nível. A visão escolhida fica
enquanto você percorre os arquivos.

- **Prévia lado a lado** — a versão do destino contra a da origem, no diff de
  sempre do app, com realce de sintaxe e mascaramento de segredos. É a primeira
  visão, e a página abre nela.
- **Sobreposição e mapa de hunks** — o motivo numa frase montada com os fatos do
  git ("As duas branches mudaram as linhas 7–11 da base de merge, e o git reporta
  conflito aqui"), uma barra por branch na escala do arquivo com a zona de
  colisão em vermelho e, para cada par de hunks que se sobrepõe ou fica perto,
  as duas versões lado a lado, lidas do banco de objetos.
- **Trilha de commits e autores** — cada commit dos dois lados que tocou o
  arquivo desde a base de merge, com as linhas adicionadas e removidas.

Os nomes de função no mapa de hunks são os que o git imprime nos
cabeçalhos dos hunks (`@@ … @@ function addItem`). São o palpite do git a partir
da linha mais próxima acima, não uma análise do código.

### Ações

| Ação | O que faz |
|---|---|
| **Abrir no resolvedor de 3 vias** | Abre o [editor de conflitos](conflicts.md) no arquivo. Só para um arquivo que um merge ou rebase interrompido deixou em conflito; nos outros fica desabilitado e explica por quê. |
| **Marcar como revisado** | Uma marca sua: o arquivo conta como seguro nesta página. Não muda nada no git, fica guardada por repositório, origem e destino, e um novo commit no arquivo em qualquer lado desfaz a marca. Clique de novo para tirar. |
| **Copiar resumo** | Copia o par, as contagens e o motivo do arquivo em texto simples. |

## Simular merge / rebase

*Simular merge / rebase* abre um diálogo que roda qualquer um dos dois no banco
de objetos e mostra o que ele encontraria. Ele também repete quantos arquivos o
radar classificou como risco alto e médio no par. *Rodar simulação* é o botão
principal do diálogo.

- **Merge** — um `merge-tree` de verdade da origem no destino: os arquivos em que
  ele pararia, ou um merge limpo. Um merge não reescreve nenhum commit e nunca
  precisa de push forçado.
- **Rebase** — os commits que um rebase reaplicaria (commits de merge
  descartados, os que o destino já tem pulados), cada um reaplicado sobre o
  destino com `merge-tree`, usando o pai como base. A simulação mostra o
  **primeiro commit que pararia** e os arquivos em que pararia. Um rebase dá um
  SHA novo a cada commit: uma branch já enviada passa a precisar de
  `git push --force-with-lease`.

O diálogo mostra os comandos git equivalentes, só para referência. Ele nunca faz
merge nem rebase sozinho. Depois que uma simulação roda, dois botões secundários
passam para os fluxos do próprio app: *Merge…* abre [Opções de merge](merge-options.md)
(só com o destino em checkout, já que o merge cai nele), e *Rebase…* pergunta
antes e depois roda o rebase de sempre do app, com desfazer.

![A simulação de rebase parando no commit que conflitaria](../../screenshots/conflict-radar-simulate.webp)

![De todas as branches para uma branch, e depois os hunks que colidem](../../screenshots/clip-conflict-radar.webp)

## Limites


- **Por linhas, não por significado.** Duas edições distantes ainda podem
  quebrar uma à outra — uma função renomeada e uma nova chamada ao nome antigo
  fazem merge limpo e não compilam. *Seguro* quer dizer que o git não vai parar,
  não que o resultado funciona.
- **Renomeações são detectadas por semelhança** (`-M`): um arquivo renomeado de
  um lado e editado do outro é uma linha só, com o nome novo, marcada *renomeado
  de*. Um arquivo renomeado *e* quase todo reescrito não é reconhecido e aparece
  como uma remoção mais uma adição.
- **Só os arquivos da origem aparecem.** Um arquivo mudado só no destino fica de
  fora; ele não tem como conflitar com o merge da origem.
- **A simulação de rebase para no primeiro conflito.** O que os commits
  seguintes encontram depende de como você resolver esse, então eles não são
  testados. Ela reaplica no máximo 300 commits e não roda hooks nem passos
  `--exec`. Precisa do git 2.40 ou mais novo; com um git mais antigo, o diálogo
  mostra a recusa do git.
- **Revisado é só uma marca de exibição.** Não resolve nada, e fica guardada só
  nesta máquina.
- Arquivos binários e arquivos acima de 1 MB recebem veredito, mas não trechos
  nem prévia.

> Escanear não muda nada. O `git status` continua igual e o HEAD não se move —
> nem no meio de um merge, cujos marcadores o radar só lê.

**Veja também:** [Resolvendo conflitos](conflicts.md) · [Opções de merge](merge-options.md) · [O que mudou desde](range-diff.md) · [Merge e rebase](merging.md)
