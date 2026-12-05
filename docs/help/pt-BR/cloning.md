---
title: Clonagem
category: Comece por aqui
order: 2
summary: Clone de uma URL ou direto do seu host — e reduza o que vem junto quando o repositório é enorme.
keywords: clone clonar segundo plano background cancelar abortar vários múltiplos lote muitos repositórios selecionar todos shallow raso depth profundidade partial parcial filter blob none single branch submodules recursive ls-remote seletor de branch unshallow monorepo
source: 3d1c83f48c0ab8c3b0c306e31dac1f19ca9349aa
---

# Clonagem

**Novo repositório → Clonar**, ou `⌘K` → *Clonar*. Cole uma URL, ou entre no
GitHub, GitLab, Bitbucket ou Azure DevOps e escolha entre os seus próprios
repositórios — o token do [perfil](profiles.md) escolhido é usado para o clone e
depois descartado, nunca escrito no `.git/config`.

O **seletor de perfil** do diálogo define uma conta para o trabalho inteiro: a
aba do host lista os repositórios como esse perfil, o clone se autentica como
ele, e o novo repositório fica vinculado a ele, então os fetches, pull requests e
CI seguintes rodam com a mesma conta. Trocar o seletor recarrega a lista.

Um ponto na aba de um host quer dizer que o perfil escolhido tem esse host
configurado — um token, ou um vínculo com o gerenciador de credenciais do git ou
com o GitHub CLI —, como em **Configurações → Contas conectadas**. No Azure
DevOps, que lista repositórios por organização, a organização do perfil já vem
preenchida e listada; se a conta participa de várias, elas aparecem numa lista
para escolher. O Azure só informa as organizações de uma conta com um token
válido para todas — um token restrito a uma organização recebe só a do perfil.

Um repositório que já está nesta máquina — um que o GitHuttBr abriu ou achou
numa pasta varrida — ganha o selo **Já clonado**, com o caminho ao passar o
mouse, e escolhê-lo mostra um aviso acima de **Clonar**. É um aviso, não uma
recusa: às vezes uma segunda cópia é o objetivo — por isso **Selecionar todos os
exibidos** os deixa desmarcados; marque um você mesmo para cloná-lo de novo. A comparação é pelo endereço do
origin, em qualquer grafia (https ou ssh, qualquer uma das três do Azure); um
clone feito fora do app, numa pasta que ele nunca viu, passa despercebido.

O clone se autentica com o token desse perfil para o host — num servidor
auto-hospedado, o que ele salvou para aquele servidor — ou, sem token, com o
login que ele vinculou (a conta do GitHub CLI, ou uma que o gerenciador de
credenciais do git guarda). Um perfil sem nenhum dos dois clona anonimamente;
ele nunca recorre à credencial do perfil ativo, e o gerenciador do git não fica
livre para escolher uma conta: para aquele host, o clone e a lista de branches
desligam os credential helpers e o askpass do git, então um repositório privado
falha ao clonar em vez de entrar com qualquer conta que o gerenciador de
credenciais da máquina tenha. Clonar → URL não tem aba de host, então o provedor
é lido do próprio endereço: github.com, gitlab.com, bitbucket.org, Azure DevOps,
ou um endereço sob um servidor que algum perfil configura (um GitHub Enterprise
Server, um GitLab self-managed, Forgejo, um Bitbucket Data Center — comparado
pela base completa, porta e caminho incluídos) é autenticado como o perfil
escolhido, ou clonado anonimamente do mesmo jeito quando ele não tem nada para
aquele servidor. Só um endereço que nenhum perfil poderia atender é clonado como
o próprio git faria, gerenciador de credenciais incluído. O modo anônimo
funciona em qualquer git; entrar com token exige git 2.31 ou mais novo. Uma coisa
que essa troca não alcança: uma entrada do host no `~/.netrc` continua sendo
lida pela camada HTTP do git. Com um perfil escolhido, um endereço cujo host o
git interpreta como um servidor diferente do que o app interpreta — um nome
internacionalizado, uma abreviação numérica como `127.1`, um caractere
codificado — é recusado com uma mensagem; escreva o host na forma usual. Um
caminho que contém `;` (ou `%3B`) não é associado a nenhum servidor e não recebe
token.

