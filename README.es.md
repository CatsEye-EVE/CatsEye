# Cat's Eye: mapa y navegación para EVE Online

**Un mapa. Todas las rutas. Todo New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · Español · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · Análisis y clasificación de PL corregidos, actualizaciones más seguras](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- Corregido (urgente): la sesión de EVE podía cerrarse después de unir un dispositivo a la sincronización o de revisar los informes de los jugadores en la ventana de administración.
- Corregido: la clasificación de PL contaba menos operaciones de las reales en muchos objetos. Los cálculos de Omega en «Lo que valió cada oferta» usan el precio de PLEX de hoy.
- Corregido: el análisis de corporaciones y alianzas se guía por los aliados de cada combate y cuenta todas las naves a las que cambió un piloto. La proporción de ganks en highsec del análisis de pilotos solo cuenta bajas en highsec. El análisis de amenazas del local también mira las pérdidas contra NPC y reconoce a los corredores del Abismo.
- Las marcas de streamer y youtuber del análisis abren ahora el canal del piloto. Los compañeros habituales de un gang se confunden menos con alts, y un principal creado más tarde se encuentra más a menudo.
- Corregido: el análisis del registro de combate ya no cuenta dos veces un registro renombrado, y de uno que ha crecido añade solo lo nuevo. Un salto por una puerta termina el combate. Las naves con las que los pilotos volvieron aparecen en el informe del combate y en la repetición 3D.
- Corregido: las calculadoras leen bien los importes de ISK con decimales, como 1,000,000.00. La carga de un contrato de transporte ya no se reparte en varios viajes. El beneficio de PI conoce los 18 sistemas donde no es posible, como Jita.
- Corregido: en el mapa, los Black Ops también pueden empezar un salto en highsec. La página de saltos de capitales abre el mapa directamente en la tarjeta de salto. La comprobación de ruta distingue los sistemas con el mismo nombre coreano o japonés.
- Corregido: si falta espacio al unir un dispositivo a la sincronización, sus ajustes quedan como estaban. Al restaurar una copia se avisa si algo no se pudo guardar. Una firma de la cadena borrada en otra pestaña ya no vuelve.
- Los grados de rendimiento de la tasación y el reprocesado incluyen ahora -50 % (la mitad) y +100 % (el doble).
- Guía: unas 270 correcciones en siete idiomas, desde explicaciones y nombres de botones equivocados hasta frases torpes.
- Aplicación de escritorio: un disco lleno o una versión nueva que no se abre ya no te dejan sin la aplicación instalada. La propia aplicación ha cambiado, así que esta vez se descarga el archivo completo.
<!-- release:end -->

Mapa y planificador de rutas gratuito para EVE Online, en el navegador o como app de escritorio. Al trazar una ruta ves los gatecamps y gangs en roaming que hay en ella. Los saltos de capitales paran donde puedes atracar, Thera y Turnur ofrecen el camino corto cuando lo hay, y antes de transportar comparas los cinco hubs comerciales lado a lado.

## Empezar

| Web | App de escritorio |
|---|---|
| **[Abrir el mapa](https://catseye-eve.github.io/CatsEye/)** | **[Descargar la última versión](../../releases/latest)** |
| Nada que instalar. Las cifras de killmails se recalculan más o menos cada hora. | Windows 10/11, macOS 13+ y Linux x64. Lee 90 días de killmails en tu PC y abre sin conexión. |

En la primera visita verás la presentación. Abre el mapa desde allí. Tras la primera sincronización, la aplicación reutiliza los totales diarios de bajas y vuelve a descargar los días que faltan.

El mapa, las rutas, los precios públicos y las calculadoras se pueden usar sin iniciar sesión. Los activos personales, las transacciones de la cartera y los contratos requieren EVE SSO y los permisos correspondientes.

![Cat's Eye en uso](assets/demo-es.webp)

## Qué puedes hacer

### Mapa y rutas

- **[Planear una ruta](https://catseye-eve.github.io/CatsEye/guide-es.html#route)**: ruta más corta y más segura lado a lado, hasta 20 paradas en el mejor orden, lista de sistemas a evitar y atajos por Thera y Turnur con las firmas a las que hacer warp. «Lowsec de insurgencia (burbujas)» mantiene las rutas fuera del lowsec donde funcionan burbujas y bombas. Una ventana pequeña deja junto al juego los saltos restantes y el peligro por delante.
- **[Saltos de capitales](https://catseye-eve.github.io/CatsEye/guide-es.html#jump)**: pon inicio y destino en el panel de salto; alcance para cada clase y nivel de habilidad, y rutas de salto que paran donde puedes atracar. Cada salto indica cuánto esperar antes y la fatiga al llegar.
- **[Buscar agentes](https://catseye-eve.github.io/CatsEye/guide-es.html#agents)**: por nivel, facción y división, los más cercanos primero.
- **[Dibujo y salas compartidas](https://catseye-eve.github.io/CatsEye/guide-es.html#draw)**: dibuja en el mapa y compártelo con tu flota en una sala cifrada.

### Intel y combates

- **[Gatecamps y ganks](https://catseye-eve.github.io/CatsEye/guide-es.html#camps)**: el feed en vivo de zKillboard marca los portales acampados en low y null y los ganks en highsec, en el mapa y en tu ruta.
- **[Muertes y combates en vivo](https://catseye-eve.github.io/CatsEye/guide-es.html#live)**: cada kill de jugador de la última hora en el mapa, combates con ambos bandos y gangs en roaming con su recorrido.
- **[Actividad por sector](https://catseye-eve.github.io/CatsEye/guide-es.html#act)**: un panel compara los kills de los últimos 7 días en highsec, lowsec, nullsec, agujeros de gusano y Pochven con la media del último año, además del espacio de los cuatro imperios y el volumen de los cuatro hubs, con gráfico y las regiones que destacan. Quienes donan ISK ven además los grupos más activos y los sistemas con más combates de cada región.
- **[D-scan e intel de local](https://catseye-eve.github.io/CatsEye/guide-es.html#intel)**: pega un d-scan o una lista de local en un solo cuadro y los distingue solo. Con la sesión de EVE, el análisis de amenazas del local que hay debajo muestra quién es peligroso y quién vuela junto, tres listas al día. [Análisis del registro de combate](https://catseye-eve.github.io/CatsEye/guide-es.html#pvp) repasa un combate desde tus logs o killmails: daño, DPS, aciertos y rivales.
- **[Análisis de piloto y corp](https://catseye-eve.github.io/CatsEye/guide-es.html#opi)**: inicia sesión con EVE y escribe un piloto: peligro, horas de actividad, naves habituales, fits perdidos, posibles alts y el próximo combate. De una corporación o alianza muestra cuándo, dónde y en qué combate, con sus doctrinas principales; quienes donan ISK ven más doctrinas, los posibles FC, los cambios de los últimos 30 días y el balance contra su propia corporación. Al día, tres pilotos y una corporación o alianza, con killmails públicos.

### Mercado y activos

- **[Mercado y transporte](https://catseye-eve.github.io/CatsEye/guide-es.html#market)**: los cinco hubs lado a lado, libro de órdenes, margen tras comisiones y beneficio por salto. La [tasación de objetos](https://catseye-eve.github.io/CatsEye/guide-es.html#ap) dice cuánto vale en cada hub una lista pegada.
- **[Mis activos](https://catseye-eve.github.io/CatsEye/guide-es.html#assets)**: con sesión iniciada, patrimonio, activos, órdenes y transacciones en un solo lugar. Operaciones, comisiones y patrimonio se quedan en tu dispositivo hasta 3 años.

### Industria y transporte

- **[Beneficio de PI](https://catseye-eve.github.io/CatsEye/#utab-pi)**: lo que rinde cada producto al día, hasta sus materiales. Añade sistemas y solo verás lo que dan sus planetas.
- **[Reprocesado](https://catseye-eve.github.io/CatsEye/#utab-re) y [mineral comprimido](https://catseye-eve.github.io/CatsEye/#utab-ore)**: vender o reprocesar, objeto por objeto, y el mineral comprimido más barato para lo que necesitas. Los precios de materiales están en la misma pestaña.
- **[Calculadora de PL](https://catseye-eve.github.io/CatsEye/#utab-lp)**: qué oferta de la tienda de PL de una corporación deja más ISK por PL a precios de hoy, ya descontados los ISK, los objetos y los materiales de los planos. Con tu inicio de sesión también puede leer los PL que tienes.
- **[Calculadora de transporte](https://catseye-eve.github.io/CatsEye/guide-es.html#trip)**: tres rutas para tu ajuste y tu carga, con el peligro, el número de viajes y el beneficio por salto. La [calculadora de riesgo de gankeo](https://catseye-eve.github.io/CatsEye/#utab-gank) valora tu nave de «Incentivo mínimo» a «Presa jugosa».

### Agujeros de gusano

- **[Cadena de agujeros de gusano](https://catseye-eve.github.io/CatsEye/guide-es.html#chain)**: (alfa) registrada a partir de tus saltos, con firmas, statics, masa y tiempo restante. También puedes importar a la cadena una copia del mapa de Nexum (JSON).
- **[Consultar sitios de agujero de gusano](https://catseye-eve.github.io/CatsEye/guide-es.html#whref)**: efectos de sistema, estáticos, tipos de agujero, distancia de salto por masa y cada sitio de durmientes de C1 a C6 con sus oleadas, disparadores y botín azul.

### Herramientas y ajustes

- **[Herramientas](https://catseye-eve.github.io/CatsEye/guide-es.html#start)**: la pestaña Herramientas reúne intel, rutas de salto y por portales, la guía, preguntas frecuentes, privacidad y licencia.
- **[A tu manera](https://catseye-eve.github.io/CatsEye/guide-es.html#save)**: perfiles de mapa listos para transporte, PvP, capitales, agujeros de gusano, industria y comercio, un límite de 30 o 15 FPS si usas varios clientes, y para cada tipo de aviso, el dispositivo o [Discord](https://catseye-eve.github.io/CatsEye/guide-es.html#discord).

<p><img src="assets/guide/route-es.webp" width="260" alt="Ruta de Jita a Amamake rodeando el lowsec de insurgencia"> <img src="assets/guide/kills-es.webp" width="260" alt="Cuándo hay muertes en un sistema"> <img src="assets/guide/market-es.webp" width="260" alt="Los cinco hubs comerciales lado a lado"></p>

<p><img src="assets/guide/opi-es.webp" width="260" alt="Análisis de un piloto ficticio"> <img src="assets/guide/jump-es.webp" width="260" alt="Ruta de salto con inicio y destino en el panel de salto"> <img src="assets/guide/home-es.webp" width="260" alt="Herramientas ordenadas según lo que quieres hacer"></p>

<p><img src="assets/guide/whsites-es.webp" width="400" alt="Sitios de durmientes en la referencia de agujeros de gusano"> <img src="assets/guide/gank-es.webp" width="400" alt="La calculadora de riesgo de gankeo valora un transporte como presa jugosa"></p>

<p><img src="assets/guide/ap-es.webp" width="400" alt="Tasación de objetos en cinco centros comerciales"> <img src="assets/guide/trip-es.webp" width="400" alt="Calculadora de transporte que compara tres rutas"></p>

<p><img src="assets/guide/pi-es.webp" width="400" alt="Lo que rinde cada producto de PI al día"> <img src="assets/guide/re-es.webp" width="400" alt="Vender o reprocesar, comparado objeto por objeto"></p>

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

Los registros de personajes se guardan en el dispositivo. Por defecto el contador envía un ID temporal, idioma, versión y tipo de cliente a un servidor MQTT público y, una vez al día, la aplicación avisa sin ningún ID al almacén de Cat's Eye de que se ha usado. Pulsa el contador para desactivarlo.

<details>
<summary>Todo lo que se envía y adónde</summary>

| Va a | Qué | Cuándo |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, este repositorio | Peticiones de datos públicos del juego | Al abrir y al actualizar |
| ESI (Fenris) | Nombres de personajes pegados en D-scan e intel de local | Al pegar una lista de local (con la consulta automática desactivada, solo al pulsar Consultar local) |
| zKillboard | ID de hasta 8 grupos y 20 pilotos de una lista de local pegada | Al consultar una lista de local, para mostrar a qué se dedican y qué naves vuelan; más pilotos solo al pulsar el botón o la comprobación de lancers y cargueros de salto (hasta 60) |
| ESI (Fenris), zKillboard | El nombre escrito en Análisis de piloto y corp · los ID del piloto y de quienes vuelan con él o figuran en una biografía, los ID de los pilotos de una lista de local | Al usar Análisis de piloto y corp o el Análisis de amenazas del local (requiere iniciar sesión). Si has pegado una lista de local y un d-scan, hasta 15 pilotos para relacionarlos con las naves |
| Almacén de informes de Cat's Eye (Cloudflare) | El piloto y lo que informas sobre él, el ID de tu personaje, la fecha y lo que mostraron los registros públicos · un inicio de sesión de EVE que solo confirma tu nombre | Solo al pulsar Enviar en Informar, bajo el análisis de un piloto |
| Almacén de enlaces cortos de Cat's Eye (Cloudflare) | El resumen de la primera página de un análisis, o los tipos, cantidades y tramos de distancia de las naves y objetos de un d-scan y los nombres de una lista de local, y la hora, durante 365 días · sin inicio de sesión ni datos de quién lo creó | Solo al pulsar Copiar enlace corto o Compartir con enlace corto, o al abrir uno de esos enlaces |
| Almacén de sincronización de Cat's Eye (Cloudflare) | Tus ajustes, cifrados en tu dispositivo (el código que los abre no se envía), los ID de los personajes unidos, cuántos dispositivos, fechas · un acceso de EVE de un solo uso para sincronizar (pide el permiso de punto de ruta y nunca lo usa) | Solo si un miembro activa la sincronización. Se desactiva o se borra todo en el menú de personaje |
| Fenris eveonline.com | Petición del estado de las insurgencias piratas | Solo la app de escritorio, al abrir y al actualizar. La web usa la copia tomada al generar el sitio |
| Relay MQTT público | Un número aleatorio cada 30 segundos para el contador de conectados, y cada 3 minutos el mismo número con el idioma de la página, la versión de Cat's Eye y si es web o app | Mientras la página está abierta; un clic en el contador lo desactiva |
| Almacén del número de usuarios de Cat's Eye (Cloudflare) | Idioma de la página, versión, web o app, si es la primera vez en la semana, en el mes o en total, y el número de conectados que se ve · sin ID, solo se guardan sumas por día | Una vez al día, cuando la página ha estado en pantalla más de 20 segundos; se desactiva con el contador |
| Relay MQTT público | Tus dibujos, cifrados | Solo mientras estás en una sala compartida |
| Relay MQTT público | Tu cadena, cifrada: sistemas, enlaces, firmas y los nombres que pusiste · nombres, ID, posiciones y naves de pilotos conectados | Solo con Compartir en sala activo en una sala compartida |
| Servidor de imágenes de CCP (images.evetech.net) | Peticiones de imágenes de naves, retratos de pilotos y logotipos de alianzas y corporaciones | Cuando D-scan e intel de local muestra resultados |
| Datos estáticos de CCP (sde.evetech.net) | ID de un tipo de nave, un sistema o un cuerpo celeste | Cuando la cadena cuenta la masa de una nave que saltó, Mis activos incluye un agujero de gusano o se abre una repetición 3D |
| GitHub (raw.githubusercontent.com), o este sitio si falla | Una petición de la lista de banners y avisos y de sus imágenes | Al abrir y cada 15 minutos |
| Este sitio (GitHub Pages) | Una petición del archivo de notas del parche | La primera vez que abres Notas del parche |
| Este sitio (GitHub Pages) | Una petición del archivo del mapa de calor del mercado | Al abrir la pestaña Mercado |
| Este sitio (GitHub Pages) | Una petición del archivo de sitios de durmientes | Al abrir Sitios de durmientes en la referencia de agujeros de gusano |
| ESI (Fenris) | Nombres escritos en Seguimiento, para buscar su ID | Solo al pulsar Seguir |
| Tu webhook de Discord | Texto del aviso: título, sistema y un enlace | Solo después de pegar tu propia URL de webhook, mientras la página o la app están abiertas |
| Web3Forms (api.web3forms.com), por correo a evecatseye@gmail.com | Tu informe y su tipo, nombre e ID del personaje, versión de Cat's Eye, idioma de la página, web o app, navegador | Solo al pulsar Enviar en Informar de un error |
| A ningún sitio | Registros de juego abiertos en Análisis del registro de combate, el texto de los D-scans pegados, los totales diarios y la última lista de Mis activos (la lista se borra al cerrar sesión), el registro de operaciones y comisiones y las copias de seguridad de Mis registros, archivos de Nexum abiertos en la ruta | Se leen y se guardan solo en tu dispositivo |
| Fenris (login.eveonline.com, esi.evetech.net) | Inicio de sesión y los datos del personaje que permitiste: ver [Inicio de sesión](https://catseye-eve.github.io/CatsEye/guide-es.html#login) | Solo después de iniciar sesión |

</details>

Los ajustes, marcadores, rutas guardadas, dibujos y la cadena se quedan en tu dispositivo. La versión web también guarda
sus archivos y los últimos datos en el navegador, así que una nueva visita solo descarga lo que cambió y la
página abre sin conexión.
Si un miembro activa la sincronización entre dispositivos, los ajustes, marcadores y rutas guardadas se guardan también, cifrados, en el almacén de sincronización.

## Para streamers y youtubers

¿Usas Cat's Eye en directo o en un vídeo? Los logos, un panel de Twitch, overlays para OBS, una insignia para miniaturas y una pantalla final son de uso libre. No hace falta pedir permiso.

[Descargar el kit (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Archivos y condiciones de uso](assets/brand/streamer-kit/README.md) · [Página «Acerca de»](https://catseye-eve.github.io/CatsEye/about.html?lang=es)

## Banners, errores e ideas

**Banners.** Un banner de 1200×200 aparece en todas las páginas de la app, y en el móvil queda fijo abajo. Corporaciones y alianzas, webs de EVE, canales de YouTube y directos son bienvenidos. Envía la imagen (PNG, JPG, WebP o GIF) y su enlace o canal del juego a evecatseye@gmail.com.

**Errores e ideas.** Con el informe de errores bajo el aviso, abajo a la izquierda del mapa (hace falta iniciar sesión con EVE), o por correo a evecatseye@gmail.com. Los cambios de cada versión están en [Releases](../../releases) y en las notas de parche de la app.

## Fuentes de datos

| Fuente | Uso |
|---|---|
| ESI (Fenris) | Soberanía, guerra de facciones, última hora, órdenes e historial del mercado, portales, afiliación de personajes, nombres y tickers de corporaciones y alianzas |
| Fenris eveonline.com | Insurgencias piratas (fases de corrupción y represión, umbrales de victoria) |
| Datos estáticos de Fenris | Mapa, nombres, estaciones NPC, agentes |
| Servidor de imágenes de Fenris | Iconos de objetos |
| EVE Ref | Archivos diarios de killmails |
| zKillboard | Gatecamps, ganks, combates de milicia, horas de muertes, dónde matan más los grupos del local, a qué se dedican y qué vuelan los grupos y pilotos del local, historial de lancers y cargueros de salto de los pilotos del local, análisis de piloto y corp y análisis de amenazas del local |
| EVE-Scout | Conexiones de Turnur y Thera y sus señales, con permiso |
| Fuzzwork | Resúmenes de precios de los hubs |
| Manual de entrada a Pochven de Electus Matari | Candidatos a salida C729 |
| Wiki de EVE University | Rasgos de Pochven |
| anoik.is | Estáticos de agujeros de gusano |
| Wormhole Site Guide (hoja de Google de Rykki Atruin, Karr y Grubu Niminenson) | Sitios de durmientes: oleadas, disparadores, botín azul, valor del gas y el mineral |
| verite.space (StarFleetCommander) | Mapa de coaliciones al que se ajustan cada día las alianzas principales |
| EVE Store, Steam y noticias de EVE | Precios y fechas de las ofertas de PLEX y Omega |
| Banco Central Europeo (frankfurter.dev), Banco de Rusia | Tipos de cambio en la página de ofertas |
| CEVE-History (MRD-E) | Lista de ofertas de PLEX y Omega, para cotejar |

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
