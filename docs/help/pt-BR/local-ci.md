---
title: CI local
category: Sincronização e vários repositórios
order: 58
summary: Rode as GitHub Actions do repo localmente com act — antes de qualquer push.
keywords: ci local local ci act actions workflow runner docker pipeline teste test antes do push nektos veredito selo notas por commit verdict badge notes per-commit
---

# CI local

O ciclo push–espera–xis vermelho–correção–push desperdiça dez minutos por
rodada. Com [act](https://nektosact.com), os mesmos workflows rodam em
contêineres Docker na sua máquina, e o GitHuttBr os comanda: escolha um workflow,
pressione Executar e veja o mesmo log que a CI imprimiria — antes de qualquer
coisa sair da sua máquina. Para acompanhar as execuções que o próprio serviço
disparou depois do push, veja [Execuções de CI](ci-runs.md).

![CI local](../../screenshots/local-ci.webp)

## Uma integração, não um runtime embutido

O GitHuttBr deliberadamente **não** embute act nem Docker — um app que carrega
um runtime de contêiner junto é o oposto de um cliente git. É uma integração
opt-in: ative em **Configurações → Contas conectadas** (ou na própria página), e o
GitHuttBr detecta o que está instalado e guia você pelo resto —
`brew install act`, um daemon do Docker rodando, pronto. Nada roda até que as
três condições sejam verdadeiras: ativada, act instalado, Docker acessível.

## O que ele faz

- Lista cada workflow em `.github/workflows`, pelo seu `name:`.
- **Executar** roda o workflow com act contra a sua **árvore de trabalho** —
  incluindo as mudanças não commitadas, que é exatamente o ponto: testar antes
  de commitar, não depois do push.
- A saída chega ao console da página em tempo real; **Parar** encerra a
  execução. Uma execução que falhou nomeia o job e o passo que quebraram, com
  um botão **Executar de novo**.

## A página

A CI local é uma página do repositório, aberta pelo menu de ferramentas da
barra, pela paleta de comandos ou pelo menu de um commit no grafo. Ela fica na
barra de páginas do repositório, ao lado do grafo, então uma execução continua
— e guarda a saída — enquanto você olha outra coisa.

- **A barra** mostra o branch e o sha curto do HEAD, e avisa com uma etiqueta
  quando a árvore de trabalho tem alterações não commitadas (a execução as
  testa, então o veredito não será fixado). Escolha ali o workflow e clique em
  **Executar localmente**; enquanto roda, o botão vira **Parar**. O botão de
  atualizar verifica de novo o act, o Docker e os arquivos de workflow.
- **Os cartões** logo abaixo dizem o que é verdade nesta máquina: a versão do
  act (ou que ele falta), se o Docker responde, os eventos listados no `on:` do
  workflow e quanto tempo a execução atual já levou.
- **Execução atual**, na coluna lateral, é a execução em jobs e passos, lidos
  da saída do act, cada um com seu estado e a duração que o próprio act
  informa. Clique num job ou num passo para restringir o console a ele.
- **Histórico** lista os vereditos registrados no repositório, do mais
  recente ao mais antigo: workflow, commit, passou ou falhou, e quando. O botão
  de uma linha preenche a aba de intervalo para executar aquele commit de novo.
- **Console** é a saída ao vivo, agrupada por job e passo — passos verdes se
  recolhem, os que falharam ou estão rodando ficam abertos. Busque nela,
  desligue a rolagem automática para ler o que passou, ou copie a saída toda.
- **YAML do workflow** mostra o arquivo do workflow selecionado, somente
  leitura, e o comando `act` exato que o GitHuttBr executa para ele — copie
  qualquer um dos dois para rodar por conta própria.
- **Testar um intervalo** é a execução por intervalo descrita abaixo.

## Vereditos por commit no grafo

![Vereditos do Local-CI no grafo](../../screenshots/local-ci-verdicts.webp)

Uma execução concluída fixa seu resultado no commit que testou: um pequeno
frasco marca a linha em **verde ou vermelho** no grafo, para que você veja de
relance quais commits já sobreviveram à CI localmente. O veredito é guardado
como uma nota do git em `refs/notes/githuttbr-ci` — local à sua máquina, nunca
enviado por push por padrão.

Regra de honestidade: o veredito só é fixado quando a sua árvore de trabalho
estava **limpa**. Uma execução sobre mudanças não commitadas testou algo que
nenhum commit contém, então ela mostra o resultado na página, mas não marca
nada.

## Testar um commit ou intervalo — sem sair do seu branch

A aba **Testar um intervalo** da página roda um workflow contra
commits em que você *não* está. Cada commit passa por checkout **detached em
um worktree descartável** no diretório temporário do sistema, o act roda ali,
e o worktree é removido seja qual for o fim da execução — a sua árvore de
trabalho e o seu branch nunca se movem. Como esse checkout é imaculado por
construção, o veredito sempre é fixado no commit testado. Clicar com o botão
direito em um commit no grafo oferece diretamente **Executar CI local neste
commit**: a página abre nesta aba, preenchida para aquele commit. A saída de
cada commit fica na sua linha depois que a execução termina — **Mostrar saída**
a traz de volta ao console.

O custo é anunciado antes de qualquer coisa rodar, não descoberto depois:
digite uma revisão ou um intervalo (`main..HEAD`, `HEAD~5..`, um sha),
pressione **Prévia**, e o GitHuttBr mostra quantos commits a especificação
abrange e quais N mais recentes — o orçamento explícito, limitado a 50 — de
fato rodariam. Uma varredura os executa **sequencialmente** (act mais Docker
pesa o bastante para execuções paralelas brigarem pela máquina), transmite o
log de cada execução, marca cada commit como passou/falhou em tempo real, e
**Parar** aborta entre commits, encerrando o que estiver em andamento. Espere
minutos de verdade por commit.

Mais um limite que vale conhecer: o worktree descartável contém os arquivos do
commit, mas não os checkouts de submódulos do seu repositório — um workflow
que dependa de submódulos inicializados vai se comportar como em um clone
recém-feito sem eles.

## Limites

- act é uma imitação muito boa dos runners do GitHub, não uma perfeita:
  actions que precisam de serviços hospedados pelo GitHub, secrets ou imagens
  de runner exóticas podem se comportar de forma diferente. Um verde local é
  evidência forte, não garantia.
- Uma execução por vez por repositório; iniciar outra cancela a primeira.
- Apenas execuções no nível do workflow — escolher jobs individuais, matrizes
  ou eventos é território do act; rode-o no [terminal](terminal.md) quando
  precisar de flags.
- A primeira execução baixa as imagens dos runners — espere que seja lenta uma
  vez.
- Jobs e passos são lidos da saída do act no console. Uma versão do act que os
  imprima de outro jeito continua executando e transmitindo; a coluna lateral
  fica vazia e o console mostra tudo.
- O histórico guarda um veredito por commit — a última execução registrada
  nele —, não todas as execuções.

**Veja também:** [Hosting e pull requests](hosting.md) · [Terminal integrado](terminal.md)
