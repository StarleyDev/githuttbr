---
title: Configurações
category: Deixe do seu jeito
order: 99
summary: Uma aba, seis áreas e uma busca que passa por todas elas.
keywords: configurações settings preferências preferences opções página aba área subpágina buscar pesquisar encontrar onde fica
---

# Configurações

As Configurações abrem como uma **aba de página**, como um pull request ou a Wiki, com
<kbd>⌘,</kbd> / <kbd>Ctrl+,</kbd> ou pela engrenagem. A aba fica aberta ao lado dos
seus repositórios: dá para mudar uma opção, olhar o resultado e voltar à página em que
você estava. Existe uma aba de Configurações só; abrir de novo volta para ela.

![Configurações: as seis áreas à esquerda e as páginas da área como abas](../../screenshots/settings-page.webp)

## Como se organiza

O menu lateral tem seis áreas, cada uma com uma linha dizendo o que tem nela, e as
páginas de cada área são as abas no topo dela:

| Área | Páginas |
|---|---|
| **Perfil e contas** | Perfil e identidade · Assinatura de commits · Contas conectadas ([perfis](profiles.md)) |
| **IA** | Provedores · Consumo e limites · Modelo por tarefa · Escrita · Revisão ([Revisões com IA](ai-reviews.md)) · Chat do repositório ([IA](ai.md)) |
| **Acesso e segurança** | Chaves SSH · Tokens e Cofre · Confirmações · Privacidade ([segurança](security.md)) |
| **Aparência** | Tema · Layout · Código · Grafo · Terminal · Fontes e ícones, com uma [prévia ao vivo](themes.md#prévia-ao-vivo) |
| **Git e sincronização** | Sincronização · Merge · Revisão de pull requests · Ferramentas |
| **Sistema** | Geral · Workspaces · Atalhos · Ambiente · Analisadores de código · Dados e backup · Sobre |

Cada mudança vale na hora; só há botão de salvar onde um formulário diz isso, como numa
conta de IA. A maioria das páginas vale para o app inteiro e avisa. Perfil e identidade e
Contas conectadas editam um perfil, nomeado numa barra no topo. Assinatura de commits
edita o último repositório que você olhou.

O nome de cada página é único, então o resto deste manual a cita direto:
*Configurações → Terminal* é a aba Terminal dentro de Aparência.

Dentro de uma página, cada assunto é um cartão com o título e para que serve. Uma opção
é uma linha desse cartão: o nome e a explicação à esquerda, o controle à direita. O que
precisa de mais espaço, como uma lista de temas ou uma caixa de texto, fica embaixo do
nome. O cartão de borda vermelha guarda o que não pode ser desfeito.

## Encontrar uma configuração

As Configurações se espalham por muitas páginas, e a opção que você quer raramente está onde
você imagina: você sabe que ela existe, não em qual página fica. O campo de
busca no topo do menu lateral procura em
todas as páginas de uma vez.

![Buscando “terminal” nas configurações](../../screenshots/settings-search.webp)

Enquanto você digita, o lado direito lista as configurações encontradas,
agrupadas por página — cada uma com o nome, a descrição de uma linha e a página
onde fica. O menu lateral esmaece as áreas sem resultado e mostra a contagem
nas que têm.

- Ela compara o nome da opção, a descrição e o nome da página — também a página em que a opção ficava antes de o menu ser reagrupado, então "general fetch" ainda acha a busca automática em Git e sincronização, e "integrations" acha Contas conectadas. Maiúsculas e acentos são ignorados, e cada palavra digitada precisa aparecer, então "terminal font" se reduz às opções de fonte do terminal.
- Ela procura no idioma da interface e em inglês ao mesmo tempo: com o app em
  português, digitar "token" ou "font" ainda acha a configuração.
- Clique num resultado, ou tecle **Enter** para o primeiro, para abrir a página, rolar até a opção e destacá-la por um instante.
- **Esc** limpa a busca e traz de volta a página em que você estava.

A busca olha nomes e descrições, não os valores que você definiu. As listas de
servidores por host em Contas conectadas (GitHub Enterprise Server, GitLab
autogerenciado, Bitbucket Data Center) abrem a página Contas conectadas; a aba do host
você escolhe. Atalhos de teclado individuais não são indexados — a busca acha a
página Atalhos, cujo editor lista todos eles.

## Limites

- Sair da aba com um formulário pela metade não salva o que foi digitado. Uma conta de IA
  em edição guarda o rascunho enquanto o app está aberto; os outros campos não.
- As configurações de um repositório — remotos, hooks, branches protegidos — não ficam
  aqui, e sim nas [configurações do repositório](repo-settings.md).
