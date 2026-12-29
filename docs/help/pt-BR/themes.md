---
title: Temas e aparência
category: Deixe do seu jeito
order: 100
summary: Temas nativos, claros e escuros, mais os personalizados e os gerados por IA.
keywords: tela de criar pull request duas colunas compacta fonte do sistema fontes instaladas tema temas theme themes escuro dark claro light aparência cores tamanho da fonte grafo graph paleta buscar pesquisar configurações encontrar search settings ícone ícones cores dos ícones icon colors capivara capybara tom monocromático fontes fonte font família jetbrains mono fira code cascadia inter roboto geist saira anaheim kode mono ligaduras
source: b4fb4ece0c8424a798bc21a8ee19fb95a028fcbc
---

# Temas e aparência

Temas nativos — GitHuttBr, Capivara, Nord, Dracula, Solarized, GitHub, Monokai, Midnight,
Contrast, Daltonic, Tokyo Night (Night / Day), Catppuccin (Mocha / Latte),
Gruvbox e Atom One (One Dark / One Light) — cada um com uma variante clara e uma
escura. A grade mostra primeiro os seus temas,
depois os seis primeiros nativos, e **Ver mais** o resto; o tema em uso sempre
aparece.

Uma instalação nova começa no **Capivara** — app, código e terminal —, o
mesmo pedra e laranja do WebHuttBr. Uma instalação que você já tinha continua no
tema em que estava.

![Trocando do claro para o escuro](../../screenshots/clip-themes.webp)

- **Claro, escuro, ou seguir o sistema**, trocado ao vivo.
- **Temas personalizados**, e temas **gerados por IA** a partir de um prompt.
- **Tamanho da fonte de código** ajustável, e a escolha das **fontes** da interface e do código (veja abaixo).
- **Cores dos ícones** da barra de ferramentas e das seções da lateral (veja abaixo).
- A **aparência do grafo** — paleta das faixas, cantos, densidade das linhas e espessura, com uma prévia ao vivo — tem página própria, **Configurações → Grafo**: veja [o grafo de commits](graph.md).

![Configurações de tema](../../screenshots/settings-themes.webp)

## Cores dos ícones

Uma fileira de ícones cinza deixa Fetch, Push e Stash parecidos até você ler o
nome. **Cores dos ícones**, abaixo de Aparência na aba Tema, colore cada ícone
pelo que ele faz, e o olho acha a ação antes da palavra:

| Papel | Ícones | Cor do tema |
|---|---|---|
| Receber | Fetch, Pull, Remotes, Worktrees | o espaço ciano do tema |
| Enviar, concluir | Push, Todos, Issues, Releases | verde |
| Refs | Branch, Locais, Tags, Pull requests, Milestones, Submodules | o destaque (accent) |
| Guardar | Stash, Pop, Stashes, Bookmarks, Fixada | o espaço laranja do tema |

Desfazer, Refazer, Ferramentas e Configurações ficam cinza: são utilitários, e deixá-los neutros
é o que faz os coloridos se destacarem.

Listas que agrupam muitas entradas colorem um grupo inteiro de uma vez, para o
grupo se ler como uma família:

- **Menu Ferramentas**: a volta no tempo (Reflog, Snapshots, Time machine, Bisect) em
  laranja; as ferramentas de branch (Absorb, os radares, Local CI, comparações)
  no destaque; e uma cor por grupo: Inspecionar ciano, Branches e histórico no
  destaque, Arquivos e patches verde, Repositório laranja, Segredos e
  compartilhamento vermelho.
- **Áreas das Configurações** — IA na cor de destaque; Perfil e contas em verde; Git e sincronização em ciano; Aparência em laranja; Acesso e segurança em vermelho. Sistema fica cinza.

Uma fileira de botões só com ícone, sem nome, faz o contrário: cada botão ganha
a sua cor, para se distinguirem. Na [página do pull request](pull-requests.md),
os botões do cabeçalho ficam assim: atualizar azul,
pré-visualizar localmente verde-azulado, ir para a branch de origem verde e ir
para a branch de destino laranja (abrir no navegador fica cinza); nos seus
comentários, ali e na página da issue, **Editar** fica no destaque e **Excluir** vermelho. O azul e o
verde-azulado são misturas das cores do tema, então também acompanham o tema.

