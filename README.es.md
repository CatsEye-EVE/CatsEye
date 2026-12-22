# Cat's Eye: mapa y navegación para EVE Online

**Un mapa. Todas las rutas. Todo New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · Español · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.0.0 · Perfiles de mapa y avisos de riesgo más claros](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.0.0)**

- Nueva tasación en Utilidades. Pega una lista de objetos y verás su valor de compra, medio y de venta en cinco hubs o según órdenes de NPC, lo que da al reprocesarla y el mineral comprimido más barato para obtener sus minerales. Se comparte con un enlace. La tasación, la calculadora de gankeo y el análisis de combate también se abren en su propia ventana.
- Nuevo informe de transporte en Utilidades. Compara las rutas más corta, segura y con motor de salto por saltos, señales recientes de peligro, muertes habituales por hora, incentivo de gank y beneficio por salto. Si faltan precios o datos de muertes, indica el motivo y deja la valoración en espera. Los datos y viajes se quedan en tu dispositivo.
- Nueva ventana pequeña de ruta: saltos restantes, señales de peligro por delante y posición de tus personajes junto al juego. Si te sales de la ruta, puedes recalcularla desde donde estás. El menú de personajes muestra estado, sistema, nave y fatiga de salto de todos.
- Elige dispositivo o Discord para cada tipo de aviso. Las copias incluyen marcadores, sistemas evitados y ajustes de avisos. Añadir un personaje ya no oculta tu historial de patrimonio anterior.
- Cadena: varios pilotos pueden editarla a la vez sin perder los cambios de los demás. Los archivos se combinan o reemplazan, y deshacer conserva las ediciones posteriores. Los enlaces muestran la masa restante y qué naves tuyas caben. Las rutas avisan de agujeros críticos o a punto de cerrarse.
- Las rutas de salto muestran la espera antes de cada salto y la fatiga al llegar. Para supercargueros y titanes solo cuentan los Keepstar que hayas marcado. Se muestran las regiones con más pérdidas que en horas anteriores. En la repetición 3D puedes ir de baja en baja y acercar con dos dedos.
- Elige un perfil de transporte, PvP, capitales, agujeros de gusano, industria o comercio. Limita el mapa a 30 o 15 FPS sin ralentizar las alertas. La calculadora de PI se inicia al abrirla y permite reintentar la carga si falla. El mercado y el análisis de registros de combate se cargan al usarlos. Los avisos de órdenes siguen activos con el mercado cerrado.
- La ruta muestra cuándo participó un dictor o HIC. No se confirma el despliegue de burbujas. Si faltan precios o datos del equipamiento se suspende la valoración de gankeo. Si falla EVE-Scout, se muestra la última actualización. Las conexiones caducadas se excluyen de las rutas. Los avisos de puertas tienen en cuenta cada visita a un sistema y excluyen los cruces por agujeros de gusano. Se corrigieron las falsas alarmas por bajas antiguas o atacantes de bajas distintas.
- El mapa indica qué capas de ESI no se actualizaron. Si la recepción del registro de bajas se bloquea, se reintenta tras una pausa. Al cerrar la pestaña que recibe las bajas, otra pestaña activa puede continuar con los combates recientes y el tiempo de espera para reintentar. Los avisos de proximidad funcionan sin la capa de bajas. El mapa muestra el sistema de referencia, la hora de la última consulta de ubicación o el motivo de la pausa. Las rutas indican retrasos en el registro de bajas. Tras una reconexión ya no se repiten avisos de seguimiento por la misma baja.
- Los pilotos nuevos no solicitan permisos adicionales de otros pilotos. Puedes cerrar todas las sesiones locales y borrar el webhook de Discord. En Ajustes puedes activar el cierre de sesión tras 30, 60 o 90 días de inactividad. Está desactivado por defecto.
- Inicia sesión solo con tu identidad o elige ubicación y conexión, nave, habilidades, fatiga y destinos. Las bajas y órdenes se autorizan por separado. Se corrigió el bucle de reintentos al consultar órdenes. Las órdenes y el historial de precios se actualizan en la siguiente consulta tras caducar la caché del proveedor.
- Cadena: una firma de agujero de gusano se marca «Cerrada» 48 horas después de verla por primera vez, y las de una conexión cuando esta se cierra; siguen en la lista. Las firmas de más de 24 horas aparecen atenuadas y se pueden borrar de una vez. La cadena retira a los pilotos de la lista de ubicaciones compartidas al desactivar el seguimiento automático o si falla la consulta de posición.
- Gestiona la privacidad y el contador en Ajustes. Confirma cada vez que entres en una sala si quieres compartir la cadena y las posiciones de tus pilotos. Las nuevas sesiones web se guardan en la pestaña. Cierra todas las sesiones anteriores para cambiar. Al desactivar el contador se deja de enviar el ID de inmediato.
- La actualización a 5.0.0 requiere descargar la aplicación completa. Los accesos y webhooks de Discord se protegen con el sistema operativo o se mantienen solo en memoria.
- Menos avisos duplicados entre pestañas. El mapa indica que usa datos guardados sin conexión y los actualiza al reconectarse.
- Los ajustes de mapa no válidos se restablecen por separado. Se muestra un aviso si no se guardan los ajustes de pantalla.
- Las rutas copiadas incluyen avisos del registro y horas de avistamiento de dictors y HIC. Sin precio de la carga no se evalúa el riesgo. Hay tres guías de inicio.
- Tras retirar CCP algunas rutas de ESI, vuelven la masa de las naves en la cadena, las regiones de agujero de gusano en «Mis activos» y los lugares en la repetición 3D. Las cadenas exportadas no incluyen nombres de pilotos. Si la repetición 3D va lenta, pasa a las imágenes clásicas.
<!-- release:end -->

