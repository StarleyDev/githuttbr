---
title: Ejecuciones de CI
category: Sincronizar y muchos repos
order: 59
summary: Sigue GitHub Actions, pipelines de GitLab, Azure Pipelines y Forgejo Actions desde la app — las ejecuciones a la izquierda, y a la derecha los jobs de la ejecución elegida y su log paso a paso, con volver a ejecutar, cancelar y lanzar workflow.
keywords: ejecuciones de ci ci runs actions workflow pipeline build github actions gitlab pipelines azure pipelines forgejo actions jobs pasos steps logs log de ci log del job log de build trace consola buscar errores avisos seguir en vivo live tail log en bruto raw logs descargar código de salida exit code volver a ejecutar rerun re-run cancelar dispatch lanzar workflow workflow_dispatch insignia badge estado grafo
source: 1c90467284add1a1d2fd0673fa3e0f9db4088745
---

# Ejecuciones de CI

Hiciste push y ahora esperas: cambias al navegador, buscas el repositorio, abres
Actions, buscas tu ejecución, abres el job que se puso en rojo, bajas hasta el
final de un log de decenas de miles de líneas. **Ejecuciones de CI** pone ese
ciclo junto al código, en una sola página: a la izquierda las ejecuciones del
remoto, de la más nueva a la más antigua; a la derecha la ejecución que elegiste,
sus jobs y el log del que falló — abierto en el paso que falló, con el test que
nombra a un clic de tu editor. Los botones para volver a ejecutarla o detenerla
están en la cabecera de la ejecución.

Habla con la API del propio host usando el token que ya le diste a GitHuttBr.
Nada se ejecuta en tu máquina — para eso, mira [CI local](local-ci.md).

![La página Ejecuciones de CI: la barra de filtros, las tarjetas de workflow y las ejecuciones a la izquierda con la fallida seleccionada, sus jobs en una franja y el log del job fallido con la tarjeta del paso fallido abierta en el error](../../screenshots/ci-runs.webp)

## Abrirla

**Herramientas → Ejecuciones de CI…**, o *Ejecuciones de CI* en la paleta de
comandos (⌘K). La página va en la pestaña del repositorio, como la wiki y los
insights, y lee el remoto llamado `origin` — o el primer remoto, cuando no hay
`origin`.

Se abre en la ejecución fallida más reciente, en su job fallido, con el paso
fallido abierto en su primer error — qué test se rompió es a lo que viniste. Sin
fallos, se abre en la ejecución más reciente.

## La barra y la lista

| Parte | Qué es |
|---|---|
| **Filtro** | Reduce las ejecuciones por título del commit, SHA, workflow, rama, autor o evento; `#147` encuentra la ejecución 147. **×** o Esc lo vacía |
| **Todas · En ejecución · Correcta · Falló · Cancelada** | Solo las ejecuciones en ese estado |
| **Rama** | Las ejecuciones de una rama. Este filtro pregunta al host, así que encuentra ejecuciones de esa rama más antiguas que las últimas 50 del remoto |
| **Workflow · Evento** | Solo las ejecuciones de un workflow, o solo las que inició un push, una pull request, una programación o un inicio manual |
| **Lanzar workflow** | Inicia un workflow en una rama o un tag — mira más abajo |
| **Workflows** | Arriba de la lista, una tarjeta por workflow: su tasa de éxito en sus últimas 10 ejecuciones terminadas (verde desde el 90 %, ámbar desde el 70 %, rojo por debajo), esas ejecuciones como cuadrados de color — la más nueva a la derecha —, su tiempo medio y su job más lento o cómo fue su última ejecución. Un clic en una tarjeta fija el filtro de Workflow; otro clic lo quita. La sección se pliega desde su cabecera |
| **Quitar filtros** | Encima de la lista mientras haya algún filtro activo |
| **Una tarjeta de ejecución** | Su estado, el workflow y el número de ejecución, cuánto tardó (una en curso cuenta hacia arriba); el título del commit; la rama, el SHA corto — un clic copia el completo — y un punto por job, coloreado según cómo le fue (un job en curso late en el color de acento, uno en cola es gris); quién la inició, qué la inició (con el número de la pull request cuando la hay) y hace cuánto |

↑ y ↓ recorren la lista. Una tarjeta dibuja sus puntos de job cuando la página
ha leído sus jobs: las tarjetas en pantalla se leen a medida que entran al
desplazarte, una ejecución terminada una sola vez.

## La ejecución seleccionada