Os menus de clique direito de commits, branches e repositórios — os commits,
stashes e etiquetas de branch ou tag do grafo, as branches, tags e stashes da
lateral, o seletor de branch, o menu que um arrastar e soltar abre, e o menu de
um repositório na aba, no chip do grupo, na página Repositórios e no lançador —
dão a cada linha um ícone colorido pelo que a ação faz, do mesmo jeito em todos
eles:

| Cor | Ações |
|---|---|
| Referências (destaque) | fazer checkout, criar branch ou tag, merge, rebase, cherry-pick, revert, comparar, renomear, worktree, squash, fixup; o apelido de um repositório e movê-lo para um grupo, pasta ou workspace |
| Saída (verde) | push, criar pull request, abrir no host, ir para a release, exportar patch |
| Entrada (ciano) | pull, fast-forward |
| Guardados (laranja) | aplicar ou tirar um stash, fixar, favoritar, copiar, amend, editar a mensagem |
| Segurança (vermelho) | reset, excluir, descartar, desfazer o commit, mover uma branch, remover da lista, fechar |
| Prévia (verde-azulado) | range-diff, radar de conflitos, Local CI, mostrar worktrees, abrir no terminal, no gerenciador de arquivos ou no editor |

Uma linha destrutiva fica toda vermelha, ícone incluído, como sempre ficou.

| Opção | O que aparece |
|---|---|
| **Monocromático** | Todos os ícones cinza, como antes desta opção |
| **Tom suave** (padrão) | A cor misturada ao cinza; a cor inteira ao passar o mouse |
| **Cor plena** | A própria cor, sobre um fundo pequeno do mesmo tom |

As cores vêm do tema: um tema que muda o verde ou o destaque muda os ícones
junto, inclusive os temas personalizados e os gerados por IA.

**Paleta** escolhe que cor cada função recebe. Cada amostra mostra as suas
cinco cores (entrada, saída, referências, guardados, segurança):

| Paleta | Entrada · Saída · Referências · Guardados · Segurança |
|---|---|
| **Do tema** (padrão) | ciano · verde · destaque · laranja · vermelho — a tabela acima |
| **Fria** | destaque · verde-azulado · roxo · lavanda · vinho |
| **Quente** | laranja · amarelo · magenta · oliva · vermelho |
| **Natureza** | verde-azulado · verde · lima · amarelo · vermelho |
| **Pôr do sol** | roxo · laranja · magenta · amarelo · vermelho |
| **Oceano** | destaque · verde-azulado · índigo · verde-mar · vermelho |
| **Frutas vermelhas** | roxo · ameixa · violeta · coral · vermelho |
| **Outono** | âmbar · oliva · tijolo · malva · vermelho |
| **Personalizada** | as suas cinco cores |

Toda paleta, menos a **Personalizada**, é feita das cores do próprio tema e de
misturas delas, então muda junto com o tema e mantém o contraste no claro e no
escuro.

