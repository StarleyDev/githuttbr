---
title: Primeiros passos
category: Comece por aqui
order: 1
summary: Abra um repositório, leia o grafo, faça seu primeiro commit.
keywords: introdução primeiros passos começar abrir clonar clone abas tabs grafo graph commit
---

# Primeiros passos

O GitHuttBr abre uma pasta e mostra o histórico dela. Nada é escrito no seu
repositório até você pedir.

![Um repositório recém-aberto, ainda sem nenhum commit](../../screenshots/empty-repo.webp)

## Abrir um repositório

![Abrir repositório: abrir, clonar ou criar, e depois os repositórios escaneados e recentes](../../screenshots/open-repository.webp)

- **Arraste uma pasta** para a janela, ou use **Abrir repositório** — a tela de
  boas-vindas, o **+** no fim da barra de abas ou ⌘T levam à mesma tela; o **+**
  de um grupo mostra a página do grupo, o mesmo cartão com os repositórios dele.
- **Clicou no botão errado?** Clonar, Criar, Criar grupo e Repositórios
  escaneados, abertos a partir de Abrir repositório, têm uma seta **Voltar** ao lado do título que volta
  para ele.
- **Clone** um a partir de uma URL ou direto do seu host — veja
  [clonagem](cloning.md) para as opções que deixam um repositório gigante rápido
  de clonar.
- Pelo terminal, `githuttbr .` abre a pasta atual no app que já está rodando —
  veja [a linha de comando](cli.md).
- Uma pasta que ainda não é um repositório Git também abre, oferecendo
  inicializá-la.

## Os três painéis

| Painel | O que contém |
|---|---|
| Esquerdo | Branches, remotes, tags, stashes, worktrees — e a aba **Arquivos** para a árvore de trabalho |
| Central | O grafo de commits, e o que você selecionar nele |
| Direito | O compositor de commit, ou os detalhes do commit selecionado |

As seções abertas do painel esquerdo dividem a altura dele. Arraste a linha entre
duas delas para dar mais espaço a uma — as outras mantêm a parte delas, e a divisão
fica lembrada neste computador. Um clique duplo na linha volta a dividir as duas
por igual.

## Achando todo o resto

Dois caminhos, e eles levam aos mesmos lugares:

- **`⌘K`** (`Ctrl+K`) — a paleta de comandos. Digite o que você quer; ela também
  pula para branches, commits e arquivos.
- **Ferramentas** na barra de ferramentas — o mesmo conjunto, no escopo do
  repositório, em forma de menu, com a cauda longa dobrada em grupos para
  continuar legível.

![O menu Ferramentas: as ferramentas frequentes primeiro, o resto agrupado](../../screenshots/tools-menu.webp)

Quando a janela fica estreita, a barra de ações para de disputar espaço: os botões que não cabem mais recolhem-se em um menu **Mais** no final, na ordem da barra e com seus submenus. Alargue a janela e eles voltam. Com o espaçamento Confortável, Refazer, Pop e as configurações do repositório ficam sempre em **Mais**; a opção Compacta os mantém na barra.

Tudo o que se alcança por um se alcança pelo outro, então não existe nada que só
usuários avançados consigam encontrar.

## A barra de status

A linha no pé da janela. Num repositório ela começa com a pasta (clique para
*Abrir pasta*, *Abrir com…*, *Copiar caminho*), o zoom, os contadores do painel
inferior e a branch. Em toda tela — Mission Control, o launcher, uma página — ela
termina com a parte do próprio app:

| Item | O que faz |
|---|---|
| **☕ Um café?** | Abre o GitHub Sponsors, para apoiar o autor |
| **WebHuttBr** | A extensão de navegador do mesmo autor, para interceptar e alterar respostas HTTP |
| A foto e o crédito do autor | Abre o perfil do autor no GitHub |
| **Ajuda** · **Relatar problema** | Este manual, e uma nova issue no GitHub |
| A versão | O que há de novo — o changelog — e, ao lado, uma atualização esperando |

Numa janela estreita, ou com o zoom alto, o crédito se recolhe para a foto e o café
para a xícara; as dicas ao passar o mouse continuam dizendo o que são.

## Seu primeiro commit

1. Edite um arquivo. Ele aparece em **Não preparados**.
2. Prepare-o — o arquivo inteiro, um hunk, ou [linhas isoladas](staging.md).
3. Escreva uma mensagem e aperte **Commit**.

Todo o resto no GitHuttBr é opcional.

