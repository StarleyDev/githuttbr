---
title: LFS, sparse-checkout e patches
category: Sincronização e vários repositórios
order: 55
summary: Arquivos grandes, checkouts parciais, e mover mudanças como arquivos.
keywords: lfs large file storage sparse checkout cone clone parcial partial clone patch am apply
---

# LFS, sparse-checkout e patches

## Git LFS

![O gerenciador de LFS](../../screenshots/lfs.webp)

Detecta se o `git-lfs` está instalado, se este repositório o usa, e quais padrões
estão rastreados. A lista de arquivos mostra o que foi **baixado** contra o que
ainda é um **ponteiro**, e dali você pode dar pull ou podar.

### Travas de arquivo

Arquivos binários não se mesclam, então times que os compartilham (arte,
arquivos de design, assets de jogo) travam o arquivo antes de editá-lo. **Ver
travas** lista as travas que o servidor LFS guarda — as suas marcadas como suas,
com quem pegou cada uma e quando. Clique com o botão direito num arquivo LFS
para **Travar** ou **Destravar**. Quebrar a trava de outra pessoa pede
confirmação, porque o trabalho que ela ainda não enviou pode ser sobrescrito.

Limites: as travas ficam no servidor, então a lista só é buscada quando você
pede e exige que o servidor suporte a API de travas do LFS; saber se uma trava é
sua depende de o servidor responder ao `--verify`.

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
