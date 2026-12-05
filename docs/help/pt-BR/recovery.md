---
title: Recuperação e o reflog
category: Recuperação e proteção
order: 60
summary: A rede de proteção: reflog, snapshots de WIP e bisect.
keywords: reflog recuperação recovery desfazer undo commits perdidos snapshots wip guarda guard não rastreados untracked descartar discard limpar clean bisect bisect run script automatizado código de saída restaurar hard reset lock index.lock arquivo existe cannot lock ref lock antigo unable to create outro processo git janela em branco tela preta travou crash congelada sem resposta recarregar
source: 46b203e87daf6db621fcee2597d5dc817b0f7750
---

# Recuperação e o reflog

O git raramente perde alguma coisa. A parte difícil é achar de novo.

## Reflog

Todo movimento do `HEAD` — e de cada branch — com o que o causou: checkout, reset,
rebase, amend, um fetch forçado. Ele fica na [Time Machine](time-machine.md), no
filtro **Reflog**: **Reflog** na barra de ferramentas ou na paleta de comandos
abre ali. **Reflog de** escolhe o HEAD ou uma das suas branches. De qualquer
entrada passada, os botões embaixo dela **fazem checkout dela**, **criam uma
branch a partir dela** ou **dão hard reset** da branch atual para ela (com
confirmação); o botão de copiar ao lado do sha copia o sha.

![O reflog na Time Machine](../../screenshots/reflog.webp)

Este é o botão de "acabei de resetar a branch errada".

## Snapshots de WIP

Trabalho não commitado é a única coisa que o reflog não consegue salvar, então o
GitHuttBr tira snapshots dele: a **árvore de trabalho inteira — arquivos
modificados, preparados e não rastreados** — commitada por meio de um índice
descartável e fixada em `refs/githuttbr/wip`. Nem o seu índice de verdade nem a
sua lista de stashes são tocados.

![Snapshots de WIP](../../screenshots/snapshots.webp)

Três coisas tiram um:

| Gatilho | Quando |
|---------|------|
| **Guarda** | Automaticamente, logo antes de uma ação destrutiva — descartar, clean, hard reset, restaurar de um commit. Ligada por padrão; ligue ou desligue na página de snapshots. |
| **Timer** | A cada 5 / 15 / 30 minutos enquanto o repositório estiver aberto. |
| **Na mão** | O botão **Tirar snapshot agora**. |

A guarda é a que importa: o momento em que o trabalho costuma se perder para
sempre é o segundo depois de um descarte que você não queria. Com a guarda
ligada, aquele estado é um snapshot — abra a lista, clique em restaurar,
respire de novo.

Selecione um snapshot para ver os arquivos que ele capturou, pré-visualizar a
mudança de qualquer arquivo, e restaurar um **único arquivo** ou a árvore
inteira. Restaurar copia arquivos do snapshot por cima das cópias atuais — um
snapshot de guarda é tirado antes, então uma restauração é ela mesma
desfazível.

**Limites que vale a pena conhecer.** Um tique do timer ou da guarda que não
encontra nada de novo não registra nada. Restaurar sobrescreve e recria
arquivos, mas nunca apaga um arquivo que você criou depois do snapshot.
Arquivos ignorados não são capturados. Snapshots são refs locais escondidas:
nunca enviadas por push, a salvo do `git gc`, os 50 mais recentes são mantidos.

## Bisect guiado

Marque commits como bons e ruins, veja o intervalo estreitar, e caia no primeiro
commit ruim. O GitHuttBr acompanha quantos passos faltam, então você sabe se está a
duas perguntas da resposta ou a dez.

O bisect abre como uma página do repositório, na barra de páginas ao lado do
grafo, e fica ali enquanto a busca durar: olhe o grafo, rode o app, volte e dê o
próximo veredito. Os vereditos até agora ficam listados à esquerda — clique num
sha para ver aquele commit no grafo.

![Bisect guiado](../../screenshots/bisect.webp)

### Deixe um comando decidir

Assim que o intervalo estiver semeado, **Deixe um comando decidir** entrega a busca
inteira ao `git bisect run`. O git faz checkout de cada candidato, roda o seu
comando, e lê o código de saída:

