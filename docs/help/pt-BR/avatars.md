---
title: Avatares de autor
category: Deixe do seu jeito
order: 103
summary: Fotos do Gravatar, depois as fotos de perfil do GitHub, depois um avatar blob gerado — e um rosto na barra de título que reage ao repositório.
keywords: avatar avatares gravatar github noreply foto de perfil enterprise ghes blobatar autor foto imagem identicon rosto offline privacidade e-mail hash humor expressão animação movimento triste irritado contente pensativo assustado incerto doente sonolento desanexado stash adormecido
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Avatares de autor

Uma lista de commits é um muro de nomes, e nomes se leem devagar. Uma imagem ao
lado de cada um transforma «quem escreveu isso» em algo que você responde de
relance. O GitHuttBr coloca uma em cada autor que mostra: na coluna de autor do
grafo, nos detalhes do commit ao lado do autor e de cada coautor, no seletor de
coautores enquanto você escreve, no alternador de perfis e ao lado de cada perfil
nas Configurações.

## De onde vem a imagem

Três fontes, tentadas nessa ordem. A primeira que tiver uma imagem vence:

| Fonte | Quando é usada |
|---|---|
| **Gravatar** | O e-mail do commit tem conta no Gravatar. Buscada por HTTPS, a partir de um hash SHA-256 do e-mail em minúsculas. Pulada para endereços noreply do GitHub, que ninguém cadastra lá. |
| **GitHub** | O e-mail é um endereço noreply do GitHub, ou o repositório está no GitHub ou num GitHub Enterprise Server para o qual seu perfil tem um token, e o e-mail pertence a uma conta de lá. |
| **Avatar gerado** | Todo o resto — sem foto em lugar nenhum, sem rede, ou com as buscas desligadas. Desenhado localmente a partir do e-mail, nunca baixado. |

O Gravatar vem primeiro porque custa só uma requisição de imagem, e um endereço que
alguém cadastrou lá carrega uma foto escolhida exatamente para isso. O GitHub vem
em segundo porque, para a maioria dos endereços, precisa de uma chamada à API.

### Como o GitHub encontra a imagem

Um commit guarda um nome e um e-mail, nunca uma conta, então a imagem tem de ser
encontrada a partir do e-mail. Há dois caminhos, conforme o endereço:

- **Um endereço noreply** — `12345+login@users.noreply.github.com`, ou o mais
  antigo `login@users.noreply.github.com` — já diz qual é a conta. O GitHuttBr o
  transforma direto no endereço da imagem (`avatars.githubusercontent.com/u/12345`,
  ou `github.com/login.png` na forma antiga) e carrega só a imagem. Sem token, sem
  chamada à API, e funciona em qualquer repositório, esteja hospedado onde estiver.
- **Qualquer outro endereço** é consultado no próprio servidor do repositório, com
  o token do seu perfil para esse servidor: o GitHuttBr pede um commit desse autor
  (`GET /repos/{owner}/{repo}/commits/{sha}`, ou, quando esse commit ainda não foi
  enviado, o commit mais recente com esse e-mail), e o servidor responde com a
  conta a que ele pertence — o mesmo que ele faz para desenhar o commit no próprio
  site. Isso só encontra uma conta quando o e-mail está **adicionado e verificado
  nessa conta**. Um endereço pessoal com que você faz commits mas nunca adicionou
  ao GitHub não está ligado a você lá, e nenhum cliente consegue encontrá-lo.

O grafo pergunta em lotes — uma requisição por repositório para todos os autores
na tela, cada autor uma vez — e no máximo quatro requisições ao mesmo tempo. Se o
servidor disser que o limite de requisições acabou, o GitHuttBr para de perguntar
a esse servidor até o horário que ele informar, e tenta de novo depois.

