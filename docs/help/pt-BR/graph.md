---
title: O grafo de commits
category: Repositório e histórico
order: 10
summary: Lendo o histórico: faixas, refs, colunas, filtros e seleção múltipla.
keywords: grafo graph histórico history commits faixas lanes branches merges colunas columns filtro filter linear first-parent amend desfazer undo reset github stash stashes ordem colocação spur
---

# O grafo de commits

Branches, merges e merges polvo desenhados direito, no claro ou no escuro. A
renderização é por janela, então um repositório com cem mil commits rola como um
com cem.

| | |
|---|---|
| ![Grafo de commits, claro](../../screenshots/graph-light.webp) | ![Grafo de commits, escuro](../../screenshots/graph-dark.webp) |

## Se movimentando

- <kbd>↑</kbd> <kbd>↓</kbd> (ou <kbd>j</kbd> <kbd>k</kbd>) andam com a seleção.
- <kbd>⌘</kbd>/<kbd>Ctrl</kbd>-clique alterna um commit numa **seleção múltipla**;
  <kbd>⇧</kbd>-clique pega um intervalo. Com vários selecionados, clique com o
  botão direito para fazer cherry-pick deles na branch atual, dar squash numa
  sequência contígua, exportar um patch combinado, ou copiar os SHAs.
- Commits que chegaram no seu **último fetch ou pull** são sinalizados como novos.
  Os que ainda não entraram no branch atual ficam levemente translúcidos até um
  pull trazê-los.
- Clique com o botão direito num commit para **Amend**, **Desfazer**,
  **Resetar para o commit…** e **Ver no GitHub**, além de checkout, cherry-pick,
  revert, branch, tag e cópia. Ações inseguras continuam visíveis e se
  desabilitam. Cada linha tem um ícone colorido pelo tipo de ação — veja
  [cores dos ícones](themes.md).

![O menu de clique direito de um commit, cada ação com o seu ícone colorido](../../screenshots/commit-context-menu.webp)

- Clique com o botão direito na linha **WIP**, as suas mudanças ainda não
  commitadas, para agir sobre todas sem abrir o painel de commit: **guardar no
  stash** (tudo, ou os arquivos que você escolher), **mandar tudo para o stage**
  ou **tirar tudo do stage**, **criar uma branch** que leva as mudanças junto, ou
  **descartar**. Descartar pergunta antes e diz o que se perde; desfazer traz de
  volta. Mandar tudo para o stage e descartar deixam de fora os arquivos em
  conflito, como no painel de commit, e os itens de stash ficam desabilitados
  enquanto houver conflito aberto, porque o git recusa o stash nessa hora —
  resolva esses antes.

## Fazendo o grafo mostrar o que você quer

- O **foco do grafo** decide quanto histórico é desenhado — Configurações → **Grafo**, ou o menu da engrenagem no cabeçalho do grafo. *Tudo*
  desenha tudo; *Histórico linear* (first-parent) deixa só o tronco; *Ocultar
  ramos mesclados* mantém o tronco mais os ramos ainda não mesclados; *Modo solo*
  mantém o seu ramo, os ramos favoritos e o ramo padrão.

  Ele só filtra o que o log já carregou. *Ocultar ramos mesclados* confia na
  resposta do próprio git a "já contido no ramo atual", então trocar de ramo muda
  o que some — e mantém todo commit que ainda tenha uma tag ou uma ref que ele
  não reconheça apontando para ele, que é justamente o que um ramo apagado deixa
  para trás. *Histórico linear* e *Modo solo* são mais brutos: uma tag ou um
  stash num commit que eles escondem some junto.

- **Filtrar por caminho**: clique com o botão direito num arquivo ou pasta →
  *Filtrar grafo por este caminho*, e só os commits que o tocaram continuam acesos.

![Grafo filtrado até um único caminho](../../screenshots/graph-path-filter.webp)

- **Colunas**: mostre, esconda, redimensione e reordene as colunas de branch,
  mensagem, autor, data, SHA, assinatura e deploy.
- **Estilo**: Configurações → **Grafo** — paleta de faixas (8 nativas,
  personalizada ou gerada por IA), estilo de canto, densidade das linhas e
  espessura dos traços, com uma pré-visualização ao vivo em mini-grafo.

![Configurações de estilo do grafo com pré-visualização ao vivo](../../screenshots/settings-graph.webp)

- **Quanto histórico carrega**: Configurações → Grafo → **Commits carregados no
  início** e **Commits por “carregar mais”**, cada um de 50 a 5.000. Um número
  fora desse intervalo ganha contorno vermelho com o intervalo embaixo enquanto
  você digita, e vai para o limite mais próximo quando você sai do campo ou
  aperta Enter; Escape volta o valor salvo.

![Configurações → Grafo com 20 digitado em Commits carregados no início: o campo
com contorno vermelho e "De 50 a 5.000" embaixo](../../screenshots/number-field-range.webp)

