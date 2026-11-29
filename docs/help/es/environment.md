---
title: Comprobación del entorno
category: Empieza aquí
order: 6
summary: De qué depende GitHuttBr fuera de su propia instalación — git, LFS, la terminal nativa, el credential helper de git, la CLI de GitHub y la vigilancia de archivos — comprobado en un solo lugar.
keywords: git no encontrado spawn git ENOENT instalar git windows winget entorno environment doctor diagnóstico comprobación git versión lfs node-pty terminal shell básico credential helper store gh github cli scopes workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# Comprobación del entorno

Algunos fallos no tienen nada que ver con el repositorio. Vienen de la máquina:
un git demasiado viejo para el inicio de sesión por perfil, una terminal que cayó
en silencio al modo básico, un inicio de sesión de la CLI de GitHub que no puede
subir archivos de workflow. Cada uno aparece más tarde como un error vago, en
medio de otra cosa. **Ajustes → Entorno** (también *Settings: Environment* en la
paleta de comandos) los comprueba de antemano.

El [doctor del repositorio](repo-settings.md) responde otra pregunta: si *este
repositorio* puede compilar aquí, según lo que pide su `.githuttbr.json`. La
comprobación del entorno cubre la propia app y es igual para cualquier
repositorio.

![Comprobaciones del entorno en Ajustes](../../screenshots/settings-environment.webp)

## Cuando falta git

GitHuttBr usa el git instalado en tu equipo y no trae uno propio. Sin git en el
`PATH`, todas las acciones fallan, y el error en bruto, `spawn git ENOENT`, no
dice por qué. Por eso la app busca git cada vez que arranca. Si no lo encuentra,
una franja roja en la parte superior de la ventana lo avisa. Ofrece el comando de
instalación cuando la plataforma tiene uno evidente
(`winget install --id Git.Git -e` en Windows, `xcode-select --install` en macOS),
el botón **Descargar Git**, que abre la página de descarga de git, y **Entorno**,
que abre esta página. Un error que aun así llegue a una notificación se explica
del mismo modo.

![La franja superior cuando no se encuentra git, en Windows](../../screenshots/git-missing.webp)

Un repositorio cuya carpeta ya no está — movida, renombrada, borrada o en una
unidad que no está conectada — falla con el mismo error en bruto. GitHuttBr
comprueba primero la carpeta y dice eso, para que nadie reinstale git por una
carpeta que falta.

En Windows, las causas más comunes son:

- Git for Windows nunca se instaló. GitHub Desktop, por ejemplo, usa una copia
  privada de git que los demás programas no ven.
- En el instalador se eligió *Use Git from Git Bash only*. GitHuttBr lo encuentra
  igualmente en su carpeta de instalación (ver abajo), pero otros programas no.
  Para arreglarlo, vuelve a ejecutar el instalador y elige la opción que pone git
  en la línea de comandos también para software de terceros (*Git from the command
  line and also from 3rd-party software*).
- Git se instaló con GitHuttBr ya abierto.

Un programa de Windows conserva el `PATH` con el que arrancó. Así que, tras
instalar git, pulsa **Comprobar de nuevo** en la franja; no hace falta reiniciar.
GitHuttBr vuelve a leer el `PATH` actual del registro y además busca en las
carpetas que usan los instaladores de Git (`Program Files\Git\cmd`,
`AppData\Local\Programs\Git\cmd`, `shims` de Scoop), lo que también cubre la
instalación *Git Bash only*. Cuando aparece git, los repositorios abiertos vuelven
a cargarse. Si mientras tanto una acción falla por falta de git, la app hace la
misma búsqueda por su cuenta: repite una lectura una vez y te deja a ti volver a
ejecutar una escritura.

En macOS y Linux, **Comprobar de nuevo** solo encuentra git en una carpeta que ya
estaba en el `PATH` al arrancar, que es donde lo ponen Homebrew y el gestor de
paquetes del sistema. En cualquier otro sitio, reinicia la app. Ejecuta
`where git` (Windows) o `command -v git` (macOS, Linux) en una terminal nueva para
ver qué git encuentra el sistema.

## Qué comprueba

| Fila | Verde significa | Amarillo o rojo significa |
|------|-----------------|---------------------------|
| **Git** | git 2.31 o posterior está en el `PATH` | Anterior a 2.31: la cuenta de un [perfil](profiles.md) no puede autenticarse para fetch y push. Ausente: nada funciona hasta instalar git |
| **Git LFS** | `git lfs` está instalado | No está instalado. Solo lo necesitan los repositorios que guardan archivos en LFS |
| **Terminal** | Se cargó la terminal nativa | La [terminal](terminal.md) funciona en modo básico: sin colores, sin redimensionar, sin programas a pantalla completa |
| **Credential helper** | git tiene un helper para contraseñas HTTPS — global o para hosts concretos (lo que configura `gh auth setup-git`) | Sin helper, así que git fuera de GitHuttBr pregunta cada vez. O `store`, que las guarda en texto plano. Ver [Credential helper](credentials.md) |
| **CLI de GitHub** | `gh` tiene sesión con el scope `workflow` | Con sesión pero sin él: GitHub rechaza cualquier push que cambie `.github/workflows` |
| **Vigilancia de archivos** (Linux) | El límite de inotify es al menos 65.536 | Un límite menor se agota con unos pocos repositorios grandes abiertos, y las carpetas nuevas dejan de refrescar el estado |

Una fila que no aplica se omite: la CLI de GitHub si no está instalada o sin
sesión, y la vigilancia de archivos en macOS y Windows.

## Arreglar lo que encuentra

Donde hay arreglo, la fila lo muestra como un comando con botón de copiar. Por
ejemplo, `gh auth refresh -h github.com -s workflow` añade el scope que falta, y
una línea `sysctl` sube el límite de inotify. **La página nunca ejecuta nada por
sí misma.** Algunos arreglos necesitan `sudo` o cambian la configuración global,
y te toca leerlos antes de ejecutarlos. Después, pulsa **Comprobar de nuevo**.

## Límites

- Comprueba lo que la app ve desde su propio proceso. Un perfil de shell que
  cambia el `PATH` solo dentro de tu terminal puede hacer que ambos discrepen.
- La fila de la CLI de GitHub refleja la sesión propia de `gh`, no las cuentas
  conectadas en **Ajustes → Cuentas conectadas**. Son credenciales distintas. Si allí
  falta el scope `workflow`, se nota como un push rechazado.
- Informa de lo que está instalado. No instala ni actualiza nada.
- Fuera del `PATH`, solo busca git en las carpetas de instalación estándar. La
  copia privada de GitHub Desktop y las instalaciones portables no se encuentran
  hasta que su carpeta está en el `PATH`.
