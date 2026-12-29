---
title: Hosting e pull requests
category: Sincronização e vários repositórios
order: 56
summary: Crie PRs em qualquer lugar; revise e faça merge deles no GitHub e no GitLab.
keywords: comentar na atividade comentário no work item comentar na issue modelo de comentário ignorar regras bypass rules contornar proteção de branch merge sem esperar os requisitos sobrepor políticas de branch bypass policy force merge forçar merge merge de admin fechar pull request reabrir abandonar recusar rascunho pronto para revisão marcar como pronto mover para rascunho trocar branch de destino trocar target mudar base retarget destino errado pull request PR merge request revisores responsáveis labels pedir revisão GitHub GitLab Bitbucket Azure DevOps revisão review aprovar merge issues GitHub Enterprise Server GHES self-hosted on-premises self-managed servidores GitLab várias instâncias do GitLab Data Center Stash HTTP access token
source: 56fff337f795538de35ccf6e055ac6e4bdc14ef4
---

# Hosting e pull requests

## Criando

Crie um pull (ou merge) request sem sair do app: dropdowns de branch, título e
corpo pré-preenchidos a partir dos commits da branch, um interruptor de rascunho,
e os revisores, responsáveis e labels com que ele deve chegar. Antes de você
apertar **Criar**, o diálogo também mostra o que o pull request vai levar e se ele
entra sem conflito, para que um destino errado ou um rebase esquecido apareça aqui,
e não no host.

O corpo pré-preenchido lista só o que o destino ainda não tem. Um commit que ele
já carrega com outro hash fica de fora — copiado um a um (cherry-pick), ou fundido
num squash merge que o listou (`* fix: …`), mesmo um merge antigo, como quando uma
branch de longa duração vai para a `main` várias vezes. O diálogo diz quantos
ficaram de fora. Um squash que não listou seus commits não tem como ser
reconhecido, e esses continuam aparecendo.

![Criando um pull request: o cartão das branches com 4 commits, 4 arquivos e sem conflitos, um título feat, um revisor, um responsável e duas labels](../../screenshots/create-pr.webp)

### O que o diálogo mostra

