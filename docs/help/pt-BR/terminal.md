---
title: Terminal integrado
category: Ferramentas de workspace
order: 90
summary: Um PTY de verdade acoplado embaixo do grafo, aberto junto com cada repositório, com abas por repositório.
keywords: terminal shell shell de login login shell chsh fish zsh bash etc shells shell padrão pty xterm console abas tabs acoplado posição centro embaixo abrir ao iniciar abrir automaticamente autocompletar npm run scripts make makefile composer branch checkout
source: 29fa0b7294814b7c950151718bf47e2fbbe31487
---

# Terminal integrado

Um PTY de verdade (xterm + node-pty), não um executador de comandos. Seu shell, seu
prompt, seus aliases.

![O terminal integrado](../../screenshots/terminal.webp)

- **Várias abas por repositório**, cada uma começando na pasta daquele repositório.
- Ele fica **embaixo do grafo** por padrão, com as barras laterais mantendo a
  altura inteira; Configurações → Layout e terminal o leva para a **borda de baixo
  inteira** ou para uma **coluna à direita**. O painel lembra o tamanho dele.
  Atualizar para a 4.40 move uma vez para o centro um terminal acoplado embaixo;
  qualquer posição que você escolher depois disso fica como você definiu.
- **Ele abre junto com o repositório.** Na primeira vez que um repositório vira a
  aba ativa na sessão — restaurado na inicialização, aberto pela tela de
  boas-vindas, clonado ou enviado por `githuttbr .` —, o terminal dele abre com um
  shell naquela pasta. Se você fechar, ele fica fechado para aquele repositório
  até a próxima inicialização; trocar de aba não o traz de volta. Cada
  repositório visitado custa um processo de shell, então, se você passa por
  muitos, desligue **Abrir o terminal quando um repositório abrir** em
  Configurações → Layout e terminal.
- Cada terminal lembra **onde você estava lendo**: troque de terminal, de grupo
  ou de aba de repositório e o histórico de rolagem fica no lugar — preso ao fim
  quando já acompanhava a saída, de volta à mesma linha quando não.
- A visibilidade do terminal é por repositório: fechar o terminal de um
  repositório deixa os outros como estão. Com a opção acima desligada, mudar
  para uma aba que nunca abriu um terminal o mantém fechado.
- As abas se nomeiam conforme o que está rodando nelas.
- Colapsar a lista de terminais a encolhe num **trilho**: um ícone por terminal
  (terminais divididos mostram um mini mapa de painéis), clique para trocar, botão
  direito para o menu de sempre com renomear/dividir/matar.
- **Arraste um terminal sobre outro** na lista para fundi-los em um grupo
  dividido. Cada terminal mantém seu nome como painel; o grupo resultante
  recebe um novo nome numerado.

![Dois painéis divididos lado a lado num mesmo grupo de terminal](../../screenshots/terminal-split.webp)

## Teclas

| Teclas | Faz |
|---|---|
| <kbd>⌃`</kbd> | Mostra ou esconde o terminal — a tecla Control física, em todas as plataformas |
| <kbd>⌘T</kbd> / <kbd>Ctrl+T</kbd> | Novo terminal, enquanto o terminal tem o foco |
| <kbd>⌘W</kbd> / <kbd>Ctrl+W</kbd> | Fecha o terminal em foco; fechar o último esconde o painel |
| <kbd>Ctrl+Shift+C</kbd> | Copia a seleção; um <kbd>Ctrl+C</kbd> sozinho também copia enquanto há seleção, e continua sendo SIGINT quando não há |
| <kbd>Ctrl+V</kbd> / <kbd>Ctrl+Shift+V</kbd> / <kbd>Shift+Ins</kbd> | Cola da área de transferência |
| Clique direito | Copia a seleção, ou cola quando nada está selecionado |
| <kbd>⌥←</kbd> / <kbd>⌥→</kbd>, <kbd>Alt+←</kbd> / <kbd>Alt+→</kbd> | Pula uma palavra para trás ou para a frente no prompt — enviado como as teclas de movimento por palavra que o shell já entende. Os mesmos bytes chegam aos programas de tela cheia: um shell dentro do tmux pula palavras e, fora do macOS, o vim os lê como <kbd>Ctrl+←</kbd> / <kbd>Ctrl+→</kbd>, que move por palavra |
| <kbd>Alt+↑</kbd> / <kbd>Alt+↓</kbd> (Windows, Linux) | Enviados como <kbd>Ctrl+↑</kbd> / <kbd>Ctrl+↓</kbd>, que é o que o shell ou o programa recebe. No macOS, <kbd>⌥↑</kbd> / <kbd>⌥↓</kbd> passam sem mudança |

Novo e fechar terminal valem só no terminal, de propósito: fora dele, continuam
abrindo e fechando [abas de workspace](workspaces.md). No macOS, Copiar/Colar do
menu Editar funcionam do mesmo jeito.

## Sugestão de scripts

Digite `npm run ` (ou `pnpm`, `yarn`, `bun run`) e uma lista com os scripts do
projeto aparece no cursor, filtrada enquanto você digita: `npm run loc` acha o
`LOCAL_SERVER`. Cada nome mostra o comando que ele roda.

| Tecla | Faz |
|-------|-----|
| **Tab** | Completa o script selecionado |
| **↑ / ↓** | Escolhe outro |
| **Esc** | Fecha a lista até você digitar de novo |

![Sugestões do npm run no cursor, cada uma com o seu comando](../../screenshots/terminal-script-suggest.webp)


Outros comandos ganham a própria lista:

| Digitado | Lista | Lido de |
|----------|-------|---------|
| `composer run ` | Scripts do Composer | o `composer.json` mais próximo |
| `make ` | Alvos do Makefile, com o `## texto` depois do alvo como descrição | o `Makefile` da pasta atual, como o `make` lê |
| `git checkout `, `switch`, `merge`, `rebase` | Branches locais, depois as remotas pelo nome curto | o repositório em que o shell está |

