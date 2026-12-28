---
title: Fetch, pull e push
category: Sincronização e vários repositórios
order: 50
summary: Ficar em dia, com proteções nas operações que mordem.
keywords: fetch pull push force forçado auto-fetch prune remotes upstream branch protegida vários remotes fork mirror push tags all sem remoto adicionar remoto enviar vários branches muitos branches lote atomic agentes push.default simple rastreia origin/main checkout -b nome de upstream diferente
source: 202d98408ae26014cff02934651a2fd80d84dba1
---

# Fetch, pull e push

## Pull

Três modos, escolhidos no dropdown: **padrão**, **somente fast-forward** ou
**rebase**. As mudanças locais entram e saem do stash automaticamente em volta do
pull, então uma árvore suja não te bloqueia.

### Um branch que não rastreia nada

`git pull` é um fetch seguido de um merge, e o merge precisa saber *em que*
mesclar — o upstream do branch. Um branch criado localmente, ou obtido sem
rastreamento, não tem nenhum. O fetch funciona mesmo assim, passa uma lista longa
de refs `origin/*` atualizadas, e então o git para com *"There is no tracking
information for the current branch"*. Nada foi puxado e nada quebrou: a segunda
metade simplesmente não tinha alvo.

O GitHuttBr lê esse erro e oferece o conserto como um botão, escolhendo qual
conforme o remoto já carregue ou não o branch:

| | |
|---|---|
| **Está no remoto** | **Ligar e fazer pull** — define o upstream como `<remoto>/<branch>` e então roda o pull que você pediu. **Desfazível com ⌘Z**, que tira o rastreamento de novo. |
| **Ainda não está lá** | **Fazer push do branch** — um push comum, que define o upstream no caminho. |

O remoto oferecido é `origin` quando existe, senão o primeiro da lista. Em qual
caso você está é lido das refs de rastreamento, não da rede — então a resposta
reflete o fetch que acabou de rodar.

## Push

Force pushes sempre usam `--force-with-lease` — a variante segura, que recusa se o
remote se mexeu desde a última vez que você olhou. Dar push forçado numa **branch
protegida** pede confirmação (a lista fica na engrenagem de configurações do repo).

![A confirmação que uma branch protegida exige antes de um force-push](../../screenshots/force-push-guard.webp)

### Quando o host recusa

O texto de erro do git é escrito para o terminal. Nas recusas que têm uma causa
clara, o toast de erro diz o que aconteceu e o que fazer, no seu idioma, e fica
mais tempo na tela. **Detalhes** mostra o texto original do git, e copiar,
reportar e corrigir com IA continuam usando o texto original.

| Erro | O que o toast diz |
|------|-------------------|
| Workflow enviado sem o escopo `workflow` | O arquivo que causou o erro, e a correção. Ela é diferente para um login do GitHub CLI / OAuth (`gh auth refresh -h github.com -s workflow`) e para um token de acesso pessoal (adicionar o escopo). |
| Arquivo acima do limite de 100 MB do GitHub | Qual é o arquivo, e que é preciso tirá-lo dos commits ou usar o Git LFS. |
| Branch protegida | Enviar para uma branch nova e abrir um pull request. |
| Sem credencial para o host | Qual é o host, e onde conectar uma conta. |
| 403 / permissão negada | A conta do perfil ativo não pode escrever aqui, ou o token dela expirou. |
| Repositório não encontrado | A URL está errada, ou a conta não vê o repositório. |
| Chave SSH recusada | Conferir a chave do agente e a sua conta. |

O reconhecimento é pelo texto da mensagem. Se um host escrever o erro de outro
jeito, aparece a mensagem crua, como antes. Rejeição non-fast-forward e arquivo
`.lock` esquecido não entram aqui, porque já abrem um diálogo próprio.

### Sem remotes

