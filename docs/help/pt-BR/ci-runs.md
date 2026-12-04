---
title: Execuções de CI
category: Sincronização e vários repositórios
order: 59
summary: Acompanhe GitHub Actions, pipelines do GitLab, Azure Pipelines e Forgejo Actions pelo app — as execuções à esquerda, os jobs da execução escolhida e o log passo a passo à direita, com reexecutar, cancelar e disparar workflow.
keywords: execuções de ci ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs passos steps logs log do ci log do job log de build trace console buscar erros avisos acompanhar ao vivo live tail log bruto raw baixar código de saída exit code reexecutar re-run cancelar dispatch disparar workflow_dispatch selo badge status grafo
source: 3c01629649addf53974a1c3b3f09bb397ee9323d
---

# Execuções de CI

Você deu push e agora espera: troca para o navegador, acha o repositório, abre
Actions, acha a sua execução, abre o job que ficou vermelho, rola até o fim de
um log com dezenas de milhares de linhas. **Execuções de CI** traz esse ciclo
para perto do código, numa página só: as execuções do remoto à esquerda, das
mais novas para as mais antigas; à direita a execução escolhida, os jobs dela e
o log do que falhou — aberto no passo que falhou, com o teste que ele aponta a
um clique do seu editor. Os botões para rodar de novo ou parar ficam no
cabeçalho da execução.

Ela conversa com a API do próprio serviço, com o token que você já deu ao
GitHuttBr. Nada roda na sua máquina — para isso, veja [CI local](local-ci.md).

![A página Execuções de CI: a barra de filtros, os cartões de workflow no topo, as execuções à esquerda com a que falhou selecionada, os jobs dela em faixa e o log do job que falhou com o cartão do passo que falhou aberto no erro](../../screenshots/ci-runs.webp)

## Como abrir

**Ferramentas → Execuções de CI…**, ou *Execuções de CI* na paleta de comandos
(⌘K). A página fica na aba do repositório, como a wiki e os insights, e lê o
remoto chamado `origin` — ou o primeiro remoto, quando não há `origin`. Com
mais de um remoto, um botão ao lado da busca troca para outro (o `upstream` de
um fork, por exemplo).

Ela abre na execução mais nova que falhou, no job que falhou, com o passo que
falhou aberto no primeiro erro — saber qual teste quebrou é o motivo de você
estar ali. Sem falha, abre na execução mais nova.

## A barra e a lista

| Parte | O que é |
|---|---|
| **Filtro** | Restringe as execuções pelo título do commit, SHA, workflow, branch, autor ou evento; `#147` acha a execução 147. **×** ou Esc limpa |
| **Todas · Executando · Sucesso · Falhou · Cancelada** | Só as execuções nesse estado |
| **Branch** | As execuções de uma branch. Esse filtro pergunta ao serviço, então acha execuções mais antigas dessa branch do que as 100 últimas do remoto |
| **Workflow · Evento** | Só as execuções de um workflow, ou só as que um push, um pull request, um agendamento ou um início manual dispararam |
| **Disparar workflow** | Inicia um workflow numa branch ou tag — veja abaixo |
| **Workflows** | Uma faixa na largura toda da página, acima das execuções e dos checks: um cartão por workflow: a taxa de aprovação nas 10 últimas execuções terminadas (verde a partir de 90 %, âmbar a partir de 70 %, vermelho abaixo), essas execuções como quadradinhos coloridos — a mais nova à direita —, o tempo médio e o job mais lento ou como foi a última execução. Clique num cartão para ligar o filtro de Workflow, de novo para limpar. Quando os cartões não cabem, arraste a faixa, gire a roda do mouse ou pare o ponteiro perto de uma borda para trazer os escondidos. A seção se recolhe pelo cabeçalho |
| **Limpar filtros** | Acima da lista enquanto algum filtro está ligado |
| **Um cartão de execução** | O estado, o workflow e o número da execução, quanto tempo levou (uma em andamento conta para cima); o título do commit; a branch, o SHA curto — clique para copiar o inteiro — e um ponto por job, colorido pelo resultado (um job rodando pulsa na cor de destaque, um na fila fica cinza); quem iniciou, o que iniciou (com o número do pull request, quando há) e há quanto tempo |

↑ e ↓ percorrem a lista. Um cartão desenha os pontos dos jobs quando a página
já leu os jobs dele: os cartões na tela são lidos conforme aparecem, uma
execução terminada uma vez só.

## A execução selecionada

