---
title: Insights
category: Repositório e histórico
order: 12
summary: O que o seu histórico diz sobre o projeto: churn, contribuidores, hotspots.
keywords: insights estatísticas stats statistics churn contribuidores contributors hotspots painel dashboard analytics
---

# Insights

Um painel construído a partir do seu histórico do Git — sem serviço, sem conta,
apenas o `git log` lido localmente. Abra pela engrenagem de configurações do repo,
ao lado das ferramentas na barra.

![O painel de insights](../../screenshots/insights.webp)

| Painel | O que ele te conta |
|---|---|
| **Cartões de resumo** | Commits por dia, contribuidores, arquivos tocados, linhas alteradas |
| **Churn semanal** | Adições contra remoções, semana a semana |
| **Principais contribuidores** | Por commits e por linhas |
| **Onde as mudanças se concentram** | Um treemap: cada pasta é um retângulo do tamanho dos commits que a tocaram, mais vermelho quanto mais movimentado. Clique numa pasta para entrar nela, num arquivo para abrir o histórico; o caminho acima dele volta |
| **Hotspots de arquivo** | Os arquivos mais alterados — clique num para pular para o histórico dele |

Filtre tudo por **30 dias / 90 dias / 1 ano / desde sempre**.

Os hotspots são o painel interessante: um arquivo no topo daquela lista, semana
após semana, geralmente está te dizendo algo sobre o design, e não sobre as pessoas
que o editam.

O treemap conta os 4.000 arquivos mais movimentados do período e mostra os 60
maiores retângulos de cada nível; uma renomeação conta sob o nome novo.

Para o mesmo histórico em forma de filme, veja [timelapse](timelapse.md).

**Veja também:** [Timelapse](timelapse.md) · [Blame e histórico do arquivo](blame.md)
