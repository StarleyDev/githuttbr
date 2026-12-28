---
title: Perfis
category: Deixe do seu jeito
order: 101
summary: Identidades e tokens separados para o trabalho e para todo o resto.
keywords: perfil perfis profile profiles identidade git usuário user e-mail email tokens contas alternar trocar contas conectadas integrações status expirado renovar noreply
source: dc40a20700cc50786824d0374a423216995b150b
---

# Perfis

Um perfil junta uma **identidade Git** (nome e e-mail) com os **tokens de
integração** dela. Troque de perfil e os dois mudam juntos — os commits são
atribuídos corretamente e as chamadas de API usam a conta certa.

Útil quando a mesma máquina cuida de repositórios de trabalho e pessoais, ou quando
você tem duas contas no GitHub.

![Configurações → Perfil e identidade: o cartão do perfil, a identidade git com o aviso de aplicar e o resumo das contas conectadas](../../screenshots/settings-profiles.webp)

## Editar um perfil, usar um perfil

Duas páginas das Configurações mudam com o perfil — **Perfil e identidade** e
**Contas conectadas**, as duas em **Perfil e contas**, cada uma com uma barra que nomeia
o perfil editado. Todas as outras páginas valem em qualquer perfil e dizem isso no topo.

**Perfil e identidade** abre com o cartão do perfil. A foto abre o
[editor de avatar](avatars.md#a-imagem-do-seu-perfil); o nome é o seletor —
clique nele para escolher outro perfil — e o lápis ao lado renomeia; depois vem
**Novo perfil**. **Contas conectadas** abre com o mesmo seletor numa barra,
*Editando o perfil*. O seletor escolhe qual perfil você está **editando**; não muda
o que o app está **usando**. Quando os dois diferem, uma faixa âmbar avisa —
*Você está editando Work. O app está usando Personal* — com **Usar este perfil**
para trocar. É nesse momento que uma conta é vinculada ao perfil errado com mais
facilidade, então Contas conectadas também nomeia o perfil em cada cartão e no
próprio botão: **Vincular ao perfil Work**, e a confirmação repete. Apagar um
perfil fica no mesmo lugar, e pergunta antes.

Abaixo do cartão vem a identidade git; a [assinatura de commits](signing.md) tem a própria aba ao lado. Quando um
repositório está aberto e faz commits como outra pessoa — o git config dele nomeia
outro autor —, uma linha avisa, *my-repo faz commits como … não como este perfil*,
com **Aplicar a identidade ao repositório atual**; quando os dois batem, não há nada
a aplicar e a linha não aparece. Ao lado de **E-mail**, **Usar noreply** oferece o
endereço noreply do GitHub ou do GitLab de cada conta conectada, para que os commits
mostrem a foto da sua conta sem publicar o seu endereço real; depois que você estiver
usando um, o mesmo menu restaura o endereço que você tinha antes. Depois vem um
resumo das **contas conectadas** — uma linha por host com *Conectado*, *Token
expirado ou com erro*, *Sem acesso ao servidor* ou *Não conectado*, e **Conectar**
ou **Renovar**, que abrem Contas conectadas naquele host — e qual IA o perfil usa.

O resumo verifica em silêncio, sem janela de login, cada vez que a página abre ou um
token muda; nunca fica consultando. O que ele encontra é também o que o menu lateral
usa: **Contas conectadas** mostra uma pequena contagem de alerta quando um token foi
recusado ou falhou, e só para verificações que as Configurações já fizeram. Um host
inalcançável não conta — o token pode estar bom.

![Editando o perfil Work enquanto o app usa outro: a faixa âmbar e o botão de vincular com o nome Work](../../screenshots/settings-profile-band.webp)

## A IA é compartilhada

Um perfil não precisa de IA própria: uma [IA geral](ai.md#uma-ia-para-todos-os-perfis)
atende todos os perfis, e um perfil só usa uma própria quando precisa. A escolha
vale para tudo: um perfil na IA geral também escreve do jeito que a IA geral está
configurada — estilo de commit, regras extras para commits, chat do repositório.
Um perfil que precisa de outro estilo ganha uma IA própria, uma cópia da geral
que ele pode mudar. Tudo isso se edita na página **IA**; a página Perfil só diz
qual IA o perfil usa e leva até lá.

## Cada perfil com as suas contas

Além de um token, um perfil pode **vincular** um login que já esteja na máquina —
do credential helper do git ou do GitHub CLI — em Configurações → Contas conectadas.
Um vínculo pertence a um só perfil: um perfil novo começa desconectado, e uma conta
que outro perfil já tem é recusada. Assim, dois perfis podem ter duas contas do
GitHub (ou do Azure DevOps) lado a lado. Um host vinculado não precisa de token,
então o campo de token dele fica escondido atrás de **Usar um token de acesso
pessoal**. **Criar um token**, ao lado do rótulo do campo, abre a página de tokens
do host. Veja [Hospedagem](hosting.md#tokens).

## Vínculo por repositório

Um repositório pode ser **vinculado a um perfil**, para que um fetch em segundo
plano nele sempre se autentique como a conta certa — mesmo enquanto você está
olhando um repositório que pertence à outra.

A regra é simples: **as ações de hospedagem de um repositório sempre rodam como o
perfil a que ele está vinculado.** Fetch, pull e push; a lista de pull requests e
cada página por trás dela — detalhe, arquivos, checks e os logs deles, comentários
e respostas, aprovar, pedir alterações, fazer merge; criar ou redirecionar um pull
request e enviar uma pilha; os selos de CI no grafo; issues, marcos e releases; os
work items do Azure Boards. Não importa qual perfil está ativo na barra de título,
nem qual aba está na frente.

Um repositório que não está vinculado fica no **Automático**. O Automático usa o
perfil ativo, com uma exceção que ele consegue tirar do próprio remote: um remote
no Azure DevOps traz o nome da organização, então quando exatamente um perfil tem
essa **organização do Azure** configurada, o Automático escolhe esse perfil — para
a credencial do push e do fetch, para as chamadas de hospedagem e como perfil
ativo ao abrir o repositório. Sair de um repositório vinculado a uma empresa para
um sem vínculo de outra não faz mais o push sair com a conta da primeira.

**Limites do Automático:** só remotes do Azure DevOps são reconhecidos. No
github.com, gitlab.com ou Bitbucket nada na URL diz qual das suas contas é a
certa, então esses repositórios seguem o perfil ativo — vincule-os para ter
certeza. Dois perfis com a mesma organização também não decidem nada, e o perfil
ativo fica. E o Automático confia nesse campo: um perfil com a organização do Azure
preenchida mas sem token do Azure continua sendo o escolhido, e o push falha
pedindo senha — dê o token a esse perfil, ou limpe o campo.

A [janela de clonagem](cloning.md) vincula um repositório novo por você: a aba do
provedor lista os repositórios, clona e depois vincula como o **perfil escolhido na
janela** (o ativo, a menos que você mude). Mude o seletor e a lista recarrega como
esse perfil.

**Adicionar remoto** funciona do mesmo jeito para um repositório que você já tem. O
seletor dele começa no perfil a que o repositório está vinculado (senão, no ativo).
Escolha outro, e a criação do repositório no host, o push que vem em seguida e toda
chamada de hospedagem posterior rodam como a nova escolha: o repositório é vinculado
a ela assim que o remoto é adicionado. Colar uma URL não muda vínculo nenhum.

Quando um perfil vinculado não tem credencial para um host, o erro diz isso pelo
nome — *Nenhuma conta do GitHub está vinculada ao perfil “Work” ao qual este
repositório está associado* — em vez de apontar para o perfil que estiver ativo.

O que o vínculo não faz:
- Ele escolhe qual das *suas* credenciais salvas é usada; não cria uma. Um perfil
  vinculado sem token nem vínculo para aquele host não recebe credencial nenhuma —
  nunca pega emprestada a do perfil ativo, e o credential helper do git também fica
  desligado para aquele remoto, então fetch, pull e push saem como ninguém em vez de
  como a conta que o gerenciador de credenciais da máquina tiver. Um repositório
  privado então falha com um erro que nomeia o perfil vinculado até ele ter uma
  credencial para isso. Assim como um token, sair como ninguém cobre o servidor
  inteiro do remoto — os outros repositórios dele, um redirecionamento, o Git LFS —
  e nenhum outro servidor no mesmo endereço. Remotos num host que nenhum perfil
  atende, e repositórios que não estão vinculados, ficam com o helper do git como
  antes.
- As notificações são a caixa de entrada da própria conta, não de um repositório:
  vêm sempre do perfil ativo.

Os tokens vivem no [keychain do seu sistema](security.md), nunca no arquivo de
configurações.

**Veja também:** [Segurança e segredos](security.md) · [Hospedagem](hosting.md)
