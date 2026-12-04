---
title: LFS, sparse-checkout e patches
category: Sincronização e vários repositórios
order: 55
summary: Arquivos grandes, checkouts parciais, e mover mudanças como arquivos.
keywords: lfs large file storage sparse checkout cone clone parcial partial clone patch am apply lock trava travas migrate migrar histórico ponteiro pointer baixar download tamanho prune
---

# LFS, sparse-checkout e patches

## Git LFS

![O gerenciador de LFS: os arquivos em árvore com tamanhos, uma pasta marcada](../../screenshots/lfs.webp)

Um repositório de arte, vídeo ou assets de jogo pode guardar gigabytes no LFS,
e a maioria das pessoas precisa de uma parte disso. O gerenciador de LFS
(Ferramentas → Arquivos e patches → Git LFS) mostra o que o repositório guarda
ali e deixa você baixar só aquilo em que trabalha. Um resumo no topo diz quanto
está no LFS, quanto está aqui, quanto ainda é só ponteiro e as travas, depois
que você as verifica.

| Aba | Para que serve |
|-----|----------------|
| **Arquivos** | Os arquivos LFS em lista ou árvore, cada um com o tamanho e se o conteúdo está aqui ou só o ponteiro. Marque arquivos, ou uma pasta para tudo dentro dela, e **Baixar selecionados** traz só esses (`git lfs pull --include`). Escolher um arquivo mostra o padrão que o rastreia e a trava dele. |
| **Padrões** | Os padrões rastreados, com quantos arquivos e bytes cada um cobre. Embaixo, os binários grandes da branch que ainda estão fora do LFS, um padrão por tipo de arquivo: rastreie daqui pra frente, ou tire também do histórico da branch. |
| **Travas** | As travas que o servidor guarda — todas, as suas ou as de outras pessoas. Trava com mais de duas semanas fica em destaque: quase sempre alguém esqueceu. **Pedir para soltar** copia uma mensagem para colar no chat do time; quebrar a trava de outra pessoa pede confirmação. |
| **Armazenamento** | Quanto disco o armazenamento LFS local ocupa, o que uma limpeza liberaria (mostrado antes de rodar), o que o próximo push ainda precisa enviar — com a opção de enviar só esses objetos — e as preferências de download: caminhos que nunca são baixados e checkout que deixa só os ponteiros. |

### Arquivos travados no compositor de commit

Quando você altera um arquivo LFS que outra pessoa travou, o compositor avisa: o
commit funciona, mas o push vai ser recusado até a trava sair. **Tirar do
commit** tira o arquivo do stage. O servidor é consultado quando o conjunto de
arquivos LFS alterados muda, não a cada atualização.

### Tirar do histórico para o LFS

Rastrear um padrão só muda os commits novos; as versões antigas continuam em
todo clone. **Tirar também do histórico…** roda `git lfs migrate import` na
branch atual, depois de uma prévia dos bytes e dos commits que ele reescreve.
Esses commits ganham hashes novos, então uma branch que já está no remoto
precisa de push forçado e de um clone novo para todo mundo — a confirmação
avisa. O Desfazer volta a branch.

Limites:

- **Remoto:** as travas ficam no servidor, então dependem de um servidor com a
  API de travas do LFS, e saber quais são suas depende de ele responder ao
  `--verify`.
- **Arquivos grandes:** as sugestões olham os arquivos do commit atual com mais
  de 512 KB; tipos de texto (JSON, CSV, SVG…) nunca são sugeridos.
- **Histórico:** a migração reescreve só a branch atual e recusa mudanças não
  commitadas.
- **Downloads:** um caminho com vírgula não pode ser baixado sozinho.
- **git-lfs antigo:** abaixo da 3.3 não há tamanhos de arquivo.

## Sparse-checkout

![Sparse-checkout em modo cone](../../screenshots/sparse-checkout.webp)

Modo cone: marque as pastas de primeiro nível em que você de fato trabalha, e o
resto sai da sua árvore de trabalho continuando no histórico. Útil num monorepo em
que você só cuida de dois pacotes.

Um **clone parcial** (`--filter=blob:none`) é oferecido na clonagem, para você não
baixar blobs que nunca vai abrir.

## Patches

- **Exporte** um commit (ou uma seleção múltipla) como um `.patch`.
- **Aplique** um na árvore de trabalho (`git apply`) ou como commit (`git am`).

Os dois pelo menu Ferramentas.

**Veja também:** [Worktrees e submódulos](worktrees.md)
