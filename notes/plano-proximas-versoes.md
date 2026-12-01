# Plano: log do CI, Git flow, Criar PR, editar PR e copiar link

Escrito em 2026-11-30, depois da v4.67.1. É para retomar hoje depois das 17h sem reler a conversa.

Status: ⏳ esperando aprovação · 🔨 em andamento · ✅ pronto

**Todos os mockups aprovados em 2026-11-30. Implementação agendada para as 17:01 do mesmo dia.**

---

## 0. Antes de começar

| | Item | Onde |
|---|---|---|
| ✅ | Aprovado (2026-11-30): mockup do **log do CI** | <https://claude.ai/artifact/PjY5caqRJWwCzVrqpgmfZf>, com 3 telas: log, execuções e job em andamento |
| ✅ | Aprovado (2026-11-30): mockup do **Git flow** | <https://claude.ai/artifact/7DFbPR1GNrnMf8rGtSyW7m>, com 3 telas: principal, configurar e finalizar por PR |
| ✅ | Git flow, finalizar por PR: **sem opção de tag** (decidido em 2026-11-30) | O modo PR só envia a branch e abre os dois PRs. Tirar do mockup a caixa "criar a tag quando ele for mesclado" |
| ✅ | Aprovado (2026-11-30): mockup do **Criar pull request** | <https://claude.ai/artifact/4V6xzXiRPfVBd7up53bpsX>, 658 px (40% maior) |
| ✅ | **Editar um PR aberto**: entra tudo, **inclusive trocar a branch de destino** (decidido em 2026-11-30) | Ver o item 5: o que cada host deixa editar |
| ✅ | Object explorer | Publicado na v4.63.0, nada pendente |

**Ordem:**
1. Log do CI, porque é um bug (a aplicação trava). Junto, o bug "No changes to display" (item 6).
2. "Copiar link" no PR. É pequeno e pode ir junto com o item anterior.
3. Criar pull request (visual).
4. Editar o PR aberto.
5. Git flow.

Uma versão para cada bloco grande, para não misturar riscos.

**Regras que valem para os dois** (estão na memória):
- Trabalhar numa branch a partir da `main`, nunca direto na `main`.
- Gate completo, lendo cada código de saída: typecheck, `lint:i18n`, `lint:docs`, `PLAYGROUND_FORCE=1 npm test`, suíte portátil e build.
- Textos nos 16 idiomas.
- Handbook em en e pt-BR, e um agente traduz os outros 14.
- Screenshot da tela nova, conferido no tema escuro com pixels amostrados. Nunca `--bg-0` em superfície de trabalho.
- Agente de fidelidade (mockup contra screenshot) antes do merge. Os achados dele vão primeiro para o Starley.
- Review formal em `.reviews/`. **Corrigir todos os achados, ou perguntar "subo sem corrigir?"**, e só publicar com um "pode subir" dado depois da review.
- Merge na `main` com mensagem `feat:` e corpo em bullets (vira o changelog). Conferir que a tag aponta para o commit `chore: release`.

---

## 1. Tela do log do CI (bug: a aplicação trava ao abrir logs grandes)

**Causa (já investigada):**
- `CiRunsPage.tsx` tem um relógio de 1 s (`setNow`) que redesenha a página inteira.
- O `CheckLogPanel.tsx` aberto recalcula `ansiToSpans` de até 3.000 linhas a cada segundo e desenha todas, mesmo as que estão fora da tela.
- Fechar o painel desmonta essa árvore enorme. Provável estouro de memória, com o renderer recarregando.

