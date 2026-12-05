---
title: Idiomas
category: Deixe do seu jeito
order: 102
summary: A interface e este handbook em inglês ou português (Brasil), escolhidos nas configurações.
keywords: idioma idiomas language locale tradução inglês português brasil bandeira
source: dd7e69db636e87126a705a20bc40b1c9b3ae8c26
---

# Idiomas

O GitHuttBr fala **English** e **Português (Brasil)**. O idioma é uma
configuração do GitHuttBr, não do sistema: quem usa o sistema em português e
prefere o app em inglês não é contrariado.

**Configurações → Geral → Idioma** — ou o primeiro campo do assistente de
[primeira execução](first-run.md). A troca é imediata, sem reiniciar, e o
handbook muda junto, no app e no site.

![O seletor de idioma](../../screenshots/languages.webp)

## Por que só dois

Até a versão 4.67 o app trazia muitos outros idiomas, traduzidos por um modelo.
Mantê-los em dia custava, a cada recurso, mais que o próprio recurso,
e uma tradução atrasada parece pronta enquanto está errada. A partir da 4.68 o
projeto mantém os dois idiomas que o autor lê.

Se você usava outro idioma, o app abre em inglês.

## Os limites

- **Mensagens de commit, nomes de branch e conteúdo de arquivos nunca são
  traduzidos.** Aparecem como o autor escreveu.
- **A saída do próprio git fica no idioma do git.** Os erros que o app explica
  são traduzidos; o texto bruto por trás deles é do git.
- **Uma página do handbook ainda não traduzida aparece em inglês**, em vez de
  sumir.

## Adicionar um idioma

Os dicionários ficam em um arquivo por idioma em `src/renderer/src/i18n/`. O
arquivo em inglês é a referência contra a qual os outros são checados no
typecheck, então uma chave faltando é erro de compilação, não um retorno
silencioso ao inglês. Os testes também conferem que cada `{placeholder}`
sobrevive à tradução.

O handbook funciona igual: `docs/help/` tem as páginas em inglês e
`docs/help/<idioma>/` cada tradução. O `npm run lint:docs` confere estrutura,
links e imagens, e avisa quando uma tradução fica para trás da página em inglês
(o campo `source:` registra a versão traduzida).

Um idioma novo é bem-vindo como contribuição, desde que quem o adicione esteja
disposto a mantê-lo em dia.

**Veja também:** [Temas e aparência](themes.md) · [Perfis](profiles.md)