| Código de saída | Significa |
|-----------|-------|
| `0` | Bom — o bug não está aqui |
| `125` | Não dá para testar este; pule |
| qualquer outro | Ruim |

Uma suíte de testes já fala essa língua, que é por que `npm test` costuma ser a
resposta inteira. O GitHuttBr oferece os próprios scripts deste projeto como
preenchimentos em um clique, transmite a saída enquanto roda, e cai no primeiro
commit ruim sem você responder uma única pergunta.

![A caixa de comando, pronta para entregar a busca a uma suíte de testes](../../screenshots/bisect-run.webp)

**O que observar.** O comando roda em *todo* commit que o git testar, então um
comando que faz deploy, publica, ou escreve fora do repositório vai fazer isso
várias vezes. Mantenha-o em algo que só lê e reporta. **Parar** mata a execução e
deixa a sessão aberta, para você seguir marcando na mão; **Abortar** encerra o
bisect por completo.

Um comando que falha por um motivo não relacionado — uma dependência faltando
naquele ponto do histórico, digamos — marca um commit bom como ruim e manda a busca
para o lugar errado. Sair com `125` a partir de um script wrapper é a saída que o
git oferece para isso.

## Um arquivo de lock esquecido

O git cria um arquivo `.lock` ao lado do que está prestes a escrever e o remove
quando a escrita termina. Um processo que morre segurando um — um editor que
trava, um terminal fechado durante o `git commit`, um fetch morto enquanto podava
referências remotas — deixa o lock lá, e daí em diante toda escrita falha com a
mesma linha:

```
error: could not delete references: cannot lock ref 'refs/remotes/origin/x':
Unable to create '…/refs/remotes/origin/x.lock': File exists.
```

O repositório não está danificado. Só há um arquivo no caminho.

O GitHuttBr primeiro tenta de novo algumas vezes, porque um lock nas mãos de um git
*em execução* costuma sair em milissegundos. Quando não sai, a falha abre um
diálogo em vez de um muro de texto: todos os locks ainda em disco, a idade de
cada um, e um botão que os remove e repete a ação que falhou.

**A idade é o argumento inteiro.** Um lock com menos de 30 segundos é presumido
de um git ainda trabalhando, e o GitHuttBr se recusa a apagá-lo — oferece esperar e
tentar de novo. Os mais velhos são oferecidos para remoção, do mais antigo para
o mais novo, e o diálogo diz sem rodeios o que conferir antes de aceitar: que
nenhum editor, terminal ou outro cliente Git esteja trabalhando neste repositório
agora. Apagar um lock debaixo de uma escrita viva é como um índice se rasga.

A varredura cobre o diretório git do repositório e o diretório comum, então os
locks de um worktree vinculado também aparecem. Submódulos ficam de fora — são de
outro repositório, e se limpam abrindo ele.

## Desfazer / refazer

A maioria das operações empilha uma entrada numa pilha de desfazer, então
<kbd>⌘Z</kbd> reverte a última onde o git permitir.

## Se a janela ficar em branco

A parte do GitHuttBr que desenha a janela pode travar ou congelar, por exemplo
depois de ficar sem memória numa sessão aberta por muitas horas. A janela então
mostra só o fundo escuro. O GitHuttBr percebe e recarrega a janela sozinho: na
hora, depois de um crash ou de um erro que derruba a janela inteira, e cerca de
40 segundos depois que ela para de responder aos seus cliques e teclas. Os seus
repositórios, abas e configurações voltam como estavam. O trabalho do git roda
num processo separado, então um crash não interrompe um fetch ou um push.

*Limites:* um texto que você estava digitando e não tinha salvado, como uma
mensagem de commit pela metade, pode se perder. Uma janela congelada só é
percebida quando você clica ou digita nela. Se a janela continuar falhando logo
depois de carregar, o GitHuttBr espera mais entre as tentativas (até cinco
minutos) em vez de recarregar sem parar. Cada incidente é gravado em
`renderer-recovery.log` na pasta de logs do app (`~/Library/Logs/GitHuttBr/` no
macOS).

**Veja também:** [O que mudou desde](range-diff.md) · [Stashes](stashes.md)
