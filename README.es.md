# Cat's Eye

**See New Eden Differently.**

One map. Every route. Your entire New Eden.<br>
A free, comprehensive mapping and navigation platform for EVE Online. Built by a capsuleer, for capsuleers.

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · Español · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

Un mapa y navegador gratuito para EVE Online. El mapa, la planificación de rutas, el riesgo del camino, los saltos de
capitales, los atajos por agujeros de gusano y los datos del mercado están conectados en una sola ventana. Una ruta muestra
los gatecamps y gangs en roaming que hay en ella. Un camino de saltos prefiere sistemas donde se puede atracar. Thera y
Turnur ofrecen el camino corto cuando lo hay, y los cinco hubs comerciales se comparan lado a lado antes de transportar.

| Web | App de escritorio |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[Última versión](../../releases/latest)** |
| Nada que instalar. Las cifras de killmails se recalculan cada 3 horas. | Windows 10/11, macOS 12+ y Linux x64. Lee 90 días de killmails en tu PC y abre sin conexión. |

Iniciar sesión es opcional: todas las funciones van igual sin ello. Sin servidor propio, sin datos personales. Si
inicias sesión, el token se guarda solo en tu dispositivo y solo va a CCP. Detalles en
[Inicio de sesión](#inicio-de-sesión-opcional) y [Privacidad](#privacidad).

![Demo](assets/demo-es.gif)

## En la práctica

Tres viajes del miércoles 2 de diciembre de 2026, hacia las 08:55 hora EVE. Las cifras son las que mostraba el mapa
en ese momento. Los enlaces abren la misma vista con datos actuales.

### De Jita a Amamake

La ruta más corta fue de 12 saltos, dos de ellos por Thera: entrada por la señal SAI-210 en Faurent, warp a JAO-735
dentro de Thera y salida por QOF-456 en Eystur. La ruta más segura, por highsec, fue de 27 saltos.
[Abrir esta ruta](https://catseye-eve.github.io/CatsEye/#route=30000142-30002537).

Amamake no tenía campeo. Aun así, la ficha del sistema marcaba unas 12 muertes a esa hora en un día normal, la
mayoría entre las 19 y las 22 hora EVE, y el sábado es el peor día. Un sitio así merece cuidado aunque no haya marca
roja.

<p><img src="assets/guide/route-en.webp" width="300" alt="Ruta de Jita a Amamake por Thera"> <img src="assets/guide/kills-en.webp" width="300" alt="Cuándo hay muertes en Amamake"></p>

### Un portanaves de Jita a VFK-IV

Un portanaves no puede saltar desde highsec, así que primero son 6 portales hasta Aunenen. Desde allí, menos saltos son 2
saltos y 13,3 a. l. con 1 parada sin estación. Por estaciones son 3 saltos y 13,5 a. l., con atraque en cada parada.
[Abrir este plan](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=cap&j=5) para un portanaves con nivel V.

Un carguero de salto salta directamente desde Jita: 3 saltos y 22,9 a. l. por Aunenen e Iitanmadan.
[Abrir el plan del carguero de salto](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=jf&j=5).

### Mobile Depot de Jita a Amarr

Comprados en Jita a 1.494.000 y puestos a la venta en Amarr (141 al día), dejaron 113,91 M ISK tras comisiones. Un
carguero de salto lo hace en 6 saltos, 18,99 M por salto. Un transporte del espacio profundo por portales de highsec
necesita 34 saltos, unos 3,35 M por salto. La [guía](https://catseye-eve.github.io/CatsEye/guide-es.html#haul) explica cómo cuenta la tabla.

<img src="assets/guide/haul-en.webp" width="640" alt="Beneficio por salto de Mobile Depot de Jita a los otros centros">

## De un vistazo

| Apartado | Qué ofrece |
|---|---|
| [Mapa](#mapa) | Colores por seguridad, soberanía, coaliciones, guerra de facciones, pilotos en killmails, la última hora o balizas CRAB |
| [Rutas](#rutas) | Ruta más corta y más segura, paradas en el mejor orden, evitar sistemas, constelaciones, regiones o toda una seguridad, atajos por Turnur y Thera, Thera como inicio o destino |
| [Gatecamps](#gatecamps) | El feed de muertes en vivo de zKillboard: gatecamps en low y null, ganks en highsec, en rojo donde está pasando ahora, avisos para tus marcadores |
| [Muertes en vivo](#muertes-y-combates-en-vivo) | Todas las muertes de jugadores de la última hora en el mapa, combates en curso con ambos bandos, gangs en roaming a lo largo de su camino y un aviso si hay uno cerca de tu ruta |
| [Seguimiento](#seguimiento-y-avisos-en-discord) | Personajes, corporaciones y alianzas que sigues: dónde aparecen en killmails, avisos en el navegador, la app o tu canal de Discord |
| [Intel de local](#intel-de-local) | Pega el local: pilotos por alianza y corporación, dónde matan más esos grupos y quién vuela lancers o mata cargueros de salto |
| [Análisis de combate](#análisis-de-combate) | Tus propios registros de juego, leídos en tu dispositivo: daño en ambos sentidos, DPS, quién retuvo a quién, armas, calidad de impacto, reparaciones |
| [Saltos de capitales](#saltos-de-capitales) | Años luz, alcance por clase y habilidad, una ruta de salto por estaciones |
| [Ficha del sistema](#ficha-del-sistema) | Planetas, estaciones NPC, servicios, agentes de misión, horas de muertes, índices de soberanía, enlaces a Dotlan, zKillboard y EveWho |
| [Buscador de agentes](#buscador-de-agentes) | Agentes por nivel, facción y división, los más cercanos primero, y dónde gastar PL |
| [Guerra de facciones](#guerra-de-facciones) | Ocupantes, combates en curso, cambios en puntos de victoria, balance de los frentes y corporaciones de milicia, insurgencias piratas |
| [Mercado](#mercado) | Panorama del mercado con los mayores movimientos en 24 horas según el precio de venta en Jita, picos intradía, picos de volumen, índice de minerales, masa monetaria de ISK y mapa de calor de Jita, cinco hubs lado a lado, libro de órdenes, historial, márgenes tras comisiones, beneficio por salto |
| [Dibujar juntos](#dibujar-juntos) | Herramientas de dibujo sobre el mapa y salas cifradas para FC |
| [Inicio de sesión](#inicio-de-sesión-opcional) | Ubicación, nave, habilidades, fatiga de salto, killmails y órdenes leídas del personaje, rutas al piloto automático del juego. Sin sesión todo funciona igual |
| [Guía](https://catseye-eve.github.io/CatsEye/guide-es.html) | Cada parte paso a paso con ejemplos reales. El botón **?** de arriba del mapa la abre |

Idiomas: inglés, coreano, ruso, japonés, alemán, español y francés. La página se abre en el idioma del navegador
si es uno de los siete y, si no, en inglés; el menú del globo lo cambia.

**Ajustes** (el engranaje de arriba) reúne el tema de color y lo que se muestra. **Tema de color**: Grafito por defecto, Clásico, el aspecto cian de
versiones anteriores, o Claro, un tema luminoso para el día. El acento puede seguir a una de las cuatro facciones imperiales. El modo para daltónicos
muestra lo bueno y lo malo en azul y rojo, y la seguridad en azul (highsec), naranja (lowsec) y morado
(nullsec). El tamaño del texto (Grande, Más grande) agranda el texto de los paneles y los nombres del
mapa. **Invertir el zoom de la rueda** cambia el sentido de la rueda.

**Mostrar**, en la misma ventana, quita uno a uno los modos del mapa, las capas y las fichas que no uses. **Simple**
deja Seguridad, Soberanía, Ruta y la leyenda; **Mostrar todo** lo devuelve todo. Lo que está apagado tampoco descarga
nada: sin Thera, Turnur y la ventana de agujeros de gusano no se consulta EVE-Scout; sin FW no se piden las
estadísticas de FW, las clasificaciones de milicias ni el estado de las insurgencias, y tampoco salen los avisos de FW
ni las filas de FW de la ficha del sistema; con Coaliciones y Soberanía apagadas, la lista de coaliciones no se
descarga. La elección se guarda solo en este dispositivo.

**Distribución.** En una pantalla de 861 píxeles de ancho o más, la vista del mapa (modos, capas, leyenda) tiene su
propio panel a la izquierda y las herramientas de la derecha muestran una ventana cada vez. Cualquiera de los dos
paneles se cierra para dejar sitio al mapa, y un botón en el mapa lo trae de vuelta. En el móvil queda un solo panel
bajo el mapa.

## Mapa

| Modo | El color muestra |
|---|---|
| Seguridad | Estado de seguridad |
| Soberanía | La alianza propietaria |
| Coaliciones | Territorio de la coalición, un nombre por cada zona continua |
| Muertes 7 d / 90 d | Pilotos distintos en killmails |
| Última hora | Naves destruidas, NPC destruidos o saltos (ESI), o balizas CRAB: dónde se destruyó una Baliza de análisis rebelde de CONCORD según los killmails de 7 días, anillo brillante para la última hora del feed en vivo |
| FW | Facción ocupante |
| Marcadores | Tus propios colores y notas |

Los sistemas con actividad reciben círculos más grandes y más rojos. Una pequeña escala en el mapa da las
cifras reales, y la leyenda lista los sistemas más activos. En los modos de soberanía y coaliciones, un clic en
una fila de la leyenda oculta ese color; un botón los devuelve todos.

Capas: gatecamps y ganks, conexiones de Thera y Turnur (EVE-Scout, en vivo), combates de soberanía
(ADM, ventana de vulnerabilidad), probabilidades de salida de Pochven (C729).

| Control | Acción |
|---|---|
| Clic derecho en un sistema (pulsación larga en el móvil) | Inicio, destino, parada, evitar el sistema, su constelación o región, color de marcador, alcance de salto, marcar como atracable |
| Clic derecho en un cuadro de la fila de una ruta | El mismo menú para ese sistema |
| Clic derecho en vacío | Ruta, vista, dibujo, capas y datos |
| `+` `−` `Todo` `Jita` | Zoom, mapa completo, Jita en el centro |
| `Borrar ruta` `Borrar dibujo` | Aparecen cuando hay una ruta o un dibujo que quitar |
| Lápiz | Herramientas de dibujo |
| Botones arriba del panel derecho | Eligen la ventana. En pantallas anchas el panel muestra una cada vez y × la cierra. En el móvil el botón se desplaza hasta la ventana, pliega una ya visible, y el último botón pliega todas |
| `‹` en el panel izquierdo, `Herramientas` en el mapa | Cerrar el panel del mapa, volver a abrir las herramientas (pantallas anchas) |
| Cabeceras de las ventanas | Se quedan arriba del panel al desplazarte, así una ruta larga se pliega desde cualquier punto |
| Borde izquierdo del panel | Arrastra para cambiar el ancho; doble clic vuelve al ancho por defecto. Las pantallas anchas y ultrapanorámicas empiezan más anchas |
| `/` | Lleva el cursor al buscador (en la pestaña Mercado, al buscador de objetos) |
| `?` | Lista de teclas y acciones del ratón |

## Rutas

- Escribe inicio y destino en la ventana de ruta, o fíjalos con clic derecho en el mapa.
- Ruta más corta y más segura lado a lado. La más segura cuenta cada sistema lowsec, nullsec o de agujero
  de gusano que pisa como 10.000 saltos, así que solo entra ahí cuando no hay otra conexión.
- Cada ruta se dibuja como una fila de cuadros, un sistema por cuadro del inicio al destino en su color de
  seguridad. Una barra marca un paso por agujero de gusano, un borde rojo un sistema campeado, y un cuadro abre
  ese sistema.
- **Paradas**: hasta 20 sistemas entre inicio y destino, escritos en el campo Vía o con clic derecho → Añadir como parada.
  La ruta los visita en el orden de la lista; ↑ sube uno, × lo quita. **Mejor orden** los reordena para el menor número de
  saltos (exacto hasta 12 paradas, una aproximación cercana por encima). El mapa las numera y sus cuadros de la ruta llevan borde.
- Lista de sistemas a evitar, guardada en tu dispositivo: sistemas sueltos, constelaciones o regiones enteras (clic derecho →
  Evitar en rutas: con el nombre de la constelación o región) y todo lowsec o todo nullsec con un interruptor cada uno.
  Quitar todos la vacía.
- Las conexiones de Turnur y Thera que admiten tu nave sirven de atajo. Cada paso por agujero de gusano
  muestra la señal a la que hacer warp: la entrada, la salida dentro de Thera y el lado de llegada. «Copiar
  como texto» las conserva.
- **A Thera** fija Thera como destino. La ruta termina en la entrada más cercana que admite tu nave y muestra
  el sistema de entrada, la señal, el tipo de agujero, el tiempo restante y la señal del lado de Thera.
- **Desde Thera** empieza la ruta en Thera. Sale por la salida que más se acerca al destino y muestra la
  señal dentro de Thera y aquella a la que llegas. «Intercambiar» convierte una en la otra.
- Guarda una ruta y ábrela más tarde para comprobarla de nuevo con datos en vivo, o cópiala como texto. **Copiar
  enlace** da una dirección que abre la misma ruta a quien la pulse; la ficha del sistema tiene una para el sistema.
- El enlace lleva las paradas, la nave de salto, JDC, tamaño de agujero de gusano y sistemas evitados. Los sistemas que evita un
  enlace cuentan solo para esa ruta hasta que los añadas a tu lista. Copiar como texto termina con el mismo enlace.

Bajo cada ruta, *Sistemas de la ruta* da cada sistema con las naves y cápsulas destruidas en la última hora según ESI y un enlace a su página de zKillboard.

## Gatecamps

| Elemento | Regla |
|---|---|
| Se comprueba | Todos los sistemas lowsec y nullsec, con el feed en vivo de zKillboard (R2Z2): las muertes nuevas llegan en segundos y al abrir se lee la última hora de la más nueva a la más antigua. Se pausa mientras la página está en segundo plano, salvo con los avisos de marcadores activos |
| Se cuenta | Muertes de zKillboard de la última hora a menos de 300 km de un portal estelar |
| Rojo | 2+ muertes en un portal en 30 minutos, o una muerte con 4+ pilotos en los últimos 15. Se ve en todo el mapa |
| Ámbar | Cualquier muerte en un portal en la última hora. Se ve al acercar, en tu ruta y en el sistema seleccionado |
| En tu ruta | Un anillo, una etiqueta CAMP y si el campeo está en un portal que vas a usar |
| Peligro habitual | Muertes que suele haber este día de la semana en torno a la hora actual: las del último mes repartidas según la actividad por día y hora de zKillboard. Se muestra aunque no haya campeo |

En highsec, el mismo feed marca los ganks:

| Elemento | Regla |
|---|---|
| Se cuentan | Muertes que zKillboard marca como ganked y muertes cuyo atacante fue destruido por CONCORD en el mismo sistema en menos de 5 minutos (la marca puede llegar después del feed) |
| Rojo | Un gank en los últimos 15 minutos, o 2+ en 30. En todo el mapa |
| Ámbar | Cualquier gank en la última hora. Al acercar, en tu ruta y en el sistema seleccionado |
| Marca | Una mira en vez del triángulo de campeo; en tu ruta, un anillo y la etiqueta GANK |
| Ficha del sistema | Cada gank con nave, ISK perdido, atacantes y hora, con enlace al killmail |

**Avisos de marcadores**: se activan en la ventana Marcadores. Cat's Eye avisa una vez cuando un sistema low o null de tus
marcadores se pone en rojo por un gatecamp, o uno de highsec por un gank. Funciona mientras la página o la app estén
abiertas y sigue leyendo el feed en una pestaña en segundo plano. Sin permiso de notificaciones del navegador, el aviso
solo se ve en la página. Un clic abre el sistema. La app de escritorio además hace parpadear su icono en la barra de tareas o el Dock.

## Muertes y combates en vivo

La capa Muertes en vivo lee el feed en vivo de zKillboard para todo Nuevo Edén. Las muertes de la última hora son puntos en
el mapa, más grandes cuanto más ISK se perdió, y una muerte nueva lanza un anillo desde su sistema.

Al activar la capa se abre la ventana Muertes en vivo; *Cómo leer el mapa*, arriba, explica las marcas. La etiqueta de un combate es una pequeña tabla sobre el anillo: arriba el nombre del sistema y debajo una fila por bando, como «Equipo A · 34 pilotos · 9 perdidas · 1,4B» sobre «Equipo B · 21 pilotos · 6 perdidas · 3,2B». Al pulsar la tabla se abre el detalle del combate. Las filas dan los pilotos de cada bando, las naves que perdió ese bando y su valor. Un gang que acaba en un combate y no tiene muertes después se muestra solo como combate. En un combate desplegado, una línea nombra al bando que destruyó más, por ejemplo «Equipo B: 9 destruidas, 6 perdidas». La ventana Muertes en vivo muestra cada combate en una línea que se despliega al pulsarla. Desplegado, y en la tarjeta junto a un sistema, se ven, lado a lado, los pilotos, las naves perdidas y el ISK perdido de cada bando. La de un gang da sus pilotos («Gang de 5», o «Solo»). Al pulsar un sistema con muertes en la última hora se abre a su lado una ficha con el combate de allí, las cinco últimas muertes y los gangs que pasaron; en el móvil aparece en la parte baja del mapa. Un sistema con un combate o un gang itinerante abre la ventana Muertes en vivo directamente en ese combate o gang, desplegado. Corporaciones y alianzas llevan el ticker delante: `[TICK] Nombre`. Junto al nombre del sistema va el ticker del dueño de la soberanía, o la seguridad en lowsec. Un combate en el que CONCORD destruyó al menos la mitad de las naves se marca Gank en vez de Combate, y uno de más de 100B destruidos brilla con un borde dorado.

| Parte | Regla |
|---|---|
| Combate | Seis o más naves perdidas en un sistema sin pausas de más de 10 minutos y pérdidas en ambos bandos; con pérdidas de un solo bando hacen falta 15 naves. Los bandos salen de quién disparó a quién. Un combate en curso lleva un anillo rojo y, para cada bando, sus pilotos y las naves que perdió. Un combate de más de una hora cuenta desde su primera muerte (hasta 6 horas) |
| Detalle del combate | Alianzas y corporaciones de cada bando, pilotos, naves e ISK perdidos e informe de batalla en zKill |
| Gang en roaming | Killmails dentro de 45 minutos con dos pilotos en común (uno, si ambos tuvieron como mucho dos atacantes) forman un gang. Un gang con muertes en dos o más sistemas se dibuja como camino con flecha; hasta 10 que se movieron en los últimos 30 minutos |
| Aviso en la ruta | Un gang en tu ruta o a 3 saltos de ella añade una línea roja a la ventana de ruta |
| Grandes muertes | Más de 1000 M ISK en su propia pestaña; más de 20 000 M ISK, también 5 minutos en la lista de avisos |
| Aviso de gran combate | Opcional: combates de más de un número de naves (10 a 200) o una cifra de ISK (5000 M a 300 000 M) que elijas; por defecto 30 naves o 20 000 M ISK |

## Seguimiento y avisos en Discord

Escribe el nombre completo de un personaje, corporación o alianza en la ventana Seguimiento, o pulsa Seguir junto a un nombre
en las listas de combates y gangs. Hasta 50. Sus muertes y pérdidas de las últimas 24 horas se acumulan en la lista, y el
mapa une con una línea del color de cada nombre los sistemas por los que pasaron; el cuadro de color junto al nombre lo cambia. Solo se conocen los killmails: no si alguien está conectado ni
dónde está ahora.

Los avisos de marcadores, seguimiento y grandes combates pueden llegar también a un canal de Discord:

1. En Discord, abre los ajustes del canal (Editar canal), luego Integraciones → Webhooks → Nuevo webhook, y pulsa Copiar URL
   del webhook. Hace falta el permiso Gestionar webhooks en ese servidor.
2. En Cat's Eye, despliega Avisos en Discord bajo la ventana Seguimiento, pega la URL y pulsa Probar.

Tu dispositivo envía los avisos por sí mismo mientras la página o la app están abiertas, y la URL se queda en tu dispositivo.
Cualquiera que tenga la URL puede publicar en ese canal, así que no la compartas.

## Intel de local

En el juego, selecciona toda la lista de miembros del local y cópiala (Ctrl+A, Ctrl+C), pégala en la ventana Intel de local
del panel derecho y pulsa Comprobar. También sirven los registros del chat: se toman los nombres de quien habla.

| Elemento | Contenido |
|---|---|
| Grupos | Por alianza, o por corporación si no hay alianza, los más grandes primero. Las corporaciones NPC van en una línea |
| Más muertes en | Para los tres grupos más grandes, los cinco sistemas con más muertes recientes según las estadísticas de zKillboard. Un clic abre el sistema en el mapa |
| Gatecamps y ganks | Cuántos de estos pilotos aparecen en killmails de gatecamps o ganks de la última hora, mientras Gatecamps y ganks está activado |
| Lancers y cargueros de salto destruidos | Opcional, un botón bajo los grupos: las estadísticas de todo el tiempo de zKillboard para hasta 60 pilotos, uno cada 1,5 segundos. Muestra quién vuela o ha perdido un superacorazado lancer y cuántos cargueros de salto ha destruido cada uno, primero los pilotos de lancer |

Los nombres se envían al ESI de CCP para consultar su afiliación; la comprobación de lancers y cargueros de salto envía los ID de personaje a zKillboard.
No se guarda nada. Hasta 2.000 nombres a la vez.

## Análisis de combate

El cliente escribe cada mensaje de combate en un registro de juego en Documentos\EVE\logs\Gamelogs, un archivo por
sesión con el nombre fecha_hora_IDdelpersonaje.txt. Abre esos archivos en la ventana Análisis de combate o suéltalos
encima. Se pueden abrir varios a la vez, también de personajes distintos.

| Elemento | Contenido |
|---|---|
| Combates | Líneas de combate sin pausas de dos minutos o más, los más recientes primero, en el sistema del último salto o desatraque anterior. Por defecto, solo combates con jugadores |
| Cifras | Daño hecho y recibido, DPS media y máxima (tramos de 5 segundos), mayor impacto, porcentaje de aciertos |
| Línea de tiempo | Daño hecho sobre la línea, recibido debajo, 5 segundos por barra |
| Rivales | Piloto, ticker y nave, daño en ambos sentidos, quién hizo scram, disruptor, jam o neut a quién |
| Armas | Tus armas con daño, porcentaje de aciertos y calidad de impacto de Destruye a Roza y fallos, y las armas que te dieron |
| Apoyo | Reparación remota recibida y dada por capa, condensador perdido por neuts y nos |
| Enlaces | El sistema en el mapa y las muertes relacionadas de zKillboard en ese sistema y esa hora |

Los archivos se leen en el navegador o en la app, en tu dispositivo. No se sube nada ni se guarda nada; al cerrar la
página se olvidan. Sirven los registros de los clientes en inglés, coreano, ruso, japonés, alemán, español y francés.

## Saltos de capitales

Años luz entre dos sistemas cualesquiera y el alcance de cada clase según tu nivel de Calibración de motor de
salto.

| Clase | Base | Nivel V |
|---|---|---|
| Superacorazado, portanaves, nave auxiliar | 3,5 a. l. | 7,0 a. l. |
| Portanaves de mando | 3,75 a. l. | 7,5 a. l. |
| Superacorazado lancer | 4,0 a. l. | 8,0 a. l. |
| Superportanaves, titán | 3,0 a. l. | 6,0 a. l. |
| Operaciones secretas | 4,0 a. l. | 8,0 a. l. |
| Carguero de salto, Rorqual | 5,0 a. l. | 10,0 a. l. |

Hay dos rutas de salto. «Menos saltos» usa el menor número de saltos, después las menos paradas sin atraque
y después los menos años luz. «Por estaciones» atraca en cada parada aunque cueste saltos; donde las
estaciones solas no llegan, deja las paradas sin estación en el mínimo posible. La lista de paradas y el mapa
siguen la ruta elegida. Cada parada muestra sus estaciones NPC. Las paradas de la ventana de ruta valen también aquí: cada tramo
va a la siguiente parada, y una parada en highsec o Pochven, donde no se puede llegar saltando, se nombra en la ventana.

| Opción | Efecto |
|---|---|
| Menos saltos / Por estaciones | Qué ruta muestran la lista y el mapa; la otra queda en el mapa como una línea tenue. Hasta que elijas una: Por estaciones para un carguero de salto, Menos saltos para otras naves |
| Evitar paradas con lancers | Evita paradas donde un superacorazado lancer salió en una killmail en los últimos 30 días (etiqueta «Lancer N») |
| Otros sistemas | Cambia una parada por otro sistema al alcance de ambos vecinos; la elección queda fijada |
| Atracable | Las estaciones NPC cuentan por sí solas. El acceso a ciudadelas no es público: marca un sistema como atracable o cuenta la soberanía de una coalición |
| Punto de partida | Inicio en Pochven o Zarzakh, o en highsec con cualquier nave salvo un carguero de salto: la ruta va primero por portales a un sistema donde arranca el motor, de los que están a no más de 5 portales del más cercano el que deja menos saltos; Otros puntos de partida compara portales y saltos. Los gatecamps y sistemas low/null movidos del tramo por portales llevan un aviso; la elección no cambia |
| Por portales y un salto | Los sistemas a un salto de la primera parada o del destino, primero los de menos portales, cuántos de esos portales pasan por low o null y los mismos avisos. Un carguero de salto en highsec solo recibe sistemas de highsec a los que llega por portales de highsec; también puede saltar directamente desde highsec. Desde low o null la lista aparece cuando el objetivo está a 2 saltos o más. **Saltar desde aquí** convierte uno en el sistema de partida |
| Comprobar cyno de emergencia | Un sistema low o null medido contra cada sistema de las rutas por portales; los que quedan fuera de tu alcance de salto aparecen con su distancia |

![Planificación de saltos](assets/demo-jump-es.gif)

## Ficha del sistema

| Parte | Contenido |
|---|---|
| Instalaciones | Planetas por tipo, lunas, cinturones de asteroides |
| Estaciones NPC | Servicios (reparación, equipamiento, clonación, reprocesamiento en %, mercado, fábrica, laboratorio, tienda de PL y más) y agentes de misión: seguridad de nivel 1 a 5 con su número, distribución y minería |
| Actividad | Última hora, pilotos distintos en killmails en 7 y 90 días, saltos hasta los hubs comerciales, balizas CRAB destruidas y quién las hace |
| Soberanía | Propietario y ADM. Un clic en ADM muestra los índices militar, de industria y estratégico, el día desde el que se posee y si es la capital de la alianza |
| Horas de muertes | Mapa de calor de día × hora de zKillboard en hora EVE, las alianzas y corporaciones que más matan, los portales con más muertes |
| Enlaces | Los nombres de alianzas, corporaciones y lugares abren zKillboard. Junto al dueño de la soberanía, Dotlan y EveWho; abajo, la fila Otras herramientas: sistema y mapa de la región en Dotlan, zKillboard |
| Guerra de facciones | Ocupante, estado, avance en % y su cambio desde la última actualización, clase del frente, combates de milicia de la última hora, fases de insurgencia |
| Lancers | Killmails con un superacorazado lancer en los últimos 30 días (lowsec y nullsec) |

Las instalaciones y las horas de muertes se pliegan desde su cabecera y se quedan plegadas.

## Buscador de agentes

Elige una división (seguridad, distribución, minería), un nivel, una facción o corporación y highsec, lowsec
o nullsec. La ficha lista las estaciones NPC con esos agentes, ordenadas por saltos desde el sistema
seleccionado, y las marca con rombos violetas en el mapa. Una etiqueta PL indica que la corporación del agente
tiene su tienda de PL en la misma estación; la división «Tiendas de PL» muestra dónde se pueden gastar los PL
de una corporación. Solo agentes básicos: no se incluyen agentes de historia, de FW ni de eventos. Los
rombos se muestran u ocultan con el botón «Agentes» en «Capas».

## Guerra de facciones

Los sistemas toman el color del ocupante. El punto crece cuanto más cerca está un sistema de cambiar de
manos, y los sistemas vulnerables llevan un anillo blanco. La ventana Guerra de facciones lista los sistemas más disputados. La
ficha del sistema nombra la clase según los portales: frente de batalla (un sistema enemigo a un salto),
operaciones de mando (a un salto de un frente aliado) o retaguardia.

FW e Insurgencias son dos botones de la barra superior, y los dos abren la ventana Guerra de facciones. El selector de arriba de esa ventana hace lo mismo;
la leyenda solo conserva los colores.

| Parte | Qué muestra |
|---|---|
| Combates ahora | Muertes de zKillboard con un piloto de milicia en cualquiera de los dos lados: anillo rojo en los últimos 15 minutos, anillo ámbar discontinuo en la última hora. La ficha del sistema lista las muertes, las pérdidas por facción y los últimos killmails. |
| Cambios en puntos de victoria | ESI actualiza la ocupación cada 30 minutos. Un triángulo marca los sistemas cuyos puntos de victoria se movieron más de un 0,1 % desde la última actualización (▲ color del atacante, ▼ del defensor). |
| Balance de los frentes | Sistemas, pilotos, y muertes y puntos de victoria de ayer o de los últimos 7 días por facción. ESI los cuenta una vez al día. |
| Corporaciones de milicia | Las 5 mejores corporaciones por muertes y por puntos de victoria. |
| Insurgencias | Las insurgencias del Cártel de los Ángeles y de los Piratas Guristas. Fase de corrupción: tamaño e intensidad del punto morado. Fase de represión: anillo azul claro. Base de operaciones de avanzada: rombo. El número de sistemas al 100 % de corrupción y al 100 % de represión aparece junto al umbral de victoria. |

Con los avisos de marcadores activados, los sistemas de FW también avisan de una muerte de milicia en los últimos 15
minutos y de cuando pasan a vulnerables. Los datos de insurgencias vienen del estado de insurgencias de CCP en
eveonline.com. El navegador no puede leer esa dirección directamente, así que la web los toma cada 3 horas al generar
el sitio y la app de escritorio al actualizar.

## Mercado

La pestaña Mercado junto al mapa cubre Jita, Amarr, Dodixie, Rens y Hek.

| Parte | Contenido |
|---|---|
| Panorama del mercado | La primera pantalla de la pestaña Mercado. Bajo el título aparecen la hora de los precios de Jita y el último día del historial diario. Tarjetas del día: mayores movimientos entre los objetos con 5B ISK o más negociado al día (en 24 horas, por el precio de venta en Jita 4-4 en cada generación de la web frente a la del día anterior; en 7 días, por el precio medio, comprobados con las operaciones y el libro de Jita); pico intradía (el libro de órdenes de The Forge comparado entre dos generaciones de la web separadas de 1 a 12 horas: objetos que ejecutaron 2B ISK o más en 5 órdenes o más y al menos 5 veces lo habitual para esas horas, con el lado ejecutado); picos de volumen (con 1 día, unidades del día frente a la mediana de los 7 días anteriores; con 7 días, la última semana frente a la semana mediana de las tres anteriores); precios de venta de PLEX, Large Skill Injector y Skill Extractor en la última generación. Indicadores más lentos: la masa monetaria de ISK con fuentes y sumideros del informe económico mensual de CCP, con un mes de retraso aproximado, y un índice de los 8 minerales en The Forge con 90 días de historial. El mapa de calor ocupa todo el ancho al final, coloreado por el mismo cambio en 24 horas o 7 días. En pantallas más estrechas hay dos columnas y en el móvil una, empezando por el pico intradía |
| Mapa de calor | Los objetos con más ISK negociado en The Forge, por sector; tamaño según el ISK negociado al día, tomado como raíz cuadrada para que unos pocos gigantes no lo llenen; verde sube y rojo baja en 1 o 7 días, recalculado cada día con el historial de ESI; una casilla abre el objeto |
| Hubs | Venta, compra, margen, media negociada de 7 días, unidades al día, existencias cerca del mejor precio y una valoración de fiabilidad, hub por hub |
| Entre hubs | Lo que deja comprar en un hub y vender en otro, como orden de venta o a órdenes de compra, antes del transporte |
| Beneficio por salto | Una carga a cada otro hub en nave de bloqueo, transporte del espacio profundo, carguero o carguero de salto: saltos por portales (la más corta o solo highsec), por Thera y Turnur o con motor de salto, y después unidades, beneficio y cuánto se llena la bodega |
| Libro de órdenes | Órdenes de compra a la izquierda y de venta a la derecha, 10 de cada lado y más si se piden, barras con la cantidad acumulada; una fila abre saltos, ubicación, alcance y caducidad. Con sesión iniciada tus órdenes llevan borde y la marca Mía |
| Historial de precios | Media diaria con el máximo y el mínimo del día, volumen y una tabla |

![Mercado](assets/demo-market-es.gif)

Venta y compra son el precio para el 2 % del volumen de un día (al menos una unidad), recorriendo el libro
de órdenes. Una sola orden pequeña arriba ya no fija el precio: si la diferencia pasa del 1 %, el precio se
marca «por volumen» y la orden original sigue visible en el libro. Un «!» marca un precio lejos de las
operaciones reales de la última semana; cuando solo quedan órdenes trampa, no se muestra margen.

El beneficio por salto compra las órdenes de venta del hub de origen, de la más barata en adelante, mientras
sigan dando beneficio en el otro hub. Allí la carga va a órdenes de compra o sale como orden de venta: como
mucho el volumen de un día y a no más que la mediana de los máximos diarios de los últimos 7 días. Las
comisiones siguen sus ajustes. No se cuentan el combustible del carguero de salto, la fatiga de salto ni el
riesgo en el camino.

Listas de minerales, productos de hielo, materiales lunares, bloques de combustible, materiales planetarios,
gas, materiales recuperados y PLEX, una lista de seguimiento y todo el árbol del mercado; cualquier lista puede
comparar dos hubs. La búsqueda funciona en los siete idiomas. Los precios de PLEX vienen de su mercado común a
todo el clúster.

Los márgenes descuentan las comisiones tal como las da el texto de las habilidades en el juego. Por defecto:
Contabilidad 5, Relaciones de correduría 5. Con el inicio de sesión de EVE los niveles salen de tu personaje; Cargar mis
habilidades, en Comisiones, los vuelve a leer.

| Comisión | Regla |
|---|---|
| Impuestos de venta | 7,5 % × (1 − 0,11 × Contabilidad) |
| Comisión en estación NPC | 3 % − 0,3 % × Relaciones de correduría − 0,03 % × prestigio de facción − 0,02 % × prestigio de corporación |
| Estructura de jugador | La tasa del propietario más 0,5 % de SCC; no cuentan habilidades ni prestigio |

No se cuentan las tasas por modificar órdenes ni el mínimo de 100 ISK por orden. La fiabilidad sale de los
días con operaciones y los ISK negociados en 30 días, las existencias cerca del mejor precio y la distancia
de los precios a la media de 30 días; los motivos aparecen al pasar el ratón.

## Dibujar juntos

El lápiz bajo los botones de zoom abre las herramientas de dibujo: lápiz, línea, flecha, círculo, texto,
borrador, colores, deshacer, ocultar y borrar. Las líneas y flechas se ajustan a los sistemas, y los dibujos
se quedan en su sitio al mover o hacer zoom. Se guardan en tu dispositivo.

| Sala compartida | Detalle |
|---|---|
| Abrir | El icono de sala compartida arriba, el botón de sala en las herramientas de dibujo (lápiz) o el menú del clic derecho. En una sala, el icono muestra cuántos hay |
| Unirse | Código de sala o enlace |
| Relay | MQTT público (broker.emqx.io y, si no, broker.hivemq.com) o un relay `wss://` propio de la alianza |
| Cifrado | AES-GCM con una clave sacada del código de sala; el tema es un hash del código |
| Guardado en el relay | Nada. Quien entra más tarde recibe los dibujos de alguien de la sala |

Cualquiera con el código puede unirse. Fuera de una sala no se envía ningún dibujo.

## Coaliciones

Los nombres de las coaliciones y sus alianzas principales vienen de
[`data/coalitions.json`](data/coalitions.json). La app lee la última copia de este repositorio en cada
actualización, así que una corrección ahí llega a todos sin nueva versión. Cada alianza restante se coloca
según con quién lucha: si al menos el 30 % de sus muertes en 90 días fueron compartidas con una coalición, con
clara ventaja sobre las demás, se une a esa (marcada con * en la lista). Los grupos que luchan juntos fuera de
la lista aparecen por su cuenta, con el nombre de su alianza más grande.

## Banners y avisos

Los banners van bajo el panel derecho y, en el móvil, abajo de la pantalla. Valen corporaciones y alianzas,
webs sobre EVE, canales de YouTube y directos. Si hay
varios, primero sale uno al azar y los demás siguen en el orden de la lista cada 8 segundos; desliza o usa los
puntos para pasar. Para que salga tu banner, envía una imagen de 1200 × 200 (PNG, JPG, WebP o GIF) con un
enlace o un canal del juego a evecatseye@gmail.com.

Los avisos sobre el propio Cat's Eye, como las notas de versión, aparecen en el PC abajo a la izquierda del
mapa. La × cierra uno para siempre en ese dispositivo. Ver o pulsar un banner o un aviso no se registra en
ningún sitio, y los enlaces se abren sin decir a la otra web de dónde vienes.

## Inicio de sesión (opcional)

Iniciar sesión es opcional. Todas las funciones van igual sin ello: solo rellena lo que, si no, escribes o eliges tú.
El botón de acceso EVE de arriba abre la página de inicio de sesión de CCP, donde eliges el personaje.

| Con sesión | Sin sesión |
|---|---|
| Tu sistema en el mapa y como inicio de ruta, avisos a 3 saltos de ti (mientras el personaje está conectado) | Escribes el inicio; los avisos cuentan desde el inicio de la ruta |
| La nave actual fija la clase de nave de la ruta de salto | Eliges la clase |
| Nivel de Calibración de motor de salto desde tus habilidades | Eliges el nivel |
| Niveles de Contabilidad y Relaciones de correduría para las comisiones desde tus habilidades | Eliges los niveles en Comisiones |
| Tiempo restante de fatiga de salto | Escribes el tiempo restante como h:mm |
| La ruta va al piloto automático del juego como puntos de ruta, un solo sistema desde el menú del clic derecho | Copias la ruta como texto |
| Tus muertes y pérdidas recientes junto al análisis de combate, emparejadas con cada combate | Registros del juego y zKillboard |
| Mis órdenes en la pestaña Mercado con tus órdenes del juego: primera o cuánto te han rebajado, con un aviso que se puede desactivar. En el libro de órdenes también se marcan | Escribes tu precio en la página del objeto (hasta 50, guardadas en el dispositivo) |
| «Cargar mi prestigio» en Comisiones: prestigio con la corporación y la facción dueñas del centro para la comisión de corretaje (ese permiso solo se pide desde este botón) | Escribes el prestigio en Comisiones |

CCP pide aprobar ocho permisos, listados en la ventana de inicio de sesión: ubicación, estado de conexión, nave actual,
habilidades, fatiga de salto, puntos de ruta, tus killmails y tus órdenes de mercado. El prestigio se pide aparte, solo al pulsar
«Cargar mi prestigio» en Comisiones. Nada de cartera, correo, contactos, corporaciones ni estructuras. Se pueden añadir varios personajes; uno está activo a la vez.

No hay ningún servidor mío en medio. El token de refresco se guarda solo en este navegador o en la app, el token de
acceso de corta duración solo en memoria, y cada petición va de tu dispositivo a CCP: login.eveonline.com,
esi.evetech.net e images.evetech.net para el retrato. La ubicación se lee solo mientras el personaje está conectado y
la página está a la vista, sin pasar del ritmo que permite la caché de ESI. La app de escritorio abre la página de
inicio de sesión en su propia ventana, que no guarda cookies. Salir quita el personaje y revoca el token en CCP; el
enlace al pie de la ventana abre la lista de aplicaciones autorizadas de CCP, donde también se puede quitar el acceso.

## Privacidad

| Va a | Qué | Cuándo |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, este repositorio | Peticiones de datos públicos del juego | Al abrir y al actualizar |
| ESI (CCP) | Nombres de personajes pegados en Intel de local | Solo al pulsar Comprobar |
| zKillboard | ID de personaje de Intel de local, hasta 60 | Solo al pulsar la comprobación de lancers y cargueros de salto |
| CCP eveonline.com | Petición del estado de las insurgencias piratas | Solo la app de escritorio, al abrir y al actualizar. La web usa la copia tomada al generar el sitio |
| Relay MQTT público | Un número aleatorio cada 30 segundos para el contador de conectados | Mientras la página está abierta; un clic en el contador lo desactiva |
| Relay MQTT público | Tus dibujos, cifrados | Solo mientras estás en una sala compartida |
| Este sitio (GitHub Pages) | Una petición de la lista de banners y avisos y de sus imágenes | Al abrir y cada 3 horas |
| Este sitio (GitHub Pages) | Una petición del archivo del mapa de calor del mercado | Al abrir la pestaña Mercado |
| ESI (CCP) | Nombres escritos en Seguimiento, para buscar su ID | Solo al pulsar Seguir |
| Tu webhook de Discord | Texto del aviso: título, sistema y un enlace | Solo después de pegar tu propia URL de webhook, mientras la página o la app están abiertas |
| A ningún sitio | Registros de juego abiertos en Análisis de combate | Se leen solo en tu dispositivo |
| CCP (login.eveonline.com, esi.evetech.net) | Inicio de sesión y los datos del personaje que permitiste: ver [Inicio de sesión](#inicio-de-sesión-opcional) | Solo después de iniciar sesión |

Los ajustes, marcadores, rutas guardadas y dibujos se quedan en tu dispositivo. La versión web también guarda
sus archivos y los últimos datos en el navegador, así que una nueva visita solo descarga lo que cambió y la
página abre sin conexión.

## Descarga y actualización

| | Web | App de escritorio |
|---|---|---|
| Cifras de killmails | Recalculadas cada 3 horas | Leídas en tu PC, 90 días. La primera vez unos 220 MB y unos minutos; después solo los días nuevos |
| Datos en vivo | Al abrir, luego cada 5 minutos según lo permita cada fuente (Thera y Turnur cada 5 minutos, ESI cada hora) y con un botón | Igual, y las killmails cada 30 minutos |
| Sin conexión | Abre con los datos de la última visita; con conexión lenta muestra la página guardada a los 4 segundos | Abre con los últimos datos, unos 50 MB (`%APPDATA%\CatsEye`, en macOS `~/Library/Application Support/CatsEye`, en Linux `~/.config/CatsEye`) |
| Instalar | Menú del navegador → Instalar aplicación, o Añadir a pantalla de inicio en el móvil | Exe portátil, dmg, deb o AppImage |
| Red | Tu navegador | El mismo camino que Chrome, así que valen el proxy y los certificados del sistema |

Windows: descarga `CatsEye-<versión>.exe` desde [Releases](../../releases/latest), o con el menú de descarga arriba en la versión web (Windows, macOS, Linux), y ejecútalo. Si tu antivirus no se fía del exe portátil, toma
`CatsEye-<versión>-win.zip`, descomprímelo y ejecuta `CatsEye.exe`. La app aún no tiene firma de código, así
que SmartScreen probablemente avisará la primera vez: Más información y después Ejecutar de todas formas. Cada
versión lista el SHA256 de sus archivos (PowerShell: `Get-FileHash CatsEye-<versión>.exe`), y el exe puede
pasar antes por virustotal.com. Desde la 2.7.0, GitHub Actions compila los archivos de cada versión a partir del código de
este repositorio y les añade una procedencia de compilación firmada: `gh attestation verify CatsEye-<versión>.exe --repo CatsEye-EVE/CatsEye`. La versión está junto al nombre arriba a la izquierda, y la app avisa ahí
cuando hay una versión más nueva.

macOS 12 o posterior, Apple Silicon e Intel: abre `CatsEye-<versión>-mac.dmg` y arrastra CatsEye a Aplicaciones. La app
no está notarizada por Apple, así que el primer arranque se bloquea: Ajustes del Sistema → Privacidad y seguridad → Abrir
igualmente, o `xattr -dr com.apple.quarantine /Applications/CatsEye.app` en Terminal.

Linux x64: `CatsEye-<versión>-linux-amd64.deb` para Ubuntu y Debian (`sudo apt install ./CatsEye-<versión>-linux-amd64.deb`,
luego `catseye`), o `CatsEye-<versión>-linux-x86_64.AppImage` para otras distribuciones (`chmod +x` y ejecutar). En Ubuntu
24.04 y posteriores usa el .deb: instala el perfil de AppArmor que necesita el sandbox de Chromium. Los hashes de macOS y
Linux están en `SHA256SUMS-mac.txt` y `SHA256SUMS-linux.txt`.

La insignia de arriba a la derecha dice la antigüedad del mapa: EN VIVO y después minutos u horas. Al pulsarla muestra la hora del servidor (EVE) y los jugadores conectados junto a la hora local y, para cada parte del mapa, de qué hora es, de dónde viene y cada cuánto se descarga. La lista de coaliciones se revisa cada 5 minutos; su fecha cambia cuando se edita la propia lista. Si falla
una descarga, por ejemplo durante el mantenimiento diario de ESI a las 11:00 UTC, el mapa conserva los
últimos datos y dice qué falló.

Los datos en vivo siguen las cabeceras de caché de cada servidor (EVE-Scout 5 minutos, ESI hasta una hora).
Una actualización dentro de ese tiempo no envía nada; después, solo una comprobación de si algo cambió.

## Fuentes de datos

| Fuente | Uso |
|---|---|
| ESI (CCP) | Soberanía, guerra de facciones, última hora, órdenes e historial del mercado, portales, afiliación de personajes, nombres y tickers de corporaciones y alianzas |
| CCP eveonline.com | Insurgencias piratas (fases de corrupción y represión, umbrales de victoria) |
| Datos estáticos de CCP | Mapa, nombres, estaciones NPC, agentes |
| Servidor de imágenes de CCP | Iconos de objetos |
| EVE Ref | Archivos diarios de killmails |
| zKillboard | Gatecamps, ganks, combates de milicia, horas de muertes, dónde matan más los grupos del local, historial de lancers y cargueros de salto de los pilotos del local |
| EVE-Scout | Conexiones de Turnur y Thera y sus señales, con permiso |
| Fuzzwork | Resúmenes de precios de los hubs |
| Manual de entrada a Pochven de Electus Matari | Candidatos a salida C729 |
| Wiki de EVE University | Rasgos de Pochven |
| verite.space (StarFleetCommander) | La primera lista de coaliciones |

Gracias a todos.

## Compilar

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<versión>.exe y -win.zip
```

Datos del mapa: `python3 tools/killers.py fetch CACHE` y después
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` también se abre directamente en el navegador.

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
