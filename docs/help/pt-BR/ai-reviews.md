---
title: Revisões com IA
category: IA
order: 83
summary: Peça para a IA revisar um pull request, uma branch ou alterações não commitadas, guarde cada revisão e publique só o que você concorda.
keywords: ia revisão code review pull request branch alterações não commitadas histórico segundo plano rodadas publicar comentários marcar autor menção pedir mudanças modelo regras importar markdown .reviews veredito bloqueante apontamentos sino
source: e57b9263f28ab1e102275831c0256016b416cf86
---

# Revisões com IA

Uma revisão vale mais quando é completa, e uma completa leva minutos. Por isso ela
roda **em segundo plano**: comece, vá fazer outra coisa e volte para uma lista de
apontamentos que ainda estará ali amanhã. Nada chega ao pull request antes de você
ler e publicar.

Ela precisa de [uma IA configurada](ai.md). As alterações são enviadas para a
conta escolhida para **Revisão de PR** em *Modelo por tarefa*.

## Como começar

![Nova revisão: o que revisar, o modelo de revisão e o idioma que o projeto pede](../../screenshots/ai-review-new.webp)

| Por onde | O que acontece |
|---|---|
| **Revisar com IA** num pull request | Começa na hora, com o modelo escolhido para aquele repositório |
| **+** na seção **Revisões com IA** da barra lateral, ou **Nova revisão** na página | Escolha um pull request, uma branch contra outra ou as alterações não commitadas, e o modelo de revisão |
| O menu de uma branch ou de um pull request, ou a paleta de comandos | Abre a página; os menus já preenchem o formulário |

**Idioma da revisão** começa em *Automático*, que usa o idioma pedido pelo projeto e
mostra em qual arquivo ele está. Vale o primeiro que disser um:

1. O `language` do `.claude/settings.local.json` ou do `.claude/settings.json` do
   projeto.
2. Uma instrução como *Responder sempre em português* no `CLAUDE.local.md`, no
   `CLAUDE.md`, no `.claude/CLAUDE.md` ou no `AGENTS.md` do projeto.
3. O `settings.json` e depois o `CLAUDE.md` da sua pasta do Claude (`~/.claude`).
4. O idioma em **Configurações → IA → Revisão**.

Escolha outro e ele fica guardado para aquele repositório, também para as revisões que
começam na hora. Escolha *Automático* para voltar. Os seus arquivos do Claude são lidos
só neste computador, para descobrir o idioma: o texto deles não é enviado por isso.

Nas alterações não commitadas, arquivos novos que o git ainda não acompanha ficam
de fora. Coloque-os no stage para incluir.

## Enquanto ela roda

![Uma revisão em andamento: as partes, e a barra de status dizendo em qual está](../../screenshots/ai-review-running.webp)

Uma mudança grande é lida **em partes**, uma depois da outra, para a IA ler tudo e
não só as primeiras páginas. Você pode trocar de aba, fechar a aba ou ir para outro
repositório: o rodapé mostra em que parte ela está, e o sino avisa quando termina.
Duas revisões rodam ao mesmo tempo; as outras esperam na fila.

Cada parte é guardada assim que é respondida. Se a revisão parar (você cancelou, o
plano acabou, a IA não respondeu, o app fechou), **Continuar** segue da parte em que
ela estava, com a conta escolhida para revisões naquele momento. A revisão diz por que
parou; quando o plano do Claude acaba, também quando o limite volta, se o Claude informar.

## Onde ficam as revisões

![A aba Revisões com IA de um pull request, com as rodadas](../../screenshots/pr-ai-reviews.webp)

- **Na aba Revisões com IA do pull request**, ao lado de Conversa e Verificações.
  Ela ganha um destaque enquanto uma revisão roda e quando uma fica pronta. Cada rodada
  tem o seu botão, e é lida, publicada, copiada ou excluída ali mesmo.
