---
title: Avatares de autor
category: Hazlo tuyo
order: 103
summary: Fotos de Gravatar, luego las fotos de perfil de GitHub, luego un avatar blob generado — y una cara en la barra de título que reacciona al repositorio.
keywords: avatar avatares gravatar github noreply foto de perfil enterprise ghes blobatar autor foto imagen identicon cara offline privacidad correo email hash ánimo expresión animación movimiento triste enfadado feliz pensativo asustado inseguro enfermo dormido detached stash inactivo
source: ec587929d824af09cf5aab163bcec541e1fb94d8
---

# Avatares de autor

Una lista de commits es un muro de nombres, y los nombres se leen despacio. Una
imagen junto a cada uno convierte «quién escribió esto» en algo que respondes de
un vistazo. GitHuttBr pone una en cada autor que muestra: en la columna de autor
del grafo, en los detalles del commit junto al autor y a cada coautor, en el
selector de coautores mientras redactas, en el conmutador de perfiles y al lado
de cada perfil en Ajustes.

## De dónde sale la imagen

Tres fuentes, probadas en ese orden. Gana la primera que tenga una imagen:

| Fuente | Cuándo se usa |
|---|---|
| **Gravatar** | El correo del commit tiene cuenta en Gravatar. Se descarga por HTTPS, a partir de un hash SHA-256 del correo en minúsculas. Se omite para las direcciones noreply de GitHub, que nadie registra allí. |
| **GitHub** | El correo es una dirección noreply de GitHub, o el repositorio está en GitHub o en un GitHub Enterprise Server para el que tu perfil tiene un token, y el correo pertenece a una cuenta de allí. |
| **Avatar generado** | Todo lo demás — sin foto en ninguna parte, sin red, o con las consultas desactivadas. Se dibuja localmente a partir del correo, nunca se descarga. |

Gravatar va primero porque no cuesta más que una petición de imagen, y una
dirección que alguien registró allí lleva una imagen elegida justo para esto.
GitHub va segundo porque, para la mayoría de las direcciones, necesita una
llamada a la API.

### Cómo encuentra GitHub la imagen

Un commit guarda un nombre y un correo, nunca una cuenta, así que la imagen hay
que encontrarla a partir del correo. Hay dos caminos, según la dirección:

- **Una dirección noreply** — `12345+login@users.noreply.github.com`, o la más
  antigua `login@users.noreply.github.com` — nombra su cuenta directamente.
  GitHuttBr la convierte sin más en la dirección de la imagen
  (`avatars.githubusercontent.com/u/12345`, o `github.com/login.png` en la forma
  antigua) y carga solo la imagen. Sin token, sin llamada a la API, y funciona en
  cualquier repositorio, esté alojado donde esté.
- **Cualquier otra dirección** se consulta en el propio servidor del repositorio,
  con el token de tu perfil para ese servidor: GitHuttBr pide un commit de ese
  autor (`GET /repos/{owner}/{repo}/commits/{sha}`, o, cuando ese commit no se ha
  enviado, el commit más reciente con ese correo), y el servidor responde con la
  cuenta a la que pertenece — lo mismo que hace para mostrar el commit en su
  propia web. Esto solo encuentra una cuenta cuando el correo está **añadido y
  verificado en esa cuenta**. Una dirección personal con la que haces commits pero
  que nunca añadiste a GitHub no está vinculada a ti allí, y ningún cliente puede
  encontrarla.

El grafo pregunta por lotes — una petición por repositorio para todos los autores
en pantalla, cada autor una vez — y como mucho cuatro peticiones a la vez. Si el
servidor dice que el límite de peticiones se agotó, GitHuttBr deja de preguntar a
ese servidor hasta la hora que indica, y vuelve a intentarlo después.