O token é oferecido só ao seu próprio servidor — inclusive aos submódulos que um
clone com `--recurse-submodules` busca — e ao servidor inteiro, então um
redirecionamento de `/group/app` para `/group/app.git` o mantém e o Git LFS o
recebe para os objetos do repositório. Um servidor é o seu endereço até a sua
base: o host inteiro para um servidor na raiz, e tudo sob o caminho de contexto
para um como um Data Center em `https://git.example.com/bitbucket`. Um submódulo
em outro servidor do mesmo endereço é respondido como o git responderia, não com
o token do clone. A única exceção é um servidor aninhado sob outro (um GitLab em
`https://git.example.com/` com aquele Data Center embaixo dele): enquanto o
clone do GitLab roda, os caminhos do Data Center são consultados como ninguém —
nem o token do GitLab nem o gerenciador de credenciais da máquina respondem ali,
então um submódulo privado nele falha ao clonar em vez de sair com a conta
errada. Essa exceção é decidida pelo caminho que o git pergunta: um
redirecionamento que o próprio GitLab emite para o caminho do Data Center fica
fora do que ela consegue ver (veja [Segurança](security.md)).

Escolha uma pasta-mãe e um nome; a linha abaixo dos campos mostra exatamente onde
o repositório vai parar. Uma pasta que já existe é recusada em vez de receber o
clone por cima.

## Vários repositórios de uma vez

Configurar uma máquina nova, ou baixar todos os serviços de um time, antes
significava abrir este diálogo uma vez por repositório. Numa aba de host, marque
a caixa de cada repositório que você quer, ou use **Selecionar todos os
exibidos** para levar tudo o que o filtro encontra. Clicar em qualquer ponto
da linha marca ou desmarca aquele repositório e deixa os outros como estão.

Quando a lista tem mais de uma conta ou organização — os seus repositórios e os
das organizações de que você participa —, um seletor ao lado da busca mostra só
uma delas, e **Selecionar todos os exibidos** passa a levar só os repositórios
dela. No Azure DevOps, o mesmo seletor filtra por projeto. A lista lê até mil
repositórios.

Com mais de um marcado, o diálogo clona todos na mesma pasta-mãe, cada um numa
pasta com o nome do repositório. Os caminhos aparecem listados antes de você
começar. Se dois tiverem o mesmo nome (`org-a/app` e `org-b/app`), os dois
recebem o dono no nome da pasta (`org-a-app`, `org-b-app`) em vez de disputar a
mesma pasta.

![A aba GitHub do diálogo de clone com três repositórios marcados, as pastas onde vão parar listadas sob a pasta-mãe e um botão Clonar 3 repositórios](../../screenshots/clone-multi-select.webp)

O lote vai direto para a bandeja no canto. Três clones rodam ao mesmo tempo e o
resto espera como *Na fila*; cada um tem o seu próprio cancelar. Cada
repositório abre numa aba assim que termina.

Limites:
- **Branch para checkout** fica oculto num lote: um nome de branch não significa
  nada entre repositórios diferentes, então cada um recebe a sua branch padrão.
  As outras opções de Avançado (parcial, raso, branch única, submódulos) valem
  para todos.
- A seleção múltipla só funciona nas abas de host. A aba URL aceita uma URL só.
- Uma falha não para as outras. Um repositório cuja pasta já existe falha com o
  seu próprio erro e o resto segue em frente.

## Avançado — estreitando o clone

Tudo em **Avançado** vem desligado: deixe como está e você recebe um clone
comum e completo. Essas opções ganham seu lugar em repositórios onde "completo"
significa vinte minutos e vários gigabytes.