| Parte | O que ela diz |
|---|---|
| **Cabeçalho** | O repositório e o host para onde o pedido vai (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **De → Para** | As duas branches, cada uma com um ícone: uma branch para a que você tem aqui, uma nuvem para a que só existe no remoto |
| **O que vai entrar** | Quantos commits e arquivos, as linhas adicionadas e removidas, e **Sem conflitos com main** ou **Conflitos com main** (passe o mouse para ver os arquivos). **Ver os commits** abre os assuntos ali mesmo |
| **Linha da origem** | Como a origem está no remoto — veja a tabela abaixo |
| **Título** | O tipo do Conventional Commits num chip colorido, com as mesmas cores da lista de pull requests, e a contagem de caracteres contra 72 |
| **Descrição** | O editor Markdown com **Rascunho com IA** ao lado do rótulo. A escrita começa com umas dez linhas e a borda de baixo arrasta para aumentar; a visualização começa da mesma altura e rola por dentro, então uma descrição longa nunca estica o diálogo |
| **Revisores, Responsáveis, Labels** | Uma linha cada, num cartão só: as escolhas como chips e depois **+ adicionar** para digitar e escolher mais |
| **Opções** | **Criar como rascunho** e **Abrir no navegador depois de criar**, lado a lado |

As contagens vêm da mesma comparação que o preenchimento usa, e a checagem de
conflitos é a mesma do [Conflict Radar](conflict-radar.md): o git mescla as duas
branches em memória e diz quais arquivos bateriam, sem mexer na sua árvore de
trabalho, no índice ou em qualquer branch.

*Limites:* a checagem usa o que este computador tem: a sua cópia da origem e o
destino como veio no último fetch. Um conflito que o host vê com commits que você
ainda não buscou não aparece aqui. Com um git anterior ao 2.38 (sem
`merge-tree --write-tree`) a checagem fica em silêncio em vez de chutar. Quando o
destino já contém a origem inteira, a linha diz **Já está em main** — não há nada
para o pull request levar. O 72 do contador é onde listas e notificações começam a
cortar títulos; ele fica âmbar depois disso, mas nunca impede a criação.

### Quais branches dá para escolher

Um pull request é aberto entre branches do host, então as duas listas trazem
todas: as locais e — com um ícone de nuvem — as que existem só no remoto em que
o PR é aberto. Embaixo da origem, uma linha diz como ela está:

| A origem está… | O que o diálogo faz |
|---|---|
| **Aqui e lá, em dia** | *Em dia com o origin.* — nada a fazer |
| **Só no remoto** | Nada a fazer: o PR é aberto de lá, e o preenchimento lê a cópia do remoto. **Trazer para cá também** cria uma branch local dela, sem trocar para ela |
| **Só neste computador** | **Criar** espera: o host não tem de onde abrir. **Enviar para origin** manda a branch, e a linha some |
| **Aqui e lá, com commits não enviados** | Um aviso com a contagem — o PR mostra só o que está no remoto — e o mesmo **Enviar** |

As branches remotas são as que o último fetch trouxe: uma branch enviada de
outra máquina depois disso aparece após um fetch.

### O que o preenchimento conta

O título, o corpo e o **Rascunho com IA** descrevem o que o host vai mostrar como
as mudanças do pull request — então são medidos do jeito que o host mede: contra
a cópia **do remoto** da branch de destino (`origin/main`), não contra a sua
`main` local. Isso importa depois de um `git pull origin main` numa branch de
feature: o merge traz o trabalho do upstream enquanto a sua `main` local fica
onde estava, e uma comparação com a branch local listaria cada commit do
upstream como se fosse seu.

- Quando o diálogo abre, ele faz fetch só dessa branch no remoto — em silêncio,
  sem pedir senha e com um tempo limite curto — para a comparação estar em dia.
- Só os seus commits são listados. Commits de merge ficam de fora, assim como
  tudo que o destino do remoto já contém.
- O diff que a IA lê são as mudanças da branch desde que ela saiu do destino do
  remoto (`git diff origin/main...feature`).
- O remoto é aquele em que o diálogo cria o PR; sem correspondência, o remoto
  upstream da branch de origem, senão o `origin`.

*Limites:* offline, ou quando o remoto recusa o fetch, a comparação usa o
`origin/main` do último fetch e uma notinha embaixo dos seletores de branch avisa
— se o upstream andou desde então, a lista pode incluir commits que o host não
incluiria. Quando o remoto não tem essa branch, a branch local entra no lugar,
também com uma nota. O fetch atualiza `origin/<destino>` e mais nada; as suas
branches locais nunca são movidas. O pull request em si não é afetado em nenhum
caso — o host calcula os próprios commits.

### Depois de apertar Criar

O novo pull request aparece no app: a seção **PULL REQUESTS** da barra lateral
atualiza na hora, e uma mensagem — *PR #12 criado. Acompanhe-o em PULL REQUESTS
na barra lateral.* — traz um link **Ver no app** que o abre na página própria
dele, a mesma que um clique na lista abre (veja
[Revisando](#revisando--github-e-gitlab) para o que cada host mostra ali).

O navegador fica fechado, a menos que você peça. Marque **Abrir no navegador
depois de criar** e a página do novo pedido no host abre também, como era antes
de essa opção existir. A escolha fica lembrada neste computador para o próximo
pull request; ela começa desmarcada.

**Abrir no navegador**, no canto inferior esquerdo, é outra coisa: não cria nada
aqui e abre a página de *compare* do próprio host com as duas branches
preenchidas.

*Limites:* a seção lista os pull requests do `origin`. Quando o diálogo foi
aberto para outro remoto, **Ver no app** ainda abre o novo pedido, mas a seção
não o lista. A mensagem com o link some depois de alguns segundos; o pedido fica
então a um clique na seção (origin) ou no host.

### Revisores, responsáveis e labels

Um pull request aberto sem revisores espera até alguém reparar nele; um aberto
sem labels pula a triagem de que o time depende. Por isso o diálogo pede esses
dados logo de cara, como seletores: digite parte de um login, de um nome ou de
uma label, abra a lista com ↓ (ou Enter), escolha com ↑/↓ e Enter (ou com o
mouse), e cada escolha vira um chip que o × — ou Backspace num campo vazio —
remove. Enter nunca adiciona uma linha que você não está vendo: com a lista
fechada, ele só a abre, e enquanto um método de entrada (japonês, chinês,
coreano) está compondo, as teclas são dele. Tab passa adiante e fecha a lista.
Labels mostram a cor, pessoas a foto, quando o host fornece.

O texto que sobra num campo quando você aperta **Criar** não é jogado fora. Se
ele nomeia exatamente uma linha da lista (um login ou uma label, sem diferenciar
maiúsculas), essa linha é adicionada; se o campo aceita entradas digitadas (uma
label nova, ou um login quando a lista não pôde ser lida), o texto entra como
está. Um campo que só aceita linhas da lista não tem o que adicionar, então ali
um texto sem correspondência é descartado em vez de bloquear a criação. Um login
pode ser digitado com o `@` — `@ana` é enviado como `ana`.

Os três são opcionais. Deixe-os vazios e o pedido é exatamente o que o app
sempre enviou. As opções são lidas quando o diálogo abre — uma linha discreta de
*Carregando…* aparece enquanto isso — e guardadas por alguns minutos, então
reabrir o diálogo não pergunta ao host de novo. Essa memória é por conta: troque
de perfil, ou mude um token, e as listas são lidas de novo. Se isso acontecer
com o diálogo aberto, as escolhas feitas até ali também são limpas — pessoas e
labels escolhidas nas listas de uma conta nunca são enviadas em nome de outra.

Ler as opções nunca mexe nas suas credenciais salvas. Se o token não consegue
ler uma lista — um PAT do Azure DevOps só com o escopo Code, por exemplo, que não
lê times — aquele campo avisa e o resto do diálogo funciona como antes; o login
do git salvo que o pull request e os seus pushes usam fica intacto.

O mesmo vale depois da criação. Só a própria criação pode substituir um login do
git salvo que o host recusou (e só uma vez); as chamadas que vêm depois — labels
do Azure DevOps, revisores, responsáveis e labels do GitHub — usam o login com
que a criação deu certo e nunca removem uma credencial salva. Uma label que o
Azure DevOps recusa porque a sua conta não pode criar definições de tag custa as
labels, nada mais.

Um remoto num Bitbucket Data Center cujo caminho o app não consegue ler como
repositório (`<server>/scm/PROJECT/repo.git`) é recusado com uma mensagem que
diz isso. Ele nunca cai para o bitbucket.org, então o token do Data Center nunca
é enviado para lá.

Cada host aceita um conjunto diferente, e o diálogo mostra só os campos que o
host do repositório suporta:

| Host | Revisores | Responsáveis | Labels | As opções vêm de |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Os usuários atribuíveis do repositório; as labels dele, ou uma nova digitada |
| **GitLab**, gitlab.com e self-managed | ✓ | ✓ | ✓ | Os membros do projeto, incluindo os herdados; as labels dele, ou uma nova digitada |
| **Azure DevOps** | ✓ | — | ✓ | Os times do projeto e os membros deles; labels são digitadas livremente |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Os membros do workspace, senão os revisores padrão do repositório |
| **Bitbucket Data Center** | ✓ | — | — | Os usuários que podem ler o repositório |
| **Forgejo**, Gitea | ✓ | ✓ | ✓ | Quem o servidor diz que pode revisar ou ser responsável; as labels do repositório e as da organização |

Como cada um é aplicado:

- O **GitHub** abre o pull request primeiro e depois pede os revisores,
  adiciona os responsáveis e aplica as labels — três chamadas depois da criação.
  O **Forgejo** funciona do mesmo jeito.
- **GitLab**, os revisores do **Azure DevOps** e os dois **Bitbucket** enviam
  tudo junto com a própria criação. As labels do Azure vêm depois, uma chamada
  cada.
- Se o **Azure DevOps** ou qualquer um dos **Bitbucket** recusa a criação por
  causa dos revisores — alguém sem acesso, o autor, uma conta já removida — o
  app cria o pull request mais uma vez sem eles e avisa que os revisores não
  foram definidos. Ele só tenta de novo depois de uma resposta de validação (400
  ou 409, ou o 404 do Data Center para um nome de usuário que ele não conhece)
  que significa que nada foi criado, então um pull request nunca é aberto duas
  vezes; uma falha de login, um erro do servidor ou uma conexão perdida é
  informada como veio, e uma recusa que o host atribui a outro campo
  (bitbucket.org) ou a outra causa (pull request duplicado no Data Center) não é
  repetida.

*Limites:*

- **Você não aparece como seu próprio revisor** no GitHub, no Bitbucket nem no
  Forgejo: eles recusam o autor. GitLab e Azure DevOps permitem, então lá você aparece.
- **As listas param em mil** pessoas ou labels, lidas de 100 em 100. O Azure
  DevOps lê os membros dos dez primeiros times do projeto (até 500 cada); todo
  time continua sendo oferecido como revisor. Uma lista do Bitbucket Data Center
  para nos mesmos mil. No bitbucket.org, quando o token não pode listar os
  membros do workspace e só os revisores padrão do repositório são oferecidos no
  lugar, a lista é marcada do mesmo jeito. Uma lista cortada por qualquer um
  desses motivos — ou por um time cujos membros não puderam ser lidos — mostra
  *Esta lista pode estar incompleta* embaixo do campo, para que um nome ausente
  não seja confundido com alguém sem acesso.
- **Labels novas podem ser digitadas** no GitHub, no GitLab e no Azure DevOps: um
  nome que não está na lista é oferecido como *Adicionar “…”*, e o host cria a
  label. O Azure DevOps não tem lista de labels para ler, então lá o campo é só
  digitado. Ele não tem responsáveis. O Forgejo só aceita labels que já existem.
- **O Bitbucket não tem responsáveis nem labels** em pull requests, nem na nuvem
  nem no Data Center.
- **Uma lista que o token não pode ler** — um token do GitLab sem o escopo
  certo, um token do Bitbucket que não lista os membros do workspace num
  repositório sem revisores padrão — ganha uma nota dizendo isso, e o pull
  request ainda pode ser criado. Onde uma pessoa é identificada pelo login
  (GitHub, Bitbucket Data Center), o campo continua utilizável: digite o login e
  aperte Enter. Onde o host quer um id interno (GitLab, bitbucket.org, revisores
  do Azure DevOps) que ninguém conseguiria digitar, o campo fica desativado.
  Labels sempre podem ser digitadas.
- **Uma escolha que o host recusa depois** não desfaz o pull request: ele é
  criado, listado (e aberto no navegador, se você marcou isso) normalmente, e uma
  segunda mensagem diz o que não pôde ser definido (*revisores*, por exemplo),
  para você adicionar no host. Isso cobre o GitHub recusando um pedido de
  revisão, o GitHub pulando em silêncio um responsável que ele não aceita (os
  responsáveis que ele devolve são conferidos com as suas escolhas), o GitLab
  descartando em silêncio um revisor sem acesso, um revisor que o Azure DevOps ou
  o Bitbucket rejeita de cara (veja a nova tentativa acima), e um host que deixa
  de fora um revisor escolhido. Revisores que o host adiciona sozinho — os
  revisores padrão do Bitbucket, por exemplo — não contam como escolhas suas:
  cada escolha é procurada pelo nome ou pelo id.

Esqueceu um, ou mudou de ideia? Os três podem ser
[editados no pull request aberto](pull-requests.md#editando-revisores-responsáveis-e-labels).

### Work items — Azure DevOps

Muitos projetos no Azure DevOps têm uma política de branch que não deixa
concluir — ou um time que não revisa — um pull request sem work item vinculado.
Num repositório do Azure o diálogo tem um campo **Work items** para isso: digite
o número (`1234`, `#1234` ou `AB#1234`) ou cole o link do item, tecle Enter, e o
app busca o item e o mostra como uma etiqueta com tipo e título. Os vínculos vão
junto com a criação, então a política já os vê desde o início.

Uma branch com o nome de um work item — `feature/1234-titulo` ou `bugfix/1234`,
o formato que [uma branch a partir de um work item](branching.md#branch-a-partir-de-um-work-item-do-azure-boards)
recebe — já vem com ele preenchido. Tire a etiqueta se não for esse, e o campo
fica como você deixou, mesmo trocando a branch de origem.

*Limites:*

- **Todo número é buscado antes.** Um que não pode ser lido — item inexistente,
  outra organização, token sem *Work Items: Read* — não entra; um número ainda
  digitado quando você aperta **Criar** é buscado nessa hora, e uma falha para a
  criação com o motivo, em vez de abrir um pull request com um vínculo morto.
- **Não há lista para escolher**: um board tem milhares de itens, então o número
  é o caminho.
- **Só Azure DevOps.** Os outros hosts não têm work items; o campo não aparece
  lá.

Os work items também podem ser
[vinculados e desvinculados no pull request aberto](pull-requests.md#vinculando-work-items).

### Issues — GitHub, GitLab e Forgejo

Nesses hosts uma issue é vinculada a um pull request por uma linha na
descrição, então é isso que o campo **Issues** escreve. Digite o número (`12`,
`#12`) ou cole o link da issue, tecle Enter, e o app a lê e mostra como uma
etiqueta; um número que é pull request é recusado. Ao apertar **Criar**, cada
uma entra no fim da descrição, uma linha por issue.

A palavra que essa linha usa é escolha do repositório, definida na
[configuração dele](repo-config.md#pull-requests) (`pr.issueKeyword`):

| Opção | Linha escrita | O que o host faz |
|---|---|---|
| `refs` (o padrão) | `Refs #12` — no GitLab `Related to #12`, a palavra dele | Vincula a issue (o GitLab a lista como relacionada; GitHub e Forgejo mostram a menção na issue) e não fecha nada |
| `closes` | `Closes #12` | Fecha a issue quando o pull request é mesclado na **branch padrão** |

Um pull request iniciado na página de uma issue já vem com ela no campo, com a
mesma palavra.

*Limites:*

- **Com `refs`, o GitHub não lista a issue na caixa *Development* do pull
  request** — lá só entram palavras de fechamento ou vínculos feitos à mão no
  github.com. A menção aparece na linha do tempo da issue. Um time que depende
  dessa caixa usa `closes`.
- **`closes` espera a branch padrão.** Um pull request para `release/sprint-12`
  não fecha nada até essa branch chegar na `main`.
- **A linha é o vínculo.** Tire-a da descrição e a issue fica desvinculada, em
  todos os hosts.
- **Os vínculos de work item próprios do GitLab não são usados**: exigem GitLab
  19.1 e uma feature flag, e a linha na descrição funciona em qualquer versão.
- **O Bitbucket fica de fora**: os pull requests dele vinculam chaves do Jira,
  que este app não lê.

As issues também podem ser [vinculadas e desvinculadas na página do pull request](pull-requests.md#vinculando-issues).

### Comentar no item vinculado

Alguns times pedem um comentário na atividade ou na issue dizendo qual pull
request cuida dela. A janela pode escrevê-lo por você: quando há algo vinculado,
**Comentar na atividade** (ou **na issue**) aparece abaixo do campo. Marque, e o
comentário é publicado em cada item vinculado logo depois que o pull request é
criado.

![Criando um pull request em duas colunas: o comentário da issue vinculada ao lado da descrição](../../screenshots/create-pr-comment.webp)

O texto vem de um modelo e acompanha o título e as branches enquanto você os muda,
até você editá-lo à mão; **Voltar ao modelo** desfaz isso. Com dois ou mais itens,
**Enviar para** permite deixar algum de fora.

A janela pode ter uma coluna só, ou deixar o comentário ao lado da descrição: veja
[a tela de criar pull request](themes.md#a-tela-de-criar-pull-request).

O modelo fica em **Configurações › Git e sincronização › Revisão de pull
requests**, e **Editar modelo** também o abre dentro da janela. Há um para todos os
repositórios, e um repositório pode ter o dele. É Markdown, com estes campos:

| Campo | Vira |
|---|---|
| `{link}` · `{numero}` | O endereço e o número do pull request, quando ele existir |
| `{titulo}` · `{descricao}` | O que você digitou na janela |
| `{origem}` · `{destino}` | As duas branches |
| `{autor}` | Seu nome, como aparece nos seus commits |
| `{commits}` | Quantos commits ele tem |

![Configurações → Revisão de pull request: o modelo do comentário ao lado da prévia](../../screenshots/settings-item-comment.webp)

Os nomes em inglês (`{title}`, `{source}`…) também funcionam. Qualquer outra coisa
entre chaves fica como foi escrita.

Se o host recusar o comentário, o pull request é criado mesmo assim. O texto espera
na página dele com o motivo, e você pode **Tentar de novo**, copiar ou descartar.

*Limites:*

- **Vem desligado**, porque escreve onde outras pessoas leem. **Já vir marcado**,
  nas Configurações, liga para todo pull request novo.
- **O token precisa poder escrever lá**: *Work Items: Read & write* no Azure
  DevOps, *Issues: write* no GitHub e no Forgejo, o escopo `api` no GitLab.
- **Tentar de novo pode comentar duas vezes** quando a primeira tentativa expirou
  depois de o host já ter recebido o comentário. Olhe o item antes.
- **O GitLab obedece a comandos em um comentário**: uma linha como `/close` é
  executada lá.
- **Um comentário não enviado fica só neste computador**, para os últimos 50 pull
  requests.
- **O Bitbucket não é atendido**, pelo mesmo motivo das issues dele.

Funciona no **GitHub, GitLab, Bitbucket e Azure DevOps**. PRs/MRs abertos dos
quatro são listados na barra lateral.

Comece um pela [comparação de branches](merging.md#compare-duas-refs-quaisquer), pelo
grafo, pelo `+` no painel de PRs, ou a partir de uma issue (que
[a vincula](#issues--github-gitlab-e-forgejo)).

A comparação de branches oferece **Criar PR** só quando o perfil que o
repositório usa tem com o que entrar naquele host — um token, ou um login
vinculado. Logo depois de iniciar, enquanto os tokens salvos ainda estão
trancados no keychain, ela mostra o botão de qualquer forma, em vez de consultar
o keychain só para desenhá-lo: o clique destranca o cofre, e o diálogo diz com
clareza se não houver nenhuma conta ali.

## Pilhas na lista

Pull requests apoiados uns nos outros se recolhem em uma única linha com ícone
de pilha, o branch em que a cadeia aterrissa e quantos são. Expanda para ver a
cadeia na ordem de leitura — da folha até a base — com uma setinha embaixo de
cada uma dizendo em que ela entra, então a direção fica na tela em vez de ser
deduzida de quatro bases.

Duas coisas formam esse grupo: o número de pilha do próprio GitHub, quando os PRs
pertencem a uma [pilha nativa](stacks.md), e senão as próprias refs — um pull
request cuja base é o head de outro se apoia nele. Essa segunda regra é o que faz
isso funcionar também no GitLab, Bitbucket e Azure DevOps, e com cadeias abertas
antes de tudo isso existir.

![Uma pilha na lista de pull requests](../../screenshots/pr-stack-list.webp)

Cada linha carrega o estado dos **checks** do seu head — passe o mouse para ver as
contagens — e, no GitHub, também os níveis já fechados ou mesclados, que uma lista
de PRs abertos esconderia. Um nível acima de um **fechado** fica marcado como
bloqueado: os checks dele podem estar verdes, mas o branch que ele mira nunca vai
aterrissar. As ações da linha aparecem no hover, para o título manter a largura.

Ler os checks custa uma requisição por pull request, e só quando a lista é
atualizada.

A lista de cada repositório aberto é **atualizada sozinha** a cada cinco minutos,
e assim que a janela volta a ficar visível se a última leitura for mais antiga
que isso — então uma lista deixada aberta de um dia para o outro não continua
mostrando pull requests mesclados nesse meio-tempo. **Atualizar** gira enquanto o
host responde. A leitura automática custa uma requisição por repositório aberto a
cada cinco minutos, o mesmo orçamento do Mission control.

## Os seus pull requests no repositório de origem de um fork

Num fork, os pull requests que importam costumam ser os que você abriu no
repositório de onde fez o fork, e eles moram lá, não no seu fork. Por isso,
quando um repositório tem um remote `upstream` que aponta para um repositório do
GitHub diferente do `origin`, a lista também pergunta ao `upstream` pelos pull
requests abertos e mantém **só os cuja branch vem do seu fork**. Eles aparecem
abaixo dos do seu fork, sob uma legenda com o nome do repositório de origem,
**Em dono/repo**. Um clique abre a mesma tela de detalhes, com checks e review,
no repositório de origem.

![O pull request do próprio fork e, abaixo, os pull requests dele no repositório de origem, em On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Limites:* só GitHub, e só um remote chamado `upstream`. Os outros pull requests
do repositório de origem ficam de fora de propósito: aquela é a fila dele, não o
seu trabalho. Pilhas e buscas de branch continuam usando só a lista do `origin`.
Listar o repositório de origem custa mais uma requisição por atualização.

## Revisando — GitHub e GitLab

![Página do pull request com conversa e revisores](../../screenshots/pull-request-page.webp)

Clicar num pull request abre ele como uma **página própria**. Ela fica presa ao
repositório, como o wiki: um ícone com o número do PR na aba do repositório, ou
no chip dele dentro de um grupo. Clique no ícone de novo, ou no nome do
repositório, para voltar. **Abrir em nova aba**, no menu de botão direito do PR,
abre como aba separada. Se o repositório não estiver aberto em nenhuma aba, o PR
abre numa aba própria.

O trabalho fica na coluna principal, e a barra lateral diz o que o PR *é*, sem
precisar rolar a tela. Com a IA ligada, o botão ✨ do cabeçalho revisa o diff do
PR como o host o informa, então funciona mesmo para uma branch que você nunca
baixou (um fork, de outra pessoa).

A coluna principal tem três seções:

| Seção | O que tem |
|---|---|
| **Conversa** | A descrição, os comentários e as threads de revisão inline (`file:line`, com respostas). A caixa de comentário fica fixa embaixo. Ao lado, uma coluna traz [o que falta para o merge](pull-requests.md#o-que-falta-para-o-merge), o próprio merge (merge, squash ou rebase) e a sua revisão |
| **Arquivos** | Cada arquivo alterado e, ao lado da lista, o diff do selecionado, com destaque de sintaxe e mudança por palavra (arquivos com cara de segredo mascarados quando a opção está ligada). Um checklist ✓ de "visto" lembra o seu progresso. Um arquivo sem diff enviado pelo host (binário, ou grande demais) tem link para vê-lo no host |
| **Checks** | Como foi a CI do commit do head, e por que falhou — veja [a aba Checks](#a-aba-checks). Todas as execuções do repositório — não só as deste pull request — estão na página [Execuções de CI](ci-runs.md) |

A barra lateral mostra:

| Linha | Mostra |
|---|---|
| **Autor** | Quem abriu, e quando |
| **Status** | Aberto, rascunho, mesclado (por quem, quando) ou fechado |
| **Revisores** | A decisão mais recente de cada revisor (aprovou, pediu mudanças, comentou) e quem ainda falta revisar, times incluídos |
| **Responsáveis, labels, milestone** | Como estão no host, labels nas próprias cores |
| **Branches** | Origem → destino, e o fork de onde vem |
| **Alterações** | Arquivos alterados, commits, linhas adicionadas e removidas, com uma barra |
| **Checks** | Passaram / falhando / rodando, a um clique da seção Checks |
| **Participantes** | Todo mundo que participou |
| **Atividade** | Quando foi aberto e atualizado pela última vez |

O GitLab não informa o total de linhas de um merge request; ele é somado da
lista de arquivos quando ela carrega. Uma linha que o host não informa fica de
fora.

Se alguém der force-push no meio da revisão, [o que mudou desde](range-diff.md)
mostra exatamente o que se mexeu.

### A aba Checks

Uma check vermelha responde mal a uma pergunta: *o que* quebrou. A aba Checks
responde sem você ir ao site da CI. O rótulo da aba traz em vermelho quantos
checks falharam, então você sabe antes de abrir.

![A aba Checks: o resumo da execução, o teste que falhou lido do log e o log numerado](../../screenshots/pr-check-log.webp)

- **O resumo** no topo diz quantos checks falharam (ou que todos passaram, ou
  quantos ainda rodam), em qual commit, quando o último terminou e quanto
  tempo levaram somados. **Rodar de novo os que falharam** reinicia os jobs que
  falharam no host; **Abrir execuções de CI** abre a página
  [Execuções de CI](ci-runs.md) do repositório.
- **Um cartão por check**, com como terminou e quanto tempo levou. Uma check
  que falhou já abre aberta; uma que passou fica numa linha até **Ver log**.
  **Copiar log** copia o log como texto puro; **Ver no host →** abre a check no
  site do host.
- **O teste que falhou.** Quando o log é uma execução de **vitest**, **jest**
  ou **pytest**, o cartão diz quais testes falharam, o erro e onde: o chip
  `caminho:linha` e **Abrir no editor** abrem o arquivo nessa linha no seu
  [editor](editor.md), e **Ver no diff do PR** vai para a aba Arquivos nesse
  arquivo quando o pull request o altera.
- **O log completo** fica recolhível embaixo do cartão, numerado, com as cores,
  e as linhas que marcam uma falha destacadas. Logs muito longos mostram as
  últimas milhares de linhas, numeradas a partir do começo real.

Como cada host fica:

| Host | Log no app | Tempos e commit | Rodar de novo os que falharam |
|---|---|---|---|
| GitHub | Jobs do GitHub Actions | Sim | Sim — a execução do workflow do job |
| GitLab | Jobs do pipeline | Sim | Sim — tenta de novo os jobs que falharam no pipeline |
| Azure DevOps | Validação de build e status de pipeline | Não | Validação de build — tenta de novo os jobs que falharam no build |
| Forgejo | Jobs do Forgejo Actions | Do status, então o tempo conta a espera na fila | Não — o Forgejo não tem API para isso |
| Bitbucket Data Center | Não | Não | Não |

Limites:

- O teste que falhou é lido do texto do log, não de um relatório de testes.
  Outro runner, uma falha antes de os testes rodarem (erro de build ou de
  instalação) ou um log cortado antes da parte das falhas mostram só o log,
  como antes. No máximo vinte falhas são listadas.
- Um caminho que o log escreve como o da máquina da CI (`/home/runner/work/…`)
  volta a ser um caminho do repositório quando dá; um que não dá aparece, mas
  não abre.
- Uma check de outro app (um serviço de cobertura ou de segurança) não tem log
  no app: **Ver no host →** é o único caminho.

### Fechar, reabrir e rascunho

Abriu por engano, ou o trabalho não é mais necessário? Ao lado da caixa de
merge, **Fechar PR** fecha sem fazer o merge. Pergunta antes e diz o que fica:
a branch, os commits e a conversa. Um pull request fechado mostra **Reabrir
PR** na linha Status da barra lateral, o que desfaz o fechamento.

**Mover para rascunho** leva um pull request aberto de volta a rascunho — ainda
não pronto, ninguém chamado para revisar — e **Pronto para revisão** tira do
rascunho. Os dois perguntam antes, e um desfaz o outro.

Depois de um merge, de fechar ou de mudar o rascunho, a página mostra o estado
novo na hora, e os botões acompanham. Alguns hosts respondem a leitura seguinte
com o estado antigo por um instante — o Azure DevOps conclui o merge em segundo
plano —, então a página mantém o novo e lê o pull request de novo algumas
vezes, ao longo de uns dez segundos, até o host concordar.

| Host | Fechar | Rascunho |
|---|---|---|
| GitHub, GitHub Enterprise | Fechado | O estado de rascunho do host |
| GitLab | Fechado | O título começa com *Draft:* — o jeito do próprio GitLab |
| Azure DevOps | **Abandonado**, a palavra dele para fechado | O estado de rascunho do host |
| Bitbucket Data Center | **Recusado** (*declined*), a palavra dele para fechado | O estado de rascunho do host (8.18 ou mais novo) |
| Forgejo | Fechado | O título começa com *WIP:* — o jeito do próprio Forgejo |

Limites: quem pode fazer isso é o host que decide — em geral o autor e os
mantenedores do repositório — e a recusa aparece com as palavras dele. Fechar
não apaga a branch; a [limpeza de branches](branch-cleanup.md) faz isso.

### Trocar a branch de destino

Abriu contra a `main` quando era para a `develop`, ou a branch de release para
onde ele ia já foi cortada? Fechar e abrir outro custa o número, a conversa e
as revisões. Em vez disso, no campo **Branches** da barra lateral, o lápis ao
lado da branch de destino vira um campo: escolha uma branch — ou digite uma que
foi enviada depois do último fetch — e aperte Enter.

Pergunta antes, com o destino antigo e o novo, porque o que o pull request *é*
depende do destino: o diff, os checks e as regras de merge passam a ser medidos
contra ele. O aviso que confirma a troca tem **Desfazer**, que aponta de volta
para a branch que ele tinha.

A lista traz as branches do remote onde o pull request está, como este clone as
viu no último fetch — menos a própria origem do pull request e o destino atual.
Uma branch que só existe aqui fica de fora: o host a recusaria.

| Host | O que muda |
|---|---|
| GitHub, GitHub Enterprise | A base do pull request |
| GitLab | A branch de destino do merge request |
| Azure DevOps | A branch de destino; o Azure registra como uma atualização, que aparece em [Atualizações](pull-requests.md#atualizações) |
| Bitbucket Data Center | A branch de destino |
| Forgejo | A base (Forgejo 1.17 / Gitea 1.17 ou mais novo) |

Limites:

- Só um pull request **aberto** troca de destino; um mesclado ou fechado não
  mostra o lápis.
- O host decide quem pode e se dá: ele recusa um destino que já tem um pull
  request aberto da mesma origem, e as palavras dele aparecem como estão.
- **As aprovações podem se perder.** O host ou uma regra do repositório pode
  descartá-las quando o destino muda — o *dismiss stale approvals* do GitHub, o
  *reset votes on new pushes* do Azure — e alguns rodam os checks de novo.
- Trocar o destino não mexe em nada no git: a branch de origem não é rebaseada.
  Quando o destino novo está longe do antigo, o diff pode crescer com cada
  commit que falta no destino novo; faça rebase da origem nele se não era isso
  que você queria.
- Aqui se troca um pull request por vez. Para trocar o destino de uma cadeia
  inteira, as [stacks](stacks.md) fazem isso no Submit.

### Quais métodos de merge aparecem

Um repositório pode desligar merge commit, squash ou rebase. No GitHub e no
Forgejo, a caixa de merge lista **só os métodos que o repositório permite** e
começa no primeiro deles: um repositório que só aceita squash já abre em
**Squash**, em vez de falhar com *Merge commits are not allowed on this repository*.

Os limites: isso lê as configurações do repositório, não uma regra de branch ou
ruleset que restrinja ainda mais os métodos, então nesse caso o host ainda pode
recusar. Onde o app não tem como saber (os outros hosts, ou um token que a API
GraphQL do GitHub recusa), todos os métodos do host aparecem e o host responde.

### Merge sem esperar os requisitos

Um hotfix que não pode esperar a segunda aprovação, uma verificação obrigatória
quebrada por motivo alheio à mudança: os hosts deixam algumas pessoas de
confiança fazer o merge assim mesmo. Quando o host diz que os requisitos não
foram atendidos, a caixa de merge mostra **Merge bloqueado — requisitos não
atendidos** e o **Merge** fica desligado. Se você tem permissão para passar por
cima, aparece uma caixa embaixo: **Fazer merge sem esperar os requisitos serem
atendidos (ignorar regras)**. Marcada, o botão vira **Ignorar regras e fazer
merge**. A escolha vale só para aquele pull request; ao abrir outro, ela começa
desmarcada.

![Um pull request bloqueado visto por quem pode ignorar as regras: a caixa marcada e o Merge virando Ignorar regras e fazer merge](../../screenshots/pr-bypass-rules.webp)

| Host | Quando a caixa aparece | O que é enviado |
|---|---|---|
| GitHub, GitHub Enterprise | O GitHub diz que o PR está *bloqueado* e que você pode ignorar as regras (`viewerCanMergeAsAdmin`) | O merge comum — o GitHub deixa passar para quem pode ignorar as regras |
| Azure DevOps | Uma política **obrigatória** ainda não passou (revisores, build, work items vinculados, comentários…) | `bypassPolicy`, com o motivo opcional que você digitar, que o Azure registra |
| Forgejo | Você administra o repositório e o PR está aberto — o Forgejo não diz se a proteção foi atendida | `force_merge` |
| GitLab | Nunca — a API dele não tem como passar por cima | — |
| Bitbucket Data Center | Nunca — um veto de merge check não pode ser ignorado pela API | — |

Limites, ditos com clareza:

- **Não resolve conflitos.** Um PR com conflito, ou que um merge check do
  Bitbucket veta, mantém o **Merge** desligado, com a caixa marcada ou não.
- **No Azure DevOps não dá para perguntar antes** se você tem a permissão
  *Bypass policies when completing pull requests*, então a caixa aparece para
  qualquer pessoa num PR bloqueado. Sem essa permissão o Azure recusa o merge,
  e a recusa aparece com as palavras dele.
- **O Forgejo mostra a caixa a todo admin**, bloqueado ou não, porque não
  informa o estado da proteção. Marcar num PR que já atende os requisitos não
  muda nada.
- **Servidores GitHub Enterprise mais antigos**, que não conhecem o campo, não
  mostram nem o bloqueio nem a caixa; o **Merge** se comporta como antes e o
  servidor responde.
- O host registra quem fez o merge e, no Azure DevOps, o motivo. O app não
  pergunta de novo: marcar a caixa é a confirmação.

As diferenças do GitLab, ditas com clareza: o GitLab não tem uma chamada única
de "enviar revisão", então **aprovar** usa o endpoint de aprovação dele e
**pedir mudanças** remove a sua aprovação e publica o seu comentário. O
**rebase-merge** não é oferecido — o GitLab decide entre merge-commit e
fast-forward pelas configurações do projeto, então o menu de merge mostra só
merge e squash. Threads inline mostram o arquivo e a linha, mas não o hunk de
diff ao redor, que a API do GitLab não retorna. Revisar e fazer merge funciona
no gitlab.com e num [GitLab self-managed](#gitlab-self-managed). O Bitbucket
ainda abre no navegador para revisão.

Diferenças do Azure DevOps: aprovar registra o seu voto (*Approved*); **pedir
mudanças** vota *Waiting for author*. Concluir o PR aceita merge, squash ou
rebase. O Azure lista os arquivos alterados mas não manda o diff, então o app
busca as duas versões de cada arquivo e calcula o diff — para os primeiros 200
arquivos; um arquivo binário, ou uma mudança grande demais para calcular aqui,
tem link para o host. As pessoas aparecem com as iniciais, porque as fotos de
perfil do Azure exigem um navegador com login.

A barra lateral também lista os **work items vinculados ao PR** — número,
título, tipo e estado — cada um abrindo no navegador. Ler esses itens exige um
token com leitura de work items (*Work Items: Read*); sem isso a linha
simplesmente não aparece. O lápis ao lado dela
[vincula e desvincula itens](pull-requests.md#vinculando-work-items).

Os **checks** incluem a **validação de build** da branch — o pipeline que a
policy exige, que o Azure registra como resultado de policy e não como status —
ao lado de qualquer status que um pipeline ou CI externo publique. Um check que
é um build do Azure Pipelines desta organização mostra o log embaixo da linha:
as tasks que falharam, cada uma com o nome, ou o log inteiro de cada job quando
nada falhou, começando pelo fim. O token só vai para builds da própria
organização do PR. O painel lê até três logs, compartilhando um limite de 512 KB
do final dos logs. Ler logs exige *Build: Read*; sem isso a linha oferece o
navegador. Um token sem algum escopo é só recusado — o app nunca trata isso como
login revogado nem apaga a credencial que o git usa.

## GitLab self-managed

> **Beta.** o suporte ao GitLab self-managed é novo na 4.38 e foi testado contra servidores
> simulados, ainda não contra um GitLab self-managed de verdade. Se algo aqui não funcionar no
> seu — login, clone, pull requests, as listas de revisores —
> [abra uma issue](https://github.com/StarleyDev/githuttbr/issues) com a versão do servidor
> e o que você viu. Deixe tokens e endereços privados de fora.

O GitLab de uma empresa fica num endereço próprio, e muita gente trabalha com mais
de um: o gitlab.com para código aberto e o servidor da empresa para o trabalho, ou
dois servidores da empresa depois de uma fusão. Um perfil guarda todos ao mesmo
tempo — o gitlab.com mais uma lista de servidores self-managed, cada um com o
próprio token — para ninguém precisar trocar de perfil para passar de um ao outro.

O gitlab.com é o token no topo de **Configurações → Contas conectadas → GitLab**.
Abaixo dele, em **GitLab self-managed**, digite o endereço de um servidor — por
exemplo `gitlab.example.corp`, ou `https://example.net/gitlab` para um servido
dentro de um caminho —, aperte **Adicionar servidor** e cole um token para ele. A
linha diz com qual conta o token entra.

![A lista de GitLab self-managed nas Configurações, com dois servidores adicionados e um endereço http simples recusado](../../screenshots/gitlab-servers.webp)

A partir daí, um remoto num desses servidores é GitLab: os merge requests são
listados, abertos, revisados e mesclados, e push, fetch e clone entram com o token
desse servidor. O navegador de clone e o *criar repositório* ganham um seletor
**Servidor** com o gitlab.com e todos os servidores do perfil.

**Cada token vai só para o próprio GitLab.** O token que um remoto recebe é
decidido por onde o remoto está: remotos do gitlab.com recebem o token do
gitlab.com, um remoto num servidor da lista recebe o token desse servidor, e
qualquer outro host não recebe nada — o app nunca chuta que um host desconhecido
"provavelmente é GitLab". Um token do gitlab.com nunca chega a um servidor da
empresa, o token de um servidor nunca chega a outro, e nenhum deles chega ao
gitlab.com. Quando dois servidores dividem um host, o de caminho mais longo vence
para remotos https (`example.net/gitlab` antes de `example.net`). Os tokens ficam
no keychain do sistema, como todos os outros, arquivados sob o endereço do
servidor, e ficam fora de uma exportação de configurações, a menos que você marque
a opção de incluir segredos.

**Criar um token em …** abre a página de tokens desse servidor com `api` e
`write_repository` já marcados. Um token só de leitura conecta normalmente e
depois falha no primeiro push.

**Atualizando de um GitLab por perfil.** Antes de essa lista existir, um perfil
tinha um único *endereço do GitLab*, e o token dele pertencia a esse endereço. Um
perfil assim — em disco, numa exportação de configurações antiga ou no cofre
criptografado de tokens — é convertido na primeira vez que é lido: o endereço vira
o primeiro servidor da lista e mantém o token (e, se o perfil entrava por um login
deste computador, esse vínculo). O campo do gitlab.com fica então vazio, pronto
para um token próprio do gitlab.com. Nada é enviado a lugar nenhum para onde não
era enviado antes: um token só é movido para a instância que o emitiu, e um cujo
emissor não dá para saber é descartado em vez de adivinhado — digite-o de novo se
um servidor mostrar *Não conectado* depois da atualização.

Limites:

- **Só https.** Um endereço `http://` simples é recusado, porque o token passaria
  pela rede em texto puro. O mesmo vale para um endereço com usuário ou senha
  (o token tem campo próprio), ou com `?` ou `#`.
- **Servidores entram com token.** *Vincular ao perfil* encontra um login do
  gitlab.com; para um servidor, cole um personal access token. O credential
  helper do próprio git continua respondendo por push e fetch onde o perfil não
  tem nada, como sempre.
- No ssh compara-se o host, não o caminho, então dois servidores no mesmo host,
  em caminhos diferentes, não se distinguem num remoto ssh.
- Avatares de remoto só são desenhados para gitlab.com e github.com. Um remoto
  self-managed recebe o ícone simples, para que nomes de grupos nunca sejam
  enviados a um host público.

## GitHub Enterprise Server

> **Beta.** o suporte ao GitHub Enterprise Server é novo na 4.38 e foi testado contra servidores
> simulados, ainda não contra um GitHub Enterprise Server de verdade. Se algo aqui não funcionar
> no seu — login, clone, pull requests, as listas de revisores —
> [abra uma issue](https://github.com/StarleyDev/githuttbr/issues) com a versão do servidor
> e o que você viu. Deixe tokens e endereços privados de fora.

Um GitHub de empresa que roda em servidores próprios — o GitHub Enterprise Server,
num endereço como `github.acme.corp` — fala a mesma API do github.com, só que em
outro lugar: REST em `https://<host>/api/v3`, GraphQL em
`https://<host>/api/graphql`. Sem avisar o app, um remoto num host assim é "algum
servidor git": push e fetch funcionam, mas sem pull requests, issues ou checks.

Adicione o servidor em **Configurações → Contas conectadas → GitHub → GitHub
Enterprise Server**: digite o endereço, aperte **Adicionar servidor** e cole um
token para ele. A linha diz com qual conta o token entra. Um perfil pode ter
vários servidores, cada um com o próprio token, ao lado do token do github.com.

![A lista do GitHub Enterprise Server nas Configurações, com um servidor adicionado e um endereço http simples recusado](../../screenshots/github-enterprise.webp)

A partir daí, um remoto cujo host é esse servidor é GitHub:

| Funciona no servidor | Observações |
|---|---|
| Pull requests abertos, a página do pull request, checks, revisão, comentário, merge | Igual ao github.com |
| Criar um pull request, com revisores, labels e responsáveis | |
| Issues, milestones, releases, criar uma branch para uma issue | |
| Pull requests vinculados e campos do Projects numa issue | GraphQL; veja os limites |
| Status de CI no grafo e na lista de pull requests | |
| Links de commit, tag e compare | Abrem no servidor, não no github.com |
| Push, fetch e clone por https | Com o token desse servidor |
| O navegador de clone e o *criar repositório* | No servidor que você escolher |

**Cada token vai só para o próprio servidor.** O token do github.com nunca é
enviado a um Enterprise Server, o token de um servidor nunca é enviado a outro, e
um servidor que não está na lista não recebe nada — o app nunca chuta que um host
desconhecido "provavelmente é GitHub". Um host também não conta como github.com só
por terminar nele: o token do github.com vai para `github.com`, `api.github.com`,
`gist.github.com` e `ssh.github.com` (ssh pela porta 443) e só — o mesmo vale para
`gitlab.com` (mais `altssh.gitlab.com`) e `bitbucket.org` (mais
`api.bitbucket.org` e `altssh.bitbucket.org`); qualquer outro subdomínio é um host
desconhecido. A porta do servidor faz parte da identidade dele no https, então
`ghe.example.corp:8443` e `ghe.example.corp` são dois servidores. Os tokens ficam
no keychain do sistema, como todos os outros, e fora de uma exportação de
configurações, a menos que você marque a opção de incluir segredos.

**Criar um token em …** abre a página de tokens do servidor com o escopo `repo` já
marcado, que cobre pull requests, issues, checks e push. Acrescente `workflow` se
você envia mudanças em `.github/workflows`, e `read:org` se a política do servidor
esconde a participação em organizações sem ele. Tokens fine-grained também
funcionam, se o seu servidor os oferece; dê a eles leitura e escrita em
*Contents*, *Pull requests* e *Issues*.

Limites:

- **Só https.** Um endereço `http://` é recusado, porque o token passaria pela
  rede em texto puro. Endereços internos e privados não têm problema — é onde a
  maioria dos Enterprise Servers mora.
- **Só o endereço.** Um caminho, uma query, ou usuário e senha no endereço são
  recusados. O próprio github.com é configurado acima da lista, não nela.
- **Servidores antigos não têm os recursos novos.** Cada versão do servidor traz a
  API da sua época. O que um servidor não tem fica de fora em silêncio, em vez de
  derrubar a página: pilhas nativas, os pull requests vinculados de uma issue
  (aparecem como "não foi possível carregar") e campos do Projects ficam vazios
  num servidor anterior a eles.
- **Fora do servidor:** a caixa de notificações e o envio de chave SSH continuam
  sendo do github.com, e *Vincular ao perfil* (o GitHub CLI ou o helper do git)
  vincula só contas do github.com — um servidor sempre usa token.
- O GitHub Enterprise Cloud com residência de dados (`<name>.ghe.com`) não é
  coberto: a API dele fica em outro endereço, então a lista o recusa. O Enterprise
  Cloud no próprio github.com é simplesmente github.com.

## Bitbucket Data Center

> **Beta.** o suporte ao Bitbucket Data Center é novo na 4.38 e foi testado contra servidores
> simulados, ainda não contra um Bitbucket Data Center de verdade. Se algo aqui não funcionar
> no seu — login, clone, pull requests, as listas de revisores —
> [abra uma issue](https://github.com/StarleyDev/githuttbr/issues) com a versão do servidor
> e o que você viu. Deixe tokens e endereços privados de fora.

O Bitbucket Data Center — e o Bitbucket Server, o antecessor, que tem a mesma API
— é o Bitbucket que uma empresa roda por conta própria, num endereço como
`bitbucket.acme.corp`, muitas vezes dentro de um caminho como `/bitbucket`. Não é
o bitbucket.org com outro nome: tem a própria API REST
(`https://<host>[/<path>]/rest/api/…`), projetos em vez de workspaces, e tokens
próprios. Sem avisar o app, um remoto num servidor assim é "algum servidor git":
push e fetch funcionam se o git conseguir entrar sozinho, mas não há pull requests
nem status de build.

Adicione o servidor em **Configurações → Contas conectadas → Bitbucket → Bitbucket
Data Center**: digite o endereço em que você abre o Bitbucket — com o caminho, se
houver —, aperte **Adicionar servidor** e cole um HTTP access token para ele. A
linha diz com qual usuário o token entra. Um perfil pode ter vários servidores,
cada um com o próprio token, ao lado da credencial do bitbucket.org.

![A lista do Bitbucket Data Center nas Configurações, com um servidor dentro de um context path adicionado e um endereço http simples recusado](../../screenshots/bitbucket-data-center.webp)

A partir daí, um remoto nesse servidor é Bitbucket Data Center — a URL de clone
https (`https://<host>[/<path>]/scm/<project>/<repo>.git`), a ssh
(`ssh://git@<host>:7999/<project>/<repo>.git`) e os repositórios pessoais
(`~user`) do mesmo jeito:

| Funciona no servidor | Observações |
|---|---|
| Pull requests abertos na barra lateral, com status de build e um 👁 nos que esperam por você | Todas as páginas da lista, não só a primeira |
| A página do pull request: conversa, comentários de linha, arquivos alterados e os diffs, checks | |
| Comentar, responder numa thread de linha, aprovar, pedir mudanças | O veredito é definido primeiro e o texto da revisão publicado depois, então um veredito que falha não deixa comentário solto |
| Merge | A página mostra um veto de merge check (*Requires 2 approvals*, …) com as palavras do servidor, separado de conflitos reais, e mantém **Mesclar** desligado até ele sair; os checks são consultados de novo antes do merge e nada é mesclado com um veto |
| Criar um pull request | Título, descrição, rascunho; origem e destino no mesmo repositório |
| Status de build no grafo | Uma requisição acha os commits que têm builds, e só esses são lidos. Na lista de pull requests, os 50 heads mais novos com builds são lidos por inteiro; linhas mais antigas não mostram nenhum |
| Push, fetch e clone por https | Com o token desse servidor — **Clonar → URL** também, para um endereço num servidor da lista, com o perfil escolhido no diálogo de clone, ao qual o novo repositório fica então vinculado |
| A página de *criar pull request* no navegador | Abre no servidor, dentro do caminho dele |

**Cada token vai só para o próprio servidor.** A credencial do bitbucket.org nunca
é enviada a um Data Center, o token de um servidor nunca é enviado a outro, e um
host que não está na lista não recebe nada. No https, a porta *e* o caminho fazem
parte da identidade de um servidor: `bitbucket.acme.corp/bitbucket` e
`bitbucket.acme.corp` são dois servidores. No ssh, que não tem caminho e tem porta
própria, o que se compara é o nome do host. Os tokens ficam no keychain do
sistema, como todos os outros, e fora de uma exportação de configurações, a menos
que você marque a opção de incluir segredos.

**Um Data Center dividindo o nome de host com outro servidor.** Quando um GitLab
self-managed, um Forgejo ou um GitHub Enterprise Server mora no mesmo nome de host
— `git.acme.corp` para o GitLab, `git.acme.corp:7990` ou `git.acme.corp/bitbucket`
para o Data Center —, um remoto https pertence ao servidor sob cujo endereço
inteiro (porta e caminho incluídos) ele está, vencendo o caminho mais longo. Um
remoto ssh diz menos. Escrito `ssh://git@git.acme.corp:7999/…`, é o Data Center.
Um remoto que chega à porta 22 — a forma curta `git@git.acme.corp:team/app.git`,
que nem consegue indicar porta, e `ssh://git@git.acme.corp/…` ou
`ssh://git@git.acme.corp:22/…` — chega ao daemon ssh da porta 22, não à 7999 do
Data Center, e conta como o *outro* provedor desse nome de host, desde que haja
exatamente um outro. Um remoto `ssh://` em qualquer outra porta, num nome de host
que dois provedores dividem, fica sem reconhecimento — sem pull requests e sem
token oferecido — em vez de adivinhado, e a seção Pull requests diz isso em vez
de mostrar uma lista vazia. Use o remoto https nesse cenário.

O limite: um remoto na porta 22 é lido pelo que o próprio git faria com ele. Se o
seu `~/.ssh/config` manda esse nome de host para a porta 7999, o app não lê esse
arquivo e trata o remoto como do outro provedor. Escreva o remoto como
`ssh://git@host:7999/…`, ou use https.

**Dois provedores no mesmo endereço.** Se dois provedores nas Configurações
apontam exatamente o mesmo endereço de servidor — o mesmo GitLab adicionado de
novo como Forgejo, por exemplo —, um remoto https ali também não dá para
distinguir, e não recebe token. A seção Pull requests diz que o servidor está
configurado em dois provedores; remova o que estiver errado.

**Caminhos que podem significar duas coisas.** Um remoto cujo caminho tem uma
barra, barra invertida ou ponto codificados (`%2F`, `%5C`, `%2E`), qualquer outra
letra ou dígito comum codificado, uma barra invertida literal, ou um segmento `.`
ou `..` não corresponde a nenhum servidor, e nenhum token é oferecido para ele. Um
proxy reverso na frente do servidor pode decodificar esse caminho e mandá-lo para
outro lugar que não o aparente —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` parece ser o Data Center,
mas pode cair no GitLab da raiz. Escapes comuns como `%20` não têm problema.

**O token.** Crie um HTTP access token no Bitbucket (seu avatar → *Manage
account* → *HTTP access tokens*; **Criar um token em …** abre essa página). Dê a
ele **Project read** e **Repository write**: isso cobre listar, revisar e mesclar
pull requests, e fazer push. **Repository read** basta para ver pull requests e
fazer pull, mas não para aprovar, mesclar ou fazer push. Um token de projeto ou de
repositório também funciona, com as mesmas permissões.

**Tipo de token e nome de usuário.** O git envia um nome de usuário junto com o
token, e qual nome depende de quem é o token — a página
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
da Atlassian define a regra. O app nunca adivinha o tipo: é o que você escolhe, e
fica até você mudar.

| Tipo de token | Nome de usuário que o git envia |
|------------|---------------------|
| **Não definido** (o padrão) | O campo **Nome de usuário**; vazio, o da URL do remoto (as próprias URLs de clone do Bitbucket são `https://<você>@<host>/scm/…`); sem nenhum dos dois, `x-token-auth` |
| **Token pessoal** | O campo **Nome de usuário**, senão o da URL do remoto — nunca `x-token-auth`. Sem nenhum dos dois, nenhuma credencial é enviada: o git informa a falha de login, e a verificação de login do remoto diz que o token precisa de um nome de usuário |
| **Token de projeto ou repositório** | Sempre `x-token-auth`, que o Bitbucket exige para esses tokens — mesmo quando a URL do remoto traz o nome de quem a copiou. O campo **Nome de usuário** fica desativado |

*Não definido* cobre os dois tipos desde que a URL do remoto seja uma simples para
um token de projeto, ou traga o seu nome para um pessoal. Escolha um tipo quando
não for o caso: um token de projeto clonado de uma URL que nomeia uma pessoa
precisa de **Token de projeto ou repositório**. Para um token pessoal, quando a
linha disser *Conectado como …*, um botão **Usar …** preenche o nome que o
servidor informou (ele não é oferecido para um token de projeto, cuja conta é o
usuário bot do servidor). Aprovar e pedir mudanças acham o *slug* da sua conta no
servidor (um nome no estilo e-mail `jdoe@corp.com` tem o slug `jdoe_corp.com`),
então funcionam também com nomes assim. Quando o servidor não deixa o token
pesquisar usuários, um nome simples é tentado como slug, e só é mantido se o
servidor responder por ele — a Atlassian não documenta como um slug é derivado de
um nome, então isso não é presumido. Sem nenhum slug encontrado, **Aprovar** ainda
funciona pelo recurso de aprovação mais antigo, que não precisa de slug; **Pedir
mudanças** então diz que o seu usuário não foi encontrado, e precisa ser feito no
servidor.

**Merge.** A página do PR pergunta ao servidor se o pull request pode ser mesclado
antes de habilitar **Mesclar**. Um merge check que recusa (por exemplo, *Requires 2
approvals*) aparece com as palavras do servidor; uma recusa para a qual o servidor
não dá motivo aparece como tal, e **Mesclar** fica desativado de qualquer jeito.

![Um pull request do Data Center cujo merge check pede mais uma aprovação, com Mesclar desativado](../../screenshots/bitbucket-merge-blocked.webp)

Builds que o servidor informa como *cancelled* ou *unknown* são contados com esses
nomes na lista de pull requests, não como pulados.

Limites:

- **Só https, e só o endereço.** Um endereço `http://` é recusado, porque o token
  passaria pela rede em texto puro; o mesmo vale para usuário e senha no endereço,
  ou um caminho que não é o do próprio servidor (um endereço de projeto, de
  repositório ou da REST colado). Endereços internos e privados não têm problema.
- **Escrito a partir da documentação, não de um servidor real.** As chamadas seguem
  a referência REST do Bitbucket Data Center da Atlassian (a documentação 10.x e a
  API `latest`). Versões mais antigas do Bitbucket Server e servidores com plugins
  que mudam esses recursos podem se comportar de outro jeito. O que o servidor não
  oferece fica de fora em silêncio — sem status de build, sem merge check — em vez
  de derrubar a página.
- **ssh em outro nome de host.** O app reconhece um remoto ssh pelo nome de host do
  próprio servidor. Uma empresa que serve o ssh com outro nome (por exemplo
  `git.acme.corp` ao lado de `bitbucket.acme.corp`) tem push e fetch, mas não pull
  requests nesses remotos; clone por https, ou troque o remoto para a URL https,
  para ter os dois.
- **Um certificado de uma CA da empresa** (ou autoassinado) é uma lacuna
  conhecida. O git o verifica com as próprias configurações (`http.sslCAInfo`),
  então push e fetch funcionam quando o git confia nele; as chamadas de API do
  próprio app confiam só nos certificados que vêm com ele, então pull requests e
  status de build podem não carregar contra um servidor assim. O app nunca
  oferece pular a verificação.
- **Não coberto:** revisores padrão não são adicionados quando um pull request é
  criado aqui (adicione-os no servidor, ou abra-o no navegador); não dá para
  retirar uma aprovação pelo app; o navegador de clone e o *criar repositório*
  continuam sendo do bitbucket.org; links do Jira, tarefas e o estado "resolvido"
  das threads de comentário não aparecem; as entradas *Ver no GitHub* do menu de
  commit são só do GitHub.
- **O Bitbucket Cloud não muda.** O bitbucket.org mantém o próprio token acima da
  lista, e funciona como antes.

## Forgejo

Defina o endereço da instância antes de inserir o token. Alterar o endereço remove a credencial anterior.
O campo do token fica bloqueado até o endereço acima dele ser um endereço https válido, e diz isso
logo abaixo do campo; o que está errado no endereço aparece em vermelho abaixo do próprio endereço.

![Um endereço do Forgejo que não é https, e o campo do token abaixo dizendo por que está bloqueado](../../screenshots/forgejo-address-needed.webp)

![Configurações de integração do Forgejo](../../screenshots/forgejo-integration.webp)

O Forgejo, e o Gitea, que usa a mesma API, sempre roda num endereço escolhido
pelo dono: o seu próprio servidor ou um público, como o codeberg.org. Informe
esse endereço a um perfil em **Configurações → Contas conectadas → Forgejo**, junto
com um token de acesso. **Criar token** abre a página de tokens desse servidor.
Dê ao token permissão de leitura e escrita em *repository*, *issue* e
*notification*, e de leitura em *user* e *organization*. As permissões de um
token não mudam depois: um token criado sem *issue* ou *notification* não lista
issues nem notificações, e a solução é criar um novo.

A partir daí, os remotes nesse servidor são Forgejo:

| Funciona | Como |
|----------|------|
| Push e fetch | Login com o token do perfil |
| Pull requests abertos | Listados na sidebar, e abrem na [página do pull request](#revisando--github-e-gitlab): conversa, diff de cada arquivo, checks (status de commit, incluindo o Forgejo Actions), comentar, aprovar, pedir mudanças, e merge / squash / rebase |
| Criar pull request | Pelo app, com revisores, responsáveis e labels; um rascunho leva o prefixo `WIP:` que o Forgejo usa |
| Navegador de clone, criar repositório | Nesse servidor, na sua conta ou numa organização |

Uma check que é um job do **Forgejo Actions** mostra o log embaixo da linha,
com cores, começando pelo fim, onde fica a falha. O Forgejo não tem API para
logs de job, então o app pede a mesma página que o visualizador de log da web
baixa, enviando o token só quando o link é um job deste mesmo servidor; um status
de CI externa nunca o recebe. Um servidor que só entrega logs a um navegador com
login responde com a tela de login, e a linha avisa isso e oferece o navegador.
Logs muito longos mostram as últimas milhares de linhas; [a aba Checks](#a-aba-checks)
mostra o que ela faz com eles.

Como no GitLab, **um token do Forgejo só vai para o servidor que o emitiu**. Um
perfil sem endereço do Forgejo não tem credencial do Forgejo, e não existe
servidor padrão para onde cair.

Limites:

- As threads de comentário de linha aparecem, mas não dá para responder pelo
  app: o Forgejo não tem API para responder dentro de uma thread existente.
  Responda no servidor.
- Só https, um servidor Forgejo por perfil.
- As listas param depois de vinte requisições: 1.000 pull requests ou
  repositórios no tamanho de página padrão do servidor.

## Issues, milestones, releases — GitHub e Forgejo

Navegue pelas issues e abra uma aba de issue completa: corpo, comentários, labels,
responsáveis, milestone, campos do Projects v2, fechar/reabrir, e **criar uma
branch para esta issue** (com nomeação por IA). Milestones mostram progresso e as
issues delas. Releases são navegáveis com uma página de changelog.

**Pull requests vinculados** responde "alguém já está corrigindo isso?": os PRs
que vão fechar a issue, ou que a fecharam — uma palavra-chave no estilo
`Closes #N` ou um vínculo manual na caixa *Development* do GitHub — primeiro os
abertos, depois os mesclados, depois os fechados. Um PR que só *menciona* a issue
fica de fora de propósito, assim como tudo além dos primeiros 50. Um deste
repositório abre numa aba de PR; um de outro repositório abre no navegador. Um
token que não consegue ler os pull requests do repositório (um token
fine-grained sem *Pull requests: read*) recebe um discreto "não foi possível
carregar" em vez de um "nenhum" errado.

Num servidor [Forgejo](#forgejo), as mesmas listas e páginas funcionam, com o
token Forgejo do perfil. Duas coisas são só do GitHub: os campos do Projects v2
ficam vazios, e a seção de pull requests vinculados não aparece. Releases
listam as mais recentes, não o histórico inteiro.

## Aguardando a sua revisão

Na lista de pull requests da sidebar, um 👁 marca os PRs em que **você** é
revisor e ainda não respondeu — no GitHub, no GitLab e no Forgejo. Quem é
"você" é perguntado ao host com a credencial do perfil e lembrado por dez
minutos. Um token que não consegue ler o próprio usuário (sem `read:user` no
Forgejo, por exemplo) não marca nada.


![Pull requests aguardando a sua revisão, marcados com um olho](../../screenshots/pr-awaiting-review.webp)

Com **Configurações → Geral → Notificações do sistema** ligado, um pull request do GitLab,
Forgejo, Azure DevOps ou Bitbucket que *passa* a esperar por você dispara uma; clicar nela abre a
página do PR. A primeira olhada num repositório só registra o que já está
esperando, então abrir o app não repete o acúmulo. Os pedidos de review do GitHub
ficam com a caixa de notificações dele, mais abaixo, que já avisa.

## Notificações — todas as integrações

Uma página para tudo que pede a sua atenção, venha de qual host vier, para você
não precisar abrir cada integração para descobrir. Acima da lista, uma linha de
selos — um por integração à qual o perfil está conectado, mais qualquer uma que
tenha algo para mostrar — conta o que cada uma tem; clicar num selo filtra a lista
por ela, e **Todas as origens** traz o resto de volta.

A lista vem em três grupos, com o que precisa de você primeiro: **Esperam sua
revisão**, **Seus pull requests** — o que mudou nos que você abriu — e
**Outras**, que podem esperar. Um grupo vazio não aparece.

As [revisões com IA](ai-reviews.md) que terminaram e você ainda não abriu vêm antes,
num grupo só delas. Elas não são de nenhum host, então filtrar por um as esconde.

| Integração | O que aparece na página |
|------------|-------------------------|
| GitHub | A caixa de entrada inteira — pedidos de revisão, menções, atividade de CI — em todos os repositórios, marcada como lida no GitHub |
| Forgejo | A caixa de entrada do servidor do perfil ativo, marcada como lida naquele servidor |
| GitLab, Azure DevOps, Bitbucket | Pull requests aguardando a sua revisão, e novidades dos que você abriu — aprovado, mudanças pedidas, mesclado, fechado — nos repositórios das suas abas |

Abrir uma linha a marca como lida, e **Marcar todas como lidas** e o **Marcar como
lida** da própria linha também. **Remover da lista**, para as novidades dos seus pull
requests, fica no menu **…** da linha; os filtros **Não lidas** e **Todas** valem para todos os hosts. O GitHub e o
Forgejo guardam essa marca. O GitLab, o Azure DevOps e o Bitbucket não têm onde
guardá-la, então o app guarda, neste computador (as novidades, até o app fechar): abrir o pull request por qualquer
lugar do app também conta. Um pedido de revisão já visto volta a ficar não lido
quando chegam commits novos, ou quando pedem de novo depois da sua resposta. Visto
não é respondido: ele continua em **Todas**, e com o 👁 na barra lateral, até você
revisar. O sino da barra de título fica sempre visível, e o selo dele soma as não lidas da caixa de entrada com os
pedidos de revisão e as novidades ainda não vistos dos outros hosts. Um clique nele mostra as notificações; outro fecha e volta
para o que você estava vendo. As caixas de entrada do GitHub e do
Forgejo são lidas quando o app abre, a cada cinco minutos (ou no intervalo do fetch
automático, quando ele é maior) e quando você volta para a janela, no máximo uma
vez a cada 30 segundos. Notificações de desktop opcionais
disparam quando uma revisão é pedida ou o CI termina.

**Novidades dos seus pull requests.** A cada leitura da lista de um repositório,
os seus pull requests abertos são comparados com a leitura anterior: um revisor
que acabou de aprovar ou pedir mudanças é novidade, e também um seu que saiu da
lista de abertos — o host é consultado uma vez para saber se foi mesclado ou
fechado. No GitLab, Azure DevOps e Bitbucket a novidade aparece nesta página (**Remover
da lista** tira a linha depois de vista); com as notificações de desktop ligadas,
cada uma também dispara uma notificação de desktop — no GitHub e no Forgejo
também, para os repositórios que você abriu, já que as caixas de entrada deles não
avisam disso.

**Abrir uma.** Clicar na linha de um pull request — ou na notificação de desktop
dele — abre [dentro do app](pull-requests.md); o menu **…** da linha copia o link ou
abre no host. A caixa de entrada cobre repositórios que você pode não ter aqui: o
app procura um clone com um remote daquele repositório (o `upstream` de um fork
vale) entre os abertos, as abas de todos os workspaces e os recentes, e quando não
há nenhum abre o navegador, dizendo o motivo. Issues, releases e o resto abrem no
navegador.

Os limites: GitLab, Azure DevOps e Bitbucket não expõem uma caixa de entrada que o
app leia, então as linhas deles vêm das listas de pull requests. Os repositórios
nas abas são lidos mesmo que você não os tenha aberto — os não abertos a cada
cinco minutos no máximo, uma requisição cada —, mas um repositório fora das abas
não é acompanhado. No bitbucket.org, cuja lista não informa os commits, qualquer
atividade posterior deixa um pedido já visto como não lido de novo. As novidades só são percebidas com o app aberto, a partir da
segunda leitura: a primeira leitura de cada repositório só registra como as
coisas estão, então abrir o app não repete aprovações antigas, e o que aconteceu
com ele fechado aparece como o estado que ficou (um PR mesclado simplesmente sai
da lista). O Forgejo não diz *por que* você
foi notificado, então as linhas dele não têm motivo, e nunca disparam notificação
de desktop — isso é decidido pelo motivo.

**Atualizar** consulta de novo todos os hosts: as caixas de entrada, os
repositórios abertos e os das suas abas que ainda não foram abertos. O botão gira
até o último responder; depois de 30 segundos ele é liberado, e as respostas
atrasadas ainda aparecem. Quando um host falha, a página mantém as linhas que
tinha e diz qual foi e por quê:

![Um host que não respondeu, indicado acima das notificações](../../screenshots/notifications-host-failed.webp)

- **Não foi possível ler** — a rede, o token ou o próprio host, com os
  repositórios em que isso aconteceu. As linhas deles são as da última leitura que
  deu certo.
- **Não informou quem é você** — a lista chegou, mas não deu para ligar o token à
  sua conta, então novos pedidos de revisão não podem ser reconhecidos. No Azure
  DevOps isso é consultado por organização. Um host que recusou é consultado de
  novo depois de um minuto, então um acesso recém-liberado aparece no próximo
  Atualizar.

## Tokens

Tokens por perfil para várias contas ou organizações, guardados no keychain do seu
sistema. O GitHuttBr também pode pegar emprestado o que o seu **credential helper do
git** já guarda, então uma organização em que você já se autenticou muitas vezes
não precisa de configuração nenhuma. Veja [Segurança e segredos](security.md).

Cada perfil **vincula a sua própria conta**. Em Configurações → Contas conectadas,
**Vincular ao perfil** procura um login que já esteja na máquina — o credential
helper do git, depois a conta ativa do **GitHub CLI**, depois a janela de login
do próprio helper — e liga essa conta ao perfil. Nada é compartilhado
implicitamente: um perfil novo começa desconectado, e uma conta que outro perfil
já vinculou é recusada. Para vincular uma segunda conta do GitHub, adicione-a ao
gh (`gh auth login`), deixe-a ativa (`gh auth switch`) e entre pelo outro perfil
— ou cole o token dessa conta. O git nunca pede usuário e senha num terminal.

A página mostra se a conexão é o token do perfil, o vínculo com o helper do git
ou o vínculo com o GitHub CLI, e **Desconectar** desfaz isso só para este perfil:
um token é apagado (continua válido no serviço até você revogá-lo lá), um vínculo
é removido (o login continua no gh ou no helper).

### Verificando um token

Todo token que você digita — na aba de um serviço ou na linha de um servidor
(GitHub Enterprise Server, GitLab self-managed, Bitbucket Data Center) — é
verificado perguntando ao serviço a quem ele pertence. A resposta é uma de três,
e cada uma quer dizer uma coisa diferente:

| O que aparece | O que aconteceu | O que fazer |
|---------------|-----------------|-------------|
| A conta, com a foto | O serviço aceitou o token | Nada |
| **Vermelho** — *… recusou este token* | O serviço respondeu e recusou (401 ou 403): o token está errado, expirou ou não tem um escopo de que precisa | Crie um token novo e cole por cima do antigo |
| **Âmbar** — *Não foi possível acessar … para verificar este token* | Sem veredito: sem rede, falha de DNS, TLS ou proxy, tempo esgotado, o servidor respondeu 5xx ou o serviço limitou a taxa de requisições | **Tentar de novo** quando a rede ou o servidor voltar |

![O aviso âmbar quando não foi possível acessar o servidor para verificar um token](../../screenshots/token-check-unreachable.webp)

**Um token recusado continua salvo.** A verificação nunca apaga o que você
digitou: um token pode ser recusado por um motivo passageiro (uma sessão de SSO
a reautorizar, um escopo acrescentado no serviço um minuto depois), e apagá-lo
perderia o token de vez. Até você substituí-lo, tudo o que o usa — fetch, push,
a lista de pull requests — falha do mesmo jeito. O aviso âmbar não diz nada
sobre o token; ele pode muito bem estar correto.

Os limites: a verificação lê só a conta (e, quando o serviço oferece, as
organizações dela). Um token que entra mas não tem o escopo de que uma ação
posterior precisa — criar um pull request, ler o CI — só é descoberto por essa
ação. O GitHub também responde a um limite de taxa com 403; o app distingue isso
de uma recusa pelos cabeçalhos de limite do GitHub, então um limite sem eles
apareceria como recusa.

A API do serviço — pull requests, issues, CI — e o fetch, pull e push do próprio
git por https usam o token ou a conta vinculada do perfil: o perfil a que o
repositório está [vinculado](profiles.md#per-repository-binding), senão o ativo.
As ações de hosting de um repositório sempre rodam como o perfil vinculado a ele,
seja qual for o perfil ativo. A credencial chega ao git só para aquele comando, restrita ao host do remote, e nunca é gravada no
`.git/config`. Um perfil sem nenhum dos dois deixa o git com o credential helper
dele. Azure DevOps, GitLab e Bitbucket se vinculam pelo credential helper do git
— o Git Credential Manager guarda várias contas por serviço — ou usam um token
por perfil. Um vínculo nomeia uma conta por serviço, então organizações que
exigem contas diferentes pedem um perfil para cada uma.

**Veja também:** [Branches empilhadas](stacks.md) · [Recursos de IA](ai.md)
