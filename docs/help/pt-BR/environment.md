---
title: Verificação do ambiente
category: Comece por aqui
order: 6
summary: Do que o GitHuttBr depende fora da própria instalação — git, LFS, terminal nativo, credential helper do git, GitHub CLI e observação de arquivos — verificado num só lugar.
keywords: git não encontrado spawn git ENOENT instalar git windows winget ambiente environment doctor diagnóstico saúde verificação versão do git lfs node-pty terminal modo básico credential helper store gh github cli escopos workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Verificação do ambiente

Algumas falhas não têm nada a ver com o repositório. Elas vêm da máquina: um
git velho demais para o login de perfil, um terminal que caiu sem aviso para o
modo básico, um login do GitHub CLI que não pode enviar arquivos de workflow.
Cada uma aparece depois como um erro vago, no meio de outra coisa.
**Configurações → Ambiente** (também *Configurações: Ambiente* na paleta de
comandos) verifica tudo isso antes.

O [doctor do repositório](repo-settings.md) responde outra pergunta: se *este
repositório* consegue ser compilado aqui, a partir do que o `.githuttbr.json` dele
pede. A verificação do ambiente cobre o próprio app e é igual para todos os
repositórios.

![Verificações de ambiente nas configurações](../../screenshots/settings-environment.webp)

## Quando falta o git

O GitHuttBr usa o git instalado no seu computador e não traz um próprio. Sem um
git no `PATH`, toda ação falha, e o erro cru, `spawn git ENOENT`, não diz por quê.
Por isso o app procura o git toda vez que abre. Quando não acha, uma faixa
vermelha no topo da janela avisa. Ela oferece o comando de instalação quando a
plataforma tem um óbvio (`winget install --id Git.Git -e` no Windows,
`xcode-select --install` no macOS), o botão **Baixar o Git**, que abre a página de
download do git, e o botão **Ambiente**, que abre esta página. Um erro que ainda
chegue a uma notificação é explicado do mesmo jeito.

![A faixa no topo quando o git não é encontrado, no Windows](../../screenshots/git-missing.webp)

Um repositório cuja pasta sumiu — movida, renomeada, apagada ou num disco que não
está conectado — falha com o mesmo erro cru. O GitHuttBr confere a pasta primeiro
e diz isso, para ninguém reinstalar o git por causa de uma pasta que falta.

No Windows, as causas mais comuns são:

- O Git for Windows nunca foi instalado. O GitHub Desktop, por exemplo, usa uma
  cópia privada do git que outros programas não enxergam.
- O instalador foi configurado com *Use Git from Git Bash only*. O GitHuttBr ainda
  encontra o git na pasta de instalação (veja abaixo), mas outros programas não.
  Para corrigir, rode o instalador de novo e escolha a opção que põe o git na
  linha de comando também para programas de terceiros (*Git from the command line
  and also from 3rd-party software*).
- O git foi instalado com o GitHuttBr já aberto.

Um programa no Windows fica com o `PATH` com que abriu. Então, depois de instalar
o git, clique em **Verificar de novo** na faixa — sem reiniciar. O GitHuttBr relê
o `PATH` atual no registro e também procura nas pastas que os instaladores do Git
usam (`Program Files\Git\cmd`, `AppData\Local\Programs\Git\cmd`, `shims` do
Scoop), o que também cobre a instalação *Git Bash only*. Quando o git aparece, os
repositórios abertos carregam de novo. Se uma ação falhar por falta do git nesse
meio-tempo, o app faz a mesma busca sozinho: repete uma leitura uma vez e deixa
uma escrita para você rodar de novo.

No macOS e no Linux, **Verificar de novo** só encontra um git numa pasta que já
estava no `PATH` quando o app abriu, que é onde o Homebrew e o gerenciador de
pacotes do sistema o colocam. Em qualquer outro lugar, reinicie o app. Rode
`where git` (Windows) ou `command -v git` (macOS, Linux) num terminal novo para
ver qual git o sistema encontra.

## O que é verificado

| Linha | Verde quer dizer | Amarelo ou vermelho quer dizer |
|-------|------------------|-------------------------------|
| **Git** | git 2.31 ou mais novo está no `PATH` | Mais velho que 2.31: a conta de um [perfil](profiles.md) não consegue entrar para fetch e push. Ausente: nada funciona até instalar o git |
| **Git LFS** | `git lfs` está instalado | Não instalado. Só repositórios que guardam arquivos no LFS precisam dele |
| **Terminal** | O terminal nativo carregou | O [terminal](terminal.md) roda no modo básico: sem cores, sem redimensionar, sem programas em tela cheia |
| **Credential helper** | O git tem um helper para as senhas HTTPS — global, ou para hosts específicos (o que o `gh auth setup-git` configura) | Nenhum helper, então o git fora do GitHuttBr pede toda vez. Ou `store`, que guarda as senhas em texto puro. Veja [Credential helper](credentials.md) |
| **GitHub CLI** | O `gh` está conectado com o escopo `workflow` | Conectado sem ele: o GitHub recusa qualquer push que altere `.github/workflows` |
| **Observação de arquivos** (Linux) | O limite do inotify é de pelo menos 65.536 | Um limite menor se esgota com alguns repositórios grandes abertos, e pastas novas param de atualizar o status |

Uma linha que não se aplica fica de fora: o GitHub CLI quando não está instalado
ou conectado, e a observação de arquivos no macOS e no Windows.

## Corrigindo o que ela encontra

Quando há correção, a linha mostra um comando com botão de copiar. Por exemplo,
`gh auth refresh -h github.com -s workflow` adiciona o escopo que falta, e uma
linha de `sysctl` aumenta o limite do inotify. **A página nunca roda nada
sozinha.** Algumas correções pedem `sudo` ou mudam a configuração global, e cabe
a você ler antes de rodar. Depois de rodar uma, clique em **Verificar de novo**.

## Limites

- Ela verifica o que o app enxerga do próprio processo. Um perfil de shell que
  muda o `PATH` só dentro do seu terminal pode fazer os dois discordarem.
- A linha do GitHub CLI reflete o login do próprio `gh`, não as contas
  conectadas em **Configurações → Contas conectadas**. São credenciais separadas. Se
  faltar o escopo `workflow` numa delas, o efeito é um push recusado.
- Ela informa o que está instalado. Não instala nem atualiza nada.
- Além do `PATH`, ela procura o git só nas pastas de instalação padrão. A cópia
  privada do GitHub Desktop e as instalações portáteis não são encontradas até a
  pasta delas estar no `PATH`.