**Las imágenes de GitHub aparecen cuando tus tokens se desbloquean.** Los tokens
guardados en el llavero siguen cifrados hasta que haces algo que necesite uno —
abrir los Ajustes, hacer push, listar pull requests. Dibujar una imagen no es una
de esas cosas: nunca abre por sí solo la petición del llavero, así que justo
después de arrancar los autores reciben su Gravatar o la cara generada, y tu
avatar de la barra de título el suyo generado. En cuanto los tokens se
desbloquean, las imágenes que los esperaban vuelven a preguntar — en el grafo y en
la barra de título por igual.

Hasta entonces GitHuttBr no puede saber qué servidores tienen un token guardado
sin descifrar el almacén, y un token guardado tiene prioridad sobre un inicio de
sesión del equipo (el credential helper de git o GitHub CLI) — así que, mientras
haya un almacén cifrado que pueda contener uno, espera al desbloqueo en lugar de
preguntar a GitHub como lo que podría ser otra cuenta. **Eso incluye un perfil
conectado solo mediante un inicio de sesión del equipo**, cuando el mismo
ordenador ha guardado otros secretos en el llavero (una clave de IA, el token de
otro perfil): sus imágenes de GitHub llegan tras el primer desbloqueo, no al
arrancar. Las direcciones noreply no necesitan token y aparecen enseguida.

Cuando no hay almacén cifrado que esperar — nada guardado en el llavero, o el
llavero rechazado (en la explicación inicial o en **Ajustes → Seguridad y
confirmaciones**) —, el inicio de sesión del equipo y cualquier token que hayas
escrito en esta sesión son todo lo que hay, y se usan desde el principio. Un
llavero activado pero no disponible en este sistema (un escritorio Linux sin
Secret Service) solo se descubre en el primer intento real de desbloqueo — dibujar
una imagen nunca le pregunta nada al llavero, porque en macOS esa pregunta ya es
la propia petición —, así que allí las imágenes esperan al primer push, al primer
listado de pull requests o a la primera visita a los Ajustes, y luego usan el
inicio de sesión del equipo. Un token que escribiste mientras el llavero no
estaba disponible vive solo en memoria durante la sesión, y se usa de inmediato.

Lo que vuelve se recuerda: durante la sesión en memoria, y en disco en
`github-avatars.json` en la carpeta de datos de GitHuttBr — una imagen encontrada
durante 7 días, «sin cuenta» durante un día. «Sin cuenta» solo se registra cuando
el servidor mostró un commit con ese correo cuyo autor no es ninguna cuenta.
**Ningún commit con ese correo en este repositorio** — un autor que solo ha hecho
push en otro sitio — no prueba nada sobre la cuenta — y cambia con el siguiente
push del autor —, así que solo frena la consulta en este repositorio durante diez
minutos y nunca se registra como «sin cuenta»; el mismo autor sigue recibiendo su
imagen en el siguiente repositorio. Un **404** tampoco dice nada del autor —
GitHub da la misma respuesta para un repositorio privado que tu token no puede
ver, o para uno cuyo SSO no tiene autorizado —, así que GitHuttBr no registra
nada y deja ese repositorio en paz durante diez minutos, mientras los mismos
autores en repositorios que sí ves siguen recibiendo sus imágenes. Un
**repositorio vacío** (409) se deja en paz diez minutos de la misma manera. El
fichero se indexa por un hash SHA-256 del servidor y del correo, con sal por
instalación, así que no guarda ninguna dirección en forma legible. **Pero sí
nombra las cuentas**: una imagen encontrada se guarda como su dirección, y la
dirección de una imagen de GitHub lleva el id numérico de la cuenta
(`avatars.githubusercontent.com/u/12345`), que cualquiera puede convertir de nuevo
en un login. Así que el fichero dice qué cuentas de GitHub ha dibujado este
ordenador — no con qué correo. Solo tu cuenta de usuario puede leerlo, y borrarlo
es siempre seguro: las imágenes se vuelven a pedir.

