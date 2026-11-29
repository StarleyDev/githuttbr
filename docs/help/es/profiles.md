---
title: Perfiles
category: Hazlo tuyo
order: 101
summary: Identidades y tokens separados para el trabajo y para todo lo demás.
keywords: perfil perfiles profile identidad identity git usuario user correo email tokens cuentas accounts cambiar switch cuentas conectadas integraciones estado caducado renovar noreply
source: cdca42bbf11c8a5668b73249f3bd0bd71acd39b2
---

# Perfiles

Un perfil agrupa una **identidad de Git** (nombre y correo) con sus **tokens de
integración**. Cambia de perfil y ambos cambian juntos — los commits quedan con la
autoría correcta y las llamadas a la API usan la cuenta adecuada.

Útil cuando la misma máquina trabaja con repositorios del trabajo y personales, o
cuando tienes dos cuentas de GitHub.

![Ajustes → Perfil e identidad: la tarjeta del perfil, la identidad de git con el aviso de aplicar y el resumen de cuentas conectadas](../../screenshots/settings-profiles.webp)

## Editar un perfil, usar un perfil

Dos páginas de los Ajustes cambian con el perfil — **Perfil e identidad** y
**Cuentas conectadas**, arriba del grupo **Tú**, cuyo encabezado nombra el perfil
que editan. Todas las demás valen en cualquier perfil y lo dicen arriba.