**As fotos do GitHub aparecem quando seus tokens são desbloqueados.** Os tokens
salvos no keychain ficam criptografados até você fazer algo que precise de um —
abrir as Configurações, dar push, listar pull requests. Desenhar uma imagem não é
uma dessas coisas: nunca abre sozinho o pedido do keychain, então logo depois de
abrir o app os autores ficam com o Gravatar ou com o rosto gerado, e o seu avatar
da barra de título com o gerado. No momento em que os tokens são desbloqueados, as
imagens que esperavam por eles perguntam de novo — no grafo e na barra de título.

Até lá, o GitHuttBr não consegue saber quais servidores têm um token salvo sem
descriptografar o armazenamento, e um token salvo tem prioridade sobre um login da
máquina (o credential helper do git ou o GitHub CLI) — então, enquanto existir um
armazenamento criptografado que possa guardar um, ele espera o desbloqueio em vez
de perguntar ao GitHub como o que pode ser outra conta. **Isso inclui um perfil
conectado só por um login da máquina**, quando o mesmo computador guardou outros
segredos no keychain (uma chave de IA, o token de outro perfil): as fotos do GitHub
dele chegam depois do primeiro desbloqueio, não na abertura. Endereços noreply não
precisam de token e aparecem na hora.

Quando não há armazenamento criptografado a esperar — nada salvo no keychain, ou o
keychain recusado (na explicação inicial ou em **Configurações → Segurança e
confirmações**) —, o login da máquina e qualquer token que você digitou nesta
sessão são tudo o que existe, e são usados desde o início. Um keychain ligado mas
indisponível neste sistema (um desktop Linux sem Secret Service) só é descoberto
na primeira tentativa real de desbloqueio — desenhar uma imagem nunca pergunta nada
ao keyring, porque no macOS essa pergunta já é o próprio pedido —, então ali as
imagens esperam o primeiro push, a primeira listagem de pull requests ou visita às
Configurações, e então usam o login da máquina. Um token que você digitou enquanto
o keychain estava indisponível vive só na memória durante a sessão, e é usado na
hora.

O que voltou fica guardado: na memória durante a sessão, e em disco em
`github-avatars.json` na pasta de dados do GitHuttBr — uma imagem encontrada por 7
dias, «sem conta» por um dia. «Sem conta» só é registrado quando o servidor mostrou
um commit com esse e-mail cujo autor não é conta nenhuma. **Nenhum commit com esse
e-mail neste repositório** — um autor que só fez push em outro lugar — não prova
nada sobre a conta — e muda no próximo push do autor —, então só segura a busca
neste repositório por dez minutos e nunca é registrado como «sem conta»; o mesmo
autor ainda ganha a foto no próximo repositório. Um **404** também não diz nada
sobre o autor — o GitHub dá a mesma resposta para um repositório privado que seu
token não enxerga, ou para um cujo SSO ele não tem autorização —, então o GitHuttBr
não registra nada e deixa esse repositório quieto por dez minutos, enquanto os
mesmos autores em repositórios que você enxerga continuam ganhando a foto. Um
**repositório vazio** (409) fica quieto por dez minutos do mesmo jeito. O arquivo é
indexado por um hash SHA-256 do servidor e do e-mail, com um sal por instalação,
então não guarda nenhum endereço de forma legível. **Mas ele nomeia as contas**:
uma imagem encontrada é guardada como o seu endereço, e o endereço de uma foto do
GitHub carrega o id numérico da conta (`avatars.githubusercontent.com/u/12345`),
que qualquer um consegue transformar de volta num login. Então o arquivo diz quais
contas do GitHub este computador desenhou — não por qual e-mail. Só a sua conta de
usuário consegue lê-lo, e apagá-lo é sempre seguro: as imagens são pedidas de novo.

