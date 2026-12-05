---
title: Limpeza de branches
category: Branches e cirurgia
order: 47
summary: Apague as branches locais cujo trabalho já está em outro lugar — upstreams removidos, branches mescladas — num único passo desfazível, com um inspetor que diz por que cada uma está na lista.
keywords: limpar limpeza clean up cleanup prune apagar excluir remover branches locais gone removida mesclada merged squash parada stale mortas antigas pull request organizar lista de branches inspetor commits únicos publicar
source: c1bfabaed471c8ea40d1fc526ffdbaa4d8149416
---

# Limpeza de branches

Cada pull request que você abre localmente deixa uma branch para trás. O PR é
mesclado, o servidor apaga a branch dele, e a local fica — para sempre. Depois
de algumas centenas de revisões, a lista de branches é quase só branch morta, e
achar as vivas exige rolar por todas elas.

A limpeza de branches lista as branches locais cujo trabalho já está seguro em
outro lugar, marca as que não têm nada a perder e apaga todas num único passo
que pode ser desfeito. "Outro lugar" quer dizer as branches remotas como
estavam no último fetch, e a branch padrão. Para cada branch listada, ela também
diz *por quê*, e quanto custaria apagá-la — antes de você decidir.

![A página de limpeza: as branches com trabalho só aqui no topo, uma delas selecionada, e o inspetor explicando por que apagá-la perde commits](../../screenshots/branch-cleanup.webp)

## Como funciona

1. Ferramentas → **Limpar branches locais…** (ou <kbd>⌘K</kbd>). Ela abre como
   uma página na aba do repositório; o ícone dela ali traz você de volta.
2. Se o último fetch for antigo, aperte antes **Fetch e prune** — o cabeçalho
   diz quando foi. Enquanto um fetch com prune não roda, uma branch que o
   servidor apagou ainda parece viva aqui.
3. Se o seu time mescla pull requests com squash, aperte **Verificar squash
   merges (N)** (veja abaixo). O botão só aparece quando há branches que ele
   pode liberar.
4. Clique numa linha para ler sobre ela à direita. Confira as marcações e clique
   em **Apagar N branches**. Uma única confirmação diz quantas vão embora e cita
   cada uma que guarda commits que não existem em nenhum outro lugar.

A exclusão é uma operação só, com uma entrada de desfazer: **Desfazer** recria
cada branch apagada exatamente no commit para o qual apontava, com o upstream
(`branch.<nome>.remote` e `.merge`) de volta. Se nesse meio-tempo surgiu outra
branch com o mesmo nome em outro commit — o mesmo PR aberto de novo — o
desfazer não mexe nela e traz a apagada ao lado, como
`<nome>-restored-<sha curto>`, e avisa.

A mensagem de sucesso e a entrada de desfazer listam cada branch com o commit
para o qual apontava (`feature/x (era abc1234)`), como o `git branch -D`
imprime: o histórico de desfazer só vive enquanto o app está aberto, e essa
linha basta para recriar uma branch à mão.

A página continua aberta depois de apagar e lê as branches de novo, para que o
que sobrou fique à sua frente. Ela também relê sozinha sempre que uma branch se
move — um desfazer, um push, um fetch — e mantém suas marcações em toda branch
que não se moveu.

## Medir contra outra branch

Nem todo time faz merge na `main`. **Referência**, na barra da página, escolhe a
branch contra a qual a limpeza mede — `develop`, uma branch de release,
qualquer branch local ou remota. Mescladas, mescladas por squash e "só aqui"
passam a ser contadas contra as duas cópias dessa branch, como acontece com a
padrão, e ela mesma nunca é oferecida para apagar.

A escolha fica salva no repositório (também está nas **Configurações do
repositório**) e vai junto num export das configurações. **Voltar ao padrão**
volta para `main` / `master`. Se a branch salva for apagada depois, a página
volta a medir contra a branch padrão e avisa no cabeçalho.

## A página

