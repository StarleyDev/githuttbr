# Levantamento de funcionalidades — 2026-12-03 (v4.84.1)

Fontes:
- 85 páginas de `docs/help/`, o README e `scripts/docs-map.json`.
- Os sinais internos: ROADMAP, `notes/backlog.md`, `notes/decisions.md`, os limites aceitos nas reviews, os TODOs e as issues.
- As notas de versão de GitKraken/GitLens, Fork, Tower, GitButler, GitHub Desktop, Sublime Merge, Lazygit e JetBrains, de 2025 a 2026.

Os itens que a pesquisa de concorrentes marcou como "verificar" foram conferidos com grep no código:
- **já existem:** reabrir aba fechada e commit vazio;
- **existe só em parte:** "explicar com IA", que funciona para arquivo, mas não para branch nem commit;
- **não existem:** histórico por intervalo de linhas, dividir commit, lock de LFS, `--no-verify` na UI e `--update-refs`.

---

## 1. O que o app já tem (por área)

| Área | Funcionalidades |
|---|---|
| Início | Assistente de primeiro uso, clone (URL ou lista do host, clone parcial), verificação do ambiente, atalhos remapeáveis, abas/grupos/workspaces, menu do repositório |
| Histórico | Grafo, insights (churn, autores, hotspots), manutenção/gc, explorador de objetos, replace/graft, busca e paleta, timelapse, time machine, notes |
| Ler mudanças | Blame e histórico de arquivo, diffs (palavra, código movido, imagem), range-diff, diff semântico (~14 linguagens) |
| Trabalhar | Staging por linha, commit (templates, coautores, linter), absorb, resolvedor de conflitos (pbxproj, lockfiles), clean, changelog |
| Branches e cirurgia | Sidebar, limpeza de branches, merge/rebase, opções de merge, rebase interativo, editar qualquer commit, radar de conflitos, radar de colegas, stacks, git flow, subtree, purgar arquivo do histórico, ferramentas externas de diff |
| Sync e muitos repos | Fetch/pull/push com proteções, PRs em 6 hosts (página de PRs, preview local, comentários), CI (Actions, GitLab, Azure, Forgejo), CI local com act, Mission Control, lista de repositórios, worktrees/submódulos, stashes, tags, LFS/sparse/patches, bundles, SSH |
| Segurança | Máscara de segredos, guarda no push, keychain, helper de credenciais, vault, compartilhamento seguro, assinatura (GPG/SSH/X.509), reflog/WIP/bisect, rollback de versão |
| Ferramentas | Terminal PTY, editor externo, CLI (`githuttbr .`, `doctor`), hooks e .gitignore, .gitattributes, regras `.githuttbr.json`, config por repo, bookmarks, TODOs do código, todos privados, problemas (analisadores), launch.json, Flutter DevTools |
| IA | Qualquer provedor (inclusive local), chat do repositório com ações aprovadas, wiki do repositório com citações |
| Aparência | Temas (inclusive gerados por IA), fontes, espessura, zoom, avatares, perfis, en/pt-BR, acessibilidade |

**Onde estamos à frente dos concorrentes:**
- radar de conflitos e radar de colegas, que preveem conflitos;
- merge especializado de pbxproj e lockfiles;
- range-diff com aba "Updates" no PR;
- diff semântico;
- **seis hosts** com review, merge e CI;
- IA de qualquer provedor, com respostas ancoradas em arquivo e linha;
- snapshots e time machine;
- plumbing do git com UI.

Isso merece destaque no site.

---

## 2. Melhorar (o que já existe, mas é limitado)

Ordenado por impacto. Esforço: P (pequeno), M (médio), G (grande).