Push, pull e fetch precisam de um destino. Um repositório sem nenhum — um
`git init` recém-feito, um clone cujo origin foi removido — fazia esses botões
não fazerem nada, ou um fetch vazio contar como sucesso. Agora abrem
**Adicionar remoto**, com um aviso, para colar uma URL ou criar o repo no
host. Adicionar conclui a ação que você começou: um push publica o branch
atual, um pull busca e depois faz pull, um fetch só busca. Uma aba de host age
como o perfil escolhido no seletor dela — de início, o vinculado ao repositório;
escolher outro vincula o repositório a ele antes desse push, para que seja uma
só conta do começo ao fim (veja [perfis](profiles.md#vínculo-por-repositório)).

O auto-fetch em segundo plano fica quieto quando não há nada para buscar. Não
abre um diálogo no relógio.

### Mais de um remote

O botão **Enviar** (push) mira no upstream da branch. A seta ao lado dele também oferece,
assim que um repositório tem mais de um remote:

| | |
|---|---|
| **Push para um remote** | Escolha um único remote — um fork, um mirror, um destino de deploy |
| **Push para todos os N remotes** | Um push por remote, em ordem |
| **Push de todas as tags para** | `git push <remote> --tags`, toda tag local de uma vez |

As mesmas duas ações ficam na linha de cada remote na barra lateral, que costuma
ser onde você está quando a pergunta aparece.

**Uma rejeição não cancela o resto.** Dar push num fork e no upstream dele é
exatamente o caso em que um lado recusa e o outro ainda deve passar, então cada
remote reporta separadamente: os sucessos são nomeados num toast, e cada falha ganha
o seu próprio, com o motivo do git.

Somente o **primeiro** remote da lista define o upstream da branch. Uma branch tem
um upstream, e o último remote para o qual você deu push não é automaticamente o
que você quer que ela rastreie.

Os dois caminhos rodam as mesmas verificações de um push comum — a confirmação de
branch protegida e a [proteção contra segredos](security.md). Publicar em dois
remotes é o dobro da exposição, não metade do cuidado.

## Branches em que você não está

`git pull` só move o HEAD, e por isso a maioria dos clientes exige checkout antes
de atualizar uma branch. O GitHuttBr não: clique com o botão direito em qualquer
branch local — na sidebar ou no badge do [grafo](graph.md) — e você tem **Pull de
\<branch\>** e **Push de \<branch\>**, ambos agindo sobre *aquela* branch.

| | |
|---|---|
| **Pull de `<branch>`** | Avança a ref local até o upstream, sem checkout. A árvore de trabalho não é tocada. **Desfazível com ⌘Z** — o undo devolve a branch ao ponto anterior. |
| **Push de `<branch>`** | Um push comum daquela branch, com as mesmas proteções de branch protegida e de [segredos](security.md) do botão da barra. |

O pull fica desabilitado para uma branch que não rastreia nada: não há de onde
puxar. Na branch em que você *está*, os dois caem no pull normal, que também
atualiza a árvore de trabalho.

**O limite que importa:** uma branch que **divergiu** do upstream é recusada, com
uma mensagem dizendo isso. Reconciliar uma divergência é um merge ou um rebase, e
ambos precisam de árvore de trabalho — esse caso ainda custa um checkout. O force
push de uma branch em que você não está é oferecido quando o remoto rejeita; o
caminho "puxar e tentar de novo", não, pelo mesmo motivo.

## Enviar vários branches de uma vez

Quando várias pessoas — ou vários agentes de código — trabalham cada uma no seu
branch, publicá-los um por um significa fazer checkout de cada branch e apertar
Push, de novo e de novo. **Enviar branches…** deixa você marcar os branches que
quer e mandar todos para um remoto num único `git push`. Nada passa por checkout.

Abra pela seta ao lado de **Enviar**, clicando com o botão direito no cabeçalho
**Locais** da barra lateral, ou pela paleta de comandos (**Enviar branches…**).
Para enviar só alguns branches, selecione-os na barra lateral com Ctrl/⌘-clique
ou Shift-clique, clique com o botão direito e escolha **Enviar N branches…**. O
menu de botão direito de uma pasta de branches oferece o mesmo para tudo o que
está na pasta.

![Enviar branches: branches à frente, novos, atualizados, atrás e divergentes em relação ao origin, e um que rastreia um branch de outro nome](../../screenshots/push-branches.webp)

Cada branch local mostra como está em relação ao remoto escolhido:

| Selo | Significa | Já vem marcado |
|------|-----------|----------------|
| **↑N** | N commits que o remoto ainda não tem | Sim, a não ser que rastreie outro nome (abaixo) |
| **novo** | O remoto não tem branch com esse nome — este push o cria | Sim, a não ser que rastreie outro nome (abaixo) |
| **atualizado** | Nada a enviar | Não |
| **↓N** | Atrás: o remoto tem commits que faltam neste branch | Desabilitado |
| **divergiu ↑N ↓M** | Cada lado tem commits que faltam no outro | Desabilitado |

Cada branch é enviado para **o próprio nome** no remoto, e o selo é contado em
relação a esse branch: `feature` vai para `origin/feature`. É o que um
`git push` simples faz com o padrão do git, `push.default=simple`.

**Um branch que rastreia um branch de outro nome** é a exceção que merece aviso.
A causa comum é `git checkout -b feature origin/main`: o git faz `feature`
rastrear `origin/main`, então ele parece "à frente", e enviá-lo para lá faria o
fast-forward de `main` com commits não revisados. Um `git push` simples recusa
isso, e este diálogo também, por padrão. Uma linha assim:

- avisa em âmbar: **rastreia origin/main — envia para origin/feature**,
- **nunca vem marcada para você**, nem quando você abriu o diálogo a partir de
  uma seleção da barra lateral que a incluía,
- oferece **enviar para main** na própria linha. Escolha isso e a linha mostra
  **→ origin/main**, com o selo contado em relação a `main`. Quando você aperta
  Push, uma confirmação lista cada par `branch → branch remoto` que seria
  atualizado. Se um deles for um [branch protegido](repo-settings.md) ou o
  branch padrão do remoto, a confirmação avisa: esses commits chegam lá
  diretamente, sem pull request e sem revisão.

Dois branches marcados que atualizariam o mesmo branch remoto são recusados
antes de o git rodar, com uma mensagem que nomeia os dois. O git recusaria o push
inteiro de qualquer jeito.

Um cadeado marca um [branch protegido](repo-settings.md). A caixa de filtro,
**Selecionar todos os exibidos** e a contagem funcionam como no
[diálogo de clone](cloning.md).

**Rastrear o branch remoto** (ligado por padrão) define o upstream de cada branch
que não tinha um e chegou ao remoto, como faz o primeiro push de um único
branch. Nunca reaponta um branch que já rastreia alguma coisa, nem mesmo em
outro remoto.

**Tudo ou nada** roda `git push --atomic`. Se o remoto recusar qualquer branch,
nenhum é atualizado. Desligado, que é o padrão, cada branch dá certo ou falha
sozinho: um branch recusado não segura os outros.

Quando o push termina, o diálogo lista cada branch com o resultado: enviado,
criado, já atualizado, recusado com o motivo do git, ou retido pela proteção de
segredos. As linhas `remote:` que o servidor mandou também aparecem, porque é ali
que o GitHub ou o GitLab explica a recusa de um branch protegido. **Voltar à
lista** recarrega os estados para você enviar o que sobrou.

### As proteções continuam valendo, branch por branch

- A [proteção contra segredos](security.md) confere os commits de saída de
  **cada** branch: todo arquivo tocado por um commit do branch que os branches
  do remoto ainda não têm. Isso inclui um arquivo que foi adicionado e depois
  apagado, porque ele continua no histórico que está sendo publicado. Um branch
  sinalizado é **retido**, e o resultado mostra quais arquivos causaram isso. Os
  outros branches seguem. Para publicar um branch retido, envie-o sozinho. O
  push individual mostra esses arquivos e pede a sua confirmação.
- O checklist de push do próprio repositório, do `.githuttbr.json`, aparece uma
  vez, como em qualquer push.
- Branches protegidos não ganham confirmação extra, igual a um push normal não
  forçado. O cadeado está ali para você reparar, e quem decide é o host.

### Limites

- **Nunca forçado.** Não há refspec com `+` nem `--force`. Um branch atrás ou
  divergente não pode ser marcado. Se você precisar forçar o push dele, faça um
  branch por vez pelo menu dele, com a confirmação própria dessa ação.
- **Sem desfazer.** Um push não pode ser revertido com segurança, igual a um push
  individual.
- **Os estados vêm do último fetch.** Os selos são calculados a partir das suas
  refs de rastreamento remoto, sem ida à rede. Se alguém enviou algo desde o seu
  último fetch, o remoto recusa aquele branch (*fetch first*). Isso é informado e
  nunca forçado. Faça fetch antes para ter selos precisos.
- **Um remoto por push.** Para publicar os mesmos branches num segundo remoto,
  rode o diálogo de novo com esse remoto escolhido.
- **Atomic depende do servidor.** Um servidor sem `--atomic` recusa o push
  inteiro com um erro. Desligue a opção e tente de novo.
- **Uma falha antes de chegar a qualquer branch**, como autenticação, URL errada
  ou rede, derruba o push inteiro com o erro do git, igual a um push individual.

## Fetch

**Buscar** (fetch) tem seu próprio botão na barra de ferramentas, ao lado de Puxar (pull). Ele faz
fetch de todos os remotos e prune, deixando suas refs `origin/*` e todos os
contadores à frente/atrás em dia — e não toca nem no seu branch nem na sua árvore
de trabalho. É o botão para quando você quer *ver* o que os outros fizeram sem
mexer no seu próprio trabalho.

Há também o **auto-fetch** em segundo plano num intervalo que você define
(Configurações → Git e sincronização). Passe o mouse no botão Fetch e a idade aparece embaixo —
*há 4min* — em âmbar assim que um fetch passa de quinze minutos. Ela nunca ocupa
espaço na barra, porque responde a uma pergunta que você só faz enquanto vai
clicar no botão. É lida do `FETCH_HEAD`, então um `git fetch` rodado num terminal
conta igual a um rodado aqui.

Um fetch que encontra **histórico reescrito** avisa: um toast nomeia a branch, e a
linha dela ganha um marcador que abre [o que mudou desde](range-diff.md) exatamente
no commit para o qual ela apontava antes.

## Muitos repositórios de uma vez

- Uma aba de grupo pode fazer **Fetch em todos / Pull em todos** de toda a sua
  subárvore.
- A [central de controle](mission-control.md) faz isso no workspace inteiro, e pode
  dar pull *apenas* nos repositórios que estão de fato atrasados.

## Remotes

Adicione, edite, remova e busque remotes individuais pela barra lateral. As linhas
de branch carregam selos de presença por remote, então você vê de relance quais
remotes têm uma cópia de uma branch.

**Fetch, pull ou push sem remotes** abre o mesmo diálogo Adicionar remoto, em
vez de concluir no vazio. Veja [fetch, pull e push](syncing.md).

**Veja também:** [Central de controle](mission-control.md) · [Hosting e pull requests](hosting.md)