![O diálogo de clone com Avançado aberto: parcial, raso, branch única, submódulos e um seletor de branch](../../screenshots/clone-advanced.webp)

| Opção | O que o git faz | O que custa |
|--------|---------------|---------------|
| **Clone parcial** | `--filter=blob:none` | Histórico completo, sem conteúdo de arquivo. Os blobs chegam sob demanda, então abrir um arquivo antigo exige rede. |
| **Clone raso** | `--depth=N` | Só os N commits mais recentes existem. Blame, log, bisect e range-diff param no corte. |
| **Somente uma branch** | `--single-branch` | As outras branches ficam no remote até você buscá-las. |
| **Clonar submódulos** | `--recurse-submodules` | Todo submódulo também é feito checkout — mais tempo agora, nenhum diretório faltando depois. |
| **Branch para checkout** | `--branch <name>` | Começa nessa branch em vez da padrão do remote. |

**Parcial antes de raso.** Um clone parcial mantém todos os commits — o
histórico continua pesquisável, e só o conteúdo dos arquivos é buscado
preguiçosamente. Um clone raso realmente descarta histórico: o `git log` termina
no corte e o blame não enxerga além dele. Se você está clonando um monorepo para
trabalhar nele, parcial costuma ser o que você quer.

O raso é reversível: `git fetch --unshallow` no [terminal](terminal.md) preenche
o histórico de volta.

### Escolhendo a branch

Digite um nome de branch, ou aperte **Listar branches** para perguntar ao remote
o que ele tem (`git ls-remote --heads`) e escolher num dropdown. Isso é uma ida e
volta na rede, feita só quando você aperta o botão — nada é consultado enquanto
você digita.

Se a listagem falhar — uma URL privada ainda sem token, um erro de digitação, sem
rede — o campo continua sendo uma caixa de texto simples e o próprio clone
reporta o erro real.

### Duas notas sobre as flags

- **`--depth` implica `--single-branch`.** Com um clone raso, deixar *Somente uma
  branch* desmarcado é o que pede as outras branches de volta
  (`--no-single-branch`), e é por isso que a dica embaixo dela muda.
- **Clonar uma pasta local** normalmente ignora o `--depth` por completo, porque o
  git faz hardlink do banco de objetos em vez de buscar. O GitHuttBr clona por uma
  URL `file://` quando você pede uma cópia rasa de um repositório local, então a
  profundidade que você pediu é a profundidade que você recebe.

## Progresso, segundo plano e cancelamento

A barra reporta o que o git reporta: contando, comprimindo, recebendo,
resolvendo, fazendo checkout. Uma etapa que não consegue informar um total mostra
uma barra indeterminada em vez de uma porcentagem falsa.

Um clone grande leva minutos, e um clique perdido fora do diálogo antes custava
tudo isso. Agora fechar o diálogo — **Executar em segundo plano**, `Esc`, o ✕ ou
um clique fora — só o esconde: o clone continua e vai para um pequeno cartão no
canto inferior, com a mesma barra de progresso. Você pode começar outro clone
enquanto isso; cada um ganha o seu cartão.

![A bandeja de clones no canto inferior: três clones recebendo, resolvendo e contando, um quarto na fila, cada um com seu botão de cancelar](../../screenshots/clone-tray.webp)

Escolheu o repositório errado? **Cancelar clone** no diálogo, ou o ✕ no cartão,
para o git e apaga a pasta escrita pela metade. Nada mais é tocado — a pasta não
existia antes de o clone começar, e isso é verificado logo no início. Um clone
cancelado não pode ser retomado; começar de novo começa do zero.

Quando termina, o novo repositório abre numa aba, fixado ao perfil com que você
clonou, esteja o diálogo ainda aberto ou não.

Os clones rodam dentro do app, então sair do GitHuttBr os interrompe. A saída não
espera a limpeza, então a pasta escrita pela metade pode ficar para trás — apague-a
antes de clonar ali de novo, já que o diálogo recusa uma pasta que existe.
