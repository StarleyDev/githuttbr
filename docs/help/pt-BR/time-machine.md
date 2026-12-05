---
title: Máquina do tempo
category: Repositório e histórico
order: 13
summary: Todo estado por que o repositório passou — commits, resets, amends, stashes e tags — numa trilha só, para percorrer, inspecionar e restaurar.
keywords: máquina do tempo time machine trilha linha do tempo histórico reflog reset amend stash tag restaurar recuperar commit perdido rebobinar versão antiga histórico do arquivo timelapse
source: 5d76613952ad33ef9e648e4b95197f0a3e17f26e
---

# Máquina do tempo

"Como isto estava antes do reset?" é uma pergunta difícil no git. A resposta está
espalhada em quatro lugares: o log tem os commits, o reflog tem os resets, amends
e checkouts de que nenhum branch se lembra, a lista de stashes tem o trabalho que
você guardou, e as tags marcam as versões. A Máquina do tempo põe tudo isso em
**uma trilha só, do mais antigo ao mais novo**, para você voltar a qualquer um
desses estados, ver o que ele continha e trazer algo de volta dele.

Abra em **Ferramentas → Máquina do tempo…**, pela paleta de comandos, ou com
`githuttbr time-machine` no terminal. Ela abre como uma página na aba do
repositório.

![A página da Máquina do tempo: a trilha com os pontos coloridos, a lista de eventos e o diff lado a lado do ponto escolhido contra o HEAD](../../screenshots/time-machine.webp)

Tudo o que aparece é lido do banco de objetos (`git diff-tree`, `git cat-file`,
`git diff` entre dois commits). **Percorrer a trilha nunca faz checkout**: o HEAD,
o índice e o seu trabalho não commitado ficam como estão até você apertar uma das
ações do rodapé.

## A trilha

Cada ponto tem a cor do que ele é:

| Cor | Ponto | De onde vem |
|---|---|---|
| Verde | Commit (um merge mostra o ícone de merge) | `git log HEAD` |
| Âmbar | Entrada do reflog: um reset, um amend, um checkout, um rebase, ou um commit que nenhum branch tem mais | `git reflog HEAD` |
| Roxo | Stash | `git stash list` |
| Ciano | Tag | `git for-each-ref refs/tags` |

Uma entrada do reflog que só registra a criação de um commit não aparece duas
vezes: o `HEAD@{n}` dela é mostrado no próprio commit.

Arraste a trilha, clique no SHA curto de um ponto ou use os botões acima dela.
**Reproduzir timelapse** avança um ponto a cada 1,5 segundo e para no mais novo.
Com o foco na trilha:

| Tecla | Ação |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | Um ponto |
| <kbd>⇧</kbd> + <kbd>←</kbd> <kbd>→</kbd> | Dez pontos |
| <kbd>Home</kbd> / <kbd>End</kbd> | Mais antigo / mais novo |

![Reproduzir timelapse: o marcador percorre a trilha e o painel acompanha](../../screenshots/clip-time-machine.webp)

Com centenas de pontos, a trilha mostra só os pontos e SHAs que cabem sem se
sobrepor, dando preferência a tags, stashes e entradas do reflog sobre commits
comuns. Todo ponto continua alcançável arrastando ou pelo teclado.

O mostrador acima da trilha identifica o ponto: a ref, a data exata, há quanto
tempo e quem fez.

## Achando um ponto

- **Filtrar** (no topo) restringe a lista aos pontos cuja mensagem, SHA, ref,
  autor, ação do git ou arquivos alterados combinam.
- As abas sobre a lista — **Todos os eventos**, **Commits**, **Reflog /
  Desfazer**, **Stashes** — mostram um tipo de cada vez.
- **Ir para data / SHA** aceita um SHA curto, uma ref do reflog como `HEAD@{3}`
  ou `stash@{0}`, o nome de uma tag ou uma data (`2026-11-28`,
  `2026-11-28 14:00`). Uma data leva ao estado em que o repositório estava
  naquele momento: o ponto mais novo até ela.

## Dois modos

**Snapshot do repositório** mostra os arquivos que o ponto escolhido alterou.
**Histórico do arquivo** acompanha um arquivo: escolha-o na faixa sobre a lista,
e a trilha fica só com os pontos que alteraram esse arquivo — os commits dele, e
as entradas do reflog e os stashes que mexeram nele.