Um alvo de Makefile montado com variáveis ou padrão (`%.o`) não aparece, e
`git checkout -b` não ganha lista: ele dá nome a uma branch nova.

Os scripts vêm do `package.json` mais próximo da pasta **atual** do shell, então
depois de `cd frontend` aparecem os do frontend. Nomes que começam com o que você
digitou vêm primeiro, depois os que o contêm.

A lista só conhece as teclas digitadas desde o último Enter. Trazer um comando
com ↑, mover o cursor ou usar o Tab do próprio shell muda a linha sem ela ver,
então ela fica quieta até o próximo Enter em vez de completar errado. No Windows
não dá para ler a pasta atual, então a lista segue a pasta em que o terminal
abriu.

## Qual shell abre

**macOS e Linux** abrem o shell que a sua sessão usa: `$SHELL`, como o app o
herdou. Quando `$SHELL` não está definido ou não aponta para um shell utilizável
— um app gráfico pode iniciar sem ele —, vem em seguida o **shell de login** da
conta (o que o `chsh` define, lido da base de contas; no macOS, o Directory
Services). A ordem, em que o primeiro utilizável vence:

| Passo | De onde vem |
|-------|-------------|
| 1 | `$SHELL` do ambiente em que o app iniciou |
| 2 | O shell de login da sua conta (`chsh`, ou Usuários e Grupos no macOS) |
| 3 | `/bin/zsh` no macOS, `/bin/bash` no Linux |
| 4 | `/bin/sh` |

`$SHELL` vem primeiro porque é o shell que você de fato usa: uma conta pode
indicar o fish enquanto toda sessão roda zsh, e o terminal deve combinar com o
resto do seu desktop, não com o registro da conta.

**Depois de um `chsh`**, um app aberto pelo Dock ou por um menu do desktop
continua vendo o `$SHELL` do momento em que você entrou na sessão. Escolha o
shell novo nas Configurações (abaixo), o que vale já no próximo terminal, ou
saia e entre de novo na sessão.

"Utilizável" quer dizer um caminho absoluto para um arquivo executável. `nologin`
ou `false` são pulados. Um shell que não está em `/etc/shells` — comum num shell
do Homebrew — é usado mesmo assim; o app só anota isso no log.

Para escolher outro, Configurações → Layout e terminal → **Shell do terminal**
lista *Padrão do sistema* (com o shell que ele detectou), todo shell utilizável
de `/etc/shells` e **Personalizado…** para qualquer outro caminho. A escolha vale
para terminais novos; os abertos mantêm o shell deles. Se um caminho
personalizado deixar de existir, o terminal abre o seu padrão do sistema e
imprime um aviso com os dois — uma vez por caminho e por execução do app, não em
todo terminal.

![O seletor de shell do terminal em Configurações → Layout e terminal](../../screenshots/settings-terminal-shell.webp)

**Windows** escolhe entre PowerShell, PowerShell Core (`pwsh`), `cmd`, Git Bash,
WSL ou um executável próprio, no mesmo lugar. Lá, o *Padrão do sistema* é o
`%COMSPEC%`.

