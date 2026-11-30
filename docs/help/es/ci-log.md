---
title: Log de CI
category: Sincronizar y muchos repos
order: 59.5
summary: El log entero de un job de CI en una página propia — los pasos al lado, búsqueda, el primer error a un clic, solo errores y avisos, y un job en curso seguido mientras imprime.
keywords: log de ci log del job log de build log de actions log del pipeline traza salida de consola buscar errores avisos seguir el final descargar pasos primer error ci log job log build log console output search errors warnings follow tail download steps first error github gitlab azure forgejo
source: 8f95397c0201541430945b58647d031fba3ba779
---

# Log de CI

El log de un job fallido es donde está la respuesta, y a menudo tiene decenas
de miles de líneas — el fallo en algún punto cerca del final, bajo el ruido de
instalar dependencias. La página **Log de CI** lee el log entero y te lleva a la
parte que importa: los pasos del job al lado, el fallido marcado, un salto al
primer error, una búsqueda que cuenta y un interruptor que oculta todo lo que no
sean errores y avisos.

![La página Log de CI: los pasos del job a la izquierda con el fallido marcado, la barra con la búsqueda, el primer error y el interruptor de solo errores, y el log desplazado hasta el fallo](../../screenshots/ci-log.webp)

## Abrirla

Desde [Ejecuciones de CI](ci-runs.md): abre una ejecución y pulsa **Ver el log**
en un job, o **ver este paso en el log** junto a uno de sus pasos para caer en
ese paso. El log se abre en su propia página, en la pestaña del repositorio,
junto a la página de ejecuciones — la lista sigue ligera mientras lees, y cada
job que abres conserva su propia página.

Se abre donde lo más probable es que quieras estar: en el paso que pediste, si
no en el primer error del paso fallido, y si no — para un job que aún corre — al
final.

## Qué muestra la página

| Parte | Qué es |
|---|---|
| **Cabecera** | El job, su estado y su tiempo, y la ejecución a la que pertenece: título, workflow y número, rama, commit (clic para copiarlo) y pull request (clic para abrirlo). **Volver a ejecutar lo que falló**, **Cancelar ejecución** mientras corre, **Descargar log** y **Abrir en el navegador** |
| **Pasos** | Los pasos del job con su estado y su tiempo. Haz clic en uno para ir a donde empieza en el log; el fallido aparece marcado en rojo. Un paso omitido no escribió nada y no se puede pulsar. En un host sin pasos (GitLab), la columna lista las secciones que marca el propio log, si las hay |
| **Búsqueda** | Cada aparición, sin distinguir mayúsculas, con *N de M*; ↑ ↓, Intro y Mayús+Intro las recorren |
| **Primer error · línea N** | La primera línea de error del paso fallido — o del log entero cuando no falló ningún paso |
| **Solo líneas de error y aviso** | Oculta todas las demás líneas, conservando sus números, para que leas los fallos seguidos |
| **Ajustar líneas** | Las líneas largas se ajustan en vez de desplazarse de lado |
| **Copiar el paso** | El texto del paso que estás leyendo — sin colores — en el portapapeles. Sin pasos, copia el log entero |
| **Pie** | Cuántas líneas y qué tamaño, y las teclas |

Los errores y avisos se leen del texto: los `##[error]` y `##[warning]` del
propio runner, fallos de tests (vitest, jest, pytest), líneas `Error:` y
`SomethingError:`, errores del compilador (`error TS…`), `npm ERR!`, `fatal:`;
y `warning:`, `WARN`, `⚠` y avisos de obsolescencia como avisos.

### Teclas

Funcionan mientras la página del log tiene el foco — en ningún otro sitio.

| Tecla | Hace |
|---|---|
| **Ctrl+F** (⌘F) | Buscar en el log |
| **F3** / **Mayús+F3** | Coincidencia siguiente / anterior |
| **E** | Siguiente línea de error desde donde estás; vuelve al principio al llegar al final |

## Un job que aún está corriendo

La página pide líneas nuevas cada cinco segundos mientras la ventana está
visible. **Seguir el final** mantiene a la vista la línea más nueva. Sube para
leer y la página deja de saltar: un botón **N líneas nuevas · ir al final**
cuenta lo que llegó entretanto y te devuelve allí. Llegar tú mismo al final
vuelve a activar el seguimiento.

![El log de un job en curso: el paso en curso en la columna, Seguir el final desactivado tras subir, y la píldora que cuenta las líneas nuevas](../../screenshots/ci-log-running.webp)

En Azure DevOps solo se piden las líneas nuevas. GitHub, GitLab y Forgejo solo
pueden entregar el log entero, así que se descarga de nuevo — pero solo se leen
las líneas nuevas y solo se dibujan las visibles.

## Por qué sigue siendo rápida

Solo se dibujan las líneas que hay en pantalla, y los colores de cada línea se
calculan al dibujarla — nunca para el log entero. Un log de 50 000 líneas se
abre, se desplaza, se busca y se cierra como uno corto. Antes el log se abría
dentro de la lista de ejecuciones, que se redibujaba cada segundo mientras una
ejecución avanzaba; un log grande ahí podía congelar la app.

## Límites

- **GitHub y Forgejo entregan el log de un job solo cuando termina.** Mientras
  un job así corre, la página muestra sus pasos avanzando y dice que el log aún
  no está disponible; lo carga en cuanto el host lo sirve.
- **Hasta 64 MB de un log.** Un job que imprimió más muestra sus últimos 64 MB y
  lo dice en el pie — el final es donde está un fallo.
- **Los colores se calculan por línea.** Un color que una herramienta abrió en
  una línea y cerró en otra solo se ve en la primera; casi todos los runners
  reinician cada línea, así que rara vez se nota.
- **Los pasos se emparejan con el log por las marcas del runner.** GitHub
  imprime el comando de cada paso, no su nombre, así que los pasos toman esas
  aperturas en orden; un workflow poco habitual (una acción compuesta con sus
  propios grupos) puede desplazarlos. Azure imprime el nombre de la tarea y
  empareja exactamente. GitLab no informa pasos.
- **El ajuste supone texto de ancho fijo.** Una línea llena de caracteres
  anchos (emoji, CJK) puede ajustarse un poco antes del borde.
- **Descargar guarda el log tal como lo envió el host** — con marcas de tiempo
  y códigos de color — como `<job>.log`.

**Ver también:** [Ejecuciones de CI](ci-runs.md) · [Hosting y pull requests](hosting.md)