- **Na seção Revisões com IA da barra lateral**, depois de Pull requests: a revisão
  mais recente de cada pull request ou branch.
- **Na página Revisões com IA**, com o histórico inteiro do repositório. Busque por
  pull request, branch ou autor, ou mostre só as prontas ou as pendentes.

As últimas 200 revisões ficam guardadas, só neste computador. O seu time não vê, e
outro computador não tem.

## Como ler uma revisão

![Uma revisão pronta: o veredito e os apontamentos, cada um na sua linha](../../screenshots/ai-reviews.webp)

Cada apontamento é **bloqueante**, **importante** ou **menor**, e fica numa linha
real: a IA só pode citar linhas que recebeu, e o que cita outra coisa é descartado.
O veredito vem dos apontamentos, não da opinião da IA: com algum bloqueante é
*Corrigir antes do merge*, com algum importante é *Vale ajustar antes do merge*, e
sem eles é *Pode entrar*.

Revisar de novo o mesmo pull request cria outra **rodada**, que confere cada ponto da
anterior e diz se foi corrigido ou continua em aberto.

**Excluir** tira uma rodada do app, depois de perguntar. Não dá para desfazer. O arquivo
dela em `.reviews`, quando existe, continua lá.
Os comentários já publicados continuam no pull request.

### Como se achar numa revisão longa

As ações e os filtros ficam no topo enquanto os apontamentos rolam. Em branch ou
alterações não commitadas não há pull request, então não há o que publicar.

| Use | Para |
|---|---|
| **Bloqueantes**, **Importantes**, **Menores** | Mostrar só esses. Os números contam o que a busca e o arquivo deixam |
| **Buscar nesta revisão** | Achar uma palavra no título, no caminho ou no texto. Acentos e maiúsculas não importam |
| **Todos os arquivos** | Mostrar os apontamentos de um arquivo |
| A lista ao lado e as setas dela (na página Revisões com IA) | Ir a um apontamento, ou ao anterior e ao próximo dos que estão na tela |
| **Ver no diff** | Abrir a aba Arquivos do pull request naquela linha. Sem pull request, o botão abre o arquivo no seu editor, se você configurou um |

Os menores começam recolhidos. Os filtros só mudam o que você vê: o que está marcado é
publicado, esteja na tela ou não. O que você desmarcou aparece riscado na lista. Se
commits novos mudaram a linha de lugar depois da revisão, **Ver no diff** pode cair ao
lado dela, e quando o diff não tem mais a linha ele abre o arquivo do começo.

### A revisão inteira num documento

**Exportar** (**Copiar em Markdown** ou **Salvar como arquivo**) e a pasta `.reviews` dão
a revisão inteira num documento, feito para ler ou colar sem o app:

| Parte | O que traz |
|---|---|
| **Comentário geral do PR**, ou **Visão geral das alterações** sem pull request | Quanto foi lido e o que a mudança faz numa frase, o veredito, e os pontos bloqueantes 🔴, importantes 🟠 e menores 🟡 pelo nome |
| **Arquivos conferidos** | Cada arquivo lido e o resultado. Com mais de 10 arquivos sem nada a apontar, esses são só contados |
| **A rodada anterior e os pontos positivos** | A situação de cada ponto anterior, e o que foi bem feito ✅ |
| **Um bloco por apontamento** | O arquivo e as linhas, e depois **Problema**, **Cenário** e **Sugestão**, o bastante para ser lido sozinho. Quando há, também o que falta confirmar e onde mais acontece |
| **Menores** | Os pontos pequenos juntos, um por linha, numerados dentro do grupo: 10.1, 10.2, 10.3. O código e as tabelas deles ficam na tela |

No arquivo, cada lugar é um link que abre na linha, num editor que esteja com a pasta do
repositório aberta. Os outros lugares citados num apontamento só viram link quando o app
os encontra; uma linha além do fim do arquivo perde o número.
O arquivo aparece só pelo nome, ou pelo caminho inteiro quando a revisão fala de outro
com o mesmo nome.