El avatar generado es una criatura pequeña, no un cuadrado de color: el mismo
correo produce siempre la misma forma y los mismos colores, así que un autor
sigue siendo reconocible entre repositorios y entre reinicios. Dos correos
distintos prácticamente nunca coinciden. Lo dibuja
[blobatar](https://github.com/Alain00/blobatar) (MIT), y no necesita red alguna:
un repositorio lleno de autores sin Gravatar recibe igualmente un juego completo
de caras distinguibles, sin conexión, en el primer pintado.

Como la semilla es el **correo del commit**, un autor que comitea con dos
direcciones obtiene dos avatares. Es deliberado — es la misma señal que da la
columna de autor del grafo, y suele ser así como detectas una cuenta de máquina o
un `user.email` mal configurado. Corrígelo con
[atributos de autor](attributes.md) si las dos direcciones son de verdad la misma
persona.

## La cara de la barra de título

El avatar junto al nombre de tu perfil es el único avatar de GitHuttBr que
representa **a ti, en este repositorio, ahora mismo** — así que es el único que
reacciona al estado del repositorio. Pone cara cuando pasa algo y se queda neutra
el resto del tiempo.

![El avatar de la barra de título con su cara de enfado](../../screenshots/avatar-mood.webp)

A qué reacciona, lo peor primero: archivos que quedaron en conflicto; una fusión,
un rebase, un cherry-pick o una reversión que nadie le dijo a git cómo terminar;
un HEAD desacoplado — alarmado si hay trabajo sin confirmar debajo, sólo dudoso si
no lo hay; commits acumulándose sin enviar, o sin traer del remoto; cambios
acumulándose sin confirmar; un cajón de stashes que nadie abre; y un repositorio
donde no ha llegado nada en un mes.

Gana lo peor: un repositorio con conflictos *y* cuarenta commits sin enviar lleva
los conflictos. Pasa el ratón por el avatar y la ayuda emergente dice exactamente
qué causó la cara — una imagen que cambia sin motivo declarado es un acertijo, no
una señal. Lo que se lee es la ayuda emergente; la cara solo hace que mires.

Los umbrales son altos a propósito. Una cara que se preocupa con un solo commit
sin enviar está preocupada para siempre, y una señal permanente es una señal que
aprendes a no leer. Una rama sin upstream se queda neutra en vez de contenta:
«sincronizado» no es algo que se pueda afirmar de una rama que nadie ha enviado.

**Esto es decoración, no instrumentación.** La barra de estado lleva los
recuentos reales, y es lo que hay que creer. La cara solo dice *algo pasa* de un
vistazo.

### Movimiento

El avatar de la barra de título respira y parpadea por su cuenta. Desactívalo en
**Ajustes → Diseño y terminal → Animar el avatar del perfil** — la expresión sigue
reflejando el repositorio, solo deja de moverse. El movimiento también se omite
automáticamente si tu sistema pide movimiento reducido.

Solo se anima este avatar. Un avatar animado tiene que dibujarse como SVG vivo en
lugar de una imagen en caché, lo cual está bien para uno y es un derroche para los
varios cientos que dibuja un grafo al desplazarse.

## La imagen de tu perfil

El avatar de la barra de título y de la lista de perfiles es tuyo, así que puedes
elegirlo. Haz clic en la imagen de la tarjeta del perfil en **Ajustes → Perfil e
identidad** — la marca el distintivo del lápiz — y el editor de avatar se abre
debajo, con cinco fuentes:

| Fuente | Qué muestra |
|---|---|
| **Automático** | El predeterminado: tu Gravatar para el correo de git del perfil; si no, la imagen de la cuenta de GitHub a la que está conectado el perfil (primero github.com, luego cualquier Enterprise Server para el que tenga un token); si no, la cara generada — la que reacciona al repositorio. |
| **De la integración** | La imagen de la cuenta de GitHub o GitLab a la que este perfil está conectado en Cuentas conectadas. Desactivado hasta que haya una. |
| **Icono** | Uno de 24 símbolos sobre un color que eliges. |
| **Imagen** | Un archivo que eliges — PNG o JPEG. Se recorta a su cuadrado central, se escala a 256 px y se guarda en este equipo, en la carpeta de datos de GitHuttBr, no en el fichero de ajustes. Hasta 1 MB y 4096 px por lado: una foto recién sacada de la cámara del móvil suele ser mayor, así que redúcela antes. |
| **De un repositorio** | Un icono o logo encontrado en uno de los repositorios del perfil — el de la app o el de la empresa —, copiado al perfil como una imagen. |

Una imagen viaja con **Ajustes → Datos y copia de seguridad → Exportar ajustes** y
vuelve al importar; borrar el perfil la borra.

![Ajustes → Perfil e identidad → Avatar en Icono: un cohete sobre fondo azul, con la
cuadrícula de iconos y los colores](../../screenshots/profile-avatar.webp)

### Un icono de un repositorio

Un perfil de trabajo suele tener una imagen ya hecha: el icono de la app o de la
empresa, guardado en su repositorio. **De un repositorio** lista los más
probables de los repositorios **vinculados al perfil** (o, si no hay ninguno, el
que está abierto ahora):

- primero el propio icono de la app (`icon.png`, `Resources/icon.png`);
- un `AppIcon.appiconset` de iOS en su tamaño **más grande**, un icono de
  lanzador de Android (`mipmap-*/ic_launcher.png`) en su densidad **más alta**;
- después los logotipos y otras imágenes con nombre de icono.

Bajo la lista se cuenta y se explica lo que quedó fuera: las imágenes de carpetas
de dependencias y de compilación (`node_modules`, `Pods`, `build`…), los tamaños
más pequeños de los iconos ya listados y los iconos de lanzador que son XML
vectorial. Elegir uno lo copia en el perfil, reducido a 256 px — mover, renombrar
o borrar el repositorio no toca el avatar.

Mientras un perfil está en **Automático** y el editor de avatar está abierto,
ofrece una vez el icono más probable: *¿Usar el icono de my-app?* — **Usar**,
**Elegir otro** o **Ahora no**, que deja de preguntar para ese perfil. Nada cambia
hasta que eliges.

![Eligiendo la imagen del perfil entre los iconos de la app de un repositorio móvil](../../screenshots/profile-avatar-repo.webp)

Lo que no puede hacer: solo ofrece imágenes que el repositorio guarda como
archivos (PNG, JPEG, WebP, SVG y similares), no iconos generados al compilar; y
no sigue al repositorio — un icono nuevo allí se vuelve a elegir a mano.

**Un commit nunca lleva una imagen.** Guarda un nombre y un correo, nada más. GitHub
y GitLab muestran la foto de tu cuenta en un commit cuando su correo pertenece a tu
cuenta. Si prefieres no publicar tu dirección real, la identidad git del perfil
ofrece **Usar mi correo noreply de GitHub** una vez conectada la cuenta: una
dirección que el servicio mantiene privada y que sigue vinculando tus commits a ti.

Esto vale solo para tus perfiles. El resto de autores sigue con la imagen de su
correo de commit, como se describe arriba. Una imagen elegida, como una foto de
Gravatar, no tiene expresión: la cara que reacciona al repositorio es la automática.

## Desactivar las consultas

Dos interruptores, ambos en **Ajustes → Grafo → Contenido de la fila**:

- **Mostrar avatares** es el interruptor general. Apagado significa ninguna
  petición a `gravatar.com` ni a GitHub por una imagen, nunca — ni aplazada, ni en
  caché con reintento —, y los avatares siguen apareciendo, todos generados
  localmente.
- **Usar fotos de perfil de GitHub** (activado por defecto) apaga solo la fuente
  de GitHub: las direcciones noreply vuelven a Gravatar, y nunca se pregunta a la
  API por los autores. Gravatar sigue funcionando.

Así que son interruptores de privacidad, no de «ocultar las imágenes». No hay
ningún ajuste que quite los avatares por completo.

### Qué se envía y adónde

| Se envía | A | Cuándo |
|---|---|---|
| SHA-256 del correo | `gravatar.com` | Cada autor con correo, salvo que Mostrar avatares esté apagado. |
| El id de cuenta o el login dentro de una dirección noreply | `avatars.githubusercontent.com` / `github.com` | Un autor noreply, salvo que alguno de los interruptores esté apagado. Sin token. |
| El propietario/nombre del repositorio, el sha de un commit y el correo del autor | El propio servidor GitHub del repositorio — `api.github.com` para un repositorio de github.com, el propio Enterprise Server para uno alojado allí | Un autor sin Gravatar, en un repositorio de un GitHub para el que tu perfil tiene un token. Con el token de ese servidor y ningún otro. |
| El token de tu perfil | Su propio servidor (`GET /user`) | Una vez por sesión y cuenta, para tu propia imagen en la barra de título — de nuevo después de conectar otra cuenta. |

Un token solo se envía al servidor para el que se guardó: un token de github.com
nunca va a un Enterprise Server, el token de un Enterprise Server nunca va a
github.com, y un repositorio en cualquier otro host no envía nada. Sin token no
hay ninguna llamada a la API — los clientes anónimos tienen 60 peticiones por
hora, que un solo grafo gastaría en un desplazamiento. No se envía nada a ningún
otro tercero.

## Los límites

- **Una consulta a Gravatar le dice a gravatar.com que se buscó ese correo.** El
  hash no es secreto: quien tenga un correo candidato puede calcular el hash y
  compararlo. Si la lista de autores de un repositorio es algo que preferirías no
  dar a un tercero, desactiva la consulta antes de abrirlo.
- **Solo GitHub, entre los hosts.** Las imágenes subidas a GitLab, Bitbucket, Azure
  DevOps o Forgejo no se leen para los autores de commits.
- **GitHub necesita el correo en la cuenta.** La API encuentra a un autor solo por
  un correo añadido y verificado en su cuenta de GitHub. Un commit hecho con una
  dirección que no lo está — una dirección del trabajo, una errata, la
  predeterminada de una máquina — recibe Gravatar o la cara generada, y lo mismo
  todo autor de un repositorio sin remoto en GitHub, salvo que su dirección sea
  noreply.
- **Los tokens bloqueados retienen las imágenes de GitHub.** Mientras el almacén
  del llavero siga cifrado, los autores que no son noreply y tu imagen de la barra
  de título esperan al primer desbloqueo — incluso con un inicio de sesión del
  equipo, si hay cualquier cosa guardada en el llavero. Arriba se explica por qué.
- **Una imagen de GitHub puede ser la predeterminada de GitHub.** Una cuenta que
  nunca subió una foto tiene el patrón generado por GitHub, y eso es lo que ves.
- **Las direcciones noreply de Enterprise Server no se descodifican.** GitHub no
  documenta ningún formato para ellas, así que pasan por la API como cualquier
  otra dirección.
- **La API lee el `origin` del repositorio** (o su primer remoto). Un fork cuyo
  `origin` es tu copia encuentra los autores que tiene tu copia.
- **Sin sustituciones.** No puedes fijar una imagen elegida a un autor, ni cambiar
  el estilo generado. El avatar es una función del correo y de nada más.
- **Una foto no tiene expresión.** Si el correo de tu perfil tiene un Gravatar, o
  tu perfil está conectado a una cuenta de GitHub, la barra de título muestra la
  foto y ninguna cara — una fotografía no puede ponerte caras. Desactiva las
  consultas si prefieres el blob expresivo.
- **La cara sigue solo al repositorio activo.** En una pestaña que no es un
  repositorio no hay nada a lo que reaccionar, así que se queda neutra.
- **Una lectura cada vez.** La cara muestra la peor cosa que encontró, así que un
  repositorio puede estar desordenado de varias formas y aun así llevar una sola
  expresión. No es una lista de estado — eso es trabajo de la barra de estado y
  del tooltip.
- **Pequeño es pequeño.** En la columna de autor del grafo el avatar mide 16px, lo
  que lleva color y silueta pero no detalle. Los detalles del commit dibujan al
  autor a 38px, y es ahí donde de verdad se ve la cara.

**Véase también:** [Temas y apariencia](themes.md) · [El grafo de commits](graph.md) ·
[Atributos de autor](attributes.md) · [Perfiles](profiles.md)
