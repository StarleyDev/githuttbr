---
title: Paleta de comandos e busca
category: Repositório e histórico
order: 11
summary: Pule para qualquer lugar, e dê grep na árvore ou no histórico.
keywords: paleta de comandos command palette busca search grep busca em código code search pickaxe encontrar fuzzy pular
---

# Paleta de comandos e busca

## A paleta — <kbd>⌘K</kbd>

Pule com busca aproximada para uma **branch** (faz checkout dela), um **commit**
(rola o grafo até ele), um **arquivo da árvore de trabalho**, ou uma **ação** —
fetch, pull, push, stash, terminal, reflog, configurações, e todo recurso deste
manual.

Ela aprende: o que você usou recentemente vem primeiro, e o que você usa com
frequência passa na frente do que você não usa.

![A paleta de comandos](../../screenshots/command-palette.webp)

### Ferramentas e páginas pela caixa de busca

A caixa de busca da barra também acha as ferramentas e páginas do app. Digite
algumas palavras — `ci run`, `time machine`, `limpar` — e uma lista
**Ferramentas e páginas** abre embaixo com o que bate; <kbd>↓</kbd> e
<kbd>Enter</kbd> (ou um clique) abrem uma. Digitar continua filtrando o grafo: a
lista só sugere, e Enter sem escolher nada deixa a busca do grafo como está.
Cada palavra digitada precisa começar uma palavra do nome ou das palavras-chave
da ferramenta, então uma busca de commit como `fix` quase nunca a abre; a busca
mais solta da paleta está a um <kbd>⌘K</kbd>.

## Busca em código — <kbd>⌘⇧F</kbd>

Duas perguntas diferentes, uma página do repositório — os resultados à
esquerda, as linhas em volta do escolhido à direita, então olhar um resultado
não joga a busca fora (clique duplo abre). A busca fica guardada na página:

| Modo | Pergunta que ele responde |
|---|---|
| **Conteúdo** | "Onde está esta string agora?" — `git grep` sobre arquivos rastreados *e* não rastreados, com diferenciação de maiúsculas / palavra inteira / regex. |
| **Pickaxe no histórico** | "Quando esta string apareceu ou desapareceu?" — `git log -S` / `-G`. |

Os resultados voltam com destaque de sintaxe e a ocorrência marcada, agrupados por
arquivo e expansíveis até as linhas exatas. Clique num para abrir o arquivo naquela
linha, ou o commit que a introduziu.

![Resultados da busca em código](../../screenshots/code-search.webp)

## Filtrando o grafo

A caixa de busca acima do grafo filtra commits por mensagem, autor ou SHA, e
aceita campos para refinar — todos precisam bater:

| Campo | Encontra |
|---|---|
| `author:ana` (`a:`) | O nome do autor contém o texto |
| `message:"fix login"` (`msg:`, `m:`) | A mensagem do commit contém o texto |
| `sha:abc12` | O hash começa com o texto |
| `path:src/app` (`file:`, `p:`) | O commit tocou naquele caminho |
| `contents:addItem` (`code:`, `c:`) | O commit adicionou ou removeu aquele texto (`git log -S`) |

Palavras soltas continuam buscando na mensagem, no autor ou no começo do hash.
`path:` e `contents:` perguntam ao git quando você para de digitar, e olham os
últimos 1.000 commits que batem no histórico do HEAD. Passar o mouse na caixa
mostra a lista.

**Veja também:** [O grafo de commits](graph.md) · [Teclado e atalhos](keyboard.md)