**Perfil e identidad** empieza con la tarjeta del perfil. Su imagen abre el
[editor de avatar](avatars.md#la-imagen-de-tu-perfil); su nombre es el selector —
haz clic en él para elegir otro perfil — y el lápiz de al lado lo renombra; luego
viene **Nuevo perfil**. **Cuentas conectadas** empieza con el mismo selector en una
barra, *Editando el perfil*. El selector elige qué perfil estás **editando**; no
cambia el que la app está **usando**. Cuando difieren, una franja ámbar lo dice —
*Estás editando Trabajo. La app está usando Personal* —, con **Usar este perfil**
para cambiar. Es el momento en que más fácil se vincula una cuenta al perfil
equivocado, así que Cuentas conectadas también nombra el perfil en cada tarjeta y
en el propio botón: **Vincular al perfil Trabajo**, y la confirmación lo repite.
Borrar un perfil está en el mismo sitio, y pregunta antes.

Debajo de la tarjeta vienen la identidad de git y la firma de commits. Cuando hay
un repositorio abierto que hace commits como otra persona — su configuración de git
nombra otro autor —, una línea lo dice, *my-repo hace commits como … no como este
perfil*, con **Aplicar identidad al repositorio actual**; cuando coinciden no hay
nada que aplicar y la línea no aparece. Junto a **Correo**, **Usar noreply** ofrece
la dirección noreply de GitHub o GitLab de cada cuenta conectada, para que los
commits muestren la imagen de tu cuenta sin publicar tu dirección real; cuando ya
usas una, el mismo menú restaura la dirección que tenías antes. Después, un resumen
de sus **cuentas conectadas** — una línea por host con *Conectado*, *Token caducado
o con error*, *No se pudo contactar* o *Sin conectar*, y **Conectar** o
**Renovar**, que abren Cuentas conectadas en ese host — y qué IA usa el perfil.

El resumen comprueba en silencio, sin ventana de inicio de sesión, cada vez que se
abre la página o cambia un token; nunca consulta periódicamente. Lo que encuentra es
también lo que usa el menú lateral: **Cuentas conectadas** muestra un pequeño
contador de aviso cuando un token fue rechazado o falló, y solo para comprobaciones
que los Ajustes ya hicieron. Un host al que no se pudo llegar no cuenta — el token
puede estar bien.

![Editando el perfil Trabajo mientras la app usa otro: la franja ámbar y el botón de vincular que nombra a Trabajo](../../screenshots/settings-profile-band.webp)

## La IA es compartida

Un perfil no necesita su propia IA: una [IA
general](ai.md#una-ia-para-todos-los-perfiles) sirve a todos los perfiles, y un
perfil opta por la suya solo cuando hace falta. La elección abarca todo: un
perfil en la IA general también escribe como esté configurada la IA general —
estilo de commit, reglas extra para commits, chat del repositorio. Un perfil
que necesita otro estilo recibe su propia IA, una copia de la general que luego
puede cambiar. Todo se edita en la página **IA**; la página Perfil solo dice qué
IA usa el perfil y enlaza allí.

## Cada perfil, sus propias cuentas

Además de un token, un perfil puede **vincular** un inicio de sesión que ya esté en
el equipo — del credential helper de git o de GitHub CLI — en Ajustes → Cuentas
conectadas. Un vínculo pertenece a un solo perfil: un perfil nuevo empieza
desconectado, y se rechaza una cuenta que otro perfil ya tiene, así que dos perfiles
pueden tener dos cuentas de GitHub (o de Azure DevOps) a la vez. Un host vinculado
no necesita token, así que su campo de token queda oculto tras **Usar un token de
acceso personal**. **Crear un token**, junto a la etiqueta del campo, abre la página
de tokens del host. Ver [Hosting](hosting.md#tokens).

## Vinculación por repositorio

Un repositorio se puede **vincular a un perfil**, de modo que un fetch en segundo
plano sobre él siempre se autentique con la cuenta correcta — incluso mientras
estás mirando un repositorio que pertenece a la otra.

La regla es sencilla: **las acciones de hosting de un repositorio siempre se
ejecutan como el perfil al que está vinculado.** Fetch, pull y push; la lista de
pull requests y cada página detrás de ella — detalle, archivos, checks y sus logs,
comentarios y respuestas, aprobar, pedir cambios, hacer merge; crear o cambiar el
destino de un pull request y enviar una pila; las insignias de CI en el grafo;
issues, hitos y releases; los work items de Azure Boards. No importa qué perfil está
activo en la barra de título, ni qué pestaña está delante. Un repositorio que no
está vinculado usa el perfil activo.

El [diálogo de clonado](cloning.md) vincula un repositorio nuevo por ti: su pestaña
de proveedor lista repositorios, clona y luego vincula como el **perfil elegido en
el diálogo** (el activo, salvo que lo cambies). Cambia el selector y la lista se
recarga como ese perfil.

**Añadir remoto** funciona igual para un repositorio que ya tienes. Su selector
empieza en el perfil al que está vinculado el repositorio (si no, en el activo).
Elige otro, y la creación del repositorio en el host, el push que le sigue y cada
llamada de hosting posterior se ejecutan como la nueva elección: el repositorio
queda vinculado a ella en cuanto se añade el remoto. Pegar una URL no cambia ningún
vínculo.

Cuando un perfil vinculado no tiene credencial para un host, el error lo dice por su
nombre — *Ninguna cuenta de GitHub está vinculada al perfil «Trabajo» al que está
asociado este repositorio* — en lugar de señalar el perfil que esté activo.

Lo que la vinculación no puede hacer:
- Elige cuál de *tus* credenciales guardadas se usa; no crea ninguna. Un perfil
  vinculado sin token ni vínculo para ese host no recibe ninguna credencial — nunca
  toma prestada la del perfil activo, y el credential helper de git también se
  desactiva para ese remoto, así que fetch, pull y push salen como nadie en lugar de
  como la cuenta que tenga el gestor de credenciales del equipo. Un repositorio
  privado falla entonces con un error que nombra el perfil vinculado hasta que este
  tenga una credencial para él. Como un token, salir como nadie cubre todo el
  servidor del remoto — sus otros repositorios, una redirección, Git LFS — y ningún
  otro servidor en la misma dirección. Los remotos en un host al que ningún perfil
  puede atender, y los repositorios que no están vinculados, quedan en manos del
  helper de git como antes.
- Las notificaciones son la bandeja de entrada de la propia cuenta, no de un
  repositorio: siempre vienen del perfil activo.

Los tokens viven en el [llavero del sistema](security.md), nunca en el fichero de
ajustes.

**Ver también:** [Seguridad y secretos](security.md) · [Hosting](hosting.md)