| Parte | O que é |
|---|---|
| **Cabeçalho** | O workflow, o número e o estado; o título do commit; a branch, o commit — 12 caracteres, clique para copiar — quem iniciou, o que iniciou, o pull request (clique para abrir a página dele), quanto tempo levou e quando. Enquanto roda: *Rodando · passo 3 de 5* e uma barra de progresso — o passo é o do job que roda; num serviço sem passos (GitLab, Forgejo) conta jobs |
| **Cancelar execução** | Enquanto está na fila ou rodando. Pergunta antes: os jobs em andamento são interrompidos e o trabalho deles se perde |
| **Reexecutar jobs com falha** | Quando falhou ou foi cancelada: só os jobs que não passaram rodam de novo |
| **Reexecutar tudo** | Quando terminou, nos serviços que permitem: todos os jobs rodam de novo |
| **Ver commit** | O commit no grafo do repositório, selecionado. Um commit que este clone ainda não buscou avisa em vez de abrir |
| **Jobs do pipeline** | Os jobs da execução em ordem, numa faixa — estado, nome, estágio onde o serviço tem estágios (GitLab, Azure), tempo. Clique num para ler o log dele. Enquanto algo roda, **Ir para o que está rodando**, ao lado do título, seleciona o job em execução, abre o passo que está rodando e acompanha o log. A máquina que rodou o job selecionado fica à direita, quando o serviço informa |

Uma execução selecionada abre no job que mais diz: o primeiro que falhou,
senão o que está rodando, senão o último.

## O log

O log do job selecionado fica embaixo da faixa, dividido nos **passos** do job
— um cabeçalho por passo com o estado, o tempo e, no passo que falhou, o código
de saída que ele informou (*Código de saída 1*). Clique num cabeçalho para
abrir ou fechar o passo. O passo que falhou, um que está rodando e o último
abrem sozinhos. Num serviço sem passos (GitLab), os cabeçalhos são as seções
que o próprio log marca, se houver.

Cada passo é um cartão próprio, o que falhou com borda vermelha. As linhas dele
são numeradas a partir de 1 — como a própria página do serviço numera — ao lado
do horário que o runner registrou em cada uma, com milissegundos. Linhas de erro
ficam com fundo vermelho e borda vermelha, avisos em âmbar, os comandos que um
passo rodou em negrito. **Log bruto** mostra o log inteiro corrido, sem os
passos, numerado a partir da primeira linha.

| Na barra do log | Faz |
|---|---|
| **Buscar no log** | Todas as ocorrências, sem diferenciar maiúsculas, com *N de M*; ↑ ↓, Enter e Shift+Enter percorrem. Uma ocorrência num passo fechado abre o passo, e cada cabeçalho conta as ocorrências dentro dele |
| **Primeiro erro · linha N** | A primeira linha de erro do passo que falhou — ou do log inteiro, quando nenhum passo falhou. Sem erro no log, fica só o ícone, apagado |
| **Só linhas de erro e aviso** | Esconde as outras linhas — dentro de cada passo aberto, ou no log inteiro quando ele está bruto — mantendo os números e os cabeçalhos dos passos |
| **Quebrar linhas** | Linhas longas quebram em vez de rolar para o lado |
| **Copiar** | O passo que você está lendo, como texto sem cores — ou o log inteiro, quando ele está bruto ou não tem passos |
| **Baixar log** | O log como o serviço mandou, com horários e códigos de cor, como `<job>.log` |
| **Acompanhar ao vivo** | Enquanto o job roda: mantém a linha mais nova à vista |
| **Log bruto** | O log inteiro, sem passos |

Numa janela estreita a barra mantém todas as ferramentas: *Primeiro erro* vira
só o ícone, depois *Acompanhar ao vivo* e *Log bruto* também — as dicas ainda
dizem o nome. A página do job no site do serviço fica a um clique no cabeçalho
da execução.