- **O que cada linha mostra**: Configurações → Grafo → **Conteúdo da linha** — **Datas relativas**, **Mostrar avatares** e **Usar fotos de perfil do GitHub** (veja [avatares](avatars.md) para o que cada uma pede à rede). **Carregar mais automaticamente ao rolar** fica junto das contagens de histórico. **Agrupar refs por prefixo** agrupa as listas da barra lateral, não o grafo, por isso está em Configurações → Código.

Todas as opções do grafo ficam nessa página; até a 4.60 elas se dividiam entre Geral e uma aba Grafo em Temas.

## Onde os stashes sentam

Um stash é desenhado como uma linha própria, pendurado no commit de onde foi
tirado num esporão tracejado para não deslocar o tronco. Ele entra na linha
**logo acima desse commit pai**, não no lugar que o próprio carimbo de tempo
lhe daria.

O marcador é uma caixa de arquivo numa moldura pontilhada — o mesmo símbolo
de arquivo da lista de stashes, da paleta de comandos e do cabeçalho de
detalhes, para o grafo nomear um stash como o resto do app. A moldura
pontilhada é o que o separa de um commit: sentado uma linha acima do pai, a
forma precisa carregar «isto não faz parte do ramo».

Um stash quase sempre é mais novo que o commit em que se senta, então ordenar
por data o faria subir entre commits sem relação e esticaria o cabo pelo
meio do grafo. O pai é a única linha com que um stash realmente se relaciona,
então ele fica ao lado.

O limite: um stash cujo commit pai não está na janela carregada — podado, ou
além do fim do log — não tem âncora, e volta à ordem por data até o pai
carregar. *Histórico linear* e *Modo solo* descartam um stash cujo pai
descartam, como acima.

## Detalhes do commit

Três botões dizem o que dá para fazer com o commit, sem precisar conhecer o menu do
botão direito: **Criar branch a partir daqui**, **Reverter este commit** — que cria
um commit novo com o contrário deste, e não apaga nada — e **Mais ações**, o menu
completo do grafo. Esse último precisa do grafo na tela: fica desligado enquanto um
arquivo ou um editor o cobre, ou quando o commit é mais antigo que o histórico
carregado.

Selecionar um commit mostra os arquivos alterados dele (em árvore ou plano), autor,
SHA, coautores e a assinatura. O cabeçalho acima da lista de arquivos parte a contagem por tipo, nas mesmas cores dos glifos nas linhas. Passe o cursor para o total. Referências `#123` e `@menções` viram links
automáticos para o seu host.

A lista de arquivos se seleciona em grupo com os gestos de sempre (clique com
<kbd>⌘</kbd>/<kbd>Ctrl</kbd>, clique com <kbd>⇧</kbd>,
<kbd>⇧</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>). Clique com o botão direito na seleção
→ *Restaurar {n} arquivos na árvore de trabalho* pega esses arquivos exatamente
como este commit os tinha: depois de uma única confirmação sobrescreve as
cópias de trabalho, sem tocar em HEAD nem no índice.

Um **commit de merge** lista o que ele trouxe para a branch em que foi feito: as
diferenças contra o primeiro pai, as mesmas que o diff de cada arquivo mostra. O
que a branch já tinha está nos commits dela, e um merge que não mudou nada ali
não lista arquivos.

A **descrição** do commit — tudo que vem abaixo do título — aparece logo embaixo dele, com as linhas quebradas à mão juntadas para caber no painel (itens de lista e linhas recuadas ficam como foram escritos). Ela mostra até seis linhas e rola por dentro; arraste a alça embaixo dela para aumentar, até a metade do painel — a altura fica lembrada, e um duplo clique volta a seis linhas. Os trailers que o git guarda no fim, como `Refs:`, viram etiquetas do jeito que foram escritos; os coautores já aparecem como avatares na linha própria acima. Um commit sem descrição mostra só o título.

O autor, a mensagem e a busca de arquivos ficam no lugar enquanto você rola os arquivos.

**Um commit reescrito continua selecionado.** Editar, mudar a mensagem, dividir,
fazer amend, rebase ou squash dá um hash novo ao commit, e o antigo sai do log.
Os detalhes acompanham o commit até o hash novo em vez de mostrar *Commit não
encontrado* — inclusive num rebase feito pelo terminal. Ele é reconhecido pelo
autor e pela data de autoria, que o rebase mantém, e pelo título quando ainda
sobram dois; um squash, que faz um commit novo, passa para o commit que gerou.
Quando nenhum commit bate sozinho — o commit foi descartado, ou dois são
igualmente prováveis — o painel diz que ele sumiu em vez de mostrar um palpite.

![A descrição de um commit abaixo do título, com os trailers como etiquetas](../../screenshots/commit-body.webp)

![Percorrendo os detalhes de um commit](../../screenshots/clip-commit-details.webp)

**Veja também:** [Blame e histórico do arquivo](blame.md) · [Busca](search.md) · [Máquina do tempo](time-machine.md)