A **Personalizada** mostra um seletor de cor por função, um botão **Padrão** e um
campo para descrever as cores que você quer ("tons de oceano", "as cores da
empresa") com **Gerar com IA**, que preenche os cinco seletores — e você ainda
pode ajustar qualquer um. As cores dela são fixas: ficam iguais nos temas claro e
escuro, então escolha tons que se leiam nos dois. A IA usada é a conta definida
para temas. A fileira de botões
da página de pull request também segue a paleta, cada botão com a função mais
próxima dele. Segurança continua vermelha na maioria das paletas porque é um
aviso; com **Monocromático** a paleta não tem o que colorir.

Limites: só os botões principais da barra, os cabeçalhos das seções da lateral,
o menu Ferramentas, os menus de clique direito de commits, branches e repositórios, as páginas das Configurações e das configurações do repositório, os botões das páginas de pull
request e de issue e os ícones da barra de status (a pasta, Ajuda, Relatar problema) ganham cor — o número da versão fica cinza; os outros menus, as
linhas dentro das seções e o grafo não. Uma linha de menu sob o mouse mantém o
visual de sempre, ícone incluído. A cor nunca é a
única pista: todo ícone mantém o nome.

## Fontes

Uma fonte que só existe num sistema operacional deixa o app diferente em cada
máquina, e fonte de código é gosto pessoal: tem quem queira `=>` desenhado como
uma seta só, e tem quem queira cada caractere exatamente como foi digitado.
**Configurações → Fontes e ícones** define as duas, ao vivo.

![Configurações → Fontes e ícones: as fontes da interface e do código, cada uma desenhada nela mesma](../../screenshots/settings-fonts.webp)

| Configuração | Opções |
|--------------|--------|
| **Interface** | Padrão (Nunito), Do sistema, Inter, Roboto, Lato, Noto Sans, Manrope, Figtree, Saira, Anaheim, JetBrains Mono, Kode Mono, SF Mono (macOS) ou qualquer fonte instalada |
| **Código** — diffs, visualização de arquivos, editores, resolvedor de conflitos | Padrão (SF Mono ou JetBrains Mono, se você tiver), Do sistema, JetBrains Mono, JetBrains Mono NL, Fira Code, Cascadia Code, Source Code Pro, Roboto Mono, Fira Mono, Victor Mono, Commit Mono, Kode Mono, SF Mono (macOS) ou qualquer fonte instalada |

Cada botão é desenhado na própria fonte, e a amostra de código `=> !=` mostra
de cara se a fonte junta os dois em ligaduras. **JetBrains Mono NL** é a versão
sem ligaduras: cada caractere fica como foi digitado, que é o que um diff pede.

**Do sistema** é a fonte que o computador usa nas próprias janelas, ou a de
largura fixa dele, no caso do código. Para qualquer outra, **Ou uma fonte
instalada neste computador** lista todas as famílias encontradas aqui, uma lista
para a interface e outra para o código. A lista nunca sai do computador. Uma fonte
instalada com o GitHuttBr aberto aparece depois que você o reiniciar.

Essas duas dependem do computador. Se as suas configurações forem para um que não
tem a fonte, uma parecida é usada e a página diz qual está faltando. No código, a
página também avisa quando a fonte não dá a mesma largura a todos os caracteres,
porque as colunas deixariam de se alinhar. As fontes instaladas não têm a opção
**Leve**.

Todas as fontes com nome vêm com o app, então ficam iguais no Linux, no macOS e no
Windows, sem download — menos a **SF Mono**: a licença da Apple permite usá-la,
não redistribuí-la, então ela só aparece no macOS, que já vem com ela. Todas podem ser distribuídas livremente — SIL Open Font
License 1.1 —, e o texto das licenças está na página de [licenças de código aberto](licenses.md).

Limites: os arquivos embutidos cobrem latim, cirílico, grego e vietnamita;
outras escritas usam as fontes do sistema. O **terminal** mantém o próprio
campo de fonte, na página **Terminal** — digite ali qualquer um destes
nomes para usá-lo também no terminal.

## Cores da nota de release

O [Mission control](mission-control.md) mostra quantos commits cada repositório
fez desde a última tag. **Cores da nota de release** decide como esse número
aparece, para uma release atrasada se destacar e uma recente ficar discreta.

São quatro faixas. As três primeiras terminam num número de commits que você
escolhe; a última pega tudo o que passar delas. Cada faixa usa uma das cores do
tema, ou uma **cor personalizada** pela bolinha no fim da linha.

| Faixa | Padrão |
|---|---|
| Até 5 commits | Cinza, como o resto da linha |
| Depois, até 20 | Amarelo |
| Depois, até 50 | Vermelho |
| Acima disso | Vermelho |

Uma cor do tema acompanha o tema, no claro e no escuro. Uma cor personalizada
fica exatamente como foi escolhida em qualquer tema, então escolha uma que se leia
nos dois fundos.

![Configurações → Tema: as quatro faixas da nota de release, cada uma com as cores e a bolinha personalizada](../../screenshots/settings-release-colors.webp)

## A tela de criar pull request

Escrever a descrição e [o comentário do item vinculado](hosting.md#comentar-no-item-vinculado)
na mesma janela ocupa espaço. **Tela de criar pull request**, na página Tema, define
como ele é usado:

| Modelo | Como se comporta |
|---|---|
| **Compacta** (o padrão) | Uma coluna, sempre com a mesma largura. A descrição começa com poucas linhas e cresce com o texto, até um limite; depois dele, arraste a borda de baixo |
| **Duas colunas** | A janela alarga quando você marca o comentário, que fica ao lado da descrição. Sem comentário, ela fica igual à Compacta |

Uma descrição longa ainda pode fazer a Compacta rolar; os botões ficam no lugar.
Duas colunas precisa de uma janela com pelo menos 900 pixels de largura; abaixo
disso, vira uma coluna só.

![Configurações → Tema: a prévia ao vivo mostrando a janela de criar pull request em duas colunas](../../screenshots/settings-create-pr-layout.webp)

## Prévia ao vivo

Ao lado de cada página de Aparência fica um workspace de exemplo em miniatura. Ele
acompanha cada escolha dessas páginas que muda o visual do app:

| Página | O que o exemplo mostra |
|---|---|
| **Tema** | O tema, as cores da nota de release num Mission control pequeno e a [tela de criar pull request](#a-tela-de-criar-pull-request) em cada modelo |
| **Layout** | As abas, com um grupo e uma worktree dentro dele, as seções da barra lateral, as branches em pastas, as tarefas e o lugar dos painéis |
| **Código** | Um arquivo aberto, com as marcas de alteração, o minimapa e o tamanho da fonte |
| **Grafo** | O grafo e a paleta dele, as datas e as fotos dos autores |
| **Terminal** | O tema, a fonte e o lugar do terminal; no Windows, também o tema do prompt |
| **Fontes e ícones** | Um arquivo aberto, para as fontes, e as cores dos ícones com a paleta delas |

**Passe o mouse sobre qualquer opção**, ou chegue nela pelo teclado, e a prévia a
mostra antes de você escolher; saia dela e a prévia volta. Uma chave de ligar e
desligar mostra o outro estado dela. Nada é salvo até você clicar. Listas que abrem,
controles deslizantes e campos de número aparecem na prévia conforme você os muda. Algumas opções só fazem diferença em certa situação, então passar o mouse
sobre elas a monta: muitas abas para **Tamanho das abas**, um commit sendo dividido
para a opção que esconde o painel lateral.

![Configurações → Tema com a prévia ao vivo ao lado dos cartões](../../screenshots/settings-preview.webp)

É um exemplo, não o seu repositório, e as fotos dos autores são desenhos. Ele precisa
de espaço: com a tela das Configurações estreita, a prévia dá lugar às próprias
opções. O tamanho da interface vale para o app inteiro, então o próprio app é a
prévia dele. Opções sem nada para ver, como quantos commits carregar ou qual
shell abrir, não mudam o exemplo.

Como as Configurações se organizam, e como buscar nelas: [Configurações](settings.md).

## Layout

O **Espaçamento** decide quanto espaço ocupam a barra de ferramentas, a barra lateral,
as notificações e um pull request. *Compacta*, o padrão, tem linhas densas, para
mostrar mais de uma vez. *Confortável* tem texto maior, linhas mais altas e uma frase
dizendo para que serve cada seção da barra lateral. Mude em **Configurações →
Layout**: a prévia ao vivo ao lado mostra a diferença.

Em *Confortável*, a barra de ferramentas começa pelo que você faz todo dia, e
**Enviar** diz o que está esperando, na última busca — *Enviar 2 commits*, *Publicar
branch*, *Tudo enviado*. Refazer, Pop e as configurações do repositório ficam em
**Mais**.

**O limite:** o grafo e as outras telas mantêm os próprios tamanhos. A densidade das
linhas do grafo fica em **Configurações → Grafo**, e o zoom da barra de status aumenta
tudo.

Barra lateral à esquerda ou à direita, painéis redimensionáveis por toda parte — a
coluna lateral de cada página (as execuções no CI runs, os pares no O que mudou
desde, as branches na Limpeza de branches, os arquivos e detalhes de um pull
request…) começa estreita e se arrasta para alargar, guarda a largura e volta ao
padrão com um duplo clique na barra —, uma
barra lateral colapsável para quando o grafo merece a janela inteira, e posição do
terminal por repositório.

A mesma página, **Configurações → Layout**, também guarda os extras da barra de título e da barra lateral — **Animar o avatar do perfil**, **Ocultar tarefas concluídas**, **Agrupar refs por prefixo**. A margem de alterações e o minimapa do visualizador de arquivos ficam em **Configurações → Código**.

**Veja também:** [O grafo de commits](graph.md) · [Perfis](profiles.md)
