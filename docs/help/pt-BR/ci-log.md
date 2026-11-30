---
title: Log do CI
category: Sincronização e vários repositórios
order: 59.5
summary: O log inteiro de um job de CI numa página própria — os passos ao lado, busca, o primeiro erro a um clique, só erros e avisos, e um job em andamento acompanhado enquanto imprime.
keywords: log do ci log do job log de build log do actions log do pipeline trace saída do console buscar erros avisos seguir o fim baixar passos primeiro erro github gitlab azure forgejo ci log
source: 8f95397c0201541430945b58647d031fba3ba779
---

# Log do CI

O log de um job que falhou é onde está a resposta, e muitas vezes tem dezenas
de milhares de linhas — a falha em algum ponto perto do fim, debaixo do barulho
da instalação de dependências. A página **Log do CI** lê o log inteiro e leva
você à parte que importa: os passos do job ao lado, o que falhou marcado, um
salto para o primeiro erro, uma busca que conta, e uma opção que esconde tudo
que não for erro ou aviso.

![A página Log do CI: os passos do job à esquerda com o que falhou marcado, a barra com a busca, o primeiro erro e a opção de só erros, e o log rolado até a falha](../../screenshots/ci-log.webp)

## Como abrir

Em [Execuções de CI](ci-runs.md): abra uma execução e clique em **Ver o log**
num job, ou em **ver este passo no log** ao lado de um dos passos, para cair
naquele passo. O log abre numa página própria, na aba do repositório, ao lado
da página de execuções — a lista continua leve enquanto você lê, e cada job
aberto tem a sua página.

Ele abre onde você provavelmente quer estar: no passo que você pediu; senão, no
primeiro erro do passo que falhou; senão — num job ainda rodando — no fim.

## O que a página mostra

| Parte | O que é |
|---|---|
| **Cabeçalho** | O job, o estado e o tempo, e a execução a que ele pertence: título, workflow e número, branch, commit (clique para copiar) e pull request (clique para abrir). **Rodar de novo o que falhou**, **Cancelar execução** enquanto roda, **Baixar log** e **Abrir no navegador** |
| **Passos** | Os passos do job com estado e tempo. Clique num deles para ir até onde ele começa no log; o que falhou fica marcado em vermelho. Um passo pulado não escreveu nada e não pode ser clicado. Num serviço sem passos (GitLab), a coluna lista as seções que o próprio log marca, se houver |
| **Busca** | Todas as ocorrências, sem diferenciar maiúsculas, com *N de M*; ↑ ↓, Enter e Shift+Enter passam por elas |
| **Primeiro erro · linha N** | A primeira linha de erro do passo que falhou — ou do log inteiro, quando nenhum passo falhou |
| **Só linhas de erro e aviso** | Esconde todas as outras linhas, mantendo os números, para ler as falhas em sequência |
| **Quebrar linhas** | Linhas longas quebram em vez de rolar para o lado |
| **Copiar o passo** | O texto do passo que você está lendo — sem cores — na área de transferência. Sem passos, copia o log inteiro |
| **Rodapé** | Quantas linhas e qual o tamanho, e os atalhos |

Erros e avisos são lidos do texto: os próprios `##[error]` e `##[warning]` do
runner, falhas de teste (vitest, jest, pytest), linhas `Error:` e
`AlgumaCoisaError:`, erros de compilador (`error TS…`), `npm ERR!`, `fatal:`;
e `warning:`, `WARN`, `⚠` e avisos de descontinuação para os avisos.

### Atalhos

Valem enquanto a página do log está com o foco — em nenhum outro lugar.

| Tecla | Faz |
|---|---|
| **Ctrl+F** (⌘F) | Buscar no log |
| **F3** / **Shift+F3** | Próxima / anterior ocorrência |
| **E** | Próxima linha de erro, a partir de onde você está; volta ao topo no fim |

## Um job que ainda está rodando

A página pede as linhas novas a cada cinco segundos enquanto a janela está
visível. **Seguir o fim** mantém a linha mais nova na tela. Suba para ler e a
tela para de pular: um botão **N linhas novas · ir para o fim** conta o que
chegou nesse meio-tempo e leva você de volta. Chegar ao fim por conta própria
liga o seguir de novo.

![O log de um job rodando: o passo em andamento na coluna, Seguir o fim desligado depois de subir a tela, e o botão contando as linhas novas](../../screenshots/ci-log-running.webp)

No Azure DevOps, só as linhas novas são pedidas. GitHub, GitLab e Forgejo só
entregam o log inteiro, então ele é baixado de novo — mas só as linhas novas
são lidas e só as visíveis são desenhadas.

## Por que continua rápido

Só as linhas na tela são desenhadas, e as cores de cada linha são calculadas
quando ela é desenhada — nunca para o log inteiro. Um log de 50 mil linhas abre,
rola, busca e fecha como um curto. O log abria dentro da lista de execuções,
que se redesenhava a cada segundo enquanto uma execução andava; um log grande
ali podia travar o app.

## Limites

- **GitHub e Forgejo só entregam o log de um job depois que ele termina.**
  Enquanto um job desses roda, a página mostra os passos andando e avisa que o
  log ainda não está disponível; ela carrega o log assim que o serviço o
  entregar.
- **Até 64 MB de um log.** Um job que imprimiu mais mostra os últimos 64 MB e
  avisa no rodapé — o fim é onde a falha está.
- **As cores são calculadas por linha.** Uma cor que uma ferramenta abriu numa
  linha e fechou em outra só aparece na primeira; quase todo runner reinicia a
  cor a cada linha, então isso raramente aparece.
- **Os passos são casados com o log pelas marcas do runner.** O GitHub imprime
  o comando de cada passo, não o nome, então os passos pegam essas aberturas
  em ordem; um workflow incomum (uma action composta com grupos próprios) pode
  deslocá-los. O Azure imprime o nome da tarefa e casa exatamente. O GitLab
  não informa passos.
- **Quebrar linhas supõe texto de largura fixa.** Uma linha cheia de caracteres
  largos (emoji, CJK) pode quebrar um pouco antes da borda.
- **Baixar salva o log como o serviço mandou** — com os horários e os códigos
  de cor — como `<job>.log`.

**Veja também:** [Execuções de CI](ci-runs.md) · [Hosting e pull requests](hosting.md)
