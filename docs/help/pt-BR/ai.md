---
title: Recursos de IA
category: IA
order: 80
summary: Opcionais, agnósticos de provedor, e ancorados no seu código de verdade.
keywords: limites do plano 5 horas semana ritmo anel pagar com ia ai openai anthropic ollama llm local mensagem de commit explicar revisão wiki ancorado grounded contas conta chave api assinatura cli claude codex gemini modelos lento timeout demorando continuar aguardando cancelar não está respondendo ollama fechado trocar de conta outra conta
source: 0be825a75cc54a62a8f5387e7d2df67eb34ee910
---

# Recursos de IA

Todo recurso de IA é **opcional** e fica desligado até você configurar um provedor.
Nada é enviado para lugar nenhum até você pedir algo específico.

## Primeiros passos

Você não precisa saber o que é um provedor ou um endpoint para começar. Em
**Configurações → IA**, o botão **Iniciar** abre um passo a passo que faz uma pergunta
— *Como você quer usar a IA?* — e cada resposta pede só o que precisa. Se a sua IA já
funciona, você nunca precisa dele: a página abre nos seus provedores.

| Escolha | Quando | O que ela pede | Custo |
|---|---|---|---|
| **Já tenho uma assinatura** | Você já paga o Claude, o ChatGPT ou o Gemini | O programa do plano, instalado e com login neste computador. Sem chave | Nada a mais, dentro do plano |
| **Tenho uma chave de API** | Você tem uma chave da OpenAI, Anthropic, Google, Grok e outros | O provedor e a chave, com um link para conseguir uma | Você paga pelo que usar |
| **Quero rodar no meu computador** | Seu código não pode sair desta máquina | O [Ollama](https://ollama.com), instalado e aberto, e um modelo | Gratuito |

![O passo a passo do botão Iniciar: três jeitos de usar a IA](../../screenshots/ai-start.webp)

**Testar e usar** confere a escolha antes de colocá-la em uso, e diz o que o
teste faz: no máximo uma pergunta curta, nunca com o seu código. Quando funciona, o
último passo diz o que está em uso e deixa ligar ou desligar o chat e as
explicações ao passar o mouse. **Cancelar** volta aos provedores sem mudar nada.

Uma IA que você já tinha continua na lista, só deixa de ser a que está em uso.

**Os limites:** o passo a passo configura uma IA por vez. Um servidor personalizado,
ou uma IA diferente por perfil, se configura na própria página. No Gemini ele só
confere se o programa está instalado, não se o login foi feito, e um programa num
caminho digitado não é testado.

![Configurações de IA](../../screenshots/settings-ai.webp)

## Uma IA para todos os perfis

A IA é configurada uma vez, em **Configurações → IA**, e todos os
[perfis](profiles.md) usam ela: um perfil criado depois já tem IA, sem cadastrar
conta de novo. A página lista cada perfil e se ele segue esta **IA geral**.

Um perfil pode usar **uma IA própria** — um perfil de trabalho que precisa
passar pela conta da empresa, por custo ou política de dados, ou que escreve os
commits de outro jeito. Na página **Perfil** dele, em *IA deste perfil*, troque
**Geral** por **Própria**: ela começa como uma cópia de toda a IA geral —
contas, chaves e preferências — e dali em diante tudo isso é só dele. Voltar
para **Geral** apaga tudo, depois de uma confirmação, e não mexe na IA geral.

Um perfil usa uma IA **inteira**: a geral ou a própria, nunca uma mistura. As
contas e os modelos *e* o jeito como a IA escreve e o que o chat pode fazer vêm
do mesmo lugar, então mudar o estilo de commit na IA geral muda para todo
perfil que segue ela.

Toda IA é configurada nesta página. A barra **Editando** no topo escolhe de
quem: a IA geral ou a própria de um perfil (*IA própria de Trabalho*).
**Configurar a IA própria**, na página Perfil, ou **Editar a IA própria**, na
lista de perfis, abre a página já nela. A página Perfil só mostra qual IA o
perfil usa e o que responde; o editor nunca fica lá, nem opção de IA nenhuma.

![A IA de um perfil na página Perfil: Geral ou Própria, o que responde e o caminho para configurar](../../screenshots/settings-profile-ai.webp)

Abaixo das contas, a mesma página guarda como essa IA **escreve** e o que ela
pode fazer, em seções:

| Seção | Guarda |
|---|---|
| **Mensagens de commit** | O estilo de commit — Conventional, Gitmoji e Ticket como cartões com uma linha de exemplo, o resto em *Mais estilos* — *Gerar a descrição do commit*, a linha de coautor, **Regras extras para commits** e uma prévia |
| **Explicar e passar o mouse** | Estilo das explicações, *Explicar código ao passar o mouse* e a tecla dele |
| **Conflitos e branches** | Estilo de resolução de conflitos, estilo de nome de branch, cada um com um exemplo do resultado |
| **Chat do repositório** | Se o chat está ligado, o que ele lê, as ações que pode propor — veja [Chat do repositório](repo-chat.md#configurações) |

**Regras extras para commits** — *Instruções personalizadas* até a 4.60 — entram só na geração de mensagens de commit: o chat, as explicações, as revisões e os nomes de branch não as leem. A prévia é um exemplo fixo, não uma chamada ao modelo: mostra o formato do estilo escolhido, não o que a IA vai escrever para a sua alteração.

**A linha de coautor vem desligada por padrão** e pode ser ligada. Ela adiciona uma
linha `Co-authored-by:` aos commits feitos no GitHuttBr, e o campo **Coautor** diz
quem: qualquer `Nome <email>`. Um valor em outro formato não adiciona nada, e o
campo avisa.

![Mensagens de commit](../../screenshots/settings-ai-commits.webp)

A troca de estilo no compositor e os seletores de modelo e de aprovação do chat
gravam na mesma IA que o perfil lê: a geral ou a própria do perfil.

Quem atualiza de uma versão em que cada perfil tinha a sua IA não perde nada:
a IA do perfil em uso vira a IA geral, e qualquer outro perfil com uma IA
diferente fica com ela como própria.

**Quem atualiza da 4.59 ou anterior**, quando as preferências de escrita
ficavam em cada perfil: uma única vez, as preferências do perfil em uso (ou, se
ele tiver IA própria, do primeiro perfil na IA geral) passam para a IA geral.
Perfis com IA própria ficam com as suas. **O limite:** se dois perfis na IA
geral escreviam diferente — um de trabalho em `ticket` e um pessoal em
`conventional` — os dois passam a escrever como o que foi copiado. Para manter
a diferença, dê a um deles uma IA própria e escolha o estilo de novo lá.

## Provedores

Uma **conta** é um jeito de alcançar um modelo: um provedor, onde encontrá-lo e
como ele se autentica. Você pode configurar várias e elas convivem — uma chave
do trabalho, uma pessoal, um modelo local, uma CLI em que você já entrou.

As predefinições cobrem **OpenAI, Anthropic, Google Gemini, Grok (xAI),
OpenRouter, Groq, Mistral** e **Ollama** (inteiramente local), além de qualquer endpoint
compatível com OpenAI.

**Uma chave nunca sai desta máquina sem criptografia.** Uma conta com chave
chega ao endpoint por `https://`, ou por `http://` simples só neste computador
(`localhost`, `127.x`, `::1`). Uma chamada que mandaria a chave por `http://`
para outro host é recusada antes de qualquer envio, com o motivo. Um endpoint
sem chave — o Ollama em outra máquina da sua rede — continua funcionando por
`http://`.

A Anthropic usa a própria API `/v1/messages` em vez de uma chamada no formato
OpenAI, então os modelos Claude funcionam de fato em vez de apenas parecer.
O Gemini é alcançado pelo endpoint compatível com OpenAI do Google.

### A lista de provedores

Cada provedor salvo é um cartão: uma letra do provedor, o nome e, embaixo do
nome, o que ele de fato usa — assim duas contas do mesmo provedor se distinguem
sem abrir nenhuma.

| Tipo de provedor | Segunda linha |
| --- | --- |
| Assinatura ou CLI local | `CLI claude · sonnet` — o comando, depois o modelo |
| Ollama ou servidor próprio | `http://localhost:11434 · qwen3:8b` — o endereço, depois o modelo |
| API hospedada | `gpt-4o-mini · 41 modelos` — o modelo, e quantos o provedor listou |

A contagem de modelos só aparece depois que o provedor listou os modelos; a
lista embutida que o GitHuttBr usa como reserva é um palpite, não uma contagem.
O selo de status fica à direita. O cartão que você está editando tem borda de
destaque; um que não responde tem borda vermelha e o motivo embaixo do nome,
terminando em **Testar de novo**. Clique num cartão para abri-lo no editor
abaixo da lista.

### Adicionar e editar um provedor

Um provedor salvo pela metade era uma armadilha silenciosa: uma chave vazia
podia acabar em uso, e nada respondia. Por isso nada neste cartão é salvo
enquanto você digita.

**Adicionar provedor** abre o editor **Novo provedor**, marcado **Rascunho ·
não salvo**, com borda tracejada. Escolha o provedor e um nome, depois a chave
de API — ou, para o Ollama e um servidor próprio, o endereço — e o modelo, e
escolha **Testar e salvar**. O GitHuttBr primeiro lista os modelos do provedor
com essa chave — a mesma requisição do botão de atualizar ao lado de
**Modelo** — e só salva quando ele responde. Você vê **Conectado · N modelos**, e o provedor entra na lista como
**Pronto**.

Quando o teste falha, o cartão diz **Não foi possível conectar** com o motivo
do provedor (uma chave recusada, `401`; um servidor que não está rodando), o
campo da chave ou do endereço ganha borda vermelha, e o rodapé diz **Nada foi
salvo. Corrija e tente de novo, ou salve mesmo assim.** Corrija o campo e teste de novo, escolha
**Salvar mesmo assim** para mantê-lo como está — ele passa a aparecer como
**Não responde** — ou **Cancelar**, que não deixa rastro.

Editar um provedor salvo funciona do mesmo jeito. O título do editor é o nome
do provedor, com o status ao lado. Quando você muda algo, o cartão ganha borda
âmbar, uma faixa diz **Alterações não salvas — nada muda até você salvar**, e
cada campo que você mexeu fica marcado **· alterado**. **Excluir provedor**
fica à parte, à esquerda; **Descartar alterações** devolve os valores salvos;
**Testar e salvar** testa e salva. Escolher outro provedor, adicionar um
ou abrir **Usar minha assinatura** com alterações pendentes pergunta
**Salvar alterações em “…”?** — **Salvar**, **Descartar alterações** ou
**Continuar editando**. Fechar as Configurações mantém o rascunho na
memória, então ele continua lá quando você volta; ele nunca é gravado em disco.

As chaves são salvas exatamente como antes, no seu chaveiro, e só na hora de
salvar. O erro de um provedor aparece com a chave e qualquer coisa com cara de
token mascaradas.

![Um provedor novo cujo teste falhou: o motivo, Salvar mesmo assim e Testar e salvar](../../screenshots/ai-provider-draft.webp)

![Editando um provedor salvo: o endereço mudou e ainda não foi salvo](../../screenshots/ai-provider-editing.webp)

O Ollama não precisa de chave, então o cartão dele mostra o endereço no lugar
do campo de chave; uma conta do Ollama que já tem uma chave mantém o campo,
para que a chave continue editável.

| Tipo de provedor | O que **Testar e salvar** verifica |
| --- | --- |
| Chave de API ou servidor local (Ollama, endpoint próprio) | Lista os modelos; sucesso quer dizer que o endpoint respondeu com essa chave |
| Assinatura (Codex, Claude Code) | Envia o prompt curto de teste descrito abaixo, da franquia do seu plano |
| CLI local | Procura o comando no seu `PATH`; um caminho digitado é salvo sem verificação |

### Selos de status

Cada provedor da lista tem um selo, calculado com o que a página já sabe — o
último teste, ou a lista de modelos que ela buscou de qualquer forma. Nada é
consultado em segundo plano.

| Selo | Significado |
| --- | --- |
| **Pronto** | O último teste ou listagem de modelos deu certo |
| **Não responde** | A última tentativa falhou; o motivo está na linha de baixo, com **Testar de novo** |
| **Sem chave** | O provedor precisa de uma chave de API e não tem |
| **Não verificado** | Nada perguntou a ele ainda — uma assinatura até ser testada, ou uma lista não buscada |

**O limite:** um selo é tão recente quanto a última verificação. Um provedor que
parou de responder há uma hora continua **Pronto** até algo
perguntar de novo — escolha **Testar conexão** no cartão dele para ter certeza.
Uma **CLI local** com caminho digitado fica **Não verificado**,
porque provar que funciona custaria um prompt.

### O provedor em uso

Um provedor responde a toda tarefa que não tem um provedor próprio em
**Modelo por tarefa**. O cartão dele termina com um **Em uso** verde, no lugar
onde os outros têm **Usar**, e fica onde está na lista. Verde significa só em uso:
um provedor que responde mas não está em uso diz **Pronto** num cinza-azulado discreto. A IA geral e um perfil com IA
própria têm, cada um, o seu provedor em uso; a lista muda o que você está
editando.

Todo outro provedor salvo tem um botão **Usar** à direita da linha, ao lado do
selo. Um clique o coloca em uso e salva na hora: qual provedor responde é uma
escolha, não uma edição, então não espera **Testar e salvar**. O cartão desse
provedor não é aberto, e um cartão com alterações não salvas continua com elas.

**O limite:** **Usar** não testa nada. Um provedor marcado **Sem chave** ou
**Não responde** pode ser colocado em uso — de propósito, antes de corrigir a
chave — e o selo continua dizendo isso; a próxima tarefa de IA falha com o motivo
desse provedor. Um rascunho não tem **Usar**: só vira provedor depois de salvo.

### A IA em uso, pela barra de status

Um perfil com IA própria ignora o provedor em uso da IA geral: pôr outro
provedor em uso na IA geral não muda nada para esse perfil, e fora das
Configurações nada dizia isso. A barra de status, no rodapé de um repositório,
agora diz. O botão **IA:** _provedor_ mostra o provedor que responde pelo perfil
em uso, com um ponto para o status — verde **Pronto**, vermelho **Não
responde**, âmbar **Sem chave**, cinza **Não verificado**. Com o provedor **Pronto** o botão
inteiro fica verde, para uma IA funcionando não parecer desligada.

Um clique abre um pequeno painel:

| Parte | O que mostra |
| --- | --- |
| Cabeçalho | O perfil em uso e se ele **segue a IA geral** ou **tem IA própria** |
| Uma linha por provedor | Todos os provedores salvos dessa IA, com modelo e status; um provedor que não responde mostra o motivo numa segunda linha |
| **Em uso** / **Usar** | O provedor que responde agora, e a troca com um clique em cada um dos outros |
| **Configurar IA** | Abre **Configurações → IA** |
| **Uso e custo** | Abre a página *Métricas* das configurações do repositório |

**Usar** grava onde o perfil lê a IA. Num perfil que segue a IA geral, muda a
IA geral — e portanto todos os perfis que a seguem; num perfil com IA própria,
muda só a dele. Tarefas que têm um provedor próprio continuam com ele. **Esc**
fecha o painel, e o botão fica oculto enquanto a IA está desligada.

![A IA em uso pela barra de status: o perfil, a IA dele e cada provedor com seu status](../../screenshots/statusbar-ai.webp)

**Os limites:** o ponto é calculado a partir da lista de modelos que o app já
buscou (guardada por até um dia) e nunca testa nada, então um provedor que
parou de responder ainda pode aparecer como **Pronto** — testar a conexão nas
Configurações é o jeito de ter certeza. Até as Configurações serem abertas, a
janela não tem as chaves em si, então um provedor sem chave pode aparecer como
**Não verificado** ou **Não responde** em vez de **Sem chave**. Como o **Usar**
das Configurações, a troca não testa o provedor que põe em uso.

### Usar uma assinatura em vez de uma chave de API

Em **Configurações → IA**, escolha **Usar minha assinatura**. Na [primeira abertura](first-run.md), o cartão **Minha assinatura** do passo de IA encontra o Claude Code ou o Codex e testa num passo só, e cai nesta mesma configuração quando não encontra nenhum.
Selecione o plano que você usa e abra **Documentação** para ver as instruções de instalação do provedor.
Depois de instalar, escolha **Conectar ChatGPT (Codex)** ou **Conectar Claude (Claude Code)**.
A CLI do provedor abre a página de login no navegador e guarda a própria sessão.
Uma sessão de assinatura que já existe é reaproveitada. **Cancelar** interrompe uma conexão pendente.
Um login que leva mais de três minutos é interrompido e pode ser tentado de novo.

| Plano | CLI necessária | Login pelo terminal |
| --- | --- | --- |
| ChatGPT com acesso ao Codex | Codex CLI | `codex login` e escolha ChatGPT |
| Claude com acesso ao Claude Code | Claude Code | `claude auth login` e escolha a conta da assinatura |

Conectar também testa a sessão. Se você entrou pelo terminal, escolha **Testar conexão**. O GitHuttBr confere o método de login da CLI e envia um prompt curto de teste
a partir de uma pasta temporária vazia. A requisição conta na franquia do seu provedor.
Depois de **Conectado**, escolha **Adicionar conta**. A primeira conta da IA geral fica **Em uso**.
Numa configuração que já existe, escolha **Usar** na linha dela ou atribua recursos individuais abaixo.
Para pular a configuração na primeira abertura, escolha **Pular, sem IA** e volte às Configurações quando quiser.

Se o GitHuttBr não encontrar a CLI, instale-a ou informe o caminho completo do executável e teste de novo.
Se o login expirou ou a CLI está usando uma chave de API, entre com a conta da assinatura.
Se chegar a um limite de uso, espere a cota do provedor renovar.

![Conectando uma assinatura nas configurações de IA](../../screenshots/ai-subscription.webp)

Para configurar à mão, escolha o provedor **CLI local** para responder com uma CLI de agente já
instalada e autenticada nesta máquina — `claude`, `gemini`, `codex` ou `devin`. O GitHuttBr executa o
binário com o seu prompt e lê a resposta; não há chave de API para colar nem
token guardado.

O GitHuttBr só executa um comando que você configurou como conta, e sempre com uma
lista de argumentos em vez de um shell, de modo que nada em um diff ou em um nome
de branch pode ser interpretado como comando.

Cada chamada inicia a CLI com o repositório como pasta de trabalho, para que
CLIs de agente como o Devin possam abrir os arquivos sobre os quais você pergunta em vez de
responder às cegas. Recursos que não têm repositório (geração de temas) a executam na pasta do próprio app.

> **Isso não é mais privado que uma chave de API.** Seus prompts continuam
> chegando ao mesmo fornecedor, na sua própria conta, exatamente como
> chegariam com uma chave. O que muda é a cobrança e a configuração, não para
> onde o texto vai.

Se o comando não estiver no seu `PATH`, digite o caminho completo na conta.

### Modelo por tarefa

Em **Modelo por tarefa**, cada recurso — mensagens de commit, chat,
explicar, revisão de PR, resolução de conflitos, wiki, temas — pode apontar para
a própria conta e o próprio modelo. Deixe uma linha em **Provedor em uso** para
seguir o provedor marcado **Em uso**. Modelo barato para mensagens de commit e um
forte para o chat é a divisão mais comum.

### Aviso de atualização

Ao atualizar de uma versão anterior às contas, isto aparece uma vez. O provedor e a chave que você tinha viram a primeira conta; nada precisa ser reconfigurado à mão.

![Aviso de atualização](../../screenshots/ai-accounts-notice.webp)

## Modelos

As listas de modelos vêm do próprio provedor e ficam em cache por um dia;
o botão de atualizar ao lado de **Modelo** atualiza uma na hora. Abaixo da lista o GitHuttBr diz de onde
ela veio — ao vivo, do cache (com a data) ou da lista embutida de reserva, e por
quê.

A lista é filtrada para modelos capazes de responder a um pedido de chat, então
embeddings, fala e imagem ficam de fora. Todo campo de modelo também aceita texto
livre, de modo que um modelo em prévia, uma implantação privada ou uma tag do
Ollama recém-baixada continua utilizável mesmo que o provedor não a liste.

Um provedor a quem você ainda não deu uma chave, ou que esteja inacessível,
recorre a uma pequena lista embutida em vez de a um menu vazio.

Nenhum provedor publica uma lista ordenada ou curada, então o recorte é do GitHuttBr: instantâneos datados se dobram no modelo do qual são um instantâneo (`gpt-4o` cobre `gpt-4o-2024-08-06`), e o que sobra vem do mais novo para o mais antigo em vez de alfabético. **Mostrar todos os modelos**, no fim da lista, traz de volta tudo o que o provedor devolveu.

## O que ela consegue fazer

| Recurso | O que você ganha |
|---|---|
| **Mensagem de commit** | Resumo (e corpo opcional) a partir do seu diff preparado, no estilo que você escolheu |
| **Explicar este arquivo** | Explicação em linguagem simples num painel lateral — Normal, Conciso, Para leigos… até Pirata |
| **Passar o mouse para explicar** | Segure <kbd>⇧</kbd> e aponte para um identificador para uma explicação de uma linha, mais as linhas em que ela se baseou |
| **Editar seleção com IA** | Selecione linhas num arquivo, descreva a mudança, e o modelo reescreve só aquelas linhas no rascunho do editor |
| **Resolução de conflitos** | Propõe um merge na saída editável — nunca aplica sozinha |
| **[Revisões com IA](ai-reviews.md)** | Revisa um pull request, uma branch ou alterações não commitadas em segundo plano, guarda cada rodada e publica como comentário o que você concordar |
| **Explicar um commit ou uma branch** | Clique com o botão direito num commit → **Explicar com IA**, ou numa branch → **Explicar branch com IA**: o que a mudança faz e onde quem revisa deve olhar, a partir das mensagens e do diff |
| **Descrição de PR** · **nomes de branch** | Rascunhados a partir dos commits e do diff da branch |
| **Temas** · **paletas do grafo** | Gerados a partir de um prompt |
| **Staging inteligente** | Sugestões do que pertence a este commit |
| **[Chat do repositório](repo-chat.md)** | Perguntas ancoradas no código, mais mudanças de arquivo revisadas seguidas de ações Git validadas |
| **Assistente de configuração de IA** | Gera arquivos de configuração de assistente (instruções, agentes, hooks) para o repositório — o botão de varinha no cabeçalho do painel de chat |

### Edite só as linhas que você selecionar

Na visão de arquivo, arraste sobre as linhas que quer mudar e aperte **Editar
com IA…** (ou clique com o botão direito numa linha e escolha no menu). Uma
barra embaixo mostra o intervalo selecionado e recebe a sua instrução —
"renomeie esta variável", "adicione verificações de nulo", "traduza estas
strings". O modelo vê as linhas selecionadas e um pouco do contexto em volta, e
devolve só a substituição daquele intervalo, que vai para o **rascunho do
editor**, não para o disco. Você revisa ali e salva ou descarta pelo fluxo normal
de edição, então nada é gravado até você mandar. Funciona em todos os backends
configurados, não só nas CLIs de agente, porque a resposta é texto, não uma
chamada de ferramenta. Os limites: reescreve um intervalo contínuo por vez, não
cria nem apaga arquivos inteiros, e uma seleção que atravessa hunks de diff é
recusada — selecione na visão de arquivo.

## Ancorada, não chutando

A revisão vê o diff como **hunks rotulados** e só pode citar esses rótulos; o
GitHuttBr então resolve cada rótulo num arquivo e numa linha reais. Um modelo que
inventa uma localização é **rejeitado e consultado de novo**, então os achados
sempre apontam para código que existe.

O passar o mouse para explicar lê só uma janela numerada em volta do token —
num diff, só os hunks visíveis na tela —, então quando uma definição mora em
outro lugar ele diz isso em vez de inventar. As respostas ficam em cache por
versão do arquivo.

O [chat do repositório](repo-chat.md) funciona do mesmo jeito: só pode citar os
trechos que recebeu, e a requisição em duas etapas escolhe esses trechos a partir
da lista de arquivos rastreados do próprio Git, não de algo que o modelo escreve.
Quando ele propõe uma mudança, o GitHuttBr valida as ações exatas de arquivo,
calcula os diffs localmente, e depois roda as ações Git seguintes sob a política
de aprovação configurada.

**Um arquivo que parece guardar segredos é citado, nunca lido.** Numa mensagem de
commit, na descrição de um pull request, numa mudança explicada ou em commits
montados pela IA, um `.env` e [parecidos](security.md) aparecem pelo nome, sem o
conteúdo. O chat recusa um que você fixe à mão e diz por quê. A regra olha o nome
do arquivo: uma senha escrita num arquivo comum não é percebida.

O que você mesmo entrega vai como está: o código que você seleciona para explicar ou
editar, um conflito que você pede para a IA resolver, e o arquivo ou diff na tela quando
você clica em **Explicar** sem nada selecionado. Enquanto os valores de um arquivo
estão mascarados, Explicar e Editar não aparecem nele. E uma conta de linha de
comando pode abrir arquivos do repositório por conta própria, como dito acima.

O chat e a [wiki](repo-wiki.md) também deixam de fora o que uma regra de ignore
cobre, mesmo que o git ainda acompanhe o arquivo.

## Quando um modelo está lento, ou para de responder

Um modelo local num notebook pode levar um minuto para uma mensagem de commit, e
um modelo que "pensa" antes de responder demora ainda mais — mas um servidor
fechado no meio de um pedido não deveria deixar você olhando para um indicador
girando.

| O que acontece | O que você vê |
|---|---|
| Nenhuma resposta após 30 segundos | *"{conta} está demorando mais que o esperado para responder."*, com **Continuar aguardando**, **Usar {outra conta}** e **Cancelar**. Continuar aguardando pergunta de novo um minuto depois, se ainda estiver rodando |
| Um servidor local (Ollama, LM Studio, llama.cpp…) é fechado enquanto trabalha | Em poucos segundos: *"{conta} não está respondendo. Ele ainda está em execução?"*, com um botão para cada outra conta pronta para uso, e **Cancelar** |
| O servidor já estava fechado quando você pediu | O mesmo, na hora |

**Usar {outra conta}** cancela o pedido e envia o mesmo para essa conta, com o
modelo padrão dela — a mensagem de commit, a revisão ou a resposta do chat chega
como se você tivesse pedido lá. Isso não muda suas configurações: o próximo
pedido vai de novo para a conta que você escolheu para aquela tarefa.

Isso vale para todo recurso de IA — mensagens de commit, chat, revisão,
explicar, conflitos, temas, a wiki — porque todos passam pela mesma chamada.

## Consumo e limites

### Quanto resta do seu plano

Com uma conta que usa o Claude Code ou o Codex, a barra de título mostra um anel
pequeno: a linha de fora é a janela de 5 horas, a seguinte é a semana. Um plano que
também limita um modelo ganha uma terceira, do limite de modelo mais perto do fim. Clique nele
para ver os números. As mesmas barras aparecem em **Configurações → IA → Consumo e
limites** e na própria conta. O anel mostra a
conta em uso, ou a primeira com plano quando ela não tem um.

![Limites do plano, abertos pela barra de título](../../screenshots/plan-limits.webp)

| Você vê | Significa |
|---|---|
| **13%** | A parte do plano já usada, por qualquer app e não só por este |
| A cor de um anel ou de uma barra | Quanto já foi usado: verde, azul a partir de 30%, depois amarelo a partir de 55%, passando a laranja e vermelho perto de 100%. Um aviso do próprio Claude pode trazer o laranja ou o vermelho antes |
| A marca na barra | Quanto da janela já passou |
| **Abaixo do ritmo** / **Acima do ritmo** | Você está antes ou depois dessa marca. Depois dela, o plano acaba antes de renovar se continuar assim |
| **em 3 h 37 min** | Quando essa janela recomeça |

Os números vêm da CLI em que você entrou. O GitHuttBr pergunta a ela quando o app
abre, quando você volta para a janela (no máximo a cada 10 minutos) e quando você
abre uma dessas telas. **Tentar de novo**, um teste de conexão que passa e uma janela
que renova na tela também perguntam. Nenhum modelo é chamado, então perguntar não gasta o plano, e
o app nunca lê as credenciais da CLI. Uma conta com chave de API não tem plano: ela
segue o limite mensal abaixo.

Numa conta do Claude ou da OpenAI, **Pagar com** alterna entre a assinatura e uma
chave de API. Salvar a troca limpa os modelos escolhidos para essa conta em
**Modelo por tarefa**, porque o outro lado pode não conhecê-los.

![Uma conta do Claude pagando com a assinatura](../../screenshots/ai-pay-with.webp)

### O que o app consumiu

**Configurações → IA → Consumo e limites** responde quanto os recursos de IA consumiram
hoje, nos últimos 7 dias ou nos últimos 30: requisições, tokens e custo estimado **por
conta**, e tokens **por tarefa**.

![Consumo de IA: o mês comparado ao limite, depois contas e tarefas](../../screenshots/settings-ai-usage.webp)

| Cobrança | O que diz a coluna de custo |
|---|---|
| **Por uso** — uma chave de API | Uma estimativa pelo preço público de tabela do provedor |
| **Assinatura** — uma CLI com login | *No plano*: essas chamadas já estão pagas |
| **Local** — um modelo nesta máquina | *Grátis* |

Um **limite mensal** em dólares cobre as contas cobradas por uso. Você é avisado uma vez
em 80% e uma vez em 100%. Com **Pausar no limite** ligado, novas requisições para essas
contas param até o mês que vem ou até você aumentar o limite; assinaturas e modelos
locais continuam. Sem ele, o limite só avisa.

O que esta página não sabe dizer:

- **Um plano que a CLI não informa.** Uma CLI desatualizada, sem login, ou que não seja
  o Claude Code nem o Codex, não tem limites para mostrar.
- **O que você gastou fora daqui.** Só entram as chamadas deste app neste computador,
  então o teto que vale de verdade ainda é o do provedor.
- **O preço de um modelo que ela não conhece.** Ela diz *Preço desconhecido* em vez de
  chutar, e essas chamadas não entram no limite.
- **Uma requisição que já saiu.** O limite é verificado antes de cada uma, então a última,
  ou várias ao mesmo tempo, podem ultrapassá-lo. Uma requisição cancelada não é contada,
  embora o provedor ainda possa cobrar por ela.
- **Quem de fato cobra em um endereço personalizado.** Todo endereço nesta máquina conta
  como *Local*, mesmo um gateway que repassa para um provedor pago, e qualquer outro
  endereço conta como *Por uso*.
- **Dias anteriores a esta página.** O uso antigo não era guardado por conta; os totais
  gerais continuam na visão de histórico do repositório.

## Limites

- **Só servidores locais são vigiados para saber se foram fechados.** Um
  provedor na nuvem que cai falha com o próprio erro; uma chamada na nuvem que
  só está lenta recebe o aviso de *demorando mais* como qualquer outra. Um
  servidor local ocupado, e não fechado, conta como vivo: só uma conexão
  recusada ou derrubada encerra a chamada antes da hora.

- As listas de reserva ficam desatualizadas entre versões. É para isso que serve
  a busca ao vivo; a reserva só cobre o caso em que buscar não é possível.
- Filtrar a lista de um provedor para modelos de chat é feito pelo nome, então um
  modelo de chat com nome incomum pode ficar de fora. Digite-o você mesmo.
- Uma conta de CLI não consegue informar o uso de tokens a menos que a CLI o
  faça, então os tokens dela podem aparecer como *Não informado* em Consumo e limites.
- Voltar para uma versão anterior à IA geral perde as chaves da IA geral: essa
  versão não sabe onde elas ficam e as descarta ao salvar. As contas continuam;
  basta digitar as chaves de novo. A IA própria de um perfil não é afetada.
- Respostas por CLI são mais lentas que uma chamada direta à API: o binário
  inicia uma sessão inteira a cada pedido.
- As chaves ficam guardadas por conta no chaveiro do seu sistema. Excluir uma
  conta exclui a chave dela.
- A **única** conta também pode ser excluída — um provedor que parou de responder
  não deveria exigir que você invente uma segunda antes. Uma conta em branco
  fica no lugar até você configurar outra, e a confirmação avisa. Só essa conta
  em branco, intocada, não tem o que excluir.

**Veja também:** [Wiki do repo](repo-wiki.md) · [Segurança e segredos](security.md)