**Passos**
1. **Página nova** do tipo `ci-log` (`openPageTab({ type: 'ci-log', repoPath, runId, jobId })`). Usar como modelo a página `ci-runs` (`CiRunsPage.tsx`), com a mesma largura de 1420 px.
2. **Lista virtualizada:** desenha só as linhas visíveis, com altura fixa por linha. Ver se já existe virtualização no app (o grafo ou o diff grande) antes de escrever uma do zero.
3. **Log inteiro, sem o corte** de `logTail`. As cores (ANSI) são calculadas por linha, só para as linhas desenhadas.
4. **Lógica pura em `lib/ciLogView.ts`, com testes na suíte portátil:**
   - dividir em linhas;
   - achar os passos (marcadores `##[group]` do GitHub, seções do Azure), com a linha de início de cada um;
   - classificar linhas de erro e de aviso;
   - busca com contagem e posições;
   - filtro "só erros e avisos".
5. **Cabeçalho:**
   - job, status, duração, execução, branch, commit e PR;
   - "Rodar de novo o que falhou" e "Abrir no navegador", reaproveitando o que já existe nas execuções de CI;
   - "Baixar log", com um diálogo de salvar arquivo no processo principal.
6. **Trilho de passos:** clique leva à primeira linha do passo, e o passo que falhou fica em destaque.
7. **Barra do log:**
   - busca com anterior/próximo;
   - "Primeiro erro · linha N";
   - "Só linhas de erro e aviso" e "Quebrar linhas";
   - "Copiar o passo".
8. **Atalhos:** Ctrl+F, F3 e E. Só valem com a aba do log focada, nada global.
9. **Job em andamento:**
   - "Seguir o fim";
   - ao subir para ler, a tela para de pular e aparece o botão "N linhas novas · ir para o fim".
   - Azure: pedir só as linhas novas (`startLine`). GitHub: a API só dá o log inteiro; baixar de novo, mas só acrescentar e desenhar as linhas visíveis.
10. **Execuções de CI:**
    - tirar o `CheckLogPanel` de dentro da lista;
    - o job ganha "Ver o log" e cada passo ganha "ver este passo no log";
    - manter o bloco do teste que falhou.
    - O `CheckLogPanel` só é usado nas execuções de CI (conferido); ele pode ser removido quando a página nova entrar.
11. **Handbook:** `docs/help/ci-runs.md` (e uma página nova `ci-log.md`, se ficar grande), com o mapa em `scripts/docs-map.json` para o tipo de página novo.
12. **Screenshot:** `ci-log` no playground (execução que falhou, com um log longo gerado), conferido no tema escuro.
13. **Teste de desempenho:** um log sintético de 50 mil linhas não pode travar a página, nem ao abrir nem ao fechar a aba.

**Pronto quando:** abrir e fechar o log de um job grande não trava nem recarrega; a lista de execuções continua leve enquanto atualiza; mockup conferido pelo agente de fidelidade.

---

## 2. Git flow (redesenho)

**Mockup aprovado:** depende de aprovação (item 0).

**Passos**
1. **Backend, só leitura no processo principal:**
   - as branches do fluxo abertas (pelos prefixos), com quantos commits cada uma está à frente e atrás da sua base (develop ou main), via `rev-list --left-right --count`;
   - as tags de versão em main.
   - Entram em `READ_METHODS`.
2. **Lógica pura em `lib/gitflowView.ts`, com testes:**
   - montar o mapa: faixas main, hotfix, release, develop e features;
   - risco por tipo: feature baixo, release médio, hotfix alto;
   - os 4 passos de finalizar;
   - prévia dos nomes na tela de configurar.
3. **Tela principal:**
   - layout no cabeçalho, com "Editar layout";
   - mapa do fluxo;
   - "Começar" com 3 cartões e o risco de cada um;
   - "Em andamento", com "Mudar para ela";
   - "Finalizar" em 4 passos visíveis: a tag com opção e mensagem dentro do passo 2, e a opção de apagar também no origin no passo 4.
4. **Finalizar por pull requests** (seletor "Mesclar aqui | Abrir pull requests"):
   - enviar a branch;
   - abrir o PR para main;
   - abrir o PR de volta para develop;
   - mostrar os dois PRs com status.
   - Reaproveitar o "Criar PR" que já existe (`hostingApi.createPR`).
   - **Sem tag** nesse modo (decisão do item 0).
