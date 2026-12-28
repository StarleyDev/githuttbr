---
title: Editor externo
category: Ferramentas de workspace
order: 95
summary: Mande um repositório, um arquivo ou uma linha de código para o editor em que você realmente escreve.
keywords: editor vscode code cursor windsurf devin desktop zed sublime jetbrains intellij webstorm xcode abrir no editor linha coluna comando personalizado argv
source: 115f0dce0e5c24cdc2b0982e7703f8d46907d922
---

# Editor externo

Um cliente Git é onde você lê código; raramente é onde você o conserta. A
distância entre notar um problema num diff e ter o cursor naquela linha no seu
editor é uma busca de arquivo e uma rolagem — toda vez.

Aponte o GitHuttBr para o seu editor uma vez e essa distância some: clique com o
botão direito numa linha na visão de arquivo ou de blame e ela abre lá, naquela
linha.

## Escolhendo um

**Configurações → Git e sincronização → Ferramentas → Editor externo.** O dropdown lista os editores que o
GitHuttBr consegue encontrar nesta máquina — ele procura primeiro pelo comando de cada
editor e depois, no macOS, pelo bundle da aplicação em `/Applications` e
`~/Applications`. A varredura roda toda vez que você abre as Configurações, então um
editor instalado cinco minutos atrás aparece sem precisar reiniciar.

Reconhecidos de fábrica:

| Editor | Comando que ele procura |
|--------|----------------------|
| Visual Studio Code | `code`, `code-insiders` |
| Cursor | `cursor` |
| Windsurf | `windsurf` |
| Devin Desktop | `devin-desktop` (nunca um `devin` sozinho, que é outra ferramenta) |
| Zed | `zed` |
| Sublime Text | `subl` |
| IDEs da JetBrains | `idea`, `webstorm`, `pycharm`, `rustrover`, `goland`, `clion`, `rider`, `phpstorm` |
| Xcode | `xed` |

**No Linux, um editor fora do PATH.** Um editor descompactado numa pasta à sua
escolha muitas vezes não está no PATH, mas está no menu de aplicativos. O
GitHuttBr também lê as entradas `.desktop` do menu — nas pastas de dados do XDG
(`~/.local/share`, depois `/usr/local/share` e `/usr/share`, ou o que
`XDG_DATA_HOME` e `XDG_DATA_DIRS` disserem) e nos exports do Flatpak e do Snap —
e reconhece um editor pelo nome ou pelo programa que a linha `Exec=` inicia. Uma
entrada marcada como oculta ou para não ser exibida, ou cujo programa de
`TryExec=` não existe, não conta. Para uma versão do VS Code como o Devin Desktop, prefere o comando em
`bin/` ao lado desse programa, porque só ele consegue pular para uma linha. As
entradas são lidas como texto e nada nelas é executado; uma entrada que precisa
de argumentos extras para abrir o editor (um `flatpak run …` do Flatpak) é
ignorada, então essa instalação ainda precisa do comando no PATH. No macOS, um
`Devin.app` só conta quando o `product.json` dele indica o Devin Desktop, para
que um app sem relação com o mesmo nome nunca seja o aberto.

## O limite que vale conhecer

**Pular para uma linha precisa do comando do editor, não do ícone dele.** Um bundle
`.app` do macOS é lançado através do `open`, que aceita um caminho e mais nada — então
um editor encontrado só como bundle abre o arquivo no topo, e o GitHuttBr diz isso
embaixo do dropdown em vez de fingir o contrário.

O conserto é do lado do editor: o *Shell Command: Install 'code' command in PATH* do
VS Code, o symlink `subl` do Sublime, o *Toolbox → Settings → Shell scripts* da
JetBrains. Assim que o comando existir, escolha o editor de novo e o pulo para a
linha funciona.

## Onde as ações aparecem

| Superfície | O que ela abre |
|---------|---------------|
| Aba do repo, repo na barra lateral, barra de status | A pasta do repositório |
| Árvore de arquivos, arquivos de commit, arquivos de stash, compositor de commit | Aquele arquivo |
| O ícone no fim da linha na árvore de arquivos | Aquele arquivo, em um clique |
| Botão direito numa linha na visão de **arquivo** | O arquivo, naquela linha |
| Botão direito numa linha na visão de **blame** | O arquivo, naquela linha |
| Um `.xcodeproj` ou outro pacote na árvore de arquivos | O pacote, no app que o abre |