O botão de copiar de um apontamento dá o bloco dele, pronto para um comentário na linha.
A visão geral traz até 6 pontos positivos; a tela tem todos.

Ele sempre diz que nenhum build ou teste rodou. Numa branch local, conta os commits e
cita os que a base já tem com outro hash, como num cherry-pick. A IA fica sabendo
deles e pode deixar os problemas deles de lado. Nas alterações ainda sem commit, o
veredito fala do commit, não do merge.

Uma revisão feita por uma versão mais antiga também aparece neste formato, sem as partes
que ela não guardou, como os arquivos conferidos. **Continuar** traz essas partes para o
que ainda falta ler.

O veredito é **só um aviso**. Ele aparece junto do checklist de merge e não libera nem
impede o merge. **Ver na revisão** leva aos pontos bloqueantes.

## Publicar no pull request

![Publicar uma revisão: os comentários como vão aparecer e como são enviados](../../screenshots/ai-review-publish.webp)

Leia a rodada, desmarque os apontamentos de que você discorda e use **Conferir e
publicar**, no pé da aba (na página Revisões com IA, **Publicar no PR**). A tela pergunta
como publicar e mostra os comentários como vão aparecer:

| Como | O que vai | Bom para |
|---|---|---|
| **Revisão completa** | Um comentário na conversa, com tudo | Ler de uma vez ou deixar registrado |
| **Comentários separados** | Um resumo na conversa com os menores juntos, e um comentário na linha de cada bloqueante ou importante | Corrigir: cada um é respondido e resolvido sozinho |

O pé da tela conta o que vai. **Editar** muda qualquer texto antes disso. Trocar o jeito de
publicar escreve o comentário geral de novo, e pergunta antes se você tinha editado.
Depois de publicar, o pull request abre na conversa. O comentário geral
tem como título o que a mudança faz, e depois o veredito; o bloco de cada apontamento sai
como na revisão copiada. Cada um mantém o próprio número quando outros ficam de fora. Os
arquivos aparecem sem link, porque os links da cópia abrem num editor, não no host.

| Opção | O que faz |
|---|---|
| **Marcar quem abriu o PR** | Coloca o @nome da pessoa no comentário geral, para o host avisar. O Azure DevOps e o bitbucket.org marcam por um id interno: o app mostra o nome e escreve o id ao enviar |
| **Enviar como "Pedir mudanças"** | Já vem marcado quando há algo bloqueante. Fica desativado no seu próprio pull request |
| **Mais ações → Guardar na minha revisão** | Não envia nada: o que você escolheu se junta aos seus comentários pendentes, para enviar depois. Vale até fechar o app |

Se chegaram commits novos depois da revisão, a página avisa. O apontamento acompanha
a linha quando ela muda de lugar; quando a linha não existe mais, ele vai inteiro no
comentário geral. Se o host recusar no meio, publicar de novo envia só o que faltou.
Você pode sair da página durante o envio. Se o app fechar no meio ou a resposta não
chegar, a página avisa que parte pode já estar lá: confira o pull request antes de
publicar de novo.

Branch e alterações não commitadas não têm pull request para publicar: copie a revisão
em Markdown ou salve como arquivo.

## Como a IA revisa

![Configurações, IA, Revisão: os modelos de revisão](../../screenshots/settings-ai-review.webp)

As regras do repositório são os `CLAUDE.md` e `AGENTS.md` dele: os da raiz e os das
pastas dos arquivos alterados, como estão na branch que você tem aberta.

**Configurações → IA → Revisão** guarda os **modelos de revisão**. Três já vêm prontos:

| Modelo | Para quê |
|---|---|
| **Completa** (o padrão) | Lê tudo; em cada função alterada, segue o que ela chama e quem a chama; em cada dado que ela lê, todos os lugares que o gravam ou apagam; confere as regras do repositório; e compara com a rodada anterior |
| **Rápida** | As primeiras partes da mudança, só atrás de erros. Gasta menos |
| **Só segurança** | Senhas expostas, permissões e entradas sem checagem |