| # | O quê | Por quê | Esforço |
|---|---|---|---|
| 1 | 🔴 **Migração do safeStorage para o Electron 46** (backlog, prazo ~15/12) | Sem ela, os tokens podem se perder na atualização. Já aconteceu na v4.52.0. Testar contra um store real da versão anterior. | M |
| 2 | **Paridade de PR entre hosts** | Review e merge completos só no GitHub e no GitLab. Faltam: rebase-merge e trecho do diff nas threads do GitLab; resposta a threads no Forgejo; review no bitbucket.org, que hoje abre o navegador. | M–G |
| 3 | **Issues, milestones e releases fora do GitHub e do Forgejo** | Não há nada para GitLab, Azure e Bitbucket. O Azure é o host do dia a dia. | M |
| 4 | **Limites de lista de PRs** (30 abertos, 100 fechados) e **CI** (só 50 runs, só o remote `origin`, sem inputs no disparo, sem página de Pipelines do Bitbucket) | Repositórios grandes chegam nesses tetos. | P–M |
| 5 | **Integrações Beta testadas só com servidor simulado** (GitLab self-managed, GHES, Bitbucket DC), mais o certificado de CA corporativa | É o limite que mais se repete nas reviews. O backlog prevê Forgejo em Docker para teste real. | M |
| 6 | **Renomes não são seguidos** no histórico da time machine, na lista do radar e nos bookmarks | O arquivo "some" depois de um `git mv`. | P–M |
| 7 | **Redesenho do Git flow** (`notes/plano-proximas-versoes.md`) | Está planejado e não começou. | M |
| 8 | **Ferramenta externa de diff** só compara a árvore de trabalho com o índice, um arquivo por vez | Não dá para comparar dois commits no Meld/Beyond Compare. | P |
| 9 | **Recursos de "só GitHub"**: upload de chave SSH, envio de stacks, foto do avatar e lista de PRs do upstream | Quem usa Azure/GitLab fica sem eles. | M |
| 10 | **Comentários**: sem anexos, sem suggested changes e sem respostas salvas | Já está no ROADMAP, ligado ao item 3 de "Adicionar". | M |
| 11 | **Instalador menor** e **assinatura no Windows** (backlog) | Hoje o Windows mostra o aviso do SmartScreen. | M |
| 12 | **Acessibilidade**: só testada com VoiceOver | Falta passar por NVDA e Orca. | P |
| 13 | Ajustes pequenos | `merge-options` não lembra as opções usadas; não há octopus merge. Purgar histórico não faz `--replace-text` (segredo por conteúdo). Lista de repositórios sem atualização em tempo real; no lugar dela, um "atualizar ao abrir", que respeita a regra de não rodar nada em segundo plano. | P cada |

---

## 3. Adicionar (os concorrentes têm, nós não)

Itens já filtrados pelas decisões do projeto: sem nuvem própria, sem plugins, sem nada rodando em segundo plano.