As ações de linha só aparecem onde o número da linha ainda significa alguma coisa:
um arquivo mostrado num commit antigo, ou um blame rebobinado para uma revisão
anterior, tem linhas que não correspondem mais ao que está em disco, então o GitHuttBr
não oferece pulo ali em vez de te mandar para o lugar errado.

## Projetos do Xcode e outros pacotes

`MyApp.xcodeproj` é um diretório. O Git sabe disso, e a árvore de arquivos
também sabia — até começar a atrapalhar: expandi-lo para achar
`project.pbxproj`, `project.xcworkspace` e uma pasta por desenvolvedor dentro de
`xcuserdata` são três cliques de ruído por algo que você nunca ia editar na mão.

Agora eles aparecem com um ícone de pacote e **clicar na linha abre o pacote**,
como um duplo clique no Finder faria. A seta continua ali, então na única vez em
que você *precisa* do `project.pbxproj` — um conflito de merge, quase sempre —
você desce nele como antes.

Reconhecidos: `.xcodeproj`, `.xcworkspace`, `.xcframework`, `.framework`,
`.app`, `.appex`, `.dSYM`, `.playground`, `.xcuserdatad`.

**Não** reconhecidos, de propósito: `.xcassets` e `.lproj`. Também são pacotes,
mas as pessoas editam os arquivos lá dentro, então fechá-los custaria mais do
que economiza.

### Os limites

**O pacote abre pelo sistema, não pelo seu editor.** Um `.xcodeproj` entregue a
um editor de texto abre como uma pasta de property lists, que não é o que quem
clicou queria — então o GitHuttBr entrega ao que o sistema associa a ele, o que num
Mac com Xcode instalado é o Xcode. Sua escolha de editor não muda; ela continua
valendo para qualquer arquivo comum.

**É uma convenção de nomes, não uma marca do sistema de arquivos.** O GitHuttBr
olha a extensão, então um diretório que você chamou de `notes.app` também fecha,
e no Linux ou Windows — onde são pastas comuns — clicar abre o gerenciador de
arquivos em vez de uma IDE.

## Um comando seu

Escolha **Comando personalizado** para qualquer coisa fora da tabela — um script
wrapper, um lançador de desenvolvimento remoto, um editor de terminal iniciado pelo
seu próprio shim.

| Campo | Significado |
|-------|---------|
| Comando | O executável a rodar. Sem shell, então nada de `&&`, pipes ou globs. |
| Nome | Como as entradas de menu vão chamá-lo. |
| Argumentos para um arquivo | Template de argv, ex.: `-g {path}:{line}:{col}` |
| Argumentos para uma pasta | Template de argv, normalmente só `{path}` |

Os templates são divididos em espaços e cada token é substituído uma vez — um
caminho com espaço continua sendo um argumento só, e nada é re-parseado depois,
então um nome de arquivo nunca pode virar sintaxe. Quatro marcadores: `{path}`,
`{line}`, `{col}`, `{repo}`.

Um marcador sem valor leva a flag dele junto: `--line {line} {path}` rodado sem
linha vira apenas o caminho, nunca um `--line` solto que engoliria o nome do arquivo
como argumento. Um template sem `{line}` simplesmente significa que o GitHuttBr não vai
oferecer ações precisas por linha para aquele editor.

## O que isto não é

Isto não é a configuração de ["Abrir com" um app](repo-settings.md), que mostra o
seletor do sistema e lembra um app para abrir *qualquer coisa* — uma imagem, um PDF,
uma pasta no Finder. O editor é o mais específico dos dois, então onde os dois estão
configurados o editor ganha no ícone de fim de linha da árvore de arquivos; os dois
continuam listados no menu de botão direito.

O GitHuttBr nunca lança o seu editor sozinho, e fechar o GitHuttBr nunca o fecha: o
editor é iniciado destacado, como um processo próprio.