![Histórico do arquivo: um arquivo acompanhado pelos seus pontos, como estava no ponto escolhido](../../screenshots/time-machine-file.webp)

## Inspecionando um ponto

O painel da direita lê o ponto sob o marcador:

| Visão | Mostra |
|---|---|
| Lado a lado | O arquivo escolhido, a base à esquerda e o ponto à direita |
| Unificado | O mesmo diff numa coluna |
| Arquivo bruto neste ponto | O arquivo inteiro como estava, com destaque de sintaxe (primeiras 2.000 linhas) |
| Arquivos alterados | Sempre ao lado do diff: cada arquivo que o ponto alterou, com as linhas adicionadas e removidas, em lista de caminhos ou em árvore de pastas |

**Comparar com** escolhe a base: o **HEAD** (onde você está agora), o **commit
pai** do ponto (o que o próprio ponto mudou) ou qualquer **tag**. O diff é o
visualizador de sempre do app, então arquivos com cara de segredo são mascarados
como em qualquer outro lugar.

## Trazendo algo de volta

As ações do rodapé têm a cor do risco que correm.

| Ação | O que roda | Risco | Desfazer |
|---|---|---|---|
| **Copiar arquivo neste ponto** | Nada: o conteúdo do arquivo vai para a área de transferência | Nenhum | — |
| **Criar branch daqui** | `git checkout -b <nome> <sha>`, chamado `recovery/<sha>` se você não mudar | Verde: nada é sobrescrito | Volta para o branch anterior e apaga o novo |
| **Restaurar arquivo na árvore de trabalho** | `git checkout <sha> -- <arquivo>` | Âmbar: substitui esse arquivo, no índice e no disco | Devolve a cópia do HEAD — só quando o arquivo não tinha mudanças locais |
| **Reset hard do HEAD aqui** | `git reset --hard <sha>` | Vermelho: descarta toda mudança não commitada | Faz reset de volta para o HEAD anterior |

Cada ação que muda algo pergunta antes, mostra o comando exato e diz o que se
perde. Quando o arquivo que você está restaurando tem mudanças não commitadas, a
confirmação diz isso — essas mudanças não voltam pelo Desfazer. Um reset hard
mantém o commit de onde você saiu no reflog como `HEAD@{1}`, então ele aparece na
trilha na hora.

O botão **Restaurar** do cabeçalho é um atalho: no Histórico do arquivo ele
restaura o arquivo; no Snapshot do repositório ele cria um branch a partir do
ponto.

## O reflog, e o checkout de um ponto

O filtro **Reflog** é o que o antigo diálogo de Reflog mostrava, e **Reflog** na
barra de ferramentas ou na paleta de comandos abre a página nele. **Reflog de**
lê o reflog de uma branch local no lugar do HEAD — onde um reset ou um rebase de
uma branch em que você não está deixou rastro.

**Checkout aqui**, ao lado de **Criar branch daqui** embaixo do inspetor, vai
para o ponto com HEAD destacado — nenhuma branch se move, e o desfazer volta.

## Limites

- **Uma janela, não o passado inteiro.** Cada fonte é lida até 300 entradas, das
  mais novas para as mais antigas. O rodapé da lista sempre diz quantos eventos
  foram carregados; quando uma fonte tinha mais, ele avisa e **Carregar mais 300**
  lê mais para trás.
- **O reflog é local.** Ele existe só neste clone, nunca vai num push nem vem num
  fetch, e o git expira entradas antigas (90 dias por padrão, 30 para as
  inalcançáveis). Um clone novo quase não tem reflog, e um reset feito em outra
  máquina nunca aparece aqui.
- **Só o histórico do HEAD.** Os commits são os alcançáveis a partir do HEAD;
  outros branches aparecem só onde o reflog passou por eles.
- **O Histórico do arquivo segue renomeações** (`git log --follow`): os commits
  de antes de uma renomeação aparecem, e cada um mostra o arquivo com o nome que
  ele tinha então. O git detecta a renomeação por semelhança, então um arquivo
  renomeado *e* quase todo reescrito no mesmo commit começa o histórico ali.
- **Arquivos grandes e binários** não têm pré-visualização: acima de 2 MB, ou
  binários para o git, a visão bruta avisa em vez de mostrar.

**Veja também:** [Recuperação](recovery.md) · [Timelapse](timelapse.md) · [Blame e histórico](blame.md) · [Stashes](stashes.md)