| # | O quê | Quem tem | Por que vale | Esforço |
|---|---|---|---|---|
| 1 | **Pré-checagem de conflito em cherry-pick, revert e rebase** | Fork, GitKraken | O motor do radar (`merge-tree`) já existe; falta mostrar no diálogo. Ganho alto com custo baixo. | P |
| 2 | **Histórico de um trecho de linhas** (`git log -L`) | Fork, JetBrains, GitLens | "Como essa função evoluiu" sem pular de blame em blame. | P |
| 3 | **Review de PR em lote**: comentários pendentes enviados juntos, comentário multilinha e suggested change | GitHub web, JetBrains, GitKraken | Uma notificação por review, e correções que o autor aplica com um clique. Já está no ROADMAP. | M |
| 4 | **Caixa de entrada de PRs entre repositórios e hosts** ("aguardando minha review", "meus", "bloqueados") | GitKraken/GitLens Launchpad | O `awaitingYou`/`byYou` já existe por repositório; falta agregar. Pode ser uma aba do Mission Control. | M |
| 5 | **Revisão local com IA de uma branch ou intervalo, antes de abrir PR** | Fork 2.60 | Hoje a review com IA atua só sobre o diff do PR no host. | P |
| 6 | **"Explicar esta branch/commit" com IA** (hoje só há para arquivo) | GitKraken | Situar-se rápido na branch de outra pessoa. | P |
| 7 | **Dividir um commit ou mover hunks entre commits** | Lazygit, GitButler | Completa a área de cirurgia: absorb e editar commit já existem. | M |
| 8 | **Compor commits com IA**: quebrar uma alteração grande em commits lógicos | GitKraken, GitLens | Transforma um WIP bagunçado em histórico revisável. Absorb é outra coisa. | M |
| 9 | **`--update-refs` no rebase interativo** e restack automático de branches dependentes | Fork, Tower, GitKraken | Stacks já existem; isso evita restack manual. | P–M |
| 10 | **Painel de sessões de agentes** (Claude Code, Codex) por worktree, com status | GitKraken 12, GitButler, Tower 18 | É a tendência de 2026: vários agentes em paralelo. Já temos worktree e terminal; falta a visão. | M |
| 11 | **Jira/Linear como painel**: criar branch a partir da issue, issue no commit | GitKraken, GitLens, Tower, Fork | Está no ROADMAP. Hoje temos só links por regex e Azure Boards. | M–G |
| 12 | **Comandos personalizados com prompts** (input, checkbox, dropdown) | Fork, Lazygit, Sublime Merge, Tower | Scripts do time a um clique. É bem mais estreito que um sistema de plugins. | M |
| 13 | **Lock de arquivo no LFS** (travar, destravar, ver quem travou) | Tower, Sourcetree | Essencial para times com binários (design, jogos). | P |
| 14 | **Um nó de WIP por worktree no grafo** | GitKraken 12.3 | Mostra o estado sujo de todas as worktrees num grafo só. | P–M |
| 15 | **Linguagem de busca no histórico** (`author:`, `path:`, `message:`, `contents:` combinados) | Sublime Merge | Consulta precisa numa caixa só. | P–M |
| 16 | **Changelists/shelf**: grupos nomeados de mudanças não commitadas | JetBrains | Separa edições sem precisar de branch ou stash. | M |
| 17 | Menores | Mapa de atividade em treemap (Fork). `--no-verify` no commit (GitHub Desktop). Quebra de linha no diff (GitKraken). Abas verticais (Fork). | P cada |

**Não recomendo**, porque conflitam com as decisões do projeto:
- **branches virtuais em paralelo no estilo GitButler**: é um modelo de índice próprio, de esforço G, e a decisão "sem git próprio" vale para isso também;
- **compartilhar mudanças por link na nuvem**: exige backend. O compartilhamento seguro já cobre o caso local;
- **histórico local de cada save**: seria um watcher sempre ligado, contra a regra de não rodar nada em segundo plano.

---

## 4. Prioridade sugerida

1. **Agora:** migração do safeStorage (com prazo).
2. **Próximas versões, ganho rápido (P):** pré-checagem de conflito nos diálogos, `log -L`, review local com IA, "explicar branch/commit", lock de LFS e `--update-refs`.
3. **Ciclo seguinte (M):**
   - caixa de entrada de PRs entre repositórios;
   - review em lote com suggested changes;
   - paridade de PR e issues no GitLab e no Azure;
   - dividir commit;
   - redesenho do Git flow.
4. **Apostas:** painel de agentes, compor commits com IA, Jira/Linear e comandos personalizados.
5. **Contínuo:** teste real das integrações Beta (Forgejo em Docker), seguir renomes e instalador/assinatura no Windows.

## Fontes externas

fork.dev/releasenotes · git-tower.com/release-notes · help.gitkraken.com · gitkraken.com/blog (11.1, 11.8, 11.10, GitLens 17.2) · docs.gitbutler.com · blog.gitbutler.com/agents-tab · github.blog/changelog (Desktop 3.5.5, 3.6) · sublimemerge.com/dev · github.com/jesseduffield/lazygit/releases · jetbrains.com/help/idea (changelists, shelf).

Limites da pesquisa:
- Os changelogs de Sublime Merge e Lazygit de 2025 a 2026 vieram ralos, então os itens deles se baseiam em recursos antigos.
- As notas do Tower 12 a 17 vieram do AlternativeTo.