O avatar gerado é uma criaturinha, não um quadrado colorido: o mesmo e-mail produz
sempre a mesma forma e as mesmas cores, então um autor continua reconhecível entre
repositórios e entre reinícios. Dois e-mails diferentes praticamente nunca colidem.
Ele é desenhado pelo [blobatar](https://github.com/Alain00/blobatar) (MIT) e não
precisa de rede nenhuma — um repositório cheio de autores sem Gravatar ainda recebe
um conjunto completo de rostos distinguíveis, offline, na primeira pintura.

Como a semente é o **e-mail do commit**, um autor que commita com dois endereços
ganha dois avatares. Isso é deliberado — é o mesmo sinal que a coluna de autor do
grafo dá, e é normalmente assim que você percebe uma conta de máquina ou um
`user.email` mal configurado. Corrija com
[atributos de autor](attributes.md) se os dois endereços forem de fato a mesma
pessoa.

## O rosto na barra de título

O avatar ao lado do nome do seu perfil é o único avatar do GitHuttBr que representa
**você, neste repositório, agora** — então é o único que reage ao estado do
repositório. Ele faz uma cara quando tem algo, e fica neutro o resto do tempo.

![O avatar da barra de título com seu rosto irritado](../../screenshots/avatar-mood.webp)

A que ele reage, do pior para baixo: arquivos deixados em conflito; um merge,
rebase, cherry-pick ou revert que ninguém disse ao git como terminar; um HEAD
desanexado — assustado quando há trabalho não commitado embaixo, apenas em dúvida
quando não há; commits se acumulando sem push, ou sem pull do remoto; alterações
se acumulando sem commit; uma gaveta de stashes que ninguém abre; e um repositório
onde nada chegou há um mês.

O pior vence: um repositório com conflitos *e* quarenta commits sem push usa os
conflitos. Passe o mouse sobre o avatar e a dica diz exatamente o que causou o
rosto — uma imagem que muda sem motivo declarado é um enigma, não um sinal. O que
se lê é a dica; o rosto só faz você olhar.

Os limites são altos de propósito. Um rosto que fica preocupado com um único commit
sem push fica preocupado para sempre, e um sinal permanente é um sinal que se
aprende a não ler. Um branch sem upstream fica neutro em vez de contente:
«sincronizado» não é uma afirmação possível sobre um branch que ninguém enviou.

**Isto é decoração, não instrumentação.** A barra de status carrega as contagens
reais, e é nela que se deve acreditar. O rosto só diz *tem algo aí*, de relance.

### Movimento

O avatar da barra de título respira e pisca por conta própria. Desligue em
**Configurações → Layout e terminal → Animar o avatar do perfil** — a expressão continua
seguindo o repositório, só para de se mover. O movimento também é dispensado
automaticamente quando o seu sistema pede movimento reduzido.

Só este avatar anima. Um avatar animado precisa ser desenhado como SVG vivo em vez
de imagem em cache, o que é aceitável para um e desperdício para as várias centenas
que um grafo desenha ao rolar.

## A imagem do seu perfil

O avatar da barra de título e da lista de perfis é seu, então você pode escolhê-lo.
Clique na foto do cartão do perfil em **Configurações → Perfil e identidade** — o
selo de lápis a identifica — e o editor de avatar abre logo abaixo, com cinco fontes:

| Fonte | O que mostra |
|---|---|
| **Automático** | O padrão: seu Gravatar do e-mail git do perfil, senão a foto da conta do GitHub a que o perfil está conectado (primeiro o github.com, depois qualquer Enterprise Server para o qual ele tenha um token), senão o rosto gerado — o que reage ao repositório. |
| **Da integração** | A foto da conta GitHub ou GitLab a que este perfil está conectado em Contas conectadas. Desabilitado até haver uma. |
| **Ícone** | Um de 24 símbolos, na cor que você escolher. |
| **Imagem** | Um arquivo que você escolhe — PNG ou JPEG. É recortado no quadrado central, reduzido para 256 px e guardado neste computador, na pasta de dados do GitHuttBr, não no arquivo de configurações. Até 1 MB e 4096 px por lado: uma foto direto da câmera do celular costuma ser maior, então reduza antes. |
| **Do repositório** | Um ícone ou logo encontrado num dos repositórios do perfil — o do app ou o da empresa — copiado para o perfil como uma imagem. |

A imagem vai junto em **Configurações → Dados e backup → Exportar configurações** e volta na importação;
apagar o perfil apaga a imagem.

![Configurações → Perfil e identidade → Avatar em Ícone: um foguete sobre fundo azul, com a
grade de ícones e as cores](../../screenshots/profile-avatar.webp)

### Um ícone do repositório

Um perfil de trabalho costuma ter uma imagem pronta: o ícone do app ou da empresa,
guardado no repositório. **Do repositório** lista os mais prováveis dos
repositórios **vinculados ao perfil** (ou, sem nenhum vinculado, do que está
aberto):

- primeiro o ícone do app (`icon.png`, `Resources/icon.png`);
- o `AppIcon.appiconset` do iOS no **maior** tamanho, e o ícone de launcher do
  Android (`mipmap-*/ic_launcher.png`) na **maior** densidade;
- depois os logos e outras imagens com nome de ícone.

Embaixo da lista, o que ficou de fora é contado e explicado: imagens em pastas de
dependências e de build (`node_modules`, `Pods`, `build`…), os tamanhos menores
dos ícones já listados e os ícones de launcher em vetor (XML). Escolher um copia
a imagem para o perfil, reduzida para 256 px — mover, renomear ou apagar o
repositório não mexe no avatar.

Enquanto o perfil está em **Automático** e o editor de avatar está aberto, ele
sugere uma vez o ícone mais provável: *Usar o ícone de meu-app?* — **Usar**,
**Escolher outro** ou **Agora não**, que para de perguntar naquele perfil. Nada
muda até você escolher.

![Escolhendo a imagem do perfil entre os ícones de um repositório mobile](../../screenshots/profile-avatar-repo.webp)

O que ele não faz: só oferece imagens que o repositório guarda como arquivo (PNG,
JPEG, WebP, SVG e afins), não ícones gerados no build; e não acompanha o
repositório — um ícone novo lá é escolhido de novo à mão.

**Um commit nunca leva uma imagem.** Ele guarda um nome e um e-mail, e só. O GitHub
e o GitLab mostram a foto da sua conta num commit quando o e-mail dele pertence à
sua conta. Se você prefere não publicar seu endereço real, a identidade git do
perfil oferece **Usar meu e-mail noreply do GitHub** depois que a conta estiver
conectada — um endereço que o serviço mantém privado e que continua ligando seus
commits a você.

Isso vale só para os seus perfis. Os outros autores continuam com a imagem do
e-mail do commit, como descrito acima. Uma imagem escolhida, assim como uma foto do
Gravatar, não tem expressão: o rosto que reage ao repositório é o automático.

## Desligar as buscas

Dois interruptores, ambos em **Configurações → Grafo → Conteúdo da linha**:

- **Mostrar avatares** é o interruptor geral. Desligado significa nenhuma
  requisição a `gravatar.com` ou ao GitHub por uma imagem, nunca — nem adiada, nem
  em cache com nova tentativa — e os avatares continuam aparecendo, todos gerados
  localmente.
- **Usar fotos de perfil do GitHub** (ligado por padrão) desliga só a fonte do
  GitHub: os endereços noreply voltam para o Gravatar, e a API nunca é consultada
  sobre autores. O Gravatar continua funcionando.

Então são interruptores de privacidade, não de «esconder as imagens». Não existe
configuração que remova os avatares por completo.

### O que é enviado para onde

| Enviado | Para | Quando |
|---|---|---|
| SHA-256 do e-mail | `gravatar.com` | Todo autor com e-mail, a menos que Mostrar avatares esteja desligado. |
| O id da conta ou o login dentro de um endereço noreply | `avatars.githubusercontent.com` / `github.com` | Um autor noreply, a menos que um dos interruptores esteja desligado. Sem token. |
| O dono/nome do repositório, o sha de um commit e o e-mail do autor | O próprio servidor GitHub do repositório — `api.github.com` para um repositório do github.com, o próprio Enterprise Server para um hospedado lá | Um autor sem Gravatar, num repositório de um GitHub para o qual seu perfil tem um token. Com o token desse servidor e nenhum outro. |
| O token do seu perfil | O próprio servidor dele (`GET /user`) | Uma vez por sessão e por conta, para a sua própria foto na barra de título — de novo depois que você conecta outra conta. |

Um token só é enviado ao servidor para o qual foi salvo: um token do github.com
nunca vai para um Enterprise Server, o token de um Enterprise Server nunca vai para
o github.com, e um repositório em qualquer outro host não envia nada. Sem token não
há chamada à API nenhuma — clientes anônimos têm 60 requisições por hora, que um
único grafo gastaria numa rolagem. Nada vai para nenhum outro terceiro.

## Os limites

- **Uma busca no Gravatar conta ao gravatar.com que aquele e-mail foi consultado.**
  O hash não é segredo: quem tiver um e-mail candidato pode gerar o hash e comparar.
  Se a lista de autores de um repositório é algo que você preferia não entregar a
  terceiros, desligue a busca antes de abri-lo.
- **Só o GitHub, entre os hosts.** Imagens enviadas ao GitLab, Bitbucket, Azure
  DevOps ou Forgejo não são lidas para autores de commit.
- **O GitHub precisa do e-mail na conta.** A API só encontra um autor por um e-mail
  adicionado e verificado na conta dele no GitHub. Um commit feito com um endereço
  que não está — um endereço de trabalho, um erro de digitação, o padrão de uma
  máquina — fica com o Gravatar ou com o rosto gerado, e o mesmo vale para todo
  autor num repositório sem remoto no GitHub, a menos que o endereço seja noreply.
- **Tokens bloqueados seguram as fotos do GitHub.** Enquanto o armazenamento do
  keychain ainda estiver criptografado, os autores que não são noreply e a sua foto
  da barra de título esperam o primeiro desbloqueio — mesmo com um login da máquina,
  se houver qualquer coisa salva no keychain. Veja acima o porquê.
- **Uma foto do GitHub pode ser a padrão do GitHub.** Uma conta que nunca enviou uma
  foto tem o padrão gerado pelo GitHub, e é isso que você vê.
- **Endereços noreply de Enterprise Server não são decodificados.** O GitHub não
  documenta formato para eles, então passam pela API como qualquer outro endereço.
- **A API lê o `origin` do repositório** (ou o primeiro remoto). Um fork cujo
  `origin` é a sua cópia encontra os autores que a sua cópia tem.
- **Sem substituições.** Você não pode fixar uma imagem escolhida em um autor, nem
  trocar o estilo gerado. O avatar é uma função do e-mail e de nada mais.
- **Uma foto não tem expressão.** Se o e-mail do seu perfil tiver um Gravatar, ou se
  o seu perfil estiver conectado a uma conta do GitHub, a barra de título mostra a
  foto e nenhum rosto — uma fotografia não faz careta para você. Desligue as buscas
  se preferir o blob expressivo.
- **O rosto segue apenas o repositório ativo.** Numa aba que não é um repositório
  não há a que reagir, então ele fica neutro.
- **Uma leitura de cada vez.** O rosto mostra a única coisa pior que encontrou,
  então um repositório pode estar bagunçado de várias formas e ainda usar uma só
  expressão. Não é uma lista de status — isso é trabalho da barra de status e da
  dica.
- **Pequeno é pequeno.** Na coluna de autor do grafo o avatar tem 16px, o que
  carrega cor e silhueta, mas não detalhe. Os detalhes do commit desenham o autor a
  38px, e é aí que o rosto realmente aparece.

**Veja também:** [Temas e aparência](themes.md) · [O grafo de commits](graph.md) ·
[Atributos de autor](attributes.md) · [Perfis](profiles.md)