| Parte | O que mostra |
|---|---|
| **Cabeçalho** | Contra o que "mesclada" é medido (`origin/main`, e `main`), quando foi o último fetch, o filtro, **Fetch e prune** e **Verificar squash merges**. |
| **Faixa de resumo** | Quantas estão marcadas de quantas aparecem; quantas estão removidas, mescladas, mescladas com squash, paradas (com o limite em meses) e com trabalho que só existe aqui (com um piso de commits). A barra ao lado divide a lista entre o que pode ir com segurança, squash, só paradas e trabalho só aqui. |
| **Pílulas de filtro** | Todas, Seguras, Removida, Mesclada, Squash, Parada, Com trabalho só aqui — cada uma com a contagem. O campo de filtro procura no nome, no upstream, no assunto da ponta e no sha dela. |
| **Lista** | Uma linha por branch: a marcação, um ponto colorido (verde segura, azul squash, cinza só parada, vermelho trabalho só aqui), o nome, o sha curto e o assunto da ponta, por que está na lista e a idade. As branches com trabalho só aqui vêm primeiro, para que o que fica retido seja a primeira coisa que você vê. |
| **Inspetor** | A branch selecionada: por que está na lista, os commits que só ela tem e os arquivos que ela muda. |
| **Rodapé** | Quantas estão marcadas, se alguma delas guarda trabalho que não existe em outro lugar, **Fechar** e **Apagar N branches**. |

As idades crescem de dias para semanas, meses e anos, para serem lidas contra o
limite de parada, que é em meses.

Clicar numa linha a seleciona para o inspetor sem mudar a marcação; quem muda é
a caixa de marcação. Na lista, <kbd>↑</kbd> e <kbd>↓</kbd> movem a seleção e
<kbd>Espaço</kbd> marca.

## O inspetor

O inspetor lê os detalhes só da branch que você seleciona — nunca de todas as
linhas de uma vez, porque um repositório pode ter centenas.

- **Por que está na lista** abre com um veredito, montado a partir dos fatos
  logo abaixo: vermelho quando apagar a branch perde commits, âmbar quando é
  seguro só num sentido mais fraco (squash, só parada, ou parada na ponta da
  branch padrão), verde quando todo commit está em outro lugar. Depois vêm os
  fatos: o upstream e se o servidor ainda o tem, a ponta, o último commit, se a
  branch padrão a contém (e, se não, quanto ela está à frente e atrás), o que a
  verificação de squash achou e o que o **Desfazer** restauraria. Quando a
  branch tem commits próprios, os primeiros aparecem logo abaixo.
- **Commits só aqui (N)** lista esses commits, do mais novo ao mais antigo, com
  o tamanho em linhas adicionadas e removidas. Para em 500, como a contagem.
- **Arquivos alterados** lista os arquivos que a branch muda desde a base de
  merge com a branch padrão — o que mesclá-la traria, não o que a branch padrão
  ganhou desde então.

Três ações ficam acima das abas:

| Ação | Faz |
|---|---|
| **Mostrar no grafo** | Vai para o grafo do repositório com a ponta da branch selecionada. |
| **Comparar com main** | Abre a [comparação](merging.md) desta branch com a branch padrão. |
| **Publicar no origin** | Só para uma branch com commits próprios, quando o repositório tem um remoto. Faz o push — nunca forçado — e passa a rastrear a branch enviada, pelas mesmas verificações de **Enviar branches…** em [Fetch, pull e push](syncing.md): o guarda de segredos e o checklist de push. Depois de publicada, os commits dela não existem mais só aqui, e a lista mostra isso. |

## Por que uma branch aparece

| Selo | Significa |
|---|---|
| **Removida** | A branch acompanha um upstream que o servidor apagou — o rastro comum de um pull request mesclado. |
| **Mesclada** | Todos os commits dela já estão na branch padrão. A dica diz qual cópia a contém — `main (local, sem push)` quando só a sua local contém. |
| **Squash** | Achada por **Verificar squash merges**: o conteúdo dela está na branch padrão, os commits individuais não. |
| **Parada** | Nenhum commit pelo número de meses que você escolher (3 por padrão). Só aparece quando você marca **Listar paradas há mais de N meses**, acima da lista. |
| **N só aqui** | Commits que não estão em nenhuma branch remota nem na branch padrão. Apagar a branch apaga esses commits. |
| **Sem commits ainda** | Ela aponta exatamente para a ponta da branch padrão — provavelmente foi criada e nunca usada. |

"Mesclada" é medido em relação à cópia remota da branch padrão (`origin/main`)
e também em relação à sua cópia local — um `main` local sem pull há um mês não
consegue esconder os merges feitos desde então.

