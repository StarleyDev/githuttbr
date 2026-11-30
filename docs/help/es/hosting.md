---
title: Hosting y pull requests
category: Sincronizar y muchos repos
order: 56
summary: Crea PRs en cualquier hosting; revísalos y fusiónalos en GitHub y GitLab.
keywords: cerrar pull request reabrir abandonar rechazar borrador listo para revisión pasar a borrador revisores asignados etiquetas solicitar revisión close pull request reopen abandon decline draft ready for review mark ready move to draft pull request PR merge request MR reviewers assignees labels request review GitHub GitLab Bitbucket Azure DevOps revisar review aprobar approve fusionar merge issues incidencias notificaciones GitHub Enterprise Server GHES self-hosted on-premises autogestionado self-managed servidores GitLab varias instancias de GitLab Data Center Stash HTTP access token
source: eac4cc7ddcc7022edd096f72429e98fe52fc9b31
---

# Hosting y pull requests

## Crear

Crea un pull (o merge) request sin salir de la app: desplegables de ramas,
título y cuerpo rellenados a partir de los commits de la rama, un interruptor
de borrador y las personas y etiquetas con las que debe llegar. Antes de pulsar
**Crear PR**, el diálogo también te dice qué llevará el pull request y si se
fusiona limpiamente, para que un destino equivocado o un rebase olvidado se vea
aquí y no en el host.

![Creando un pull request: la tarjeta de ramas con 4 commits, 4 archivos y sin conflictos, un título feat, un revisor, un asignado y dos etiquetas](../../screenshots/create-pr.webp)

### Qué muestra el diálogo

| Parte | Qué te dice |
|---|---|
| **Cabecera** | El repositorio y el host al que va la solicitud (GitHub, GitLab, Bitbucket, Azure DevOps, Forgejo) |
| **Desde → Hacia** | Las dos ramas, cada una con un icono: una rama para la que tienes aquí, una nube para la que solo está en el remoto |
| **Lo que entra** | Cuántos commits y archivos, las líneas añadidas y quitadas, y **Sin conflictos con main** o **Conflictos con main** (pasa el ratón para ver los archivos). **Ver los commits** despliega sus asuntos en el sitio |
| **Línea del origen** | Cómo está el origen en el remoto — mira la tabla de abajo |
| **Título** | El tipo de Conventional Commits como chip de color, con los mismos colores que la lista de pull requests, y un contador de caracteres frente a 72 |
| **Descripción** | El editor Markdown con **Borrador IA** junto a su etiqueta. Escribir empieza con unas diez líneas y su borde inferior se arrastra para agrandarlo; Vista previa empieza igual de alta y se desplaza por dentro, así que una descripción larga nunca estira el diálogo |
| **Revisores, Asignados, Etiquetas** | Una fila cada uno en una sola tarjeta: lo elegido como chips, y luego **+ añadir** para escribir y elegir más |
| **Opciones** | **Crear como borrador** y **Abrir en el navegador después de crear**, lado a lado |

Los recuentos salen de la misma comparación que usa el prellenado, y la
comprobación de conflictos es la que ejecuta el [Radar de conflictos](conflict-radar.md):
git fusiona las dos ramas en memoria e informa de qué archivos chocarían, sin
tocar tu árbol de trabajo, tu índice ni ninguna rama.

*Límites:* la comprobación de conflictos trabaja con lo que tiene este equipo:
tu copia del origen y el destino tal como se trajo en el último fetch. Un
conflicto que el host ve con commits que no has traído no aparece aquí. Con un
git anterior a 2.38 (sin `merge-tree --write-tree`) la comprobación calla en vez
de adivinar. Cuando el destino ya contiene todo el origen, la línea dice **Ya
está en main** — el pull request no tiene nada que aportar. El 72 del contador
es donde las listas y las notificaciones empiezan a cortar títulos; pasado ese
número se vuelve ámbar, pero nunca te impide crear.

### Qué ramas puedes elegir

Un pull request se abre entre ramas del host, así que las dos listas muestran
todas las ramas: las locales y — con un icono de nube — las que solo existen en
el remoto donde se abre el pull request. Debajo del origen, una línea dice cómo
está:

| El origen está… | Qué hace el diálogo |
|---|---|
| **Aquí y allí, al día** | *Al día con origin.* — nada que hacer |
| **Solo en el remoto** | Nada que hacer: el pull request se abre desde allí, y el prellenado lee la copia del remoto. **Traerla aquí también** crea una rama local de ella, sin cambiarte a ella |
| **Solo en este equipo** | **Crear PR** espera: el host no tiene desde dónde abrirlo. **Enviar a origin** la envía, y la línea desaparece |
| **Aquí y allí, con commits sin enviar** | Un aviso con la cuenta — el pull request muestra solo lo que está en el remoto — y el mismo **Enviar a origin** |

Las ramas remotas son las que trajo el último fetch: una rama enviada desde otra
máquina después aparece tras un fetch.

### Qué cuenta el prellenado

El título, el cuerpo y **Borrador IA** describen lo que el host mostrará como los
cambios del pull request, así que se miden como los mide el host: contra la copia
**del remoto** de la rama de destino (`origin/main`), no contra tu `main` local.
Eso importa después de un `git pull origin main` en una rama de funcionalidad: el
merge trae trabajo de upstream mientras tu `main` local se queda donde estaba, y
una comparación con la rama local listaría cada commit de upstream como si fuera
tuyo.

- Al abrirse, el diálogo hace fetch solo de esa rama desde el remoto — en
  silencio, sin pedir contraseña y con un tiempo de espera corto — para que la
  comparación esté al día.
- Solo se listan tus propios commits. Los commits de merge quedan fuera, y
  también todo lo que el destino del remoto ya contiene.
- El diff que lee la IA son los cambios de la rama desde que se separó del
  destino remoto (`git diff origin/main...feature`).
- El remoto es aquel en el que el diálogo crea el PR; si no hay coincidencia, el
  remoto upstream de la rama de origen, y si no, `origin`.

*Límites:* sin conexión, o cuando el remoto rechaza el fetch, la comparación usa
el último `origin/main` traído y una pequeña nota bajo los selectores de rama lo
dice — si upstream avanzó desde entonces, la lista puede incluir commits que el
host no incluiría. Cuando el remoto no tiene esa rama en absoluto, la rama local
ocupa su lugar, también con una nota. El fetch actualiza `origin/<destino>` y
nada más; tus ramas locales nunca se mueven. El pull request en sí no se ve
afectado en ningún caso: el host calcula sus propios commits.

### Después de pulsar Crear