Mude qualquer um, ou use **Duplicar e editar** para manter o original. **Voltar ao
original** desfaz o que você mudou num modelo pronto. Em cada modelo você define:

- **O que a IA deve fazer** e **O que procurar**.
- **Regras do seu time**, uma por linha, enviadas com cada parte. **Importar de um
  arquivo .md** cria um modelo novo com o texto do arquivo como regras.
- **Como a IA deve devolver**: o texto do **Comentário geral** e o de **Cada
  apontamento**, um por vez, quando você quer outro que não o da própria revisão. Clique
  num campo, como `{veredito}`, para colocá-lo onde está o cursor; os marcados já estão
  no texto. Num título, `{resumo}` é só a primeira frase e `{veredito}` vem com a marca de
  cor; o que o título diz sai de `{visao}`. A prévia ao lado mostra uma revisão inventada com o seu texto. O app tira a
  linha em que os campos ficaram vazios e avisa quando não conhece um nome. Os campos
  valem com o nome em português ou em inglês, em qualquer idioma do app. O comentário geral só é usado em pull request, ao
  publicar; o documento mantém sempre a própria visão geral.
- **Onde usar**: em todos os repositórios ou só em alguns.

![O formato do comentário geral: os campos em botões e a prévia ao lado do texto](../../screenshots/settings-ai-review-format.webp)

**Minhas regras** são as suas, para todos os modelos e todos os repositórios, além das
de cima. Elas vão exatamente como você digitou, e nada é tirado dos seus outros
arquivos: não escreva nomes que você não enviaria. Desmarque **Usar minhas regras nas
revisões** para guardar o texto sem enviar nada, também quando uma revisão parada continua.

Para todos os modelos, você escolhe o **idioma quando o projeto não diz um** e se cada uma também é
salva na pasta `.reviews` do repositório, um arquivo por rodada. Já vem ligado; desmarque
para guardar as revisões só no app. Se o `.gitignore` do projeto
não tem a pasta, o app acrescenta `.reviews/` a ele, e essa linha aparece nas suas
alterações, para commitar uma vez. Um projeto que mantém a pasta no git de propósito, com
`!.reviews/`, fica como está.

O app também guarda o próprio registro de cada revisão, porque as telas e o **Continuar**
precisam dele: o que já foi publicado só está ali. Uma revisão pronta ocupa dezenas de
kilobytes.

## Limites

- **Ela pode errar e pode deixar passar.** Ela não roda o código nem os testes.
- **O idioma só é reconhecido numa instrução clara**, em inglês ou português. Um arquivo
  que pede dois diferentes conta como se não dissesse nenhum. As revisões saem só em
  inglês ou português do Brasil.
- **Arquivos que não são enviados:** os de lock e outros gerados, os que não têm texto
  para comparar e os que podem ter senhas, como `.env`. A revisão lista quais foram.
- **No máximo 40 partes.** O que passar disso aparece como não revisado. Sem *Ler todas
  as partes alteradas*, o limite é 5.
- **O quanto ela vê fora da mudança** depende da conta. O Claude Code consegue ler
  arquivos da sua pasta, que pode estar em outra branch. Ele não roda comandos, e o app
  manda recusar os arquivos que podem ter senhas, mas nenhum bloqueio desses é perfeito.
  As outras CLIs e as chaves de API não veem a pasta: recebem uma busca de onde as
  funções e as chaves guardadas que mudaram são usadas, no máximo 12 nomes por parte.
- **Custa um pedido por parte**, mais um para o resumo. O limite mensal com *Pausar no
  limite* também para as revisões.
- **A marcação** usa o jeito de cada host escrever uma menção. Se a pessoa recebe o
  aviso depende do host e das configurações dela.

**Veja também:** [Recursos de IA](ai.md) · [Pull requests](pull-requests.md)