5. **Apagar no origin:** usar o `deleteRemoteBranch` que já existe, com confirmação, porque é destrutivo.
6. **Configurar** (primeira vez):
   - branches permanentes com o estado ("existe" ou "será criada a partir de main");
   - prefixos;
   - prévia "Como vai ficar".
7. **Desfazer:** o finalizar local já tem um desfazer único. Conferir que ele cobre a branch apagada no origin, ou avisar que essa parte não volta.
8. **Handbook:** `docs/help/gitflow.md` e o README, se mudar o que a funcionalidade faz.
9. **Screenshots:** `gitflow` (principal), `gitflow-setup` e `gitflow-finish-pr`, conferidos no tema escuro.

**Fica de fora:** atalhos na barra, lista de branches agrupada por papel e grafo colorido por tipo. Vão para o backlog se ele quiser.

**Pronto quando:** começar, finalizar localmente e finalizar por PR funcionam num repositório do playground; agente de fidelidade rodado; review sem achados abertos.

---

## 3. Página do PR: botão "Copiar link" (pequeno)

1. Ao lado de "Abrir no navegador" no cabeçalho da página do PR (`PrDetailPage.tsx`, o `icon-btn` com `shellApi.openExternal(pr.url)`): um `icon-btn` com o ícone de link que copia `pr.url`, com o toast "Link copiado". Ver se já existe um helper de copiar (`copyPrPath` copia caminhos).
2. A mesma ação no menu de contexto de uma linha da lista de PRs, se ele existir.
3. Textos nos 16 idiomas. O handbook ganha uma linha em `pull-requests.md`.

---

## 4. Criar pull request (visual) — mockup <https://claude.ai/artifact/4V6xzXiRPfVBd7up53bpsX>, 658 px

1. **Largura: 658 px**, 40% maior que os 470 px de hoje. Decidido em 2026-11-30. Uma classe própria em `.modal-create-pr`.
2. **Cabeçalho** com ícone, título e "repositório · host".
3. **Cartão das branches:**
   - De → Para;
   - embaixo, o que vai entrar: commits, arquivos, +/−, e "sem conflitos com main" ou "conflito";
   - o link "ver os commits";
   - a linha da situação da origem (v4.67.1) fica dentro do cartão.
   - Commits, arquivos e +/− já vêm do `prComparison`. Os conflitos podem usar o `mergePreview` que já existe (Conflict Radar).
4. **Título:**
   - chip do tipo Conventional Commits (`feat`, `fix`…), com a mesma cor da lista de PRs;
   - contador de caracteres (o limite por host fica a decidir; o mockup usa 72).
5. **Descrição:** o editor Markdown que já existe, com "Rascunho com IA" na linha do rótulo.
   - **Bug (relatado em 2026-11-30):** com uma descrição grande, ao clicar em **Visualizar** o diálogo cresce até o tamanho do texto inteiro. A prévia passa a ter altura máxima (a mesma do campo de escrita, uns 240–320 px), com barra de rolagem dentro dela; o diálogo não cresce. Conferir também a prévia do editor nos outros lugares (comentário do PR, issue): a regra pode ir no `.mde-preview` do `MarkdownEditor`, com cuidado para não cortar onde a prévia já tem rolagem própria.
6. **Revisores, Responsáveis e Labels** num cartão só, uma linha por campo: chips com avatar ou cor e "+ adicionar". Reaproveitar o `PrMetaPicker`.
7. **Opções** numa linha: rascunho e abrir no navegador depois.
8. **Rodapé** fixo: "Abrir no navegador" à esquerda, Cancelar e "Criar pull request" à direita.
9. Screenshot `create-pr` gerado de novo, agente de fidelidade, conferência no tema escuro.

---

## 5. Editar um PR aberto (hoje só dá para comentar)

**Escopo pedido:** título, descrição, revisores, responsáveis, labels — "tudo".

