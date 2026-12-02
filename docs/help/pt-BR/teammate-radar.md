---
title: Radar de colegas
category: Branches e cirurgia
order: 45
summary: Quais branches cairiam sobre um trabalho — o seu ou a pull request de um colega — e onde.
keywords: radar de colegas teammate radar atividade remota remote activity upstream sobreposição overlap arquivos sujos dirty colisão quem tocou conflito fetch origem destino comparar pull request par mesmas linhas arquivos quentes pessoa
source: 02f85d45cddd7458ab3fa6c5aebef66fce3a6c3e
---

# Radar de colegas

Você está editando o `api.ts`. Outra pessoa também, numa branch que você não
olhou. O jeito habitual de descobrir é um conflito de merge na semana que vem;
o jeito do radar é uma lista, hoje.

Ele também responde a pergunta ao contrário: um colega abriu uma pull request,
e você quer saber se ela vai brigar com a branch em que você está antes que
algum dos dois faça o merge.

Tudo é calculado a partir do seu **último fetch** — refs de rastreamento remoto
e merges em memória, nada mais. Nenhum servidor, nenhum agente na máquina dos
colegas, nenhuma rede além do fetch que você já estava fazendo.

![Radar de colegas](../../screenshots/teammate-radar.webp)

## O que ele compara

Três campos na barra da página dizem exatamente o que a lista significa:

| Campo | O que é | Padrão |
|-------|---------|--------|
| **Origem** | O trabalho de referência | A sua branch atual, com os arquivos não comitados |
| **Comparar com** | O outro lado | Todas as branches ativas — escolha uma para ver um par só |
| **Destino** | Onde as duas vão entrar | A `main` (ou `master`) do repositório |

Qualquer branch pode ser a origem — inclusive a pull request de um colega. O
botão ⇄ troca a origem com a branch comparada, e **Usar como origem**, numa
branch, faz o mesmo a partir da lista.

Dois atalhos ficam na barra do título: **Minha × todas** (o radar como abre) e
**PR do colega × minha** — a primeira pull request aberta de outra pessoa cuja
branch você já buscou, contra a sua branch, entrando no alvo dessa pull request.

Quando a origem é a sua branch atual, um **+N** ao lado dela conta os arquivos
não comitados que ela inclui.

## Lendo a lista

Cada linha é uma branch com commits que o destino não tem:

| Mostra | Significado |
|--------|-------------|
| Quem e quando | Todos que commitaram nela desde o destino, e há quanto tempo |
| ↑ / ↓ | Commits que ela traz / commits do destino que faltam nela |
| **conflito** | Mesclá-la com a origem pararia (o motor do [radar de conflitos](conflict-radar.md)) |
| **arquivos em comum** | Ela altera arquivos que a origem também altera |
| **#123** | A pull request aberta dela, quando há uma conta de hospedagem conectada — com **sua revisão** se ela pedir |

Uma linha fina acima dos filtros conta pessoas, branches e pull requests, e
quanto o destino andou desde que a origem saiu dele.

**Arquivos quentes**, na mesma linha, abre um painel com os arquivos que duas
ou mais **pessoas** estão alterando ao mesmo tempo — onde os colegas colidem
entre si, não só com você. Contam-se pessoas, não branches: uma branch de
integração que carrega os commits de um colega não acrescenta ninguém. Cada
linha mostra o arquivo, a pasta, quem está alterando e se a origem também
altera. Escolha um e a lista fica só com as branches que mexem nele, sob um
chip **arquivo:** que você limpa no ✕.

Filtre por período, por pessoa, nome de branch ou arquivo, e pelos chips:
mesmos arquivos da origem, conflitariam, pedem minha revisão, com pull request.
**Por pessoa** lista cada branch uma vez, sob o autor principal — quem fez a
maior parte dos commits —, cada pessoa com uma cor própria. As pessoas são
identificadas pelo e-mail, então quem assinou com duas grafias do nome conta uma
vez, com o nome que mais usou. Com mais de cinco pessoas os grupos abrem fechados,
mostrando quantas branches de cada uma conflitam ou dividem arquivos, para que
um time de vinte pessoas caiba numa tela.

## Uma branch contra a origem

Escolha uma linha e o lado direito mostra essa branch contra a origem:

- **Arquivos** — cada arquivo que a branch altera desde o destino, em **árvore**
  (por pasta) ou **lista**, com filtro. Eles ficam separados em *conflitaria*,
  *mesmas linhas da origem*, *mesmo arquivo da origem* e *só esta branch*.
  Escolha um — ou percorra com <kbd>↑</kbd> / <kbd>↓</kbd> — e o diff abre ao
  lado da lista. **Abrir no radar de conflitos** mostra onde cada lado
  escreveu, trecho por trecho.
- **Commits** — os mesmos commits que a linha conta, com os arquivos de cada um.
- **Pull request** — alvo, checks, estado da revisão e comentários, e um botão
  que faz do alvo dela o destino.

**Copiar resumo** coloca um texto curto na área de transferência — a branch, as
pessoas, o conflito e os arquivos em comum — para colar no chat do time.
**Comparar** abre a [comparação de branches](merging.md) completa.

## Quando ele avisa

Depois de cada fetch — manual ou automático — o radar varre em silêncio, com a
sua branch como origem. Ele só mostra um aviso quando commits do upstream tocam
arquivos que você modificou **e** esse conjunto mudou desde a última varredura.
Sem arquivos sujos, sem barulho.

## Limites

- Ele vê o que o último fetch viu. Um colega que não fez push é invisível —
  isto lê refs, não pessoas. Não existe presença, nem "quem está online".
- Arquivos não comitados só contam quando a origem é a sua branch atual: nenhuma
  outra branch tem working tree na sua máquina.
- Os "arquivos em comum" da lista são por caminho. A resposta por linha está na
  visão do par, e a previsão de conflito compara estados commitados.
- Branches paradas há mais de ~45 dias ficam de fora, e só as 30 movidas mais
  recentemente são escaneadas.

**Veja também:** [Radar de conflitos](conflict-radar.md) · [Sincronização](syncing.md) · [O que mudou desde](range-diff.md)
