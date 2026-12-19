# Cat's Eye: mapa y navegación para EVE Online

**Un mapa. Todas las rutas. Todo New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · Español · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

**[4.5.0 · Operaciones guardadas más allá de 30 días, copias de seguridad, resumen desde tu última visita y valoración a precios de Jita](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v4.5.0)**

- Transacciones y Mis activos guardan cada operación y comisión en tu dispositivo más allá de los 30 días de ESI, con vistas de 90 días, 1 año y por mes. El historial del patrimonio se guarda durante años.
- Mis registros guarda todo en un archivo de copia de seguridad que puedes cargar en otro dispositivo o navegador, y exporta operaciones y totales por mes en CSV.
- Mis activos empieza con lo que cambió desde tu última visita, y el patrimonio puede valorarse a la media de CCP, a compra o a venta en Jita, con el origen y la antigüedad de cada cifra.
- Las actualizaciones salen ahora una vez por semana; las correcciones urgentes siguen saliendo de inmediato.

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

- **[Planear una ruta](https://catseye-eve.github.io/CatsEye/guide-es.html#route)**: ruta más corta y más segura lado a lado, hasta 20 paradas en el mejor orden, lista de sistemas a evitar y atajos por Thera y Turnur con las firmas a las que hacer warp.
- **[Gatecamps y ganks](https://catseye-eve.github.io/CatsEye/guide-es.html#camps)**: el feed en vivo de zKillboard marca los portales acampados en low y null y los ganks en highsec, en el mapa y en tu ruta.
- **[Muertes y combates en vivo](https://catseye-eve.github.io/CatsEye/guide-es.html#live)**: cada kill de jugador de la última hora en el mapa, combates con ambos bandos y gangs en roaming con su recorrido.
- **[Saltos de capitales](https://catseye-eve.github.io/CatsEye/guide-es.html#jump)**: alcance para cada clase y nivel de habilidad, y rutas de salto que paran donde puedes atracar.
- **[Mercado y transporte](https://catseye-eve.github.io/CatsEye/guide-es.html#market)**: los cinco hubs lado a lado, libro de órdenes, margen tras comisiones y beneficio por salto.
- **[Buscar agentes](https://catseye-eve.github.io/CatsEye/guide-es.html#agents)**: por nivel, facción y división, los más cercanos primero.
- **[Cadena de agujeros de gusano](https://catseye-eve.github.io/CatsEye/guide-es.html#chain)**: (alfa) registrada a partir de tus saltos, con firmas, statics, masa y tiempo restante. También puedes importar a la cadena una copia del mapa de Nexum (JSON).
- **[Inteligencia](https://catseye-eve.github.io/CatsEye/guide-es.html#intel)**: pega un d-scan o una lista de local en un solo cuadro y los distingue solo; analiza un combate desde tus logs o killmails y míralo en 3D.
- **[Dibujo y salas compartidas](https://catseye-eve.github.io/CatsEye/guide-es.html#draw)**: dibuja en el mapa y compártelo con tu flota en una sala cifrada.
- **[Mis activos](https://catseye-eve.github.io/CatsEye/guide-es.html#assets)**: con sesión iniciada, patrimonio, activos, órdenes y transacciones en un solo lugar.
- **[Utilidades](https://catseye-eve.github.io/CatsEye/guide-es.html#start)**: calculadora de riesgo de gankeo, referencia de agujeros de gusano, beneficio de PI y preguntas frecuentes en una pestaña.

<p><img src="assets/guide/route-en.webp" width="260" alt="Ruta de Jita a Amamake por Thera"> <img src="assets/guide/kills-en.webp" width="260" alt="Cuándo hay muertes en un sistema"> <img src="assets/guide/market-en.webp" width="260" alt="Los cinco hubs comerciales lado a lado"></p>

Cada parte se explica paso a paso, con ejemplos, en la [guía](https://catseye-eve.github.io/CatsEye/guide-es.html). El botón **?** arriba del mapa también la abre.

Idiomas: español, inglés, coreano, ruso, japonés, alemán y francés. El mapa se abre en el idioma del navegador y el menú del globo, arriba, lo cambia.

## Instalar la app de escritorio

### Windows 10/11

Descarga `CatsEye-<versión>.exe` de la [última versión](../../releases/latest) y ejecútalo, no hace falta instalar nada. La app aún no tiene firma de código, así que SmartScreen probablemente avisará la primera vez: Más información y después Ejecutar de todas formas. Si tu antivirus no se fía del exe, toma `CatsEye-<versión>-win.zip`, descomprímelo y ejecuta `CatsEye.exe`.

### macOS 13+

Abre `CatsEye-<versión>-mac.dmg` y arrastra CatsEye a Aplicaciones. Funciona en Apple Silicon e Intel. La app no está notarizada por Apple, así que el primer arranque se bloquea: Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente.

### Linux x64

Ubuntu y Debian: `sudo apt install ./CatsEye-<versión>-linux-amd64.deb` y luego `catseye`. En Ubuntu 24.04 y posteriores usa el .deb: instala el perfil de AppArmor que necesita el sandbox. Otras distribuciones: `CatsEye-<versión>-linux-x86_64.AppImage`, `chmod +x` y ejecutar.

El primer arranque descarga unos 220 MB de killmails y tarda unos minutos; después solo bajan los días nuevos. Cuando sale una versión nueva, la app la descarga sola y muestra arriba a la izquierda el botón Aplicar actualización. Desde 4.6.0, las versiones que cambian solo el mapa, sus datos o sus pantallas llegan en unos pocos MB, sin volver a descargar el archivo de la app. Solo las pocas versiones que cambian la propia app se descargan completas con el botón Actualizar.

<details>
<summary>Comprobar los archivos y dónde se guardan los datos</summary>

- Cada versión lista el SHA256 de sus archivos. Windows: `Get-FileHash CatsEye-<versión>.exe` en PowerShell; macOS y Linux: `SHA256SUMS-mac.txt` y `SHA256SUMS-linux.txt`.
- Desde la 2.7.0, GitHub Actions compila los archivos de cada versión a partir del código de este repositorio y les añade una procedencia de compilación firmada: `gh attestation verify CatsEye-<versión>.exe --repo CatsEye-EVE/CatsEye`.
- El exe puede pasar antes por virustotal.com.
- En macOS, en lugar de los Ajustes también sirve `xattr -dr com.apple.quarantine /Applications/CatsEye.app` en Terminal.
- Los datos (unos 50 MB) están en `%APPDATA%\CatsEye` (Windows), `~/Library/Application Support/CatsEye` (macOS) o `~/.config/CatsEye` (Linux).

</details>

## Iniciar sesión es opcional

El mapa, las rutas, los precios públicos y las calculadoras se pueden usar sin iniciar sesión. Los activos personales, las transacciones de la cartera y los contratos requieren EVE SSO y los permisos correspondientes. La sesión también rellena lo que de otro modo escribirías tú: tu sistema como inicio de la ruta, la nave actual, las habilidades de salto y la fatiga de salto, y envía rutas al piloto automático del juego.

No hay ningún servidor propio en medio. El token se guarda solo en tu dispositivo y solo va a Fenris. Nunca se piden permisos de correo, contactos ni corporación. Más en la [guía](https://catseye-eve.github.io/CatsEye/guide-es.html#login).

## Privacidad

Cat's Eye no tiene servidor propio ni recoge datos de uso. Aparte de pedir datos públicos del juego, algo sale de tu dispositivo solo cuando usas la función que lo necesita.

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
| Relay MQTT público | Tu cadena, cifrada: sistemas, enlaces, firmas y los nombres que pusiste | Solo con Compartir en sala activo en una sala compartida |
| Servidor de imágenes de CCP (images.evetech.net) | Peticiones de imágenes de naves y logotipos de alianzas y corporaciones | Cuando Intel de D-scan o Intel de local muestran resultados |
| GitHub (raw.githubusercontent.com), o este sitio si falla | Una petición de la lista de banners y avisos y de sus imágenes | Al abrir y cada 15 minutos |
| Este sitio (GitHub Pages) | Una petición del archivo de notas del parche | La primera vez que abres Notas del parche |
| Este sitio (GitHub Pages) | Una petición del archivo del mapa de calor del mercado | Al abrir la pestaña Mercado |
| ESI (Fenris) | Nombres escritos en Seguimiento, para buscar su ID | Solo al pulsar Seguir |
| Tu webhook de Discord | Texto del aviso: título, sistema y un enlace | Solo después de pegar tu propia URL de webhook, mientras la página o la app están abiertas |
| Web3Forms (api.web3forms.com), por correo a evecatseye@gmail.com | Tu informe y su tipo, nombre e ID del personaje, versión de Cat's Eye, idioma de la página, web o app, navegador | Solo al pulsar Enviar en Informar de un error |
| A ningún sitio | Registros de juego abiertos en Análisis de combate, D-scans pegados, los totales diarios de Mis activos, el registro de operaciones y comisiones y las copias de seguridad de Mis registros, archivos de Nexum abiertos en la ruta | Se leen y se guardan solo en tu dispositivo |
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