**O que cada host deixa (conferir na implementação):**

| Host | Título e descrição | Revisores | Responsáveis | Labels | Branch de destino |
|---|---|---|---|---|---|
| GitHub | PATCH `/pulls/{n}` | `requested_reviewers` (POST/DELETE) | `/issues/{n}/assignees` | `/issues/{n}/labels` | PATCH `base` |
| GitLab | PUT MR | `reviewer_ids` | `assignee_ids` | `labels` | `target_branch` |
| Azure DevOps | PATCH PR | `/reviewers` (PUT/DELETE) | não existe (fica de fora) | tags do PR (`/labels`) | PATCH `targetRefName` |
| Bitbucket DC | PUT PR (com `version`) | `reviewers` no PUT | não existe | não existe | `toRef` |
| Forgejo | PATCH `/pulls/{n}` | `requested_reviewers` | `assignees` | `labels` (ids) | `base` |

**Passos**
1. **Main:** `hosting:prUpdate(remoteUrl, tokens, number, patch)`, com `patch` parcial (só o que mudou), um adaptador por host em `azurePr.ts`, `hosting.ts` etc., e validação na fronteira do IPC.
2. **Página do PR:**
   - "Editar" ao lado do título abre título e descrição no lugar, com o editor Markdown, Salvar e Cancelar, e Esc pergunta antes de descartar.
   - Na lateral, os campos Revisores, Responsáveis e Labels ganham um lápis que abre o `PrMetaPicker` já usado no Criar PR.
3. **Só o que o host permite:** o campo que o host não tem não aparece editável, com um título explicando por quê.
4. **Conflito de edição:** se alguém editou o PR no host enquanto isso, ler de novo antes de salvar e avisar em vez de sobrescrever. No Bitbucket a `version` faz isso; nos outros, comparar o `updatedAt`.
5. **Desfazer:** guardar os valores anteriores e oferecer desfazer (reverter o PATCH).
6. **Atualizar a página depois** usando o mesmo mecanismo do v4.67.0 (`act` com re-leitura).
7. **Testes:** adaptadores com `fetch` simulado por host; lógica de "o que mudou" em `lib/`.
8. **Handbook:** `hosting.md`, seção "Editar um pull request", com a tabela do que cada host permite.

**Branch de destino: entra** (decidido em 2026-11-30). Como muda o diff inteiro do PR, pede confirmação dizendo de qual para qual e quantos commits passam a entrar. Depois de trocar, o PR é lido de novo (arquivos, commits, checks).

---

## 6. Bug: arquivos de um commit que mostram "No changes to display"

**Relatado em 2026-11-30:** na visualização de um commit, alguns arquivos não abrem a alteração e mostram "No changes to display".

**Investigar antes de mexer:**
- Reproduzir no playground e anotar o padrão dos arquivos afetados. Suspeitas:
  - binário;
  - só mudança de modo (`chmod`);
  - renomeado sem mudança de conteúdo;
  - arquivo grande demais;
  - LFS;
  - submódulo;
  - só espaços ou fim de linha com "ignorar espaços" ligado;
  - commit de merge, cujo diff contra o primeiro pai pode vir vazio;
  - caminho com caracteres especiais (aspas, acentos, `core.quotepath`).
- Seguir o caminho até a origem: o componente da visualização do commit, o método do `gitService` que lê o diff do arquivo (argumentos, `--` e caminho antigo de renomeados) e o parser.
- Corrigir a causa. Quando o diff for de fato vazio (só modo, só renome), mostrar o motivo ("só a permissão mudou: 100644 → 100755", "renomeado sem mudança") em vez de "No changes to display".
- Teste com git real reproduzindo o caso, e screenshot se mudar a tela.

**Prioridade:** junto com o bloco 1 (log do CI), por ser bug.

---

## 7. Depois

- Atualizar `notes/backlog.md` com o que sobrar.
- Mover este plano para "feito" ou apagá-lo quando os dois saírem.