## Merges com squash

Um merge com squash põe as mudanças de um pull request no `main` como um único
commit novo; os commits da própria branch nunca chegam lá. Para o git, essa
branch parece trabalho abandonado: **Removida**, com *N só aqui*.

Quando há branches removidas com commits próprios na lista, **Verificar squash
merges** faz outra pergunta: mesclar esta branch no `main` mudaria alguma
coisa? Ela roda um único `git merge-tree` em memória para todas — sem checkout,
sem índice — e a branch cujo merge deixa a árvore do `main` exatamente como
está ganha o selo **Squash** e vem marcada como uma mesclada. A confirmação as
conta à parte: o conteúdo delas está no `main`, os commits não.

A verificação roda de novo, sob o lock, na hora da exclusão: uma branch que não
passa mais nela é recusada, não apagada. O veredito também só vale até a lista
ser lida de novo — depois de apagar, de um fetch ou de qualquer branch se mover
— e uma branch marcada só por causa dele perde a marcação, para que nada com
trabalho próprio continue marcado sem uma nova decisão. Depois de um fetch,
verifique outra vez.

Uma branch removida que a verificação olhou e não liberou mantém o selo *N só
aqui*, e o veredito no inspetor diz que a verificação não achou nada — publique
a branch ou deixe-a como está.

## O que vem marcado, e o que nunca vem

Marcadas ao abrir: branches **removidas ou mescladas** e **sem commits
próprios** — e as mescladas com squash, depois da verificação. **Selecionar
recomendadas** volta a essa seleção.

Nunca marcada por você, e nunca alcançada por **Todas as seguras**: uma branch
com commits que só existem aqui. Marque linha por linha; a confirmação então a
lista com a contagem de commits numa caixa vermelha, e o botão vira **Apagar,
inclusive os commits**. Branches apenas paradas e a que está na ponta da branch
padrão também não vêm marcadas. Quando a seleção inclui linhas que a lista não
está mostrando — escondidas pelo filtro ou por uma pílula, ou além das
primeiras 400 — a confirmação diz quantas.

![A confirmação: contagens de branches mescladas, com squash e com trabalho só aqui, a branch cujos commits vão junto e os comandos git equivalentes](../../screenshots/branch-cleanup-confirm.webp)

A confirmação também mostra os comandos `git branch -D` equivalentes, só como
informação — o app faz as próprias verificações antes e depois apaga. Nada muda
no servidor.

A exclusão aceita, por branch, exatamente o número de commits únicos que a
confirmação mostrou. Se a branch tiver mais até lá — ou, no **Refazer**, tiver
ganhado commits únicos desde o desfazer (por exemplo, um prune removeu a cópia
remota) — ela é recusada e mantida, e o refazer avisa em vez de fingir sucesso.

Nunca listadas, e recusadas pela exclusão mesmo se pedidas — a nota abaixo da
lista cita essas branches:

