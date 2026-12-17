(window.WCGuide = window.WCGuide || {}).es = {
  title: "Guía de Cat's Eye",
  sub: 'Cómo usar el mapa y las herramientas. Los precios varían. Los activos de DEMO son ficticios.',
  open: 'Abrir el mapa', toc: 'Contenido', ex: 'Ejemplo', tip: 'Consejo', lang: 'Idioma',
  sections: [
    { id: 'start', h: 'Primeros pasos',
      p: ['Cat\'s Eye existe como página web sin instalación y como app de escritorio para Windows, macOS y Linux que lee 90 días de killmails en tu propio PC. Las dos se ven igual.'],
      list: [
        "En la primera visita verás la presentación. Abre el mapa desde allí. Tras la primera sincronización, la aplicación reutiliza los totales diarios de bajas y vuelve a descargar los días que faltan.",
        "Las cuatro pestañas abren mapa, mercado, cadena y utilidades. En pantallas anchas, los modos y las capas están a la izquierda.",
        "Pulsa la hora de actualización para ver el estado de EVE. Tras 35 segundos, el icono de persona muestra las sesiones de los últimos 75 segundos. ≈ indica conexión parcial o muestreo. Pulsa el icono para excluirte.",
        '<b>A la izquierda del mapa</b>: acercar y alejar, mapa completo, volver a Jita y las herramientas de dibujo (lápiz).',
        'El <b>panel derecho</b> tiene ventanas como la ficha del sistema, la ruta y la ruta de salto. Los botones de arriba del panel eligen la ventana.',
        'En una pantalla de 861 píxeles de ancho o más, los modos del mapa y las capas pasan al <b>panel izquierdo</b> con la leyenda y las fuentes de datos, y el panel derecho muestra una ventana cada vez. × cierra esa ventana y <b>‹</b> en el panel izquierdo pliega el panel del mapa; los botones del mapa traen de vuelta cualquiera de los dos.'
      ],
      img: ['screen'],
      tip: 'En el móvil el panel derecho baja a la parte inferior de la pantalla, y una pulsación larga sobre un sistema abre el menú del clic derecho.' },
    { id: 'route', h: 'Planear una ruta por portales',
      steps: [
        'Escribe el inicio en la casilla <b>Inicio</b> de la ventana de ruta, o haz clic derecho en un sistema del mapa (pulsación larga en el móvil) y elige <b>Fijar como inicio</b>. El buscador de arriba también encuentra sistemas; en el PC, la tecla <b>/</b> te lleva directo a él. <b>?</b> abre la lista de teclas y acciones del ratón.',
        'El destino igual: escríbelo en la casilla <b>Destino</b> o haz clic derecho en el sistema y elige <b>Fijar como destino</b>.',
        'Las paradas se escriben en la casilla <b>Vía</b> o se añaden con clic derecho → <b>Añadir como parada</b>, hasta 20. La ruta las recorre en el orden de la lista; ↑ sube una y × la quita. <b>Mejor orden</b> las reordena para el menor número de saltos.',
        'La ruta y el panel de agujeros de gusano comparten los ajustes de agujeros y tamaño de nave. Evitar ↓ lleva a las exclusiones. Desde el panel también puedes abrir la cadena y la guía de agujeros.',
        'La ventana de ruta muestra la ruta más corta y una más segura. La más segura cuenta cada sistema lowsec, nullsec o de agujero de gusano como 10.000 saltos, así que solo entra ahí si no hay otra conexión.',
        'Bajo cada ruta, una fila de cuadros muestra cada sistema del inicio al destino en su color de seguridad; un borde rojo marca un campeo y una barra un paso por agujero de gusano. Un cuadro abre ese sistema, y el clic derecho sobre él abre el mismo menú que en el mapa. Debajo, <b>Sistemas de la ruta</b> da cada sistema con las naves y cápsulas destruidas en la última hora según ESI y un enlace a zKillboard.',
        'Para que las rutas no pasen por un sistema, elige <b>Evitar en rutas</b> en su menú. El mismo menú evita también toda su constelación o región. Bajo la lista de evitados, <b>Todo lowsec</b> y <b>Todo nullsec</b> mantienen las rutas fuera de esas zonas, y <b>Quitar todos</b> vacía la lista.',
        '<b>Guardar ruta</b> te deja revisar la misma ruta más tarde con datos frescos, y <b>Copiar como texto</b> da un texto para pegar en Discord. <b>Copiar enlace</b> da una dirección que abre la misma ruta a quien la pulse; el mismo botón en la ficha del sistema abre ese sistema. El enlace también lleva las paradas, la nave de salto, JDC, tamaño de nave para agujeros de gusano y sistemas evitados, y Copiar como texto termina con el mismo enlace.'
      ],
      ex: 'De Jita a Amamake, la ruta más corta fue de 15 saltos, 10 de ellos en lowsec o nullsec; en ese momento no había un agujero de Thera que la acortara. La ruta más segura, por highsec, fue de 27 saltos, y el único sistema de lowsec era el propio Amamake.',
      img: ['route'],
      tip: 'Los atajos por agujero de gusano solo usan agujeros abiertos ahora y que admiten tu nave. El tamaño se elige en la ventana de ruta en <b>Tamaño de mi nave</b>. <b>A Thera</b> y <b>Desde Thera</b> fijan Thera como destino o inicio.' },
    { id: 'camps', h: 'Comprobar gatecamps y ganks',
      p: ['El mapa lee el feed de muertes en vivo de zKillboard para todos los sistemas lowsec y nullsec. Las muertes nuevas llegan en segundos y, al abrir la página, se lee la última hora desde la muerte más reciente hacia atrás. Solo cuenta como muerte en portal la que ocurre a menos de 300 km de un portal estelar.'],
      list: [
        'Pega el montaje de un Marauder en la calculadora de gank de Utilidades. La variante activa de Bastion cambia las resistencias y los ciclos. EHP mide la resistencia antes de reparar y EHP/s la reparación efectiva por segundo. Se excluyen las mutaciones.',
        '<b>Rojo</b>: 2 o más muertes en un portal en 30 minutos, o una muerte con 4 o más pilotos en 15. Tómalo como un campeo. Las marcas rojas salen en todo el mapa, aunque no haya ruta.',
        '<b>Ámbar</b>: alguna muerte en un portal en la última hora. Las marcas ámbar salen al acercar, en la ruta y en el sistema seleccionado.',
        '<b>Movido a esta hora</b>: cuántas muertes suele haber en ese sistema este día de la semana a esta hora, aunque ahora nadie esté campeando.',
        '<b>Ganks</b>: en highsec el mismo feed marca los ganks con una mira en lugar de un triángulo. Un gank es una muerte que zKillboard marca como ganked, o una muerte cuyo atacante fue destruido por CONCORD en el mismo sistema en menos de 5 minutos. Rojo si hubo uno en los últimos 15 minutos o 2 en 30, ámbar en la última hora. La ficha del sistema muestra cada uno con la nave, el ISK perdido y los atacantes, con enlace al killmail.',
        '<b>Avisos de marcadores</b>: actívalos en la ventana Marcadores y recibirás un aviso cuando un sistema low o null de tus marcadores se ponga en rojo por un gatecamp, o uno de highsec por un gank. Funcionan mientras la página o la app estén abiertas, también desde una pestaña en segundo plano. Un clic en el aviso abre el sistema.'
      ],
      ex: 'Hacia las 23:35 hora EVE del viernes 4 de diciembre, Amamake solía tener unas 64 muertes a esa hora, la cifra más alta de la ruta desde Jita. Un sitio así merece cuidado aunque no haya marca roja.',
      tip: 'El botón de la capa <b>Gatecamps y ganks</b> muestra cuántas marcas rojas hay.' },
    { id: 'intel', h: 'Intel de local',
      steps: [
        'En el juego, haz clic en la lista de miembros del local y cópiala entera con Ctrl+A, Ctrl+C.',
        'Abre la pestaña <b>Utilidades</b> arriba, pégala en <b>Intel de local</b> y pulsa <b>Comprobar</b>. También sirve un registro del chat: se toman los nombres de quien habla.',
        'Los pilotos salen agrupados por alianza, o por corporación si no hay alianza, los más grandes primero. Las corporaciones NPC comparten una línea. Cada línea lleva el logotipo de la alianza, o el de la corporación si no hay alianza.',
        'Los tres grupos más grandes muestran los cinco sistemas donde más han matado últimamente, según las estadísticas de zKillboard. Un clic abre el sistema en el mapa.',
        'Con <b>Gatecamps y ganks</b> activado, también dice cuántos aparecen en killmails de gatecamps o ganks de la última hora.',
        'Bajo los grupos, <b>Comprobar N pilotos en zKillboard</b> lee las estadísticas de siempre de zKillboard de hasta 60 pilotos, uno cada 1,5 segundos, y muestra quién vuela o ha perdido un superacorazado lancer y cuántos cargueros de salto ha destruido cada uno, primero los pilotos de lancer.',
        'Una marca como «Cargueros de salto destruidos: 1» abre el killmail más reciente en zKillboard, y los números que la siguen abren los demás. <b>Copiar enlace</b> mete los nombres en un enlace: quien lo abra obtiene la misma comprobación en su pantalla.'
      ],
      tip: 'Los nombres se envían al ESI de Fenris para consultar su afiliación; la comprobación de lancers y cargueros de salto envía los ID de personaje a zKillboard. No se guarda nada. Los logotipos de alianzas y corporaciones vienen del servidor de imágenes de CCP (images.evetech.net).' },
    { id: 'pvp', h: 'Análisis de combate',
      steps: [
        'El cliente escribe cada mensaje de combate en un registro de juego. Los archivos están en <b>Documentos\\EVE\\logs\\Gamelogs</b>, uno por sesión, con el nombre fecha_hora_IDdelpersonaje.txt.',
        'En la pestaña <b>Utilidades</b>, abre <b>Análisis de combate</b>, pulsa <b>Abrir registros de juego</b> y elige uno o varios archivos, o suéltalos sobre la ventana. Se pueden juntar registros de personajes distintos.',
        'Si pasan dos minutos o más entre líneas de combate, empieza otro combate. Los más recientes van primero, y el sistema sale del último salto o desatraque anterior. <b>Solo combates con jugadores</b> deja fuera el ratting y las misiones.',
        'Al abrir un combate se ven el daño hecho y recibido, la DPS media y máxima, el mayor impacto y el porcentaje de aciertos. En la línea de tiempo el daño hecho va sobre la línea y el recibido debajo, 5 segundos por barra.',
        '<b>Rivales</b> muestra piloto, ticker y nave, el daño en ambos sentidos y el scram, disruptor, jam, neut o nos entre ambos. <b>Mis armas</b> da la calidad de impacto de Destruye a Roza y los fallos; <b>Armas contra mí</b>, lo que te dio.',
        'La reparación remota recibida y dada sale por escudo, blindaje y casco. <b>Ver en el mapa</b> abre el sistema, y el enlace de zKillboard muestra las muertes allí en esa hora.',
        "Abre <b>Repetición 3D</b> en el informe. Doble clic para seguir una nave, arrastra para girar y usa la rueda para ampliar. Cada nave usa por defecto una imagen 2D oficial de CCP con ángulo fijo. Si falta la imagen, aparece un marcador con nombre. Las trayectorias son estimadas. Se cargan imágenes clásicas para ocho tipos como máximo."
      ],
      tip: 'Los archivos se leen solo en tu dispositivo. No se sube ni se guarda nada, y al cerrar la página se olvidan. Sirven los registros de los clientes en los siete idiomas.' },
    { id: 'dscan', h: 'Intel de D-scan',
      steps: [
        'En el juego, haz clic en los resultados del D-scan y cópialos todos con Ctrl+A, Ctrl+C.',
        'Abre <b>Intel de D-scan</b> en la pestaña <b>Utilidades</b> y pega. El resumen sale al momento, sin botón.',
        'Primero aparece la vista <b>Por distancia</b>: hasta 500 km, 500–10.000 km (en grid), hasta 1 UA, 1–5 UA, 5–14,3 UA y sin distancia. Cada tramo muestra las clases de nave con su número y los nombres de las naves; el icono delante de la clase es el mismo que en la vista general del juego. <b>Por clase</b> muestra la tabla con la columna de grid. Delante de cada nombre de nave aparece su imagen. En ventanas anchas el cuadro de pegado pasa a la izquierda y los tramos se reparten en varias columnas.',
        'Capitales, naves de burbuja (dictors, HICs), naves de cyno (force recons, black ops) y naves encubiertas (bombarderos, covert ops) tienen su propia línea de aviso arriba.',
        '<b>Copiar enlace</b> mete el resumen en un enlace. Quien lo abra, o lo pegue en el cuadro de D-scan, ve los mismos tramos y cantidades con la hora del escaneo. El resumen va en la parte del enlace tras #, que los navegadores no envían a ningún servidor.'
      ],
      tip: 'También se leen los escaneos pasados por Discord o por el chat, con las tabulaciones convertidas en espacios; los prefijos de chat y la conversación se omiten. Lo pegado se lee solo en este dispositivo y no se envía a ningún sitio. Los nombres de las naves salen en el idioma de la página. Las imágenes de naves vienen del servidor de imágenes de CCP (images.evetech.net).' },
    { id: 'live', h: 'Muertes y combates en vivo',
      p: ['El feed en vivo de zKillboard trae las muertes de jugadores de todo Nuevo Edén. Activa la capa <b>Muertes en vivo</b> y las muertes de la última hora aparecen como puntos en el mapa; una muerte nueva lanza un anillo desde su sistema. Cuanto más grande el punto, más ISK perdido. Al activar la capa se abre también la ventana <b>Muertes en vivo</b>; <b>Cómo leer el mapa</b>, arriba, explica cada marca.'],
      list: [
        'Desde las bajas en directo puedes abrir el análisis del escáner direccional, la inteligencia local y el análisis de combate.',
        'Pulsa − para plegar el combate y + para volver a ver el resumen actualizado. Puedes seguir seleccionando sistemas.',
        '<b>Ficha junto al sistema</b>: al pulsar un sistema con muertes en la última hora se abre a su lado una ficha con el combate de allí, las cinco últimas muertes (corporación de la víctima, número de atacantes) y los gangs que pasaron. En el móvil la ficha aparece en la parte baja del mapa. Un sistema con un combate o un gang itinerante abre la ventana Muertes en vivo directamente en ese combate o gang, desplegado; en el móvil, sin la ficha. <b>Abrir en Muertes en vivo</b>, al pie de la ficha, hace lo mismo.',
        '<b>Combates</b>: seis o más naves perdidas en un sistema sin pausas de más de 10 minutos y pérdidas en ambos bandos forman un combate; con pérdidas de un solo bando hacen falta 15 naves. Un combate de más de una hora cuenta desde su primera muerte (hasta 6 horas). Un combate en curso lleva un anillo rojo y encima una pequeña tabla, con el nombre del sistema arriba y una fila por bando debajo, como «Equipo A · 34 pilotos · 9 perdidas · 1,4B» sobre «Equipo B · 21 pilotos · 6 perdidas · 3,2B»; al pulsar la tabla se abre el detalle. Las filas dan los pilotos de cada bando, las naves que perdió ese bando y su valor. La ventana Muertes en vivo muestra cada combate en una línea con las mismas cifras; pulsa la línea para desplegarlo. Desplegado, y en la tarjeta junto a un sistema, se ponen los dos bandos lado a lado con pilotos, naves perdidas e ISK perdido; la barra de abajo es la proporción de naves perdidas. Una línea debajo nombra al bando que destruyó más, por ejemplo «Equipo B: 9 destruidas, 6 perdidas», así que la victoria del bando pequeño se ve enseguida. En la pestaña <b>Combates</b> de la ventana <b>Muertes en vivo</b> se ven las alianzas y corporaciones de cada bando, los pilotos, las naves e ISK perdidos y el informe de batalla en zKill. Junto al nombre del sistema va el ticker del dueño de la soberanía, o la seguridad en lowsec. Un combate en el que CONCORD destruyó al menos la mitad de las naves se marca Gank en vez de Combate, y uno de más de 100B destruidos brilla con un borde dorado.',
        '<b>Gangs en roaming</b>: los mismos pilotos en varios killmails dentro de 45 minutos forman un gang. Un gang con muertes en dos o más sistemas se dibuja como un camino con flecha. Un gang que entró en un combate y no tiene muertes después se muestra solo como ese combate. Su etiqueta da los pilotos: «Gang de 5», o «Solo» si es uno. Se muestran hasta 10 gangs que se movieron en los últimos 30 minutos; <b>Ver en el mapa</b> en la lista resalta uno.',
        '<b>Aviso en la ruta</b>: un gang en roaming en tu ruta o a 3 saltos de ella añade una línea roja <b>Gang en roaming cerca</b> a la ventana de ruta.',
        '<b>Grandes muertes</b>: las de más de 1000 M ISK se reúnen en la pestaña <b>Grandes muertes</b>; las de más de 20 000 M ISK salen también 5 minutos en la lista de avisos.',
        '<b>Aviso de gran combate</b>: actívalo en la ventana Muertes en vivo y elige el número de naves (10 a 200) y la cifra de ISK (5000 M a 300 000 M) a partir de los que un combate cuenta como grande; por defecto 30 naves o 20 000 M ISK.'
      ],
      tip: 'Funciona en la web y en la app. Al abrir por primera vez, la última hora se llena desde la muerte más reciente hacia atrás.' },
    { id: 'track', h: 'Seguir pilotos, corporaciones y alianzas',
      steps: [
        'Escribe el nombre completo de un personaje, corporación o alianza en la ventana <b>Seguimiento</b> y pulsa <b>Seguir</b>. El botón <b>Seguir</b> junto a los nombres en las listas de combates y gangs hace lo mismo. Se pueden seguir hasta 50.',
        'Cuando aparecen en un killmail, las muertes y pérdidas se acumulan en la lista y el mapa une con una línea del color de cada nombre los sistemas por los que pasaron; el cuadro de color junto al nombre lo cambia. El registro guarda 24 horas.',
        'Activa <b>Avisarme cuando aparezcan en un killmail</b> para recibir notificaciones del navegador o de la app. Los avisos del mismo nombre se agrupan, uno cada 5 minutos.'
      ],
      tip: 'Solo se conocen los killmails: no si están conectados ni dónde están ahora. La lista y su registro se quedan en este dispositivo y solo contienen killmails leídos mientras la página o la app estaban abiertas.' },
    { id: 'discord', h: 'Avisos en Discord',
      steps: [
        'En Discord, abre el engranaje del canal que recibirá los avisos (<b>Editar canal</b>) y luego <b>Integraciones</b> → <b>Webhooks</b> → <b>Nuevo webhook</b>. Necesitas el permiso Gestionar webhooks en ese servidor.',
        'Abre el webhook nuevo, ponle nombre y pulsa <b>Copiar URL del webhook</b>. La dirección empieza por <code>https://discord.com/api/webhooks/</code>.',
        'En Cat\'s Eye, despliega <b>Avisos en Discord</b> bajo la ventana <b>Seguimiento</b>, pega la dirección y pulsa <b>Probar</b>. Si llega «Aviso de prueba.» al canal, ya está conectado.',
        'Desde ahora, todos los avisos que tengas activados (gatecamps, ganks y FW de marcadores, seguimiento, grandes combates) llegan también a ese canal. Vacía el campo para dejar de enviarlos.'
      ],
      tip: 'Cualquiera que tenga la dirección del webhook puede publicar en ese canal, así que no la compartas. Este dispositivo envía los avisos por sí mismo mientras la página o la app están abiertas, y la dirección se guarda solo aquí.' },
    { id: 'jump', h: 'Rutas de salto para capitales',
      steps: [
        'En la ventana de ruta de salto, elige la clase de nave (superacorazado, portanaves y nave auxiliar, carguero de salto y otras) y tu nivel de Calibración de motor de salto.',
        'Escribe inicio y destino en la ventana de ruta o fíjalos con clic derecho. Las paradas de la ventana de ruta valen también aquí: cada tramo va a la siguiente parada.',
        'En Pochven y Zarzakh no arranca el motor de salto, y en highsec tampoco salvo en cargueros de salto: un carguero de salto salta directamente desde highsec y solo no puede saltar hacia highsec. Si no, la ruta empieza con un <b>punto de partida</b> al que se llega por portales: de los sistemas a no más de 5 portales del más cercano, el que deja menos saltos. <b>Otros puntos de partida</b> compara portales con saltos. Los gatecamps y los sistemas low/null movidos del camino (100+ personajes en killmails en 7 días o 5+ pérdidas en la última hora) llevan un aviso; la elección no cambia.',
        'Aparecen dos rutas lado a lado. <b>Menos saltos</b> usa el menor número de saltos; <b>Por estaciones</b> atraca en cada parada. Hasta que elijas una, un carguero de salto ve Por estaciones y las demás naves Menos saltos.',
        '<b>Otros sistemas</b> junto a una parada la cambia por otro sistema al alcance de ambos vecinos.',
        '<b>Por portales y un salto</b>: la ventana muestra los sistemas a un salto de la primera parada o del destino, primero los de menos portales, cuántos de esos portales pasan por low o null y avisos de gatecamps y sistemas movidos. Un carguero de salto en highsec solo recibe sistemas de highsec a los que llega por portales de highsec, y puede compararlos con la ruta de salto directa de arriba. Desde lowsec o null la lista aparece cuando el objetivo está a 2 saltos o más; <b>Saltar desde aquí</b> lo convierte en punto de partida.',
        '<b>Comprobar cyno de emergencia</b>: escribe un sistema low o null y cada sistema de las rutas por portales se mide contra tu alcance de salto desde allí. Los que quedan fuera aparecen con su distancia.'
      ],
      ex: 'Un portanaves con nivel V de Jita a VFK-IV: en Jita no arranca el motor, así que primero son 6 portales hasta Aunenen. Desde allí, menos saltos son 2 saltos y 13,3 a. l. con 1 parada sin estación. Por estaciones son 3 saltos y 13,5 a. l., con atraque en cada parada.',
      img: ['jump'],
      tip: 'Los permisos de atraque en ciudadelas no son públicos, así que marca los sistemas con tus estructuras con clic derecho → <b>Marcar como atracable</b>, o cuenta como atracable toda la soberanía de una coalición. Otra opción salta las paradas donde un superacorazado lancer salió en killmails en los últimos 30 días.' },
    { id: 'system', h: 'La ficha del sistema',
      p: ['Haz clic en un sistema y su ficha se abre a la derecha.'],
      list: [
        'Bajo las distancias a los centros comerciales, despliega el marcador para editar el color y la nota o la lista de pilotos para comparar 7 y 90 días.',
        '<b>Instalaciones</b>: planetas por tipo, lunas, cinturones, estaciones NPC con sus servicios (reparación, clonación, reprocesamiento en %, tienda de PL y más) y niveles de agentes de misión.',
        '<b>Actividad</b>: muertes y saltos de la última hora, cuántos pilotos salieron en killmails en 7 y 90 días y saltos hasta los hubs.',
        '<b>Soberanía</b>: la alianza propietaria y su ADM. Un clic en ADM muestra los índices militar, de industria y estratégico, el día desde el que se posee y si es la capital de la alianza.',
        '<b>Horas de muertes</b>: muertes por día y hora en hora EVE, las alianzas y corporaciones que más matan y los portales más peligrosos.'
      ],
      img: ['system', 'kills'],
      tip: 'Los nombres de alianzas, corporaciones y lugares abren zKillboard. Junto al dueño de la soberanía y en la fila <b>Otras herramientas</b> de abajo: Dotlan, EveWho y zKillboard.' },
    { id: 'modes', h: 'Modos del mapa y leyenda',
      list: [
        '<b>Seguridad</b>, <b>Soberanía</b> y <b>Coaliciones</b> colorean el mapa por zonas. El modo coaliciones asigna las alianzas por las killmails compartidas en 90 días. Los nombres de las coaliciones siguen el mapa de coaliciones de verite.space, y sus alianzas principales se ajustan a él cada día. Las alianzas que ese mapa muestra neutrales tampoco se unen por killmails.',
        '<b>Muertes 7 d</b>, <b>Muertes 90 d</b> y <b>Última hora</b> muestran la actividad con círculos más grandes y más rojos. La escala de abajo a la izquierda da las cifras reales.',
        '<b>Balizas CRAB (7 días)</b> en la lista <b>Última hora</b> marca los sistemas donde se destruyó una Baliza de análisis rebelde de CONCORD según los killmails de los últimos 7 días. Los dueños suelen destruir su baliza al terminar, así que muestra dónde se hacen CRAB. Un anillo brillante indica un killmail de baliza en el feed en vivo de la última hora; la información del sistema da las cifras de 7 y 90 días y quién los hace más. Una baliza activa no aparece en ESI.',
        '<b>FW</b> muestra los ocupantes y lo cerca que está cada sistema de cambiar de manos; <b>Marcadores</b> muestra solo tus colores.',
        '<b>FW</b> e <b>Insurgencias</b> son dos botones de la barra superior, y los dos abren la ventana <b>Guerra de facciones</b>. El selector de arriba de esa ventana hace lo mismo. Ocupación muestra dónde combaten ahora las milicias (anillo rojo: 15 min, ámbar discontinuo: 1 hora), los cambios en puntos de victoria de las actualizaciones de ESI cada 30 minutos (triángulos), el balance de los frentes y las corporaciones de milicia. Insurgencias muestra las fases de corrupción y represión y las bases de operaciones de avanzada del Cártel de los Ángeles y los Piratas Guristas.',
        'En la ventana de leyenda, un clic en la fila de una coalición o alianza apaga y enciende su color.'
      ],
      img: ['modes'] },
    { id: 'agents', h: 'Buscar agentes',
      steps: [
        'En el buscador de agentes, elige una división (seguridad, distribución, minería), un nivel, una facción o corporación y highsec, lowsec o nullsec.',
        'Las estaciones NPC que encajan salen de la más cercana a la más lejana desde el sistema seleccionado y se marcan en el mapa con rombos violetas. El botón <b>Agentes</b> de «Capas» los muestra u oculta. Junto a cada rombo aparece el número de agentes que coinciden en ese sistema, como L4 ×3.',
        'La etiqueta PL indica que la tienda de PL de la corporación del agente está en la misma estación. La división <b>Tiendas de PL</b> busca solo sitios donde gastar PL. Con <b>Estaciones NPC</b> se buscan estaciones NPC sin importar sus agentes. Con Facción en Cualquiera, primero sale la estación más cercana de cada facción, una línea por facción.'
      ],
      ex: 'Agentes de seguridad de nivel 4 del Estado Caldari en highsec: 104 estaciones.',
      img: ['agents'] },
    { id: 'chain', h: 'Cadena de agujeros de gusano (alfa)',
      steps: [
        'La pestaña <b>Cadena</b> de arriba está en prueba alfa. La pantalla y el guardado pueden cambiar, así que guarda las cadenas importantes en un archivo con <b>Exportar</b>.',
        'Inicia sesión y activa <b>Registro automático</b>: cuando un personaje conectado salta por un agujero de gusano, el sistema y el enlace entran en la cadena en 10 segundos. Para hacerla a mano, busca el nombre de un sistema y añádelo (o haz clic derecho en un hueco vacío del tablero para ponerlo ahí); luego haz clic derecho en un sistema (pulsación larga en el móvil) y elige <b>Unir con…</b>.',
        'Al hacer clic en un sistema verás a la derecha (abajo en el móvil) su clase, efecto, estáticos y las muertes y saltos recientes. Copia en el juego la lista del escáner de sondas con Ctrl+A, Ctrl+C y pégala para añadir firmas; al pegarla otra vez se quitan las que ya no están. Pasa el ratón por el cuadrado de color del efecto de un sistema para ver sus valores; la ventana del sistema a la derecha los muestra siempre.',
        'Al hacer clic en un enlace puedes anotar el tipo de agujero, el tamaño de nave, la masa y el fin de vida (EOL). Al elegir el tipo, los estáticos del sistema salen primero. Cuando un personaje conectado salta un enlace, la nave, su masa y la hora quedan en ese enlace, y cuando la masa pasada la deja Reducida o Crítica con seguridad (contando el ±10 % del agujero), el estado de masa cambia solo. También puedes cambiarlo a mano.',
        'El menú del clic derecho tiene <b>Renombrar</b>, para llamar a J213429 «Casa del gato», además de <b>Base</b> y <b>Fijar</b>. Un sistema fijado no se mueve, sobrevive a la limpieza de caducados y a <b>Borrar todo</b>, y no se puede eliminar.',
        'Ctrl+rueda o dos dedos hacen zoom, y <b>Ajustar</b> encaja toda la cadena en pantalla. En pantallas altas como las de un móvil la cadena va de arriba abajo.',
        'El menú del clic derecho también da a un sistema una <b>Marca de color</b> que hace brillar su recuadro: azul seguro, verde aliado, amarillo precaución, rojo peligro, violeta otro. El menú de un enlace fija la masa (<b>Reducida</b>, <b>Crítica</b>) y la vida: <b>EOL</b> menos de 4 horas o <b>Super EOL</b> menos de 1 hora, en la línea con el tiempo restante; una línea super EOL parpadea. Un enlace se cierra solo 48 horas después de encontrarlo (antes si su tipo dura menos), un EOL 4 horas después de marcarlo y un super EOL tras 1 hora. Basta con seis cifras para añadir un agujero: 105443 es J105443. El mismo menú marca una <b>Burbuja</b> en el agujero de cualquiera de los dos sistemas, con una burbuja roja en ese extremo. Las líneas giran en ángulo recto: los enlaces de un sistema bajan por un tronco y se ramifican hacia cada sistema.',
        'Con Mayús pulsada, arrastra sobre el espacio vacío para elegir todos los sistemas del recuadro (con Ctrl o Cmd se suman a los elegidos); Mayús o Ctrl (Cmd en Mac) con un clic añade o quita uno, y Ctrl+A elige todos. Arrastra uno de los elegidos para moverlos juntos. Con clic derecho los fijas, liberas, marcas con color o eliminas todos, o pulsa Supr. Un clic derecho en el tablero vacío también ofrece eliminar, con el número (por ejemplo <b>Eliminar 7</b>). <b>Deshacer</b> en el mensaje, o Ctrl+Z, recupera lo eliminado o vaciado. Se pueden deshacer una a una las últimas 10 eliminaciones, y se guardan 48 horas aunque recargues o reinicies la app.',
        'Arrastra el espacio vacío con cualquier botón del ratón para moverte por el tablero. En el móvil, arrastra con un dedo y mantén pulsado un sitio vacío para elegir con recuadro. Los sistemas se ajustan a una cuadrícula invisible para que filas y columnas queden alineadas; con Alt al arrastrar se colocan libremente.',
        'Con la capa <b>Cadena</b> activa en el mapa, las rutas pueden pasar por la cadena y sus salidas llevan un doble anillo.',
        'Entra en una sala compartida y activa <b>Compartir en sala</b>: quienes lo activan combinan sus cadenas. En un mismo sistema gana el cambio más reciente y cada dispositivo guarda su propia disposición. Al entrar en una sala se activa solo; si lo desactivas, queda desactivado en ese dispositivo. <b>Actualizar</b> en la barra vuelve a leer posiciones, muertes y saltos y pide a la sala al momento las cadenas y personajes de todos.'
      ],
      tip: 'La cadena se guarda solo en este dispositivo. Con Registro automático la ubicación se lee también con la página en segundo plano. Solo con Compartir en sala activo la cadena (sistemas, enlaces, firmas y los nombres que pusiste) pasa por el relé público, cifrada con el código de la sala. También envía el nombre, el sistema y la nave de cada personaje tuyo conectado, que los demás ven en la pestaña <b>Ahora mismo</b> del panel del sistema. Los estáticos vienen de anoik.is.' },
    { id: 'market', h: 'Leer el mercado',
      steps: [
        'La pestaña <b>Mercado</b> se abre en el <b>panorama del mercado</b>. Bajo el título aparecen la hora de los precios de Jita y el último día del historial diario. Tarjetas del día: mayores movimientos (precio de venta en Jita en cada generación de la web frente a 24 horas antes), pico intradía (objetos ejecutados muy por encima de lo habitual en el libro de órdenes de The Forge en las horas desde la generación anterior de la web, con el lado ejecutado), picos de volumen (unidades del día frente a lo habitual) y precios de PLEX e inyectores de habilidades. Indicadores más lentos: la masa monetaria de ISK con fuentes y sumideros del informe económico mensual de Fenris y el índice de minerales. Al final, el mapa de calor de los objetos con más ISK negociado en The Forge por sector (casilla más grande, más ISK; verde sube y rojo baja en 24 horas o 7 días). Una casilla o una fila abre ese objeto.',
        'Abre la pestaña <b>Mercado</b> y busca un objeto. Funcionan todos los idiomas de la página y el inglés.',
        'Una tabla muestra venta, compra, margen, media negociada de 7 días, unidades al día y una valoración de fiabilidad para Jita, Amarr, Dodixie, Rens y Hek.',
        'Venta y compra son el precio del 2 % del volumen de un día recorriendo el libro de órdenes, no la primera orden suelta. Si arriba hay una orden pequeña, el precio lleva la marca <b>por volumen</b>.',
        'Un <b>!</b> marca un precio lejos de las operaciones reales de la última semana. Donde solo quedan órdenes trampa no se muestra margen.',
        'En <b>Comisiones</b> se ponen Contabilidad, Relaciones de correduría, prestigio y estación NPC o estructura de jugador; todos los márgenes los usan.'
      ],
      img: ['heat', 'market', 'book'],
      tip: 'Abajo, la pestaña Órdenes tiene un libro de órdenes como en el juego, y Historial de precios un gráfico diario con tabla. Pulsa ☆ en los objetos que miras a menudo para tenerlos en la lista de seguimiento.' },
    { id: 'haul', h: 'Beneficio por salto',
      steps: [
        'En la página de un objeto, elige nave y ruta encima de la tabla <b>Comprar en … y vender en otro hub</b>.',
        'Naves: nave de bloqueo, transporte del espacio profundo, carguero o carguero de salto. Rutas: la más corta por portales, solo highsec, con Thera y Turnur o con motor de salto.',
        '<b>A órdenes de compra</b> llena las órdenes de compra del otro hub desde el mejor precio. <b>Como orden de venta</b> vende como mucho el volumen de un día, a no más que la mediana de los máximos diarios de los últimos 7 días.',
        'Cada hub muestra saltos, unidades, beneficio, cuánto se llena la bodega y el beneficio por salto.'
      ],
      ex: 'Mobile Depot comprados en Jita a 1.427.000 y puestos a la venta en Amarr (137 al día) dejaron 88,68 M ISK tras comisiones. Un carguero de salto lo hace en 6 saltos, 14,78 M por salto; un transporte del espacio profundo por portales de highsec necesita 34 saltos, unos 2,61 M por salto.',
      img: ['haul'],
      tip: 'No se cuentan el combustible del carguero de salto, la fatiga de salto ni el riesgo en el camino. Los precios cambian, así que revisa otra vez antes de cargar.' },
    { id: 'assets', h: 'Mis activos y transacciones',
      steps: [
        'Elige las fechas inicial y final en Transacciones y selecciona un artículo para consultar las compras y ventas por fecha. En el mapa de activos, Jita → Ver lista filtra por ese sistema. Los datos DEMO son ficticios.',
        'Mapa de activos activa la capa de activos. Si abriste la lista de un solo sistema, volverás a él.',
        'Inicia sesión, abre la pestaña <b>Mercado</b> y pulsa <b>Mis activos</b> a la izquierda. La primera vez aparece <b>Iniciar sesión con acceso a activos y cartera</b>: púlsalo una vez por personaje y acepta.',
        'Arriba aparece el patrimonio estimado: valor de los objetos más el saldo de las carteras, con el cambio desde el último registro. El gráfico <b>Evolución del patrimonio</b> suma un punto cada día que se abre esta página y muestra 7, 30 o 90 días. La barra <b>Distribución</b> de al lado reparte el total por grupo de mercado, lugar o personaje. También suma el <b>Depósito de mercado</b> de tus órdenes de compra, y los objetos puestos a la venta cuentan con la marca <b>pedido de venta</b>.',
        '<b>Por objeto</b> suma el mismo objeto de todos los lugares y muestra cantidad, precio unitario, valor y peso; pulsa el número de lugares para ver dónde está. <b>Por lugar</b> es la lista por estación y estructura. La búsqueda acepta un objeto o un lugar, y el nombre de un sistema lo abre en el mapa. Los objetos en la seguridad de los bienes aparecen agrupados arriba como <b>Seguridad de los bienes</b>. <b>Ver solo estos</b>, en la línea superior, deja solo esos objetos y, con varios personajes, indica de quién son. ESI no da la estructura original ni el tiempo restante: consúltalos en la ventana de activos del juego.',
        '<b>Transacciones</b> muestra lo vendido y comprado en los últimos 7 o 30 días, el neto y el saldo de la cartera, con barras diarias debajo: ventas sobre la línea, compras bajo ella. <b>Por objeto</b> da la compra media, la venta media y el margen realizado de cada objeto; <b>Operaciones</b> agrupa las operaciones por día. ESI guarda solo unos 30 días.',
        '<b>Contratos</b>, a la izquierda, muestra lo que tus personajes publicaron, recibieron o aceptaron en los últimos 30 días: tipo, estado, precio o recompensa y garantía, la otra parte, el lugar y el tiempo restante. Las pestañas <b>Activos</b> y <b>Terminados</b> los separan, y un clic en una fila muestra lo que contiene. La primera vez, pulsa <b>Iniciar sesión con acceso a contratos</b> una vez por personaje.',
        'Activa <b>Mis activos</b> en <b>Capas</b> del mapa y cada sistema con activos tendrá un cuadrado dorado y una cifra como 12.3B. La línea <b>Mis activos</b> de la ficha del sistema reduce la lista del mercado a ese sistema. Desde 1B la cifra se vuelve azul y desde 1T brilla en dorado. Los activos en agujeros de gusano y en Thera no tienen sitio en el mapa, así que aparecen en el recuadro <b>Activos en agujeros de gusano</b>, en el hueco junto a las regiones jove.'
      ],
      img: ['assetmap', 'assetlist'],
      tip: 'Los valores usan los precios medios de Fenris, la misma base que la estimación de la ventana de activos del juego. Las copias de plano cuentan 0. Los activos en una estructura sin acceso salen como estructura sin nombre. La evolución del patrimonio se guarda solo en este dispositivo, así que el PC y el móvil tienen gráficos distintos. El servidor del juego renueva la lista de activos una vez por hora. Si pulsas Actualizar antes, te dice cuándo llega la siguiente.' },
    { id: 'draw', h: 'Dibujar y salas compartidas',
      steps: [
        'El lápiz a la izquierda del mapa abre las herramientas de dibujo. Las líneas y flechas se ajustan a los sistemas, y los dibujos se quedan en su sitio al mover o hacer zoom. El círculo envuelve el recuadro que arrastras, así que todos los sistemas del recuadro quedan dentro. El rectángulo y el triángulo siguen el mismo recuadro.',
        'Pulsa el icono de personas de arriba y <b>Crear sala</b> para obtener un código. Envía el código o el enlace y todos dibujan en el mismo mapa.',
        'Mientras estás en una sala, el icono muestra cuántos hay. Los dibujos pasan cifrados con el código de sala por un relay público que no guarda nada.'
      ],
      img: ['draw'],
      tip: 'Si tu alianza tiene su propio relay, pon su dirección wss:// en <b>Relay propio</b> dentro de la ventana de la sala.' },
    { id: 'login', h: 'Inicio de sesión (opcional)',
      p: ['El mapa, las rutas, los precios públicos y las calculadoras se pueden usar sin iniciar sesión. Los activos personales, las transacciones de la cartera y los contratos requieren EVE SSO y los permisos correspondientes.'],
      steps: [
        'Pulsa <b>Acceso EVE (opcional)</b> arriba. La ventana muestra qué se lee y cómo hacer lo mismo sin sesión. <b>Acceder con EVE Online</b> abre la página de inicio de sesión de Fenris.',
        'Elige el personaje en la página de Fenris y aprueba los ocho permisos; vuelves al mapa. El botón muestra ahora el nombre del personaje.',
        'En la misma ventana puedes añadir o cambiar de personaje. <b>Salir</b> quita un personaje y revoca su token en Fenris.'
      ],
      list: [
        '<b>Ubicación</b>: mientras el personaje está conectado, el mapa marca tu sistema y <b>Desde mi ubicación</b> en la ventana de ruta rellena el inicio. Los avisos a 3 saltos cuentan desde ti. Con el botón de diana a la izquierda del mapa (<b>Seguir mi ubicación</b>) activado, el mapa va contigo en cada salto. Empieza activado; púlsalo otra vez para apagarlo.',
        '<b>A casa</b>: cada personaje guarda un sistema de casa. Haz clic derecho en un sistema del mapa o de la cadena y elige <b>Fijar como mi casa</b>, o usa <b>Cambiar</b> en el menú del personaje arriba. <b>A casa</b> en la ventana de ruta o en el menú del clic derecho busca el camino desde donde estás hasta tu casa. Si tu casa es un agujero de gusano, usa los enlaces de la pestaña Cadena: la ruta por portales hasta la entrada y luego los agujeros en orden con sus firmas.',
        '<b>Nave, habilidades, fatiga</b>: la ventana Ruta de salto recibe la clase de nave, el nivel de Calibración de motor de salto y el tiempo restante de fatiga. Las comisiones de la pestaña Mercado toman Contabilidad y Relaciones de correduría de tus habilidades; <b>Cargar mis habilidades</b>, en Comisiones, las vuelve a leer. <b>Cargar mi prestigio</b> pide un permiso más y luego rellena el prestigio con la corporación y la facción dueñas de cada centro.',
        '<b>Puntos de ruta</b>: cada ruta tiene <b>Enviar al piloto automático</b>, y <b>Fijar destino en el juego</b> en el menú del clic derecho envía un solo sistema. Las rutas con tramos por agujeros de gusano no se pueden enviar.',
        '<b>Killmails</b>: la ventana Análisis de combate muestra tus muertes y pérdidas recientes y las que coinciden con el combate elegido.',
        '<b>Órdenes de mercado</b>: <b>Mis órdenes</b> en la pestaña Mercado toma tus órdenes del juego y comprueba cada 5 minutos si vas primero o te han rebajado. El botón de arriba en <b>Mis órdenes</b> desactiva los avisos de rebaja. Las órdenes del mismo artículo en el mismo lugar que solo cambian de precio van en una fila; púlsala para desplegarlas. En el libro de órdenes tus órdenes llevan borde y la marca <b>Mía</b>. <b>Mis activos</b> lee las mismas órdenes para contar los objetos a la venta y el depósito de las órdenes de compra.',
        '<b>Activos y cartera</b>: Mis activos y Transacciones en la pestaña Mercado y la capa <b>Mis activos</b> del mapa. Este acceso se acepta aparte la primera vez que abres uno de ellos, y también lee los nombres de las estructuras donde tienes activos.'
      ],
      tip: 'Los tokens se quedan en este dispositivo y solo van a Fenris. El permiso de prestigio solo se pide desde «Cargar mi prestigio» en Comisiones. El acceso a activos y cartera también se pide aparte, la primera vez que abres Mis activos o Transacciones. No hay permisos de correo, contactos ni corporación. Sin sesión, escribe tú el inicio, la nave, el nivel y la fatiga, y para Mis órdenes pon tu precio en la página del objeto.' },
    { id: 'save', h: 'Guardado, web y app de escritorio',
      list: [
        'Activa ⚙ → Interfaz compacta. En el móvil se pliegan el menú y los detalles y queda visible la búsqueda. Usa ☰ Menú y el botón inferior por separado. El dispositivo recuerda los ajustes. Abajo se ven las vistas normal y compacta.',
        'Los colores de marcadores, los sistemas evitados, las rutas guardadas, los dibujos y los ajustes se quedan en este dispositivo.',
        'La web carga datos frescos al abrirla y luego cada 5 minutos (Thera y Turnur cada 5 minutos, las cifras de ESI cada hora); las cifras de killmails se recalculan cada 3 horas. Tras una visita, la página también abre sin conexión, con los datos de esa visita. Desde el menú del navegador se puede instalar como aplicación (en el móvil, Añadir a pantalla de inicio). Con conexión lenta, la página guardada aparece a los 4 segundos.',
        'La app de escritorio (Windows, macOS, Linux) hace lo mismo, lee cada 30 minutos 90 días de killmails en tu PC y sin conexión abre con los últimos datos.',
        'El idioma se cambia arriba a la derecha: coreano, inglés, ruso, japonés, alemán, español y francés.',
        'El engranaje de arriba abre los <b>Ajustes</b>. Allí el <b>Tema de color</b> cambia entre Grafito, Clásico y Claro (un tema luminoso para el día), con un acento del color de una de las cuatro facciones imperiales y el <b>Modo para daltónicos</b>, que muestra la seguridad en azul (highsec), naranja (lowsec) y morado (nullsec). El <b>Tamaño del texto</b> (Grande, Más grande) agranda el texto de los paneles y los nombres del mapa. <b>Invertir el zoom de la rueda</b> invierte el sentido de la rueda. En <b>Nombres importantes</b> eliges otro idioma solo para los nombres de sistemas, regiones, objetos y naves, por ejemplo la interfaz en coreano con nombres en inglés. La búsqueda acepta los dos idiomas.',
        '<b>Mostrar</b>, en la misma ventana, quita uno a uno los modos del mapa, las capas y las fichas que no uses. <b>Simple</b> deja Seguridad, Soberanía, Ruta y la leyenda; <b>Mostrar todo</b> lo devuelve todo. Lo apagado tampoco descarga nada: sin Thera, Turnur y la ventana de agujeros de gusano no se consulta EVE-Scout, y sin FW no se piden las estadísticas de FW, las clasificaciones de milicias ni el estado de las insurgencias. Tampoco salen los avisos de FW ni las filas de FW de la ficha del sistema. Con todas las capas apagadas, su recuadro se va también.'
      ],
      img: ['phone', 'compact'],
      tip: 'Cuando sale una versión nueva, el número de versión junto al nombre en la app de escritorio se vuelve ámbar; haz clic para descargarla.' },
    { id: 'faq', h: 'Preguntas',
      qa: [
        ['SmartScreen avisa al abrir la app de Windows.', 'La app aún no tiene firma de código. Elige <b>Más información</b> y luego <b>Ejecutar de todas formas</b>. Cada versión publica hashes SHA256 para comparar. Desde la 2.7.0 los archivos llevan también procedencia de compilación de GitHub Actions: <code>gh attestation verify</code> muestra que se compilaron a partir del código del repositorio.'],
        ['macOS no abre la app la primera vez.', 'La app no está notarizada por Apple. Ve a <b>Ajustes del Sistema</b> → <b>Privacidad y seguridad</b> y elige <b>Abrir igualmente</b>. En Terminal, <code>xattr -dr com.apple.quarantine /Applications/CatsEye.app</code> hace lo mismo.'],
        ['La insignia dice «hace 40 min» en vez de EN VIVO.', 'Pasados 15 minutos, la insignia muestra la antigüedad de los datos. Pulsa el icono de actualizar. Durante el mantenimiento diario de ESI a las 11:00 UTC puede fallar, y el mapa usa mientras tanto los últimos datos.'],
        ['Mi ciudadela no cuenta como atracable.', 'El acceso a estructuras no se lee, ni siquiera con sesión, así que solo las estaciones NPC cuentan por sí solas. Usa clic derecho → <b>Marcar como atracable</b>.'],
        ['Un precio lleva un !', 'Está lejos de las operaciones reales de la última semana; casi seguro es una orden trampa pequeña.'],
        ['¿Cómo pongo mi banner en la app?', 'Valen corporaciones y alianzas, webs sobre EVE, canales de YouTube y directos. Envía una imagen de 1200×200 con un enlace o un canal del juego a <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.'],
        ['¿Dónde mando fallos e ideas?', 'Por correo dentro del juego a Enso Mighty o a <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>. En el PC, al pulsar la dirección de correo abajo a la izquierda se abre el formulario de errores en la ventana de avisos, donde eliges Error, Sugerencia, Consulta u Otro. En el móvil, la pestaña <b>Avisos · Parches · Errores</b>, sobre la leyenda abajo a la izquierda del mapa, abre la misma ventana, y tocar la dirección de correo también lleva al informe de errores.']
      ] }
  ]
};