El nuevo pull request aparece en la app: la sección **PULL REQUESTS** de la barra
lateral se actualiza al momento, y un mensaje — *PR #12 creado. Síguelo en PULL
REQUESTS en la barra lateral.* — lleva un enlace **Ver en la app** que lo abre en
su propia página, la misma que abre un clic en la lista (mira
[Revisar](#revisar--github-y-gitlab) para lo que muestra cada host allí).

El navegador se queda cerrado salvo que lo pidas. Marca **Abrir en el navegador
después de crear** y la página del nuevo pull request en el host se abre también,
como antes de que existiera esta opción. La elección se recuerda en este equipo
para el siguiente pull request; empieza desactivada.

**Abrir en el navegador**, abajo a la izquierda, es otra cosa: no crea nada aquí
y abre la página *compare* del propio host con las dos ramas ya puestas.

*Límites:* la sección lista los pull requests de `origin`. Cuando el diálogo se
abrió para otro remoto, **Ver en la app** sigue abriendo el nuevo pull request,
pero la sección no lo lista. El mensaje con el enlace se desvanece tras unos
segundos; el pull request queda entonces a un clic en la sección (origin) o en
el host.

### Revisores, asignados y etiquetas

Un pull request abierto sin revisores espera hasta que alguien lo ve; uno abierto
sin etiquetas se salta la clasificación de la que depende el equipo. Por eso el
diálogo los pide de entrada, como selectores: escribe parte de un login, un
nombre o una etiqueta, abre la lista con ↓ (o Intro), elige con ↑/↓ e Intro (o
con el ratón), y cada elección se convierte en un chip que × — o Retroceso en un
campo vacío — quita. Intro nunca añade una fila que no ves: con la lista cerrada
solo la abre, y mientras un método de entrada (japonés, chino, coreano) está
componiendo, las teclas son suyas. Tab pasa al siguiente campo y cierra la
lista. Las etiquetas muestran su color, y las personas su foto cuando el host la
da.

El texto que queda en un campo al pulsar **Crear** no se tira. Si nombra
exactamente una fila de la lista (un login o una etiqueta, sin distinguir
mayúsculas), se añade esa fila; si el campo admite entradas escritas (una
etiqueta nueva, o un login cuando la lista no se pudo leer), el texto se añade
tal cual. Un campo que solo admite filas de la lista no tiene nada que añadir,
así que allí el texto sin coincidencia se descarta en vez de bloquear la
creación. Un login puede escribirse con su `@`: `@ana` se envía como `ana`.

Los tres son opcionales. Déjalos vacíos y la petición es exactamente la que la
app siempre envió. Las opciones se leen al abrir el diálogo — mientras tanto se
ve una pequeña línea *Cargando…* — y se guardan unos minutos, así que volver a
abrir el diálogo no pregunta de nuevo al host. Esa memoria es por cuenta: cambia
de perfil, o cambia un token, y las listas se leen de nuevo. Si eso pasa con el
diálogo abierto, también se borran las elecciones hechas hasta entonces: las
personas y etiquetas elegidas de las listas de una cuenta nunca se envían con
otra.

Leer las opciones nunca toca tus credenciales guardadas. Si el token no puede
leer una lista — un PAT de Azure DevOps solo con el ámbito Code, por ejemplo, que
no puede leer equipos — ese campo lo dice y el resto del diálogo funciona como
antes; el inicio de sesión de git guardado que usan el pull request y tus push
queda intacto.

Lo mismo vale después de crear. Solo la creación en sí puede reemplazar un inicio
de sesión de git guardado que el host rechazó (y solo una vez); las llamadas que
la siguen — etiquetas de Azure DevOps, revisores, asignados y etiquetas de
GitHub — usan el inicio de sesión con el que la creación funcionó y nunca quitan
una credencial guardada. Una etiqueta que Azure DevOps rechaza porque tu cuenta
no puede crear definiciones de etiqueta cuesta las etiquetas, nada más.

Un remoto en un Bitbucket Data Center cuya ruta la app no puede leer como
repositorio (`<server>/scm/PROJECT/repo.git`) se rechaza con un mensaje que lo
dice. Nunca recurre a bitbucket.org, así que el token del Data Center nunca se
envía allí.

Cada host admite un conjunto distinto, y el diálogo muestra solo los campos que
admite el host del repositorio:

| Host | Revisores | Asignados | Etiquetas | Las opciones vienen de |
|---|---|---|---|---|
| **GitHub**, GitHub Enterprise Server | ✓ | ✓ | ✓ | Los usuarios asignables del repositorio; sus etiquetas, o una nueva escrita |
| **GitLab**, gitlab.com y autogestionado | ✓ | ✓ | ✓ | Los miembros del proyecto, incluidos los heredados; sus etiquetas, o una nueva escrita |
| **Azure DevOps** | ✓ | — | ✓ | Los equipos del proyecto y sus miembros; las etiquetas se escriben libremente |
| **Bitbucket** (bitbucket.org) | ✓ | — | — | Los miembros del workspace, o si no los revisores predeterminados del repositorio |
| **Bitbucket Data Center** | ✓ | — | — | Los usuarios que pueden leer el repositorio |
| **Forgejo** | — | — | — | No se muestra ningún campo |

Cómo se aplica cada uno:

- **GitHub** abre primero el pull request y luego solicita los revisores, añade
  los asignados y aplica las etiquetas: tres llamadas después de crearlo.
- **GitLab**, los revisores de **Azure DevOps** y los dos **Bitbucket** los
  envían con la propia creación. Las etiquetas de Azure van después, una llamada
  cada una.
- Si **Azure DevOps** o cualquiera de los **Bitbucket** rechaza la creación por
  sus revisores — alguien sin acceso, el autor, una cuenta ya eliminada — la app
  crea el pull request una vez más sin ellos y te avisa de que los revisores no
  se asignaron. Solo reintenta tras una respuesta de validación (400 o 409, o el
  404 de Data Center para un nombre de usuario que no conoce) que significa que
  no se creó nada, así que un pull request nunca se abre dos veces; un fallo de
  inicio de sesión, un error del servidor o una conexión perdida se informan tal
  cual, y un rechazo que el host atribuye a otro campo (bitbucket.org) o a otra
  causa (un pull request duplicado en Data Center) no se reintenta.

*Límites:*

- **No se te ofrece como tu propio revisor** en GitHub ni en Bitbucket: ambos
  rechazan al autor. GitLab y Azure DevOps lo permiten, así que allí sí apareces.
- **Las listas se detienen en mil** personas o etiquetas, leídas de 100 en 100.
  Azure DevOps lee los miembros de los diez primeros equipos del proyecto (hasta
  500 cada uno); cada equipo se sigue ofreciendo como revisor por sí mismo. Una
  lista de Bitbucket Data Center se detiene en los mismos mil. En bitbucket.org,
  cuando el token no puede listar los miembros del workspace y en su lugar solo
  se ofrecen los revisores predeterminados del repositorio, la lista se marca de
  la misma forma. Una lista recortada por cualquiera de estos motivos — o por un
  equipo cuyos miembros no se pudieron leer — dice *Puede que esta lista esté
  incompleta* bajo el campo, para que un nombre que falta no se confunda con
  alguien sin acceso.
- **Se pueden escribir etiquetas nuevas** en GitHub, GitLab y Azure DevOps: un
  nombre que no está en la lista se ofrece como *Añadir “…”*, y el host crea la
  etiqueta. Azure DevOps no tiene ninguna lista de etiquetas que leer, así que
  allí el campo es solo de escritura. No tiene asignados.
- **Bitbucket no tiene asignados ni etiquetas** en los pull requests, ni en la
  nube ni en Data Center.
- **Una lista que el token no puede leer** — un token de GitLab sin el ámbito
  adecuado, un token de Bitbucket que no puede listar los miembros del workspace
  en un repositorio sin revisores predeterminados — recibe una nota que lo dice,
  y el pull request se puede crear igual. Donde a una persona se la nombra por su
  login (GitHub, Bitbucket Data Center), el campo sigue siendo utilizable:
  escribe el login y pulsa Intro. Donde el host quiere un id interno (GitLab,
  bitbucket.org, revisores de Azure DevOps) que nadie podría escribir, el campo
  se desactiva. Las etiquetas siempre se pueden escribir.
- **Una elección que el host rechaza a posteriori** no deshace el pull request:
  se crea, se lista (y se abre en el navegador, si lo marcaste) como siempre, y
  un segundo mensaje dice qué no se pudo asignar (*revisores*, por ejemplo) para
  que lo añadas en el host. Esto cubre que GitHub rechace una solicitud de
  revisión, que GitHub se salte en silencio un asignado que no acepta (los
  asignados que devuelve se comparan con tus elecciones), que GitLab descarte en
  silencio a un revisor sin acceso, un revisor que Azure DevOps o Bitbucket
  rechaza de plano (mira el reintento de arriba), y un host que deja fuera a un
  revisor elegido. Los revisores que el host añade por su cuenta — los revisores
  predeterminados de Bitbucket, por ejemplo — no cuentan como elecciones tuyas:
  cada elección se busca por nombre o id.

Funciona en **GitHub, GitLab, Bitbucket y Azure DevOps**. Los PR/MR abiertos de
los cuatro aparecen listados en la barra lateral.

Empieza uno desde la [comparación de ramas](merging.md#compare-any-two-refs),
desde el grafo, desde el `+` del panel de PRs, o desde una incidencia (lo que
rellena `Closes #N`).

La comparación de ramas ofrece **Crear PR…** solo cuando el perfil que usa el
repositorio tiene con qué iniciar sesión en ese host: un token o un inicio de
sesión vinculado. Justo después del arranque, mientras los tokens guardados
siguen bloqueados en el llavero, ofrece el botón de todos modos en lugar de
consultar el llavero solo para dibujarlo: el clic desbloquea el almacén, y el
diálogo dice claramente si resulta que no hay ninguna cuenta.

## Pilas en la lista

Los pull requests que se apoyan unos en otros se colapsan en una sola fila con
un icono de pila, la rama en la que aterriza la cadena y cuántos hay. Despliégala
para ver la cadena en orden de lectura —de la hoja hacia la base— con una
flechita bajo cada una que dice en qué se fusiona, así la dirección se ve en vez
de deducirse de cuatro ramas base.

Dos cosas forman ese grupo: el número de pila propio de GitHub, cuando los PR
pertenecen a una [pila nativa](stacks.md), y si no las propias refs: un pull
request cuya base es la cabeza de otro se apoya en él. Esa segunda regla es la
que hace que también funcione en GitLab, Bitbucket y Azure DevOps, y con cadenas
abiertas antes de que nada de esto existiera.

![Una pila en la lista de pull requests](../../screenshots/pr-stack-list.webp)

Cada fila lleva el estado de los **checks** de su cabeza —pasa el ratón para ver
las cuentas— y, en GitHub, también los niveles ya cerrados o fusionados, que una
lista de PR abiertos escondería. Un nivel por encima de uno **cerrado** se marca
como bloqueado: sus checks pueden estar en verde, pero la rama a la que apunta no
va a aterrizar nunca. Las acciones de la fila salen al pasar el ratón, para que
el título conserve el ancho.

Leer los checks cuesta una petición por pull request, y solo al refrescar la
lista.

## Tus pull requests en el repositorio original de un fork

En un fork, los pull requests que importan suelen ser los que abriste en el
repositorio del que hiciste el fork, y esos viven allí, no en tu fork. Por eso,
cuando un repositorio tiene un remoto `upstream` que apunta a un repositorio de
GitHub distinto de `origin`, la lista también le pide a `upstream` sus pull
requests abiertos y conserva **solo aquellos cuya rama viene de tu fork**.
Aparecen debajo de los de tu fork, bajo un título con el nombre del original,
**En owner/repo**. Un clic abre la misma vista de detalle, con sus checks y su
revisión, en el original.

![El pull request propio del fork y, debajo, sus pull requests en el original, bajo On example/pr-ready-branch](../../screenshots/fork-upstream-prs.webp)

*Límites:* solo GitHub, y solo un remoto llamado `upstream`. Los demás pull
requests del original se omiten a propósito: esa es la cola del original, no tu
trabajo. Las pilas y las búsquedas de ramas siguen usando solo la lista de
`origin`. Consultar el original cuesta una petición más por actualización.

## Revisar — GitHub y GitLab

![Página del pull request con la conversación y la barra lateral de revisores](../../screenshots/pull-request-page.webp)

Al hacer clic en un pull request se abre como **una página propia**. Va unida a
su repositorio como la wiki: un icono con el número del PR en la pestaña del
repositorio, o en su chip dentro de un grupo. Vuelve a hacer clic en el icono, o
en el nombre del repositorio, para regresar. **Abrir en una pestaña nueva** en el
menú contextual del PR le da en cambio una pestaña propia. Si el repositorio no
está abierto en ningún sitio, el PR se abre en una pestaña propia.

El trabajo ocurre en la columna principal, y la barra lateral dice qué *es* el
PR, sin tener que desplazarte. Con la IA activada, el botón ✨ de la cabecera
revisa el diff del PR tal como lo informa el host, así que funciona incluso con
una rama que nunca descargaste (un fork, la de otra persona).

La columna principal tiene tres secciones:

| Sección | Qué contiene |
|---|---|
| **Conversación** | La descripción, los comentarios y los hilos de revisión en línea (`archivo:línea`, con respuestas). Solo la conversación se desplaza: el cuadro de comentario con comentar / aprobar / pedir cambios y el cuadro de merge (merge, squash o rebase) quedan fijos abajo, así que un pull request largo nunca los deja fuera de alcance |
| **Archivos** | Cada archivo cambiado, y el diff del seleccionado junto a la lista, con resaltado de sintaxis y cambios a nivel de palabra (los archivos que parecen secretos se enmascaran si ese ajuste está activo). Una lista ✓ de "visto" recuerda tu avance. Un archivo del que el host no envía diff (binario o demasiado grande) enlaza al host |
| **Checks** | Cómo fue la CI del commit head y por qué falló — mira [la pestaña Checks](#la-pestaña-checks). Todas las ejecuciones del repositorio — no solo las de este pull request — están en la página [Ejecuciones de CI](ci-runs.md) |

La barra lateral muestra:

| Fila | Muestra |
|---|---|
| **Autor** | Quién lo abrió, y cuándo |
| **Estado** | Abierto, borrador, fusionado (por quién, cuándo) o cerrado; conflictos con el destino |
| **Revisores** | La última decisión de cada revisor (aprobado, cambios pedidos, comentado) y quién falta por revisar, equipos incluidos |
| **Asignados, etiquetas, hito** | Tal como están en el host, las etiquetas en sus propios colores |
| **Ramas** | Origen → destino, y el fork del que viene |
| **Cambios** | Archivos cambiados, commits, líneas añadidas y quitadas, con una barra |
| **Checks** | Pasados / fallidos / en curso, a un clic de la sección Checks |
| **Participantes** | Todos los que participaron |
| **Actividad** | Cuándo se abrió y cuándo se actualizó por última vez |

GitLab no informa los totales de líneas de un merge request; se suman desde la
lista de archivos cuando carga. Una fila que el host no informa se omite.

Si alguien hace force-push en mitad de la revisión, [qué cambió desde entonces](range-diff.md)
te muestra exactamente qué se movió.

### La pestaña Checks

Un check en rojo responde mal a una pregunta: *qué* se rompió. La pestaña Checks
la responde sin tener que ir a la web de la CI. La etiqueta de la pestaña lleva
un número en rojo con los checks que fallan, así que lo sabes antes de abrirla.

![La pestaña Checks: un resumen de la ejecución, el test fallido leído del log y el log numerado](../../screenshots/pr-check-log.webp)

- **El resumen** de arriba dice cuántos checks fallaron (o que pasaron todos, o
  cuántos siguen en ejecución), en qué commit, cuándo terminó el último y cuánto
  tardaron en total. **Volver a ejecutar los fallidos** relanza los jobs
  fallidos en el host; **Abrir ejecuciones de CI** abre la página
  [Ejecuciones de CI](ci-runs.md) del repositorio.
- **Una tarjeta por check**, con cómo terminó y cuánto tardó. Un check fallido
  se abre solo; uno que pasó se queda en una línea hasta **Ver log**. **Copiar
  log** copia el log como texto plano; **Ver en el host →** abre el check en la
  web del host.
- **El test fallido.** Cuando el log es una ejecución de **vitest**, **jest** o
  **pytest**, la tarjeta nombra los tests que fallaron, el error y dónde: el chip
  `ruta:línea` y **Abrir en el editor** abren el archivo en esa línea en tu
  [editor](editor.md), y **Ver en el diff del PR** cambia a la pestaña Archivos
  en ese archivo cuando el pull request lo modifica.
- **El log completo** se pliega bajo la tarjeta, numerado, con sus colores, y
  con las líneas que marcan un fallo resaltadas. Los logs muy largos muestran sus
  últimas miles de líneas, numeradas desde el inicio real.

Cómo está cada host:

| Host | Log en la app | Tiempos y commit | Volver a ejecutar los fallidos |
|---|---|---|---|
| GitHub | Jobs de GitHub Actions | Sí | Sí — la ejecución del workflow del job |
| GitLab | Jobs de pipeline | Sí | Sí — reintenta los jobs fallidos de la pipeline |
| Azure DevOps | Validación de build y estados de pipeline | No | Validación de build — reintenta los jobs fallidos del build |
| Forgejo | Jobs de Forgejo Actions | Del estado, así que el tiempo cuenta la espera en la cola | No — Forgejo no tiene API para ello |
| Bitbucket Data Center | No | No | No |

Límites:

- El test fallido se lee del texto del log, no de un informe de tests. Otro
  runner, un fallo antes de que corrieran los tests (un error de build o de
  instalación) o un log cortado antes de la sección de fallos muestra solo el
  log, como antes. Se listan como mucho veinte fallos.
- Una ruta que el log imprime como la de la máquina de CI
  (`/home/runner/work/…`) se convierte de nuevo en una ruta del repositorio
  cuando se puede; la que no, se muestra pero no se abre.
- Un check de otra app (un servicio de cobertura o de seguridad) no tiene log en
  la app: **Ver en el host →** es su única entrada.

### Cerrar, reabrir y borradores

¿Lo abriste por error, o el trabajo ya no hace falta? Junto al cuadro de merge,
**Cerrar PR** lo cierra sin hacer merge. Pregunta antes y dice lo que queda: la
rama, sus commits y la conversación. Un pull request cerrado muestra **Reabrir
PR** en la fila Estado de la barra lateral, que deshace el cierre.

**Pasar a borrador** devuelve un pull request abierto a borrador — no listo, sin
nadie llamado a revisarlo — y **Listo para revisión** saca de nuevo un borrador.
Cada uno deshace el otro.

Tras un merge, un cierre o un cambio de borrador, la página muestra el estado
nuevo al instante, y sus botones lo siguen. Algunos hosts responden a la
siguiente lectura con el estado antiguo durante un momento — Azure DevOps
completa el merge en segundo plano —, así que la página conserva el nuevo y
vuelve a leer el pull request unas cuantas veces, durante unos diez segundos,
hasta que el host coincide.

| Host | Cerrar | Borrador |
|---|---|---|
| GitHub, GitHub Enterprise | Cerrado | El estado de borrador del host |
| GitLab | Cerrado | El título empieza por *Draft:* — la forma propia de GitLab |
| Azure DevOps | **Abandoned** (abandonado), su palabra para cerrado | El estado de borrador del host |
| Bitbucket Data Center | **Declined** (rechazado), su palabra para cerrado | El estado de borrador del host (8.18 o posterior) |
| Forgejo | Cerrado | El título empieza por *WIP:* — la forma propia de Forgejo |

Límites: quién puede hacerlo lo decide el host — normalmente el autor y los
mantenedores del repositorio — y su rechazo se muestra con sus propias palabras.
Cerrar no borra la rama; eso lo hace la [limpieza de ramas](branch-cleanup.md).

Diferencias de GitLab, dichas sin rodeos: GitLab no tiene una única llamada de
"enviar revisión", así que **aprobar** usa su endpoint de aprobación y **pedir
cambios** retira tu aprobación y publica tu comentario. **Rebase-merge** no se
ofrece — GitLab decide entre commit de merge y fast-forward según los ajustes del
proyecto, así que el menú de merge muestra solo merge y squash. Los hilos en
línea muestran archivo y línea, pero no el fragmento de diff alrededor, que la
API de GitLab no devuelve. Revisar y fusionar funciona en gitlab.com y en un
[GitLab autogestionado](#gitlab-autogestionado). Bitbucket sigue abriéndose en el
navegador para revisar.

Diferencias de Azure DevOps: aprobar emite tu voto (*Approved*); **pedir
cambios** vota *Waiting for author*. Completar el PR admite merge, squash o
rebase. Azure lista los archivos cambiados de un PR pero no envía diff, así que
la app descarga las dos versiones de cada archivo y calcula el diff ella misma —
para los primeros 200 archivos; un archivo binario, o un cambio demasiado grande,
enlaza al host. Las personas aparecen con sus iniciales, porque las fotos de
perfil de Azure requieren un navegador con sesión iniciada.

La barra lateral también lista los **work items vinculados al PR** — número,
título, tipo y estado —, cada uno se abre en el navegador. Leerlos requiere un
token que pueda leer work items (*Work Items: Read*); sin él, la fila
simplemente no aparece.

Los **checks** incluyen la **validación de compilación** de la rama — el pipeline
que exige su política, que Azure registra como resultado de política y no como
estado — junto a cualquier estado que publique un pipeline o una CI externa. Un
check que es una compilación de Azure Pipelines de esta organización muestra su
log bajo la fila: las tareas que fallaron, cada una bajo su nombre, o el log
completo de cada job cuando nada falló, empezando por el final. El token solo va
a compilaciones de la propia organización del PR. El panel lee como mucho tres
logs, que comparten un presupuesto de 512 KB del final. Leer logs requiere
*Build: Read*; sin él, la fila ofrece el navegador. Un token al que le falta un
permiso simplemente se rechaza: la app nunca lo toma por una sesión revocada ni
descarta la credencial que usa git.

## GitLab autogestionado

> **Beta.** el soporte para GitLab autogestionado es nuevo en 4.38 y se ha probado contra
> servidores simulados, todavía no contra un GitLab autogestionado real. Si algo de lo que se
> describe aquí no funciona en el tuyo — inicio de sesión, clonado, pull requests, las listas de
> revisores —, [abre una incidencia](https://github.com/StarleyDev/githuttbr/issues) con la
> versión del servidor y lo que viste. Deja fuera tokens y direcciones privadas.

Un GitLab de empresa vive en su propia dirección, y mucha gente trabaja con más de
uno: gitlab.com para el código abierto y el servidor de la empresa para el
trabajo, o dos servidores de empresa tras una fusión. Un perfil los guarda todos
a la vez — gitlab.com más una lista de servidores autogestionados, cada uno con su
propio token —, así que nadie tiene que cambiar de perfil para pasar de uno a
otro.

gitlab.com es el token de arriba en **Ajustes → Cuentas conectadas → GitLab**.
Debajo, en **GitLab autogestionado**, escribe la dirección de un servidor — por
ejemplo `gitlab.example.corp`, o `https://example.net/gitlab` para uno servido
bajo una ruta —, pulsa **Añadir servidor** y pega un token para él. La fila dice
con qué cuenta inicia sesión el token.

![La lista de GitLab autogestionado en Ajustes, con dos servidores añadidos y una dirección http simple rechazada](../../screenshots/gitlab-servers.webp)

A partir de ahí, un remoto en uno de esos servidores es GitLab: los merge
requests se listan, se abren, se revisan y se fusionan, y push, fetch y clonado
inician sesión con el token de ese servidor. El navegador de clonado y *crear
repositorio* reciben un selector **Servidor** con gitlab.com y cada servidor del
perfil.

**Cada token va solo a su propio GitLab.** Qué token recibe un remoto se decide
por dónde está el remoto: los remotos de gitlab.com reciben el token de
gitlab.com, un remoto en un servidor de la lista recibe el token de ese servidor,
y cualquier otro host no recibe nada — la app nunca supone que un host
desconocido "probablemente sea GitLab". Un token de gitlab.com nunca llega a un
servidor de empresa, el token de un servidor nunca llega a otro, y ninguno llega
nunca a gitlab.com. Cuando dos servidores comparten host, gana el de ruta más
larga para los remotos https (`example.net/gitlab` antes que `example.net`). Los
tokens se guardan en el llavero del sistema como todos los demás, archivados
bajo la dirección de su servidor, y quedan fuera de una exportación de ajustes
salvo que marques la opción de incluir secretos.

**Crear un token en …** abre la página de tokens de ese servidor con `api` y
`write_repository` ya marcados. Un token de solo lectura conecta sin problema y
luego falla en el primer push.

**Actualizar desde un GitLab por perfil.** Antes de que existiera esta lista, un
perfil tenía una sola *dirección de GitLab* y su token pertenecía a esa
dirección. Un perfil así — en disco, en una exportación de ajustes antigua o en
el almacén cifrado de tokens — se convierte la primera vez que se lee: la
dirección pasa a ser el primer servidor de la lista y conserva su token (y, si el
perfil iniciaba sesión mediante un login de este equipo, ese vínculo). El campo
de gitlab.com queda entonces vacío, listo para un token propio de gitlab.com.
Nada se envía a ningún sitio al que no se enviara antes: un token solo se mueve a
la instancia que lo emitió, y uno cuyo emisor no se puede determinar se descarta
en lugar de adivinarse — vuelve a introducirlo si un servidor muestra *Sin
conectar* tras la actualización.

Límites:

- **Solo https.** Una dirección `http://` simple se rechaza, porque el token
  cruzaría la red en texto claro. También una dirección con usuario o contraseña
  (el token tiene su propio campo), o con `?` o `#`.
- **Los servidores inician sesión con un token.** *Vincular al perfil* encuentra
  un inicio de sesión de gitlab.com; para un servidor, pega un personal access
  token. El credential helper de git sigue respondiendo para push y fetch donde
  el perfil no tiene nada, como siempre.
- Por ssh se compara el host, no la ruta, así que dos servidores en un mismo host
  bajo rutas distintas no se pueden distinguir en un remoto ssh.
- Los avatares de remoto solo se dibujan para gitlab.com y github.com. Un remoto
  autogestionado recibe el icono simple, para que los nombres de sus grupos nunca
  se envíen a un host público.

## GitHub Enterprise Server

> **Beta.** el soporte para GitHub Enterprise Server es nuevo en 4.38 y se ha probado contra
> servidores simulados, todavía no contra un GitHub Enterprise Server real. Si algo de lo que
> se describe aquí no funciona en el tuyo — inicio de sesión, clonado, pull requests, las listas
> de revisores —, [abre una incidencia](https://github.com/StarleyDev/githuttbr/issues) con la
> versión del servidor y lo que viste. Deja fuera tokens y direcciones privadas.

Un GitHub de empresa que corre en sus propios servidores — GitHub Enterprise
Server, en una dirección como `github.acme.corp` — habla la misma API que
github.com, solo que en otro sitio: REST en `https://<host>/api/v3`, GraphQL en
`https://<host>/api/graphql`. Sin decírselo a la app, un remoto en un host así es
"algún servidor git": push y fetch funcionan, pero no hay pull requests,
incidencias ni checks.

Añade el servidor en **Ajustes → Cuentas conectadas → GitHub → GitHub Enterprise
Server**: escribe su dirección, pulsa **Añadir servidor** y pega un token para
él. La fila dice con qué cuenta inicia sesión el token. Un perfil puede tener
varios servidores, cada uno con su propio token, junto a su token de github.com.

![La lista de GitHub Enterprise Server en Ajustes, con un servidor añadido y una dirección http simple rechazada](../../screenshots/github-enterprise.webp)

A partir de ahí, un remoto cuyo host es ese servidor es GitHub:

| Funciona en el servidor | Notas |
|---|---|
| Pull requests abiertos, la página del pull request, checks, revisión, comentario, merge | Igual que en github.com |
| Crear un pull request, con revisores, etiquetas y asignados | |
| Incidencias, hitos, releases, crear una rama para una incidencia | |
| Pull requests vinculados y campos de Projects en una incidencia | GraphQL; mira los límites |
| Estado de CI en el grafo y en la lista de pull requests | |
| Enlaces de commit, etiqueta y compare | Se abren en el servidor, no en github.com |
| Push, fetch y clonado por https | Con el token de ese servidor |
| El navegador de clonado y *crear repositorio* | Contra el servidor que elijas |

**Cada token va solo a su propio servidor.** El token de github.com nunca se
envía a un Enterprise Server, el token de un servidor nunca se envía a otro, y un
servidor que no está en la lista no recibe nada — la app nunca supone que un host
desconocido "probablemente sea GitHub". Tampoco cuenta un host como github.com
solo por terminar en él: el token de github.com va únicamente a `github.com`,
`api.github.com`, `gist.github.com` y `ssh.github.com` (ssh por el puerto 443) —
lo mismo vale para `gitlab.com` (más `altssh.gitlab.com`) y `bitbucket.org` (más
`api.bitbucket.org` y `altssh.bitbucket.org`); cualquier otro subdominio es un
host desconocido. El puerto del servidor forma parte de su identidad en https,
así que `ghe.example.corp:8443` y `ghe.example.corp` son dos servidores. Los
tokens se guardan en el llavero del sistema como todos los demás, y quedan fuera
de una exportación de ajustes salvo que marques la opción de incluir secretos.

**Crear un token en …** abre la página de tokens del servidor con el ámbito
`repo` ya marcado, que cubre pull requests, incidencias, checks y push. Añade
`workflow` si haces push de cambios en `.github/workflows`, y `read:org` si la
política del servidor oculta la pertenencia a organizaciones sin él. Los tokens
fine-grained también funcionan, si tu servidor los ofrece; dales acceso de
lectura y escritura a *Contents*, *Pull requests* e *Issues*.

Límites:

- **Solo https.** Una dirección `http://` se rechaza, porque el token cruzaría la
  red en texto claro. Las direcciones internas y privadas no son problema: es
  donde vive la mayoría de los Enterprise Server.
- **Solo la dirección.** Una ruta, una query, o un usuario y contraseña en la
  dirección se rechazan. El propio github.com se configura encima de la lista, no
  en ella.
- **Los servidores antiguos no tienen las funciones nuevas.** Cada versión del
  servidor trae la API de su época. Lo que un servidor no tiene se omite en
  silencio en lugar de hacer fallar la página: las pilas nativas, los pull
  requests vinculados de una incidencia (muestran "no se pudo cargar") y los
  campos de Projects quedan vacíos en un servidor anterior a ellos.
- **No en un servidor:** la bandeja de notificaciones y subir una clave SSH
  siguen siendo de github.com, y *Vincular al perfil* (GitHub CLI o el helper de
  git) solo vincula cuentas de github.com — un servidor siempre usa un token.
- GitHub Enterprise Cloud con residencia de datos (`<name>.ghe.com`) no está
  cubierto: su API vive en otra dirección, así que la lista lo rechaza. Enterprise
  Cloud en el propio github.com es simplemente github.com.

## Bitbucket Data Center

> **Beta.** el soporte para Bitbucket Data Center es nuevo en 4.38 y se ha probado contra
> servidores simulados, todavía no contra un Bitbucket Data Center real. Si algo de lo que se
> describe aquí no funciona en el tuyo — inicio de sesión, clonado, pull requests, las listas de
> revisores —, [abre una incidencia](https://github.com/StarleyDev/githuttbr/issues) con la
> versión del servidor y lo que viste. Deja fuera tokens y direcciones privadas.

Bitbucket Data Center — y Bitbucket Server, su predecesor, que comparte su API —
es el Bitbucket que una empresa ejecuta por su cuenta, en una dirección como
`bitbucket.acme.corp`, a menudo bajo una ruta como `/bitbucket`. No es
bitbucket.org con otro nombre: tiene su propia API REST
(`https://<host>[/<path>]/rest/api/…`), proyectos en lugar de workspaces, y sus
propios tokens. Sin decírselo a la app, un remoto en un servidor así es "algún
servidor git": push y fetch funcionan si git puede iniciar sesión por sí mismo,
pero no hay pull requests ni estado de build.

Añade el servidor en **Ajustes → Cuentas conectadas → Bitbucket → Bitbucket Data
Center**: escribe la dirección en la que abres Bitbucket — con su ruta, si la
tiene —, pulsa **Añadir servidor** y pega un token de acceso HTTP para él. La
fila dice con qué usuario inicia sesión el token. Un perfil puede tener varios
servidores, cada uno con su propio token, junto a su credencial de bitbucket.org.

![La lista de Bitbucket Data Center en Ajustes, con un servidor bajo una ruta de contexto añadido y una dirección http simple rechazada](../../screenshots/bitbucket-data-center.webp)

A partir de ahí, un remoto en ese servidor es Bitbucket Data Center — la URL de
clonado https (`https://<host>[/<path>]/scm/<project>/<repo>.git`), la ssh
(`ssh://git@<host>:7999/<project>/<repo>.git`) y los repositorios personales
(`~user`) por igual:

| Funciona en el servidor | Notas |
|---|---|
| Pull requests abiertos en la barra lateral, con estado de build y un 👁 en los que te esperan | Todas las páginas de la lista, no solo la primera |
| La página del pull request: conversación, comentarios de línea, archivos cambiados y sus diffs, checks | |
| Comentar, responder en un hilo de línea, aprobar, solicitar cambios | El veredicto se fija primero y el texto de la revisión se publica después, así que un veredicto fallido no deja un comentario suelto |
| Merge | La página muestra un veto de un merge check (*Requires 2 approvals*, …) con las palabras del propio servidor, aparte de los conflictos reales, y mantiene **Fusionar** desactivado hasta que se levanta; los checks se consultan de nuevo antes de fusionar y nada se fusiona con un veto |
| Crear un pull request | Título, descripción, borrador; origen y destino en el mismo repositorio |
| Estado de build en el grafo | Una petición encuentra los commits que tienen builds, y luego solo se leen esos. En la lista de pull requests, los 50 heads más recientes con builds se leen enteros; las filas más antiguas no muestran ninguno |
| Push, fetch y clonado por https | Con el token de ese servidor — también **Clonar → URL**, para una dirección bajo un servidor de la lista, con el perfil elegido en el diálogo de clonado, al que luego queda vinculado el nuevo repositorio |
| La página *crear pull request* en el navegador | Se abre en el servidor, bajo su ruta |

**Cada token va solo a su propio servidor.** La credencial de bitbucket.org nunca
se envía a un Data Center, el token de un servidor nunca se envía a otro, y un
host que no está en la lista no recibe nada. Por https, el puerto *y* la ruta
forman parte de la identidad de un servidor: `bitbucket.acme.corp/bitbucket` y
`bitbucket.acme.corp` son dos servidores. Por ssh, que no tiene ruta y tiene su
propio puerto, lo que se compara es el nombre de host. Los tokens se guardan en
el llavero del sistema como todos los demás, y quedan fuera de una exportación de
ajustes salvo que marques la opción de incluir secretos.

**Un Data Center que comparte nombre de host con otro servidor.** Cuando un
GitLab autogestionado, un Forgejo o un GitHub Enterprise Server viven en el mismo
nombre de host — `git.acme.corp` para GitLab, `git.acme.corp:7990` o
`git.acme.corp/bitbucket` para el Data Center —, un remoto https pertenece al
servidor bajo cuya dirección completa (puerto y ruta incluidos) está, y gana la
ruta más larga. Un remoto ssh dice menos. Escrito `ssh://git@git.acme.corp:7999/…`,
es el Data Center. Un remoto que llega al puerto 22 — la forma corta
`git@git.acme.corp:team/app.git`, que ni siquiera puede indicar un puerto, y
`ssh://git@git.acme.corp/…` o `ssh://git@git.acme.corp:22/…` — llega al demonio
ssh del puerto 22, no al 7999 del Data Center, y cuenta como el *otro* proveedor
de ese nombre de host, siempre que haya exactamente uno más. Un remoto `ssh://`
en cualquier otro puerto, en un nombre de host que comparten dos proveedores,
queda sin reconocer — sin pull requests y sin token ofrecido — en vez de
adivinarse, y la sección Pull requests lo dice en lugar de mostrar una lista
vacía. Usa el remoto https en ese montaje.

El límite: un remoto en el puerto 22 se interpreta según lo que el propio git
haría con él. Si tu `~/.ssh/config` envía ese nombre de host al puerto 7999, la
app no lee ese archivo y trata el remoto como del otro proveedor. Escribe el
remoto como `ssh://git@host:7999/…`, o usa https.

**Dos proveedores en una misma dirección.** Si dos proveedores en Ajustes nombran
exactamente la misma dirección de servidor — el mismo GitLab añadido otra vez
como Forgejo, por ejemplo —, un remoto https allí tampoco se puede distinguir, y
no recibe token. La sección Pull requests dice que el servidor está configurado
en dos proveedores; quita el que sobra.

**Rutas que podrían significar dos cosas.** Un remoto cuya ruta contiene una
barra, barra invertida o punto codificados (`%2F`, `%5C`, `%2E`), cualquier otra
letra o dígito simple codificado, una barra invertida literal, o un segmento `.`
o `..` no coincide con ningún servidor, y no se ofrece ningún token para él. Un
proxy inverso delante del servidor puede decodificar una ruta así y llevarla a
otro sitio del que parece —
`https://git.acme.corp/bitbucket%2F..%2Fteam/app.git` se lee como el Data Center
pero puede acabar en el GitLab de la raíz. Los escapes normales como `%20` no son
problema.

**El token.** Crea un token de acceso HTTP en Bitbucket (tu avatar → *Manage
account* → *HTTP access tokens*; **Crear un token en …** abre esa página). Dale
**Project read** y **Repository write**: eso cubre listar, revisar y fusionar pull
requests, y hacer push. **Repository read** basta para ver pull requests y hacer
pull, pero no para aprobar, fusionar ni hacer push. Un token de proyecto o de
repositorio también funciona, con los mismos permisos.

**Tipo de token y nombre de usuario.** Git envía un nombre de usuario con el
token, y cuál depende de quién es el token — la página
[HTTP access tokens](https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html)
de Atlassian fija la regla. La app nunca adivina el tipo: es el que eliges, y se
mantiene hasta que lo cambias.

| Tipo de token | Nombre de usuario que envía git |
|------------|---------------------|
| **Sin definir** (el predeterminado) | El campo **Nombre de usuario**; si está vacío, el de la URL del remoto (las propias URLs de clonado de Bitbucket son `https://<tú>@<host>/scm/…`); sin ninguno de los dos, `x-token-auth` |
| **Token personal** | El campo **Nombre de usuario**, o si no el de la URL del remoto — nunca `x-token-auth`. Sin ninguno de los dos, no se envía ninguna credencial: git informa del inicio de sesión fallido, y la comprobación de inicio de sesión del remoto dice que el token necesita un nombre de usuario |
| **Token de proyecto o repositorio** | Siempre `x-token-auth`, que Bitbucket exige para estos tokens — incluso cuando la URL del remoto nombra a quien la copió. El campo **Nombre de usuario** se desactiva |

*Sin definir* cubre los dos tipos siempre que la URL del remoto sea una simple
para un token de proyecto, o te nombre a ti para uno personal. Elige un tipo
cuando no sea así: un token de proyecto clonado desde una URL que nombra a una
persona necesita **Token de proyecto o repositorio**. Para un token personal, en
cuanto la fila diga *Conectado como …*, un botón **Usar …** rellena el nombre que
informó el servidor (no se ofrece para un token de proyecto, cuya cuenta es el
usuario bot del servidor). Aprobar y solicitar cambios buscan el *slug* de tu
cuenta en el servidor (un nombre tipo correo `jdoe@corp.com` tiene el slug
`jdoe_corp.com`), así que también funcionan con esos nombres. Cuando el servidor
no deja al token buscar usuarios, se prueba un nombre simple como slug, y solo se
conserva si el servidor responde por él — Atlassian no documenta cómo se deriva
un slug de un nombre, así que no se da por supuesto. Si no se encuentra ningún
slug, **Aprobar** sigue funcionando mediante el recurso de aprobación más
antiguo, que no lo necesita; **Solicitar cambios** dice entonces que no se
encontró tu usuario, y hay que hacerlo en el servidor.

**Fusionar.** La página del PR pregunta al servidor si el pull request se puede
fusionar antes de activar **Fusionar**. Un merge check que lo rechaza (por
ejemplo, *Requires 2 approvals*) se muestra con las palabras del propio servidor;
un rechazo del que el servidor no da motivo se muestra como tal, y **Fusionar**
sigue desactivado en ambos casos.

![Un pull request de Data Center cuyo merge check pide una aprobación más, con Fusionar desactivado](../../screenshots/bitbucket-merge-blocked.webp)

Los builds que el servidor informa como *cancelled* o *unknown* se cuentan con
esos nombres en la lista de pull requests, no como omitidos.

Límites:

- **Solo https, y solo la dirección.** Una dirección `http://` se rechaza, porque
  el token cruzaría la red en texto claro; también un usuario y contraseña en la
  dirección, o una ruta que no es la del propio servidor (una dirección de
  proyecto, de repositorio o de REST pegada). Las direcciones internas y privadas
  no son problema.
- **Escrito a partir de la documentación, no de un servidor real.** Las llamadas
  siguen la referencia REST de Bitbucket Data Center de Atlassian (la
  documentación 10.x y su API `latest`). Las versiones antiguas de Bitbucket
  Server y los servidores con plugins que cambian estos recursos pueden
  comportarse de otro modo. Lo que el servidor no ofrece se omite en silencio —
  sin estado de build, sin merge check — en lugar de hacer fallar la página.
- **ssh en otro nombre de host.** La app reconoce un remoto ssh por el nombre de
  host del propio servidor. Una empresa que sirve ssh con otro nombre (por
  ejemplo `git.acme.corp` junto a `bitbucket.acme.corp`) tiene push y fetch, pero
  no pull requests en esos remotos; clona por https, o cambia el remoto a la URL
  https, para tener las dos cosas.
- **Un certificado de una CA de empresa** (o autofirmado) es una carencia
  conocida. Git lo comprueba con su propia configuración (`http.sslCAInfo`), así
  que push y fetch funcionan cuando git confía en él; las llamadas de API de la
  propia app solo confían en los certificados que trae, así que los pull
  requests y el estado de build pueden no cargar contra un servidor así. La app
  nunca ofrece saltarse la comprobación.
- **No cubierto:** los revisores predeterminados no se añaden al crear un pull
  request aquí (añádelos en el servidor, o ábrelo en el navegador); no puedes
  retirar una aprobación desde la app; el navegador de clonado y *crear
  repositorio* siguen siendo de bitbucket.org; no se muestran los enlaces de
  Jira, las tareas ni el estado "resuelto" de los hilos de comentarios; las
  entradas *Ver en GitHub* del menú de commit son solo de GitHub.
- **Bitbucket Cloud no cambia.** bitbucket.org mantiene su propio token encima de
  la lista, y funciona como antes.

## Forgejo

Configura la dirección de la instancia antes de introducir su token. Cambiar la dirección borra el inicio de sesión anterior.
El campo del token sigue bloqueado hasta que la dirección de encima sea una dirección https válida, y
lo dice bajo el campo; lo que falla en la dirección se muestra en rojo bajo la propia dirección.

![Una dirección de Forgejo que no es https, y el campo del token debajo diciendo por qué está bloqueado](../../screenshots/forgejo-address-needed.webp)

![Ajustes de la integración con Forgejo](../../screenshots/forgejo-integration.webp)

Forgejo — y Gitea, que comparte su API — siempre corre en una dirección elegida
por su dueño: tu propio servidor, o uno público como codeberg.org. Indícale esa
dirección a un perfil en **Ajustes → Cuentas conectadas → Forgejo**, junto con un token
de acceso. **Crear token** abre la página de tokens de ese servidor. Dale al token permiso de lectura y escritura en *repository*, *issue* y
*notification*, y de lectura en *user* y *organization*. Los permisos de un token
no se pueden cambiar después: uno creado sin *issue* o *notification* no lista
issues ni notificaciones, y la solución es crear uno nuevo.

Desde entonces, los remotos en ese servidor son Forgejo:

| Funciona | Cómo |
|----------|------|
| Push y fetch | Autenticados con el token del perfil |
| Pull requests abiertos | Listados en la barra lateral, y se abren en la [página del pull request](#revisar--github-y-gitlab): conversación, diff de cada archivo, checks (estados del commit, incluido Forgejo Actions), comentar, aprobar, pedir cambios y merge / squash / rebase |
| Crear un pull request | Desde la app; un borrador lleva el prefijo `WIP:` que usa Forgejo |
| Explorador de clonado, crear repositorio | En ese servidor, bajo tu cuenta o una organización |

Un check que es un job de **Forgejo Actions** muestra su log bajo la fila, con
colores, empezando por el final, donde está el fallo. Forgejo no tiene API para
logs de jobs, así que la app pide la misma página que descarga el visor de logs
de la web, y envía el token solo cuando el enlace es un job de este mismo
servidor; un estado de una CI externa nunca lo recibe. Un servidor que solo
entrega logs a un navegador con sesión responde con su página de inicio de
sesión, y la fila lo dice y ofrece el navegador. Los logs muy largos muestran sus
últimas miles de líneas; [la pestaña Checks](#la-pestaña-checks) muestra qué hace
con ellos.

Igual que con GitLab, **un token de Forgejo solo va al servidor que lo emitió**.
Un perfil sin dirección de Forgejo no tiene ninguna credencial de Forgejo. No hay
servidor por defecto al que recurrir.

Límites:

- Los hilos de comentarios en línea se muestran, pero no se pueden responder
  desde la app: Forgejo no tiene API para responder dentro de un hilo existente.
  Responde en el servidor.
- Solo https, un servidor de Forgejo por perfil.
- Las listas se detienen tras veinte peticiones: 1.000 pull requests o repositorios con el tamaño de página predeterminado del servidor.

## Issues, hitos, releases — GitHub y Forgejo

Explora las incidencias y abre una pestaña completa por incidencia: cuerpo,
comentarios, etiquetas, asignados, hito, campos de Projects v2, cerrar/reabrir,
y **crear una rama para esta incidencia** (con nombre generado por IA). Los
hitos muestran su progreso y sus incidencias. Los releases se pueden explorar
con su página de changelog.

**Pull requests vinculados** responde a «¿alguien está ya arreglando esto?»: los
PRs que cerrarán la incidencia, o que la cerraron — una palabra clave del estilo
`Closes #N` o un vínculo manual en el cuadro *Development* de GitHub —, primero
los abiertos, luego los fusionados y después los cerrados. Un PR que solo
*menciona* la incidencia se omite a propósito, igual que todo lo que pase de los
50 primeros. Uno de este repositorio se abre en una pestaña de PR; uno de otro
repositorio, en el navegador. Un token que no puede leer los pull requests del
repositorio (un token de grano fino sin *Pull requests: read*) recibe un discreto
«no se pudo cargar» en lugar de un «ninguno» erróneo.

En un servidor [Forgejo](#forgejo) funcionan las mismas listas y páginas, con
el token de Forgejo del perfil. Dos cosas son solo de GitHub: los campos de
Projects v2 quedan vacíos, y la sección de pull requests vinculados no se
muestra. Las releases listan las más recientes, no todo el historial.

## Esperando tu revisión

En la lista de pull requests de la barra lateral, un 👁 marca los PRs en los que
**tú** eres revisor y aún no has respondido — en GitHub, GitLab y Forgejo por
igual. Quién eres «tú» se le pregunta al host con la credencial del perfil y se
recuerda diez minutos. Un token que no puede leer su propio usuario (sin
`read:user` en Forgejo, por ejemplo) no marca nada.

![Pull requests que esperan tu revisión, marcados con un ojo](../../screenshots/pr-awaiting-review.webp)

Con **Ajustes → General → Notificaciones de escritorio** activado, un pull request de GitLab o
Forgejo que *empieza* a esperarte lanza una; hacer clic abre la página del PR. La
primera mirada a un repositorio solo toma nota de lo que ya espera, así que abrir
la app no repite el atraso. Las solicitudes de revisión de GitHub quedan para su
bandeja de notificaciones, más abajo, que ya las anuncia.

## Notificaciones — GitHub y Forgejo

Tu bandeja entera — peticiones de revisión, menciones, actividad de CI — de
todos los repositorios, con filtros de no leídas/todas y marcar como leída. La
campana de la barra lleva un contador de no leídas, y opcionalmente saltan
notificaciones de escritorio cuando te piden una revisión o cuando termina la
CI.

Si el perfil activo tiene un servidor Forgejo, sus notificaciones entran en la
misma lista, de las más nuevas a las más antiguas, y se marcan como leídas en ese
servidor. Forgejo no dice *por qué* se te notificó, así que esas filas no tienen
motivo y nunca lanzan una notificación del sistema — eso lo decide el motivo.

## Tokens

Tokens por perfil para varias cuentas u organizaciones, guardados en el llavero
del sistema. GitHuttBr también puede tomar prestado lo que ya tenga tu **helper
de credenciales de git**, así que una organización para la que ya te has
autenticado a menudo no necesita configuración ninguna. Mira [Seguridad y
secretos](security.md).

Cada perfil **vincula su propia cuenta**. En Ajustes → Cuentas conectadas, **Vincular al
perfil** busca un inicio de sesión que ya esté en el equipo — el
credential helper de git, luego la cuenta activa de **GitHub CLI**, luego la
ventana de inicio de sesión del propio helper — y vincula esa cuenta al perfil.
Nada se comparte implícitamente: un perfil nuevo empieza desconectado, y se
rechaza una cuenta que otro perfil ya vinculó. Para vincular una segunda cuenta
de GitHub, añádela a gh (`gh auth login`), actívala (`gh auth switch`) e inicia
sesión desde el otro perfil — o pega el token de esa cuenta. Git nunca pide
usuario y contraseña en una terminal.

La página indica si la conexión es el token del perfil, su vínculo con el helper
de git o su vínculo con GitHub CLI, y **Desconectar** lo deshace solo para este
perfil: un token se borra (sigue siendo válido en el servicio hasta que lo
revoques allí), un vínculo se quita (el inicio de sesión sigue en gh o en el helper).

### Comprobar un token

Cada token que escribes — en la pestaña de un servicio o en la fila de un
servidor (GitHub Enterprise Server, GitLab autogestionado, Bitbucket Data Center)
— se comprueba preguntando al host a quién pertenece. La respuesta es una de
tres, y cada una significa algo distinto:

| Lo que ves | Lo que pasó | Qué hacer |
|--------------|---------------|------------|
| La cuenta, con su foto | El host aceptó el token | Nada |
| **Rojo** — *… rechazó este token* | El host respondió y lo rechazó (401 o 403): el token es incorrecto, caducó o le falta un permiso que necesita | Crea un token nuevo y pégalo encima del antiguo |
| **Ámbar** — *No se pudo contactar con … para comprobar este token* | Sin veredicto: sin conexión, falló el DNS, el TLS o un proxy, la petición agotó el tiempo, el servidor respondió 5xx, o el host limitó la comprobación por exceso de peticiones | **Reintentar** cuando vuelvan la red o el servidor |

![El aviso ámbar cuando no se pudo contactar con el servidor para comprobar un token](../../screenshots/token-check-unreachable.webp)

**Un token rechazado sigue guardado.** La comprobación nunca borra lo que
escribiste: un token puede rechazarse por un motivo pasajero (una sesión de SSO
que hay que volver a autorizar, un permiso añadido en el host un minuto después),
y borrarlo perdería el token para siempre. Hasta que lo reemplaces, todo lo que
lo usa — fetch, push, la lista de pull requests — falla del mismo modo. Un aviso
ámbar no dice nada del token; puede estar perfectamente bien.

Los límites: la comprobación solo lee la cuenta (y, donde el host lo ofrece, sus
organizaciones). Un token que inicia sesión pero le falta un permiso que necesita
una acción posterior — crear un pull request, leer la CI — solo se descubre con
esa acción. GitHub también responde a un límite de peticiones con un 403; la app
lo distingue de un rechazo por las cabeceras de límite de GitHub, así que un
límite sin ellas se leería como rechazo.

La API del servicio — pull requests, issues, CI — y el fetch, pull y push del
propio git por https usan el token o la cuenta vinculada del perfil: el perfil
al que está [vinculado](profiles.md#per-repository-binding) el repositorio, o si
no el activo. Las acciones de hosting de un repositorio siempre se ejecutan como
su perfil vinculado, sea cual sea el perfil activo. La credencial llega a git
solo para ese comando, limitada al host del remoto, y
nunca se escribe en `.git/config`. Un perfil sin ninguno de los dos deja a git
con su propio credential helper. Azure DevOps, GitLab y Bitbucket se vinculan
mediante el credential helper de git — Git Credential Manager guarda varias
cuentas por servicio — o usan un token por perfil. Un vínculo nombra una cuenta
por servicio, así que organizaciones que necesitan cuentas distintas llevan un
perfil cada una.

**Ver también:** [Ramas apiladas](stacks.md) · [Funciones de IA](ai.md)