- a branch atual;
- uma branch em uso em qualquer worktree, ou em rebase em um deles — a seção
  [Worktrees](#worktrees) abaixo cuida dessas;
- a branch padrão;
- [branches protegidas](repo-settings.md), inclusive padrões como `release/*`
  vindos da [configuração do repositório](repo-config.md).

Nada muda no remoto. Só branches locais são apagadas.

## Worktrees

Um pull request que você revisou numa worktree ligada deixa duas coisas para trás
quando é mergeado: a pasta e a branch que ela segura. A branch nunca aparece na
lista acima — o git não apaga uma branch que uma worktree está usando — então a
sobra para a qual a lista existe é justamente a que ela não enxerga. A seção
**Worktrees**, embaixo da lista, mostra essas: worktrees ligadas cuja branch está
mergeada ou sumiu do servidor, e worktrees cuja pasta não existe mais.

![A seção Worktrees: dois pull requests mergeados marcados com suas branches, um mantendo a branch com um commit não enviado, um preso por alterações não commitadas, um travado, e Esquecer para uma pasta perdida](../../screenshots/branch-cleanup-worktrees.webp)

| Na linha | Significa |
|---|---|
| Marcada | Limpa, destravada, fora de abas, e a branch não tem commits próprios: saem a worktree **e a branch** |
| **N só aqui** | A branch tem commits que nada mais tem: a worktree pode sair, a branch fica — mesmo marcada |
| **N alterados**, apagada | Trabalho não commitado na pasta. Faça commit ou descarte primeiro |
| **Travada**, apagada | Destrave na seção Worktrees da barra lateral primeiro |
| **Aberta numa aba**, apagada | Feche a aba primeiro — ela ficaria apontando para nada |

Clique numa linha para ver o inspetor dela: a pasta, o commit, onde foi
mergeada, as alterações não commitadas e os commits próprios, a trava, e o que
remover faz com a pasta e com a branch. Arraste a linha entre a lista de
branches e a seção para dividir a altura de outro jeito. Quando há worktrees
mergeadas esperando, a seção **Worktrees** da barra lateral mostra uma vassoura
com a contagem, que abre esta página.

**Remover** pergunta antes, e a confirmação diz o que o git não consegue contar:
**a pasta sai com tudo o que o git ignora nela** — `.env`, `node_modules`, saída
de build. **Desfazer** põe cada branch de volta no seu commit e cada worktree de
volta na sua pasta; os arquivos ignorados não voltam.

**Esquecer N perdidas** apaga o registro do git das worktrees cuja pasta sumiu,
como a borracha da barra lateral (`git worktree prune`). Uma worktree travada
nunca é oferecida: uma num disco desconectado parece igual a uma apagada.

Tudo o que a seção mostrou é conferido de novo antes de remover qualquer coisa.
Uma worktree que mudou de commit, ganhou alterações, foi travada ou cuja branch
voltou a ter vida é recusada e mantida, e o `git worktree remove` roda sem
`--force`, então o próprio git recusa trabalho não commitado como segunda
proteção. Uma worktree com trabalho em andamento — branch nem mergeada nem
sumida — nem aparece.

## Limites

- **Merges com squash são invisíveis para o git** até você verificar. Sem
  **Verificar squash merges**, uma branch mesclada com squash aparece como
  **Removida** com *N só aqui*, e não vem marcada.
- **A verificação de squash pode deixar passar.** Ela responde "este conteúdo
  já está no `main`?". Quando o `main` depois mudou as mesmas linhas de novo, ou
  o squash foi editado na hora do merge, o merge mudaria algo, e a branch fica
  sem marcar. Ela nunca diz sim de um jeito que perca conteúdo: por definição,
  o conteúdo está no `main`. Como o [radar de conflitos](conflict-radar.md), ela
  grava objetos de árvore soltos, que o `git gc` limpa.
- **Um remoto sem fetch está desatualizado.** "Removida" vem do último fetch.
  Sem **Fetch e prune**, uma branch apagada no servidor há uma hora ainda parece
  viva, e um merge recente ainda não está em `origin/main`.
- **Parada é só uma data.** Três meses sem movimento não dizem se o trabalho
  está seguro, e por isso as linhas paradas nunca vêm marcadas.
- **"Outro lugar" são as refs remotas do último fetch**, não o servidor agora —
  e não as tags. Um commit que só uma tag guarda conta como único, e um commit
  que está na branch remota de outra pessoa não conta.
- A contagem de commits únicos para em 500 e mostra *500+*, e a lista do
  inspetor também. Os totais — o da faixa de resumo e o da confirmação — são um
  piso, *pelo menos N*, porque branches empilhadas compartilham commits.
- O inspetor lista no máximo 2.000 arquivos alterados.
- **Publicar** envia para o próprio nome da branch no remoto. Uma branch aberta
  a partir de um pull request com outro nome local é publicada com esse nome
  local, e o upstream dela passa a ser a branch enviada.
- Desfazer restaura a branch e o upstream dela, não o reflog nem outras
  configurações `branch.<nome>.*`.
- Sair da página — para o grafo ou para uma comparação — mantém as marcações e a
  branch selecionada, mas não os vereditos da verificação de squash: a lista é
  lida de novo quando você volta.
- A página mostra as primeiras 400 linhas de uma lista longa; o filtro acha o
  resto. **Selecionar recomendadas** vale para todas as linhas, visíveis ou não.

**Veja também:** [Branches, remotes e a barra lateral](branching.md) · [Fetch, pull e push](syncing.md) · [Pull requests](pull-requests.md)