Quando o log de um job que falhou aponta testes que falharam (Vitest, Jest,
pytest), eles aparecem acima dos passos: o teste, a primeira linha do erro e
**caminho:linha** — clique nele, ou em *Abrir no editor*, para cair naquela
linha. A mesma leitura da [aba Checks](hosting.md#the-checks-tab) de um pull
request.

Erros e avisos são lidos do texto: o `##[error]` e o `##[warning]` do próprio
runner, falhas de teste, linhas `Error:` e `AlgumaCoisaError:`, erros de
compilador (`error TS…`), `npm ERR!`, `fatal:`; e `warning:`, `WARN`, `⚠` e
avisos de depreciação como avisos.

### Teclas

Funcionam enquanto o log tem o foco — em nenhum outro lugar.

| Tecla | Faz |
|---|---|
| **Ctrl+F** (⌘F) | Buscar no log |
| **F3** / **Shift+F3** | Próxima / anterior ocorrência |
| **E** | Próxima linha de erro, a partir de onde você está; volta ao topo no fim |

### Um job que ainda está rodando

![Uma execução em andamento selecionada: os jobs andando na faixa e o log do job que roda com Acompanhar ao vivo ligado](../../screenshots/ci-runs-live.webp)

O log pede as linhas novas a cada cinco segundos enquanto a janela está
visível, e os passos andam junto. **Acompanhar ao vivo** mantém a linha mais
nova à vista e o passo que roda aberto. Role para cima para ler e ele para: um
botão **N linhas novas · ir para o fim** conta o que chegou nesse meio-tempo e
leva você de volta. Chegar ao fim por conta própria liga de novo.

No Azure DevOps só as linhas novas são pedidas. GitHub, GitLab e Forgejo só
entregam o log inteiro, então ele é baixado de novo — mas só as linhas novas
são lidas e só as visíveis são desenhadas.

### Por que continua rápido

Só as linhas na tela são desenhadas, e as cores de cada linha são calculadas
quando ela é desenhada — nunca para o log inteiro. O cabeçalho de um passo é
uma linha como qualquer outra, então fechar um passo de 40.000 linhas custa uma
linha e abrir custa uma tela. Um log de 50.000 linhas abre, rola, busca e fecha
como um curto. Nada no log anda num relógio: só as durações do que ainda roda
contam a cada segundo.

## Com que frequência ela pergunta

Enquanto algo na página está na fila ou rodando, a lista pergunta de novo ao
serviço a cada 15 segundos, e com ela os jobs da execução selecionada e das
execuções em andamento que estão na tela. Quando dois minutos de respostas não
trazem nada novo — uma execução esperando aprovação de deploy, por exemplo —
ela desacelera para uma vez por minuto, e volta a acelerar assim que algo se
mexe. Uma lista em que tudo terminou não pergunta nada até você clicar em
atualizar, e nada é perguntado com a janela escondida.

Uma execução que o serviço manda sem título — todo pipeline do GitLab, um build
agendado do Azure — leva o assunto do commit quando o commit está no grafo,
lido do seu repositório local sem custo; senão, o nome do workflow.

## Disparar workflow

Escolha o workflow e uma branch ou tag — a lista traz as branches locais e
remotas do repositório e as tags — e clique em **Rodar workflow**; ele começa
como se aquela ref tivesse recebido push, e aparece na lista em alguns
segundos. Só é pedido o que a API de todo serviço aceita — o workflow e a ref.

O que cada serviço permite:

| Serviço | Lista e jobs | Passos | Log | Reexecutar tudo | Reexecutar jobs com falha | Cancelar | Disparar |
|---|---|---|---|---|---|---|---|
| **GitHub** (e Enterprise Server) | ✓ | ✓ | ✓ quando o job termina | ✓ | ✓ | ✓ | ✓ — o workflow precisa do gatilho `workflow_dispatch` |
| **GitLab** (e self-managed) | ✓ — pipelines, jobs por estágio | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — roda o `.gitlab-ci.yml` na ref |
| **Azure DevOps** | ✓ — builds, jobs por estágio | ✓ (tarefas) | ✓ enquanto roda | — | ✓ | ✓ | ✓ — qualquer definição de build do repositório |
| **Forgejo / Gitea** | ✓ em servidores com a API de execuções do Actions | ✓ | ✓ quando o job termina, se o servidor o entrega a um token | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Selos no grafo

A mesma CI aparece como um pequeno selo ao lado de cada commit no grafo: verde,
vermelho ou um relógio enquanto roda. Passe o mouse para ver os jobs; clique
para abrir a página do serviço. Os selos vêm de:

| Serviço | Fonte |
|---|---|
| GitHub | Os check runs do commit — qualquer CI que reporte ao GitHub, não só Actions |
| GitLab | Os statuses do commit, que incluem todos os jobs do pipeline. Um job manual (um deploy, por exemplo) não deixa o selo preso no relógio |
| Azure DevOps | Os 100 builds mais recentes do repositório, casados pelo commit |
| Forgejo / Gitea | O status combinado do commit — Forgejo Actions e qualquer CI externa |
| Bitbucket Data Center | Os build statuses do commit |

Toda resposta é lembrada — inclusive "não há CI aqui" — e um commit só é
perguntado de novo quando a resposta pode ter mudado: a cada 45 segundos
enquanto roda, a cada 10 minutos depois que terminou, e cada vez mais
espaçado para um commit que nunca teve CI. Isso mantém um grafo movimentado
dentro da cota por hora do serviço.

## Limites

- **Três escolhas de propósito.** Os testes que falharam aparecem acima dos
  passos, porque o arquivo e a linha a um clique do editor são o motivo de abrir
  uma execução que falhou. *Primeiro erro*, só erros, quebrar linhas, copiar e
  *Baixar log* ficam na barra do log, ao lado da busca. *Disparar workflow* pede o workflow, a ref e — num
  workflow do GitHub — as entradas que o `workflow_dispatch` dele declara, lidas
  do arquivo do workflow naquela ref no seu clone: uma caixa de seleção, uma
  lista ou um campo de texto cada, com as obrigatórias marcadas.
- **Os cartões de workflow só conhecem as execuções que a página listou** — as
  100 últimas, do filtro de branch em vigor — e apontam o job mais lento depois
  que a página leu os jobs de alguma execução terminada.
- **A lista guarda as 100 últimas execuções** (servidores Forgejo costumam limitar a 50). Os filtros de estado, workflow e
  evento restringem essas; só o filtro de branch pede mais ao serviço.
- **GitHub e Forgejo só entregam o log de um job quando ele termina.** Enquanto
  um job desses roda, os passos andam nos cabeçalhos do log e a página avisa que
  o log ainda não está disponível; ele carrega assim que o serviço o entrega.
- **Até 64 MB de log.** Um job que imprimiu mais mostra os últimos 64 MB e
  avisa acima do log — o fim é onde fica a falha.
- **Os passos são casados com o log pelas marcas do runner.** O GitHub imprime
  o comando de cada passo, não o nome, então os passos pegam essas aberturas em
  ordem; um workflow incomum (uma action composta com grupos próprios) pode
  deslocá-los. O Azure imprime o nome da tarefa e casa exato. O GitLab não
  informa passos.
- **O código de saída é lido das linhas de erro do passo** ("exit code 1",
  "exited with code '1'"). Um passo que falhou sem imprimir um mostra *Falhou*.
- **O teste que falhou é lido do texto do log.** Vitest, Jest e pytest são
  reconhecidos; outro runner, um erro de build ou um log cortado mostram só o
  log. Um caminho que o runner escreveu fora do checkout não abre.
- **As cores são calculadas por linha.** Uma cor que uma ferramenta abriu numa
  linha e fechou em outra só aparece na primeira; quase todo runner reinicia a
  cor a cada linha, então isso raramente aparece.
- **A quebra de linha supõe texto de largura fixa.** Uma linha cheia de
  caracteres largos (emoji, CJK) pode quebrar um pouco antes da borda. Sem
  quebra, linhas longas rolam para o lado e os cabeçalhos dos passos ficam no
  lugar.
- **O número do PR depende do que o serviço informa.** O GitHub só aponta o
  pull request em execuções do mesmo repositório, não de um fork; o GitLab
  informa em pipelines de merge request e o Azure em builds de PR. Execuções do
  Forgejo não trazem o link.
- **O nome do runner vem do serviço** — o runner do GitHub, a descrição do
  runner do GitLab, o agente do Azure. Servidores Forgejo que não o informam
  não mostram nenhum.
- **O token precisa de acesso à CI.** Um token fine-grained do GitHub precisa
  de *Actions: read* para listar e *Actions: write* para reexecutar, cancelar
  ou disparar; um clássico precisa de `repo`. Um token do GitLab precisa de
  `read_api` para listar e `api` para os botões. Um token do Azure precisa de
  *Build: read* (e *Build: read & execute* para os botões); sem ele, a página e
  os selos ficam vazios em vez de dar erro.
- **Os selos do Azure só alcançam 100 builds.** Um commit mais antigo fica sem
  selo, embora a página Execuções de CI ainda liste o build.
- **O reexecutar do Azure é "tentar de novo o que falhou".** Funciona em
  pipelines YAML com estágios; um pipeline clássico pode recusar, e a página
  mostra a resposta do serviço.
- **As entradas só são pedidas no GitHub**, e só como o arquivo do workflow no
  seu clone as declara — faça fetch antes se a cópia do remoto mudou. Um
  pipeline do GitLab com entradas obrigatórias sem valor padrão é recusado pelo
  serviço, com a mensagem dele.
- **O Forgejo é só leitura, e só em servidores recentes.** Servidores Forgejo e
  Gitea mais antigos não têm API para listar execuções; a página diz que o
  serviço não é suportado, e os selos do grafo continuam funcionando pelos
  statuses de commit. Um repositório que o token não enxerga aparece como erro
  de acesso, não como "não suportado".
- **O Bitbucket não tem página de execuções.** No Data Center, a CI é um
  sistema externo (Jenkins, Bamboo…) que só reporta um status — esse status é
  o selo do grafo. O Pipelines do bitbucket.org não é suportado.
- **Um remoto por vez.** A página lê o remoto escolhido na barra dela; execuções
  de dois remotos nunca aparecem juntas.

**Veja também:** [CI local](local-ci.md) · [Hosting e pull requests](hosting.md)