| Parte | Qué es |
|---|---|
| **Cabecera** | El workflow, el número de ejecución y el estado; el título del commit; la rama, el commit — 12 caracteres, clic para copiarlo —, quién la inició, qué la inició, la pull request (clic para abrir su página), cuánto tardó y cuándo. Mientras corre: *En curso · paso 3 de 5* y una barra de progreso — el paso es el del job en curso; en un host sin pasos (GitLab, Forgejo) cuenta jobs |
| **Cancelar ejecución** | Mientras está en cola o en curso. Pregunta antes: los jobs en curso se interrumpen y su trabajo se pierde |
| **Volver a ejecutar los jobs fallidos** | Cuando falló o se canceló: solo se vuelven a ejecutar los jobs que no pasaron |
| **Volver a ejecutar todo** | Cuando terminó, en los hosts que lo permiten: todos los jobs se vuelven a ejecutar |
| **Ver commit** | El commit en el grafo del repositorio, seleccionado. Un commit que este clon aún no ha traído lo dice en su lugar |
| **Jobs del pipeline** | Los jobs de la ejecución en orden, como una franja — estado, nombre, stage donde el host tiene stages (GitLab, Azure), tiempo. Haz clic en uno para leer su log. La máquina que ejecutó el job seleccionado aparece a la derecha, cuando el host lo dice |

Una ejecución seleccionada se abre en su job más revelador: el primero que
falló, si no el que está en curso, si no el último.

## El log

El log del job seleccionado va bajo la franja, en los **pasos** del job — una
cabecera por paso con su estado, su tiempo y, para el paso que falló, el código
de salida que informó (*Código de salida 1*). Haz clic en una cabecera para abrir
o cerrar el paso. El paso fallido, uno en curso y el último paso se abren solos.
En un host sin pasos (GitLab), las cabeceras son las secciones que marca el
propio log, si las hay.

Cada paso es una tarjeta propia, la fallida con borde rojo. Sus líneas se numeran
desde 1 — como las numera la página del propio host — junto a la hora que el
runner estampó en cada una, al milisegundo. Las líneas de error se tiñen de rojo
con un borde rojo, los avisos de ámbar, los comandos que ejecutó un paso en
negrita. **Log en bruto** muestra el log entero plano, sin los pasos, numerado
desde su primera línea.

| En la barra de herramientas | Hace |
|---|---|
| **Buscar en el log** | Cada aparición, sin distinguir mayúsculas, con *N de M*; ↑ ↓, Intro y Mayús+Intro las recorren. Una coincidencia en un paso cerrado lo abre, y cada cabecera de paso cuenta las coincidencias que tiene dentro |
| **Primer error · línea N** | La primera línea de error del paso fallido — o del log entero cuando no falló ningún paso. Sin errores en el log es solo un icono atenuado |
| **Solo líneas de error y aviso** | Oculta todas las demás líneas — dentro de cada paso abierto, o en todo el log cuando está en bruto — conservando sus números y las cabeceras de los pasos |
| **Ajustar líneas** | Las líneas largas se ajustan en vez de desplazarse de lado |
| **Copiar el paso** | El paso que estás leyendo, como texto sin colores — o el log entero (**Copiar el log**), cuando está en bruto o no tiene pasos |
| **Descargar log** | El log tal como lo envió el host, con marcas de tiempo y códigos de color, como `<job>.log` |
| **Seguir en vivo** | Mientras el job corre: mantiene a la vista la línea más nueva |
| **Log en bruto** | El log entero, sin pasos |

En una ventana estrecha la barra conserva todas las herramientas: *Primer error*
se reduce a su icono, luego *Seguir en vivo* y *Log en bruto* a los suyos — los
tooltips siguen nombrándolos. La página del job en el sitio del host está a un
clic, en la cabecera de la ejecución.

