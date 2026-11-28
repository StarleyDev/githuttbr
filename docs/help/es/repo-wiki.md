---
title: Wiki del repositorio (IA)
category: IA
order: 81
summary: Una guía generada de un código donde cada afirmación cita un archivo.
keywords: wiki documentacion generada codebase codigo resumen dependencias arquitectura exportar docs cancelar segundo plano carpeta docs/wiki elegir carpeta
---

# Wiki del repositorio

Apúntalo a un repositorio y escribe una wiki corta que explica el código.

## La ficha del repositorio

- **Desglose de lenguajes** por bytes.
- **El stack** — frameworks mostrados como insignias (Next, Angular, Electron,
  Tailwind, Django…).
- **Dependencias** leídas directamente de tus manifiestos (`package.json`,
  `Cargo.toml`, `go.mod`, `pyproject.toml`, `pubspec.yaml`, `Gemfile`…) y
  agrupadas por su papel arquitectónico. El andamiaje — stubs de tipos,
  loaders, plugins de lint — se filtra primero, y sólo pueden aparecer paquetes
  que el proyecto declara de verdad.
- **Un grafo de dependencias entre módulos**, extraído del código fuente (JS/TS,
  Python, Go, Rust, Dart, Ruby, C/C++, PHP) y resuelto contra los archivos del
  propio repositorio, de modo que importar un paquete nunca se convierte en una
  arista falsa.

## Las páginas escritas

GitHuttBr planifica un puñado de páginas a partir de los archivos que el
repositorio versiona — primero documentación y manifiestos, luego lo que más se
mueve — y escribe cada página con los archivos que cubre.

**Cada afirmación cita el archivo del que salió**, y una afirmación que ningún
archivo respalda se descarta en lugar de publicarse. Las páginas se escriben en
paralelo y se guardan de una sola vez, así que una ejecución fallida nunca
reemplaza una wiki buena. Te avisa cuando la wiki se escribió en un commit más
antiguo.

## Generar en segundo plano

Escribir una wiki lleva su tiempo — una llamada al modelo por página. La
ejecución pertenece a la app, no a la página: deja la wiki por otra pestaña u
otro repositorio y sigue en marcha. Al volver, la página muestra por dónde va
(*Planificando las páginas…*, luego cada página según llega) con **Generar
wiki** bloqueado, para que un segundo clic no lance una segunda ejecución que
compita con la primera. El aviso *Wiki generada* te llega estés donde estés.

**Cancelar** la detiene. No se pierde nada: la wiki anterior sólo se reemplaza
cuando todas las páginas están escritas, así que una ejecución cancelada la deja
exactamente como estaba. Cancelar corta la petición en curso — la llamada HTTP,
o el proceso de la CLI en una cuenta CLI —, pero un proveedor puede cobrar igual
los tokens que ya había producido.

Cerrar la ventana cancela la ejecución que esa ventana inició.

## Editar una página

El modelo acierta gran parte de una página y falla en otra, o deja fuera lo que
solo sabe el equipo. El lápiz sobre la página abre su Markdown en el sitio, en el
mismo editor que un comentario de pull request: **⌘/Ctrl+Enter** guarda, **Esc**
cancela y pregunta antes si cambiaste algo. Una edición abierta sobrevive al
cambio de pestaña.

La edición se guarda donde vive la wiki: en la copia de esta máquina o — en una
wiki leída de la carpeta del repositorio — directamente en el archivo de esa
página, que entonces aparece entre tus cambios para commit. La página queda
marcada como *editada*, y su lista de **Fuentes** se lee de lo que escribiste:
una afirmación borrada se lleva su cita.

Los límites: la edición espera mientras se genera la wiki, y **Regenerar**
vuelve a escribir todas las páginas a partir del código — pregunta antes si hay
páginas editadas o una edición abierta, porque esos cambios no se conservan.
Exporta antes si quieres guardarlos en el repositorio.

## Exportar

**Exportar** escribe todo el conjunto en `docs/wiki/` como Markdown enlazado —
así se puede commitear, revisar en un PR y leer en tu hosting. El tooltip indica
la carpeta en la que escribe.

El icono de carpeta de al lado elige **otra carpeta** para este repositorio —
cualquier carpeta dentro de él salvo la raíz (donde el `README.md` de la
exportación reemplazaría el del proyecto) y `.git`. Elegir `docs/wiki` de nuevo
vuelve al valor por defecto.

### Una wiki que ya está en el repositorio

Cuando esta máquina no tiene una wiki propia del repositorio — se generó en la
máquina de un compañero, o antes de una reinstalación —, la página lee la que
hay en la carpeta de la wiki, y lo indica. Se juzga por el commit que lleva
estampado: al día en ese commit, atrasada después de él.

Lo que una wiki leída de la carpeta no puede tener: el modelo que la escribió, y
nada de una exportación hecha antes de que esta versión estampara en ella el
stack y el tipo de cada página — esas páginas se ven como módulos simples, sin
la tarjeta del stack. Una página editada a mano aparece como editada, pero su
lista de **Fuentes** sólo conserva las líneas que siguen escritas como las
escribe la exportación. **Regenerar** escribe una nueva, guardada en esta
máquina, que a partir de entonces tiene prioridad.

**Borrar** en una wiki leída de la carpeta la borra del repositorio, así que
pregunta antes. Sólo quita los archivos que escribió la exportación — llevan su
nota *Generated by* — y deja todo lo demás de la carpeta. Los archivos
commiteados vuelven con git; los no commiteados, no.

Los archivos con pinta de secreto no se envían nunca.

**Ver también:** [Funciones de IA](ai.md)