**Um terminal com outro shell.** O **▾** ao lado do **+** da lista de terminais
abre *Novo terminal com…*: os mesmos shells — o padrão do sistema, todo shell
utilizável de `/etc/shells` ou as opções do Windows — com o padrão de hoje
marcado. Escolher um abre só aquele terminal com ele, e dividir esse terminal
abre o novo painel com o mesmo shell; o padrão nas Configurações não muda.
*Mudar o shell padrão nas Configurações…*, no fim do menu, leva direto ao
seletor acima.

## O seu PATH

O shell sobe como **shell de login**, igual ao Terminal.app ou ao iTerm, então
`~/.zprofile`, `~/.zlogin`, `~/.bash_profile` e a configuração de login do fish
são executados. Isso importa porque gerenciadores de versão e o `brew shellenv`
costumam se instalar ali — uma ferramenta como `fvm`, `nvm` ou `pyenv` que
funciona no seu terminal funciona aqui também. Shells conhecidos (sh, bash, zsh,
ksh, fish, tcsh, nu…) recebem a flag de login; um shell personalizado que o
GitHuttBr não reconhece abre sem argumentos, já que uma flag desconhecida poderia
impedi-lo de iniciar.

O GitHuttBr também pergunta ao seu shell de login qual é o `PATH` real na
inicialização e o mescla em tudo o que dispara — hooks do git, tarefas de
[Rodar e depurar](launch.md), o terminal —, porque um app gráfico aberto pelo
Dock não herda quase nada. Ele pergunta ao mesmo shell que o terminal abre por
padrão, então uma ferramenta que só o `~/.config/fish/config.fish` põe no `PATH`
é encontrada também por um hook do husky.

Os limites:

- O `PATH` é lido do seu shell **padrão do sistema**, não de um shell escolhido
  nas Configurações, e só na inicialização: depois de um `chsh`, os hooks veem o
  `PATH` do shell novo quando você sair e entrar de novo na sessão.
- As tarefas de Rodar e depurar são escritas em sintaxe de shell POSIX
  (`a && b`, `( … )`), então rodam no seu shell só quando ele é compatível com sh
  (bash, zsh, ksh, dash…). Para quem usa fish, nu ou tcsh, elas rodam no zsh
  (macOS) ou no bash (Linux), com o `PATH` lido do seu próprio shell — e não como
  shell de login, para que um profile do sistema que redefine o `PATH` (Debian,
  Ubuntu) não o jogue fora.
- tcsh, nu e xonsh não podem ser consultados sobre o `PATH` do mesmo jeito; para
  eles, o `PATH` é lido do zsh ou do bash, então só o que os profiles desses
  shells definem é encontrado.

Se um comando continuar não sendo encontrado, confira se ele está no `PATH` de
um shell de login, e não só no de um interativo.

## Tema e Oh My Posh

O visual do terminal (tema, tamanho e família da fonte) fica em
Configurações → Temas → Tema do terminal e vale na hora para todas as sessões.

Se o [Oh My Posh](https://ohmyposh.dev) estiver instalado, a seção de tema do
terminal também lista todo `*.omp.json` em `%POSH_THEMES_PATH%`, com prévia ao
vivo — escolher um o injeta como `POSH_THEME` nos terminais novos, então um
simples `oh-my-posh init pwsh` no seu profile já o usa. Um caminho próprio de
`.omp.json` também funciona; deixar o campo em Padrão mantém o que o seu
shell/profile ou o `POSH_THEME` global já definem. Sessões abertas mantêm o tema
com que foram criadas — feche e reabra um terminal para aplicar o novo. Os
glifos do prompt precisam de uma Nerd Font na família de fonte do terminal (por
exemplo `CaskaydiaMono Nerd Font`), senão os ícones aparecem como quadradinhos.

Sobre velocidade: o Oh My Posh roda o binário dele uma vez por prompt — por
volta de 100–200 ms no Windows, mais em temas com segmento de git num repositório
grande — e isso aparece como uma pausa curta antes de cada prompt, não como
lentidão do GitHuttBr. Temas sem segmento de git são os mais rápidos. O estilo de
previsão do PowerShell também pesa: `-PredictionViewStyle InlineView` repinta uma
área pequena a cada tecla, enquanto `ListView` redesenha um bloco inteiro.

Qualquer coisa que você rode aqui é invisível para o travamento interno do GitHuttBr,
então um `git rebase` longo digitado à mão e um clique na interface ainda podem
colidir — o app se atualiza a partir do disco quando o terminal muda alguma coisa.

**Veja também:** [Rodar e depurar](launch.md) · [Hooks](hooks.md)