Cuando el log de un job fallido nombra tests fallidos (Vitest, Jest, pytest),
se listan encima de los pasos: el test, la primera línea del error y
**ruta:línea** — haz clic ahí, o en *Abrir en el editor*, para caer en esa
línea. La misma lectura que la [pestaña Checks](hosting.md#la-pestaña-checks) de
una pull request.

Los errores y avisos se leen del texto: los `##[error]` y `##[warning]` del
propio runner, fallos de tests, líneas `Error:` y `SomethingError:`, errores del
compilador (`error TS…`), `npm ERR!`, `fatal:`; y `warning:`, `WARN`, `⚠` y
avisos de obsolescencia como avisos.

### Teclas

Funcionan mientras el log tiene el foco — en ningún otro sitio.

| Tecla | Hace |
|---|---|
| **Ctrl+F** (⌘F) | Buscar en el log |
| **F3** / **Mayús+F3** | Coincidencia siguiente / anterior |
| **E** | Siguiente línea de error desde donde estás; vuelve al principio al llegar al final |

### Un job que aún está corriendo

![Una ejecución en curso seleccionada: sus jobs avanzando en la franja y el log del job en curso con Seguir en vivo activado](../../screenshots/ci-runs-live.webp)

El log pide líneas nuevas cada cinco segundos mientras la ventana está visible,
y sus pasos avanzan con él. **Seguir en vivo** mantiene a la vista la línea más
nueva y abierto el paso en curso. Sube para leer y se detiene: un botón **N
líneas nuevas · ir al final** cuenta lo que llegó entretanto y te devuelve allí.
Llegar tú mismo al final lo vuelve a activar.

En Azure DevOps solo se piden las líneas nuevas. GitHub, GitLab y Forgejo solo
pueden entregar el log entero, así que se descarga de nuevo — pero solo se leen
las líneas nuevas y solo se dibujan las visibles.

### Por qué sigue siendo rápido

Solo se dibujan las filas que hay en pantalla, y los colores de cada línea se
calculan al dibujarla — nunca para el log entero. Una cabecera de paso es una
fila como cualquier línea, así que cerrar un paso de 40 000 líneas cuesta una
fila y abrirlo cuesta una pantalla. Un log de 50 000 líneas se abre, se
desplaza, se busca y se cierra como uno corto. Nada en el log va con reloj: lo
único que avanza cada segundo son las duraciones de lo que aún está en curso.

## Cada cuánto pregunta

Mientras algo en la página está en cola o en curso, la lista vuelve a preguntar
al host cada 15 segundos, y con ella los jobs de la ejecución seleccionada y de
las ejecuciones en curso a la vista. Cuando dos minutos de respuestas no traen
nada nuevo — una ejecución que espera la aprobación de un despliegue, por
ejemplo —, baja a una vez por minuto, y acelera de nuevo en cuanto algo se
mueve. Una lista en la que todo ha terminado no pregunta nada hasta que pulsas
actualizar, y no se pregunta nada mientras la ventana está oculta.

Una ejecución que el host envía sin título — todo pipeline de GitLab, una build
programada de Azure — toma el nombre del asunto de su commit cuando el commit
está en el grafo, leído de tu repositorio local sin coste; si no, el de su
workflow.

## Lanzar workflow

Elige el workflow y una rama o un tag — la lista tiene las ramas locales y
remotas del repositorio y sus tags — y pulsa **Ejecutar workflow**; se inicia
como si se hubiera hecho push de esa ref, y aparece en la lista unos segundos
después. Solo se pide lo que acepta la API de todos los hosts — el workflow y la
ref.

Qué permite cada host:

| Host | Lista y jobs | Pasos | Log | Volver a ejecutar todo | Volver a ejecutar fallidos | Cancelar | Lanzar |
|---|---|---|---|---|---|---|---|
| **GitHub** (y Enterprise Server) | ✓ | ✓ | ✓ cuando el job termina | ✓ | ✓ | ✓ | ✓ — el workflow necesita un disparador `workflow_dispatch` |
| **GitLab** (y autogestionado) | ✓ — pipelines, jobs por stage | — | ✓ | — | ✓ (*Retry*) | ✓ | ✓ — ejecuta `.gitlab-ci.yml` en la ref |
| **Azure DevOps** | ✓ — builds, jobs por stage | ✓ (tareas) | ✓ mientras corre | — | ✓ | ✓ | ✓ — cualquier definición de build del repositorio |
| **Forgejo / Gitea** | ✓ en servidores con la API de ejecuciones de Actions | ✓ | ✓ cuando el job termina, si el servidor lo entrega a un token | — | — | — | — |
| **Bitbucket** | — | | | | | | |

## Insignias en el grafo

La misma CI aparece como una pequeña insignia junto a cada commit en el grafo:
verde, roja o un reloj mientras se ejecuta. Pasa el ratón para ver los jobs; haz
clic para ir a la página del host. Las insignias salen de:

| Host | Fuente |
|---|---|
| GitHub | Los check runs del commit — cualquier CI que informe a GitHub, no solo Actions |
| GitLab | Los estados del commit, que incluyen cada job del pipeline. Un job manual (un despliegue, por ejemplo) no deja la insignia atascada en el reloj |
| Azure DevOps | Los 100 builds más recientes del repositorio, emparejados por commit |
| Forgejo / Gitea | El estado combinado del commit — Forgejo Actions y cualquier CI externa |
| Bitbucket Data Center | Los estados de build del commit |

Cada respuesta se recuerda — incluida «aquí no hay CI» — y a un commit solo se le
vuelve a preguntar cuando su respuesta puede haber cambiado: cada 45 segundos
mientras se ejecuta, cada 10 minutos una vez terminado, y cada vez con menos
frecuencia para un commit que nunca tuvo CI. Así un grafo concurrido se mantiene
dentro de la cuota por hora del host.

## Límites

- **Tres decisiones a propósito.** Los tests fallidos se listan encima de los
  pasos, porque el archivo y la línea a un clic del editor es para lo que se abre
  una ejecución fallida. *Primer error*, solo errores, ajustar, copiar y
  *Descargar log* van en la barra de herramientas del log junto a la búsqueda.
  *Lanzar workflow* pide solo el workflow y la ref: un sistema operativo del
  runner o un interruptor de caché no es un parámetro que acepte el dispatch de
  todos los hosts — un workflow que quiera uno lo declara como entrada, en el
  host.
- **Las tarjetas de workflow solo conocen las ejecuciones que listó la página**
  — las últimas 50, del filtro de rama en vigor — y nombran un job más lento en
  cuanto la página ha leído los jobs de alguna ejecución terminada.
- **La lista tiene las últimas 50 ejecuciones.** Los filtros de estado, workflow
  y evento reducen esas; solo el filtro de rama pide más al host.
- **GitHub y Forgejo entregan el log de un job solo cuando termina.** Mientras
  un job así corre, sus pasos avanzan en las cabeceras del log y la página dice
  que el log aún no está disponible; se carga en cuanto el host lo sirve.
- **Hasta 64 MB de un log.** Un job que imprimió más muestra sus últimos 64 MB y
  lo dice encima del log — el final es donde está un fallo.
- **Los pasos se emparejan con el log por las marcas del runner.** GitHub
  imprime el comando de cada paso, no su nombre, así que los pasos toman esas
  aperturas en orden; un workflow poco habitual (una acción compuesta con sus
  propios grupos) puede desplazarlos. Azure imprime el nombre de la tarea y
  empareja exactamente. GitLab no informa pasos.
- **El código de salida se lee de las líneas de error del paso** («exit code
  1», «exited with code '1'»). Un paso que falló sin imprimir uno muestra
  *Falló* en su lugar.
- **El test fallido se lee del texto del log.** Se reconocen Vitest, Jest y
  pytest; cualquier otro runner, un error de build o un log cortado muestra solo
  el log. Una ruta que el runner escribió fuera del checkout no se puede abrir.
- **Los colores se calculan por línea.** Un color que una herramienta abrió en
  una línea y cerró en otra solo se ve en la primera; casi todos los runners
  reinician cada línea, así que rara vez se nota.
- **El ajuste supone texto de ancho fijo.** Una línea llena de caracteres anchos
  (emoji, CJK) puede ajustarse un poco antes del borde. Sin ajustar, las líneas
  largas se desplazan de lado mientras las cabeceras de los pasos se quedan en
  su sitio.
- **Los números de PR dependen de lo que diga el host.** GitHub indica la pull
  request solo para ejecuciones del mismo repositorio, no de un fork; GitLab la
  indica para pipelines de merge request y Azure para builds de PR. Las
  ejecuciones de Forgejo no llevan enlace.
- **El nombre del runner viene del host** — el runner de GitHub, la descripción
  del runner de GitLab, el agente de Azure. Los servidores Forgejo que no lo
  informan no muestran ninguno.
- **El token necesita acceso a la CI.** Un token de GitHub de grano fino
  necesita *Actions: read* para listar y *Actions: write* para reejecutar,
  cancelar o lanzar; uno clásico necesita `repo`. Un token de GitLab necesita
  `read_api` para listar y `api` para los botones. Un token de Azure necesita
  *Build: read* (y *Build: read & execute* para los botones); sin él, la página y
  las insignias se quedan vacías en lugar de fallar.
- **Las insignias de Azure solo llegan a 100 builds atrás.** Un commit más
  antiguo no tiene insignia, aunque la página Ejecuciones de CI siga listando su
  build.
- **La reejecución de Azure es «reintentar fallidos».** Funciona en pipelines
  YAML con stages; un pipeline clásico puede rechazarla, y la página muestra la
  respuesta del host.
- **Lanzar un workflow no pide sus entradas.** El host rechaza un workflow de
  GitHub o un pipeline de GitLab con entradas obligatorias sin valor por
  defecto, con su propio mensaje.
- **Forgejo es de solo lectura, y solo en servidores recientes.** Los servidores
  Forgejo y Gitea antiguos no tienen API para listar ejecuciones; la página dice
  que el host no está soportado, y las insignias del grafo siguen funcionando a
  través de los estados de commit. Un repositorio que el token no puede ver
  aparece como un error de acceso, no como «no soportado».
- **Bitbucket no tiene página de ejecuciones.** En Data Center, la CI es un
  sistema externo (Jenkins, Bamboo…) que solo informa un estado — ese estado es
  la insignia del grafo. Bitbucket Pipelines de bitbucket.org no está soportado.
- **Un solo remoto.** La página lee `origin`; las ejecuciones en el otro remoto
  de un fork no se listan.

**Ver también:** [CI local](local-ci.md) · [Hosting y pull requests](hosting.md)