Mapa y planificador de rutas gratuito para EVE Online, en el navegador o como app de escritorio. Al trazar una ruta ves los gatecamps y gangs en roaming que hay en ella. Los saltos de capitales paran donde puedes atracar, Thera y Turnur ofrecen el camino corto cuando lo hay, y antes de transportar comparas los cinco hubs comerciales lado a lado.

## Empezar

| Web | App de escritorio |
|---|---|
| **[Abrir el mapa](https://catseye-eve.github.io/CatsEye/)** | **[Descargar la última versión](../../releases/latest)** |
| Nada que instalar. Las cifras de killmails se recalculan cada 3 horas. | Windows 10/11, macOS 13+ y Linux x64. Lee 90 días de killmails en tu PC y abre sin conexión. |

En la primera visita verás la presentación. Abre el mapa desde allí. Tras la primera sincronización, la aplicación reutiliza los totales diarios de bajas y vuelve a descargar los días que faltan.

El mapa, las rutas, los precios públicos y las calculadoras se pueden usar sin iniciar sesión. Los activos personales, las transacciones de la cartera y los contratos requieren EVE SSO y los permisos correspondientes.

![Cat's Eye en uso](assets/demo-es.webp)

## Qué puedes hacer

- **[Planear una ruta](https://catseye-eve.github.io/CatsEye/guide-es.html#route)**: ruta más corta y más segura lado a lado, hasta 20 paradas en el mejor orden, lista de sistemas a evitar y atajos por Thera y Turnur con las firmas a las que hacer warp. «Lowsec de insurgencia (burbujas)» mantiene las rutas fuera del lowsec donde funcionan burbujas y bombas. Una ventana pequeña deja junto al juego los saltos restantes y el peligro por delante.
- **[Gatecamps y ganks](https://catseye-eve.github.io/CatsEye/guide-es.html#camps)**: el feed en vivo de zKillboard marca los portales acampados en low y null y los ganks en highsec, en el mapa y en tu ruta.
- **[Muertes y combates en vivo](https://catseye-eve.github.io/CatsEye/guide-es.html#live)**: cada kill de jugador de la última hora en el mapa, combates con ambos bandos y gangs en roaming con su recorrido.
- **[Saltos de capitales](https://catseye-eve.github.io/CatsEye/guide-es.html#jump)**: alcance para cada clase y nivel de habilidad, y rutas de salto que paran donde puedes atracar. Cada salto indica cuánto esperar antes y la fatiga al llegar.
- **[Mercado y transporte](https://catseye-eve.github.io/CatsEye/guide-es.html#market)**: los cinco hubs lado a lado, libro de órdenes, margen tras comisiones y beneficio por salto.
- **[Buscar agentes](https://catseye-eve.github.io/CatsEye/guide-es.html#agents)**: por nivel, facción y división, los más cercanos primero.
- **[Cadena de agujeros de gusano](https://catseye-eve.github.io/CatsEye/guide-es.html#chain)**: (alfa) registrada a partir de tus saltos, con firmas, statics, masa y tiempo restante. También puedes importar a la cadena una copia del mapa de Nexum (JSON).
- **[Consultar sitios de agujero de gusano](https://catseye-eve.github.io/CatsEye/guide-es.html#whref)**: efectos de sistema, estáticos, tipos de agujero, distancia de salto por masa y cada sitio de durmientes de C1 a C6 con sus oleadas, disparadores y botín azul.
- **[Inteligencia](https://catseye-eve.github.io/CatsEye/guide-es.html#intel)**: pega un d-scan o una lista de local en un solo cuadro y los distingue solo; analiza un combate desde tus logs o killmails y míralo en 3D.
- **[Dibujo y salas compartidas](https://catseye-eve.github.io/CatsEye/guide-es.html#draw)**: dibuja en el mapa y compártelo con tu flota en una sala cifrada.
- **[Mis activos](https://catseye-eve.github.io/CatsEye/guide-es.html#assets)**: con sesión iniciada, patrimonio, activos, órdenes y transacciones en un solo lugar. Operaciones, comisiones y patrimonio se quedan en tu dispositivo hasta 3 años.
- **[Utilidades](https://catseye-eve.github.io/CatsEye/guide-es.html#start)**: [tasación de objetos](https://catseye-eve.github.io/CatsEye/guide-es.html#ap), calculadora de riesgo de gankeo, [informe de transporte](https://catseye-eve.github.io/CatsEye/guide-es.html#trip), referencia de agujeros de gusano, beneficio de PI y preguntas frecuentes en una pestaña. La comprobación de gankeo valora un ajuste de «Incentivo mínimo» a «Presa jugosa».
- **[A tu manera](https://catseye-eve.github.io/CatsEye/guide-es.html#save)**: perfiles de mapa listos para transporte, PvP, capitales, agujeros de gusano, industria y comercio, un límite de 30 o 15 FPS si usas varios clientes, y para cada tipo de aviso, el dispositivo o [Discord](https://catseye-eve.github.io/CatsEye/guide-es.html#discord).

<p><img src="assets/guide/route-en.webp" width="260" alt="Ruta de Jita a Amamake rodeando el lowsec de insurgencia"> <img src="assets/guide/kills-en.webp" width="260" alt="Cuándo hay muertes en un sistema"> <img src="assets/guide/market-en.webp" width="260" alt="Los cinco hubs comerciales lado a lado"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="Sitios de durmientes en la referencia de agujeros de gusano"> <img src="assets/guide/gank-en.webp" width="400" alt="La calculadora de riesgo de gankeo valora un transporte como presa jugosa"></p>

<p><img src="assets/guide/ap-en.webp" width="400" alt="Tasación de objetos en cinco centros comerciales"> <img src="assets/guide/trip-en.webp" width="400" alt="Informe de transporte que compara tres rutas"></p>

Cada parte se explica paso a paso, con ejemplos, en la [guía](https://catseye-eve.github.io/CatsEye/guide-es.html). El botón **?** arriba del mapa también la abre.

Idiomas: español, inglés, coreano, ruso, japonés, alemán y francés. El mapa se abre en el idioma del navegador y el menú del globo, arriba, lo cambia.

## Instalar la app de escritorio

### Windows 10/11

Descarga `CatsEye-<versión>.exe` de la [última versión](../../releases/latest) y ejecútalo, no hace falta instalar nada. La app aún no tiene firma de código, así que SmartScreen probablemente avisará la primera vez: Más información y después Ejecutar de todas formas. Si tu antivirus no se fía del exe, toma `CatsEye-<versión>-win.zip`, descomprímelo y ejecuta `CatsEye.exe`.

### macOS 13+

Abre `CatsEye-<versión>-mac.dmg` y arrastra CatsEye a Aplicaciones. Funciona en Apple Silicon e Intel. La app no está notarizada por Apple, así que el primer arranque se bloquea: Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente.

### Linux x64

Ubuntu y Debian: `sudo apt install ./CatsEye-<versión>-linux-amd64.deb` y luego `catseye`. En Ubuntu 24.04 y posteriores usa el .deb: instala el perfil de AppArmor que necesita el sandbox. Otras distribuciones: `CatsEye-<versión>-linux-x86_64.AppImage`, `chmod +x` y ejecutar.

El primer arranque descarga unos 220 MB de killmails y tarda unos minutos; después solo bajan los días nuevos. Cuando sale una versión nueva, la app la descarga sola y muestra arriba a la izquierda el botón Aplicar actualización. Desde 4.6.0, las versiones que cambian solo el mapa, sus datos o sus pantallas llegan en unos pocos MB, sin volver a descargar el archivo de la app. Solo las pocas versiones que cambian la propia app se descargan completas con el botón Actualizar. La 5.0.0 es una de ellas.

<details>
<summary>Comprobar los archivos y dónde se guardan los datos</summary>

- Cada versión lista el SHA256 de sus archivos. Windows: `Get-FileHash CatsEye-<versión>.exe` en PowerShell; macOS y Linux: `SHA256SUMS-mac.txt` y `SHA256SUMS-linux.txt`.
- Desde la 2.7.0, GitHub Actions compila los archivos de cada versión a partir del código de este repositorio y les añade una procedencia de compilación firmada: `gh attestation verify CatsEye-<versión>.exe --repo CatsEye-EVE/CatsEye`.
- El exe puede pasar antes por virustotal.com.
- En macOS, en lugar de los Ajustes también sirve `xattr -dr com.apple.quarantine /Applications/CatsEye.app` en Terminal.
- Los datos (unos 50 MB) están en `%APPDATA%\CatsEye` (Windows), `~/Library/Application Support/CatsEye` (macOS) o `~/.config/CatsEye` (Linux).

</details>

## Iniciar sesión es opcional

El mapa, las rutas, los precios públicos y las calculadoras se pueden usar sin iniciar sesión. Los activos personales, las transacciones de la cartera y los contratos requieren EVE SSO y los permisos correspondientes. Sin marcar casillas solo se verifica tu identidad. Puedes añadir permisos en el menú del personaje. Autoriza los informes de bajas y las órdenes en sus respectivas herramientas.

Una sesión nueva en la web dura hasta que cierras la pestaña. La app de escritorio conserva las sesiones, cifradas por el sistema operativo. Una sesión web anterior a la 5.0.0 sigue hasta que elijas «Cerrar todas las sesiones en este dispositivo». Los tokens habituales solo se envían a EVE y ESI. Al entrar en una sala cerrada, un miembro verifica tu identidad con un token publicData separado y cifrado. Nunca se piden permisos de correo, contactos ni corporación. Más en la [guía](https://catseye-eve.github.io/CatsEye/guide-es.html#login).

## Privacidad

Los registros de personajes se guardan en el dispositivo. Por defecto el contador envía un ID temporal, idioma, versión y tipo de cliente a un servidor MQTT público. Pulsa el contador para desactivarlo.

<details>
<summary>Todo lo que se envía y adónde</summary>

| Va a | Qué | Cuándo |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, este repositorio | Peticiones de datos públicos del juego | Al abrir y al actualizar |
| ESI (Fenris) | Nombres de personajes pegados en Intel de local | Al pegar una lista de local (con la consulta automática desactivada, solo al pulsar Consultar local) |
| zKillboard | ID de personaje de Intel de local, hasta 60 | Solo al pulsar la comprobación de lancers y cargueros de salto |
| Fenris eveonline.com | Petición del estado de las insurgencias piratas | Solo la app de escritorio, al abrir y al actualizar. La web usa la copia tomada al generar el sitio |
| Relay MQTT público | Un número aleatorio cada 30 segundos para el contador de conectados, y cada 3 minutos el mismo número con el idioma de la página, la versión de Cat's Eye y si es web o app | Mientras la página está abierta; un clic en el contador lo desactiva |
| Relay MQTT público | Tus dibujos, cifrados | Solo mientras estás en una sala compartida |
| Relay MQTT público | Tu cadena, cifrada: sistemas, enlaces, firmas y los nombres que pusiste · nombres, ID, posiciones y naves de pilotos conectados | Solo con Compartir en sala activo en una sala compartida |
| Servidor de imágenes de CCP (images.evetech.net) | Peticiones de imágenes de naves y logotipos de alianzas y corporaciones | Cuando Intel de D-scan o Intel de local muestran resultados |
| Datos estáticos de CCP (sde.evetech.net) | ID de un tipo de nave, un sistema o un cuerpo celeste | Cuando la cadena cuenta la masa de una nave que saltó, Mis activos incluye un agujero de gusano o se abre una repetición 3D |
| GitHub (raw.githubusercontent.com), o este sitio si falla | Una petición de la lista de banners y avisos y de sus imágenes | Al abrir y cada 15 minutos |
| Este sitio (GitHub Pages) | Una petición del archivo de notas del parche | La primera vez que abres Notas del parche |
| Este sitio (GitHub Pages) | Una petición del archivo del mapa de calor del mercado | Al abrir la pestaña Mercado |
| Este sitio (GitHub Pages) | Una petición del archivo de sitios de durmientes | Al abrir Sitios de durmientes en la referencia de agujeros de gusano |
| ESI (Fenris) | Nombres escritos en Seguimiento, para buscar su ID | Solo al pulsar Seguir |
| Tu webhook de Discord | Texto del aviso: título, sistema y un enlace | Solo después de pegar tu propia URL de webhook, mientras la página o la app están abiertas |
| Web3Forms (api.web3forms.com), por correo a evecatseye@gmail.com | Tu informe y su tipo, nombre e ID del personaje, versión de Cat's Eye, idioma de la página, web o app, navegador | Solo al pulsar Enviar en Informar de un error |
| A ningún sitio | Registros de juego abiertos en Análisis de combate, D-scans pegados, los totales diarios y la última lista de Mis activos (la lista se borra al cerrar sesión), el registro de operaciones y comisiones y las copias de seguridad de Mis registros, archivos de Nexum abiertos en la ruta | Se leen y se guardan solo en tu dispositivo |
| Fenris (login.eveonline.com, esi.evetech.net) | Inicio de sesión y los datos del personaje que permitiste: ver [Inicio de sesión](https://catseye-eve.github.io/CatsEye/guide-es.html#login) | Solo después de iniciar sesión |

</details>

Los ajustes, marcadores, rutas guardadas, dibujos y la cadena se quedan en tu dispositivo. La versión web también guarda
sus archivos y los últimos datos en el navegador, así que una nueva visita solo descarga lo que cambió y la
página abre sin conexión.

## Para streamers y youtubers

¿Usas Cat's Eye en directo o en un vídeo? Los logos, un panel de Twitch, overlays para OBS, una insignia para miniaturas y una pantalla final son de uso libre. No hace falta pedir permiso.

[Descargar el kit (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Archivos y condiciones de uso](assets/brand/streamer-kit/README.md) · [Página «Acerca de»](https://catseye-eve.github.io/CatsEye/about.html?lang=es)

## Banners, errores e ideas

**Banners.** Bajo el mapa y el mercado aparece un banner de 1200×200. Corporaciones y alianzas, webs de EVE, canales de YouTube y directos son bienvenidos. Envía la imagen (PNG, JPG, WebP o GIF) y su enlace o canal del juego a evecatseye@gmail.com.

**Errores e ideas.** Con el informe de errores bajo el aviso, abajo a la izquierda del mapa (hace falta iniciar sesión con EVE), o por correo a evecatseye@gmail.com. Los cambios de cada versión están en [Releases](../../releases) y en las notas de parche de la app.

## Fuentes de datos

| Fuente | Uso |
|---|---|
| ESI (Fenris) | Soberanía, guerra de facciones, última hora, órdenes e historial del mercado, portales, afiliación de personajes, nombres y tickers de corporaciones y alianzas |
| Fenris eveonline.com | Insurgencias piratas (fases de corrupción y represión, umbrales de victoria) |
| Datos estáticos de Fenris | Mapa, nombres, estaciones NPC, agentes |
| Servidor de imágenes de Fenris | Iconos de objetos |
| EVE Ref | Archivos diarios de killmails |
| zKillboard | Gatecamps, ganks, combates de milicia, horas de muertes, dónde matan más los grupos del local, historial de lancers y cargueros de salto de los pilotos del local |
| EVE-Scout | Conexiones de Turnur y Thera y sus señales, con permiso |
| Fuzzwork | Resúmenes de precios de los hubs |
| Manual de entrada a Pochven de Electus Matari | Candidatos a salida C729 |
| Wiki de EVE University | Rasgos de Pochven |
| anoik.is | Estáticos de agujeros de gusano |
| Wormhole Site Guide (hoja de Google de Rykki Atruin, Karr y Grubu Niminenson) | Sitios de durmientes: oleadas, disparadores, botín azul, valor del gas y el mineral |
| verite.space (StarFleetCommander) | Mapa de coaliciones al que se ajustan cada día las alianzas principales |

Gracias a todos.

## Licencia

Todos los derechos reservados. Puedes descargar Cat's Eye, ejecutarlo y leer el código aquí. Modificarlo,
copiarlo en otros proyectos o publicarlo en otro sitio requiere permiso de Enso Mighty. Ver
[LICENSE](LICENSE).

## Créditos

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

Hecho por **Enso Mighty**. Si te ahorra unos cuantos saltos, se agradecen ISK y correos dentro del juego con
fallos o ideas. Contacto: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
