(window.WCGuide = window.WCGuide || {}).es = {
  title: "Guía de Cat's Eye",
  sub: 'Cómo usar cada parte, con ejemplos reales. Los números de los ejemplos son datos del 2 de diciembre de 2026, así que al abrir el mapa serán un poco distintos.',
  open: 'Abrir el mapa', toc: 'Contenido', ex: 'Ejemplo', tip: 'Consejo', lang: 'Idioma',
  sections: [
    { id: 'start', h: 'Primeros pasos',
      p: ['Cat\'s Eye existe como página web sin instalación y como app de Windows que lee 90 días de killmails en tu propio PC. Las dos se ven igual.'],
      list: [
        'La <b>barra superior</b> tiene las pestañas Mapa y Mercado, los modos del mapa (seguridad, soberanía, coaliciones, muertes, última hora, FW, marcadores) y las capas (gatecamps y ganks, Thera, Turnur, combates de soberanía, salidas de Pochven).',
        '<b>Arriba a la derecha</b>, la insignia EN VIVO dice lo recientes que son los datos; al pulsarla muestra de qué hora es cada parte y la hora del servidor (EVE). El icono de una persona con un número es cuánta gente tiene Cat\'s Eye abierto, el de dos personas es la sala compartida, la flecha circular actualiza y el signo de interrogación abre esta guía.',
        '<b>A la izquierda del mapa</b>: acercar y alejar, mapa completo, volver a Jita y las herramientas de dibujo (lápiz).',
        'El <b>panel derecho</b> apila ventanas como la ficha del sistema, la ruta y la ruta de salto. Los botones de arriba del panel llevan directo a cada ventana.'
      ],
      img: ['screen'],
      tip: 'En el móvil el panel derecho baja a la parte inferior de la pantalla, y una pulsación larga sobre un sistema abre el menú del clic derecho.' },
    { id: 'route', h: 'Planear una ruta por portales',
      steps: [
        'Escribe el inicio en la casilla <b>Inicio</b> de la ventana de ruta, o haz clic derecho en un sistema del mapa (pulsación larga en el móvil) y elige <b>Fijar como inicio</b>. El buscador de arriba también encuentra sistemas; en el PC, la tecla <b>/</b> te lleva directo a él. <b>?</b> abre la lista de teclas y acciones del ratón.',
        'El destino igual: escríbelo en la casilla <b>Destino</b> o haz clic derecho en el sistema y elige <b>Fijar como destino</b>.',
        'La ventana de ruta muestra la ruta más corta y una más segura. La más segura cuenta cada sistema lowsec, nullsec o de agujero de gusano como 10.000 saltos, así que solo entra ahí si no hay otra conexión.',
        'Bajo cada ruta, una fila de cuadros muestra cada sistema del inicio al destino en su color de seguridad; un borde rojo marca un campeo y una barra un paso por agujero de gusano. Un cuadro abre ese sistema.',
        'Para que las rutas no pasen por un sistema, elige <b>Evitar en rutas</b> en su menú.',
        '<b>Guardar ruta</b> te deja revisar la misma ruta más tarde con datos frescos, y <b>Copiar como texto</b> da un texto para pegar en Discord. <b>Copiar enlace</b> da una dirección que abre la misma ruta a quien la pulse; el mismo botón en la ficha del sistema abre ese sistema. El enlace también lleva la nave de salto, JDC, tamaño de nave para agujeros de gusano y sistemas evitados, y Copiar como texto termina con el mismo enlace.'
      ],
      ex: 'De Jita a Amamake, la ruta más corta fue de 12 saltos, dos de ellos por Thera: entrada por la señal SAI-210 en Faurent, warp a JAO-735 dentro de Thera y salida por QOF-456 en Eystur. La ruta más segura, por highsec, fue de 27 saltos.',
      img: ['route'],
      tip: 'Los atajos por agujero de gusano solo usan agujeros abiertos ahora y que admiten tu nave. El tamaño se elige en la ventana de ruta en <b>Tamaño de mi nave</b>. <b>A Thera</b> y <b>Desde Thera</b> fijan Thera como destino o inicio.' },
    { id: 'camps', h: 'Comprobar gatecamps y ganks',
      p: ['El mapa lee el feed de muertes en vivo de zKillboard para todos los sistemas lowsec y nullsec. Las muertes nuevas llegan en segundos y, al abrir la página, se lee la última hora desde la muerte más reciente hacia atrás. Solo cuenta como muerte en portal la que ocurre a menos de 300 km de un portal estelar.'],
      list: [
        '<b>Rojo</b>: 2 o más muertes en un portal en 30 minutos, o una muerte con 4 o más pilotos en 15. Tómalo como un campeo. Las marcas rojas salen en todo el mapa, aunque no haya ruta.',
        '<b>Ámbar</b>: alguna muerte en un portal en la última hora. Las marcas ámbar salen al acercar, en la ruta y en el sistema seleccionado.',
        '<b>Movido a esta hora</b>: cuántas muertes suele haber en ese sistema este día de la semana a esta hora, aunque ahora nadie esté campeando.',
        '<b>Ganks</b>: en highsec el mismo feed marca los ganks con una mira en lugar de un triángulo. Un gank es una muerte que zKillboard marca como ganked, o una muerte cuyo atacante fue destruido por CONCORD en el mismo sistema en menos de 5 minutos. Rojo si hubo uno en los últimos 15 minutos o 2 en 30, ámbar en la última hora. La ficha del sistema muestra cada uno con la nave, el ISK perdido y los atacantes, con enlace al killmail.',
        '<b>Avisos de marcadores</b>: actívalos en la ventana Marcadores y recibirás un aviso cuando un sistema low o null de tus marcadores se ponga en rojo por un gatecamp, o uno de highsec por un gank. Funcionan mientras la página o la app estén abiertas, también desde una pestaña en segundo plano. Un clic en el aviso abre el sistema.'
      ],
      ex: 'Hacia las 08:55 hora EVE del miércoles 2 de diciembre, Amamake no tenía campeo, pero a esa hora suele haber unas 12 muertes. Un sitio así merece cuidado aunque no haya marca roja.',
      tip: 'El botón de la capa <b>Gatecamps y ganks</b> muestra cuántas marcas rojas hay.' },
    { id: 'intel', h: 'Intel de local',
      steps: [
        'En el juego, haz clic en la lista de miembros del local y cópiala entera con Ctrl+A, Ctrl+C.',
        'Pégala en la ventana <b>Intel de local</b>, bajo Marcadores en el panel derecho, y pulsa <b>Comprobar</b>. También sirve un registro del chat: se toman los nombres de quien habla.',
        'Los pilotos salen agrupados por alianza, o por corporación si no hay alianza, los más grandes primero. Las corporaciones NPC comparten una línea.',
        'Los tres grupos más grandes muestran los cinco sistemas donde más han matado últimamente, según las estadísticas de zKillboard. Un clic abre el sistema en el mapa.',
        'Con <b>Gatecamps y ganks</b> activado, también dice cuántos aparecen en killmails de gatecamps o ganks de la última hora.'
      ],
      tip: 'Los nombres solo se envían al ESI de CCP para consultar su afiliación y no se guardan en ningún sitio.' },
    { id: 'jump', h: 'Rutas de salto para capitales',
      steps: [
        'En la ventana de ruta de salto, elige la clase de nave (superacorazado, portanaves y nave auxiliar, carguero de salto y otras) y tu nivel de Calibración de motor de salto.',
        'Escribe inicio y destino en la ventana de ruta o fíjalos con clic derecho.',
        'En highsec, Pochven y Zarzakh no arranca el motor de salto. Entonces la ruta empieza con un <b>punto de partida</b> al que se llega por portales: de los sistemas a no más de 5 portales del más cercano, el que deja menos saltos. <b>Otros puntos de partida</b> compara portales con saltos.',
        'Aparecen dos rutas lado a lado. <b>Menos saltos</b> usa el menor número de saltos; <b>Por estaciones</b> atraca en cada parada.',
        '<b>Otros sistemas</b> junto a una parada la cambia por otro sistema al alcance de ambos vecinos.',
        '<b>Por portales y un salto</b>: si el inicio está en highsec, donde no arranca el motor de salto, la ventana muestra los sistemas a un salto del destino, primero los de menos portales, y cuántos de esos portales pasan por low o null.',
        '<b>Comprobar cyno de emergencia</b>: escribe un sistema low o null y cada sistema de las rutas por portales se mide contra tu alcance de salto desde allí. Los que quedan fuera aparecen con su distancia.'
      ],
      ex: 'Un portanaves con nivel V de Jita a VFK-IV: en Jita no arranca el motor, así que primero son 6 portales hasta Aunenen. Desde allí, menos saltos son 2 saltos y 13,3 a. l. con 1 parada sin estación. Por estaciones son 3 saltos y 13,5 a. l., con atraque en cada parada.',
      img: ['jump'],
      tip: 'Los permisos de atraque en ciudadelas no son públicos, así que marca los sistemas con tus estructuras con clic derecho → <b>Marcar como atracable</b>, o cuenta como atracable toda la soberanía de una coalición. Otra opción salta las paradas donde un superacorazado lancer salió en killmails en los últimos 30 días.' },
    { id: 'system', h: 'La ficha del sistema',
      p: ['Haz clic en un sistema y su ficha se abre a la derecha.'],
      list: [
        '<b>Instalaciones</b>: planetas por tipo, lunas, cinturones, estaciones NPC con sus servicios (reparación, clonación, reprocesamiento en %, tienda de PL y más) y niveles de agentes de misión.',
        '<b>Actividad</b>: muertes y saltos de la última hora, cuántos pilotos salieron en killmails en 7 y 90 días y saltos hasta los hubs.',
        '<b>Soberanía</b>: la alianza propietaria y su ADM. Un clic en ADM muestra los índices militar, de industria y estratégico, el día desde el que se posee y si es la capital de la alianza.',
        '<b>Horas de muertes</b>: muertes por día y hora en hora EVE, las alianzas y corporaciones que más matan y los portales más peligrosos.'
      ],
      img: ['system', 'kills'],
      tip: 'Los nombres de alianzas, corporaciones y lugares abren zKillboard. Junto al dueño de la soberanía y en la fila <b>Otras herramientas</b> de abajo: Dotlan, EveWho y zKillboard.' },
    { id: 'modes', h: 'Modos del mapa y leyenda',
      list: [
        '<b>Seguridad</b>, <b>Soberanía</b> y <b>Coaliciones</b> colorean el mapa por zonas. El modo coaliciones asigna las alianzas por las killmails compartidas en 90 días.',
        '<b>Muertes 7 d</b>, <b>Muertes 90 d</b> y <b>Última hora</b> muestran la actividad con círculos más grandes y más rojos. La escala de abajo a la izquierda da las cifras reales.',
        '<b>FW</b> muestra los ocupantes y lo cerca que está cada sistema de cambiar de manos; <b>Marcadores</b> muestra solo tus colores.',
        'Los botones de arriba de la leyenda de FW cambian entre <b>Ocupación</b> e <b>Insurgencias</b>. Ocupación muestra dónde combaten ahora las milicias (anillo rojo: 15 min, ámbar discontinuo: 1 hora), los cambios en puntos de victoria de las actualizaciones de ESI cada 30 minutos (triángulos), el balance de los frentes y las corporaciones de milicia. Insurgencias muestra las fases de corrupción y represión y las bases de operaciones de avanzada del Cártel de los Ángeles y los Piratas Guristas.',
        'En la ventana de leyenda, un clic en la fila de una coalición o alianza apaga y enciende su color.'
      ],
      img: ['modes'] },
    { id: 'agents', h: 'Buscar agentes',
      steps: [
        'En el buscador de agentes, elige una división (seguridad, distribución, minería), un nivel, una facción o corporación y highsec, lowsec o nullsec.',
        'Las estaciones NPC que encajan salen de la más cercana a la más lejana desde el sistema seleccionado y se marcan en el mapa con rombos violetas.',
        'La etiqueta PL indica que la tienda de PL de la corporación del agente está en la misma estación. La división <b>Tiendas de PL</b> busca solo sitios donde gastar PL.'
      ],
      ex: 'Agentes de seguridad de nivel 4 del Estado Caldari en highsec: 104 estaciones.',
      img: ['agents'] },
    { id: 'market', h: 'Leer el mercado',
      steps: [
        'La pestaña <b>Mercado</b> se abre en el <b>panorama del mercado</b>. Arriba, mayores movimientos, picos de volumen (unidades del día frente a lo habitual) y precios de PLEX e inyectores de habilidades. Debajo, la masa monetaria de ISK con fuentes y sumideros del informe económico mensual de CCP y el índice de minerales. Al final, el mapa de calor de los objetos con más ISK negociado en The Forge por sector (casilla más grande, más ISK; verde sube y rojo baja en 1 o 7 días). Una casilla o una fila abre ese objeto.',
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
      ex: 'Mobile Depot comprados en Jita a 1.494.000 y puestos a la venta en Amarr (141 al día) dejaron 113,91 M ISK tras comisiones. Un carguero de salto lo hace en 6 saltos, 18,99 M por salto; un transporte del espacio profundo por portales de highsec necesita 34 saltos, unos 3,35 M por salto.',
      img: ['haul'],
      tip: 'No se cuentan el combustible del carguero de salto, la fatiga de salto ni el riesgo en el camino. Los precios cambian, así que revisa otra vez antes de cargar.' },
    { id: 'draw', h: 'Dibujar y salas compartidas',
      steps: [
        'El lápiz a la izquierda del mapa abre las herramientas de dibujo. Las líneas y flechas se ajustan a los sistemas, y los dibujos se quedan en su sitio al mover o hacer zoom.',
        'Pulsa el icono de personas de arriba y <b>Crear sala</b> para obtener un código. Envía el código o el enlace y todos dibujan en el mismo mapa.',
        'Mientras estás en una sala, el icono muestra cuántos hay. Los dibujos pasan cifrados con el código de sala por un relay público que no guarda nada.'
      ],
      img: ['draw'],
      tip: 'Si tu alianza tiene su propio relay, pon su dirección wss:// en <b>Relay propio</b> dentro de la ventana de la sala.' },
    { id: 'save', h: 'Guardado, web y app de Windows',
      list: [
        'Los colores de marcadores, los sistemas evitados, las rutas guardadas, los dibujos y los ajustes se quedan en este dispositivo. No hay inicio de sesión ni acceso por ESI.',
        'La web carga datos frescos al abrirla y luego cada 5 minutos (Thera y Turnur cada 5 minutos, las cifras de ESI cada hora); las cifras de killmails se recalculan cada 3 horas. Tras una visita, la página también abre sin conexión, con los datos de esa visita. Desde el menú del navegador se puede instalar como aplicación (en el móvil, Añadir a pantalla de inicio). Con conexión lenta, la página guardada aparece a los 4 segundos.',
        'La app de Windows hace lo mismo, lee cada 30 minutos 90 días de killmails en tu PC y sin conexión abre con los últimos datos.',
        'El idioma se cambia arriba a la derecha: coreano, inglés, ruso, japonés, alemán, español y francés.',
        'El círculo medio relleno de arriba cambia el <b>Tema de color</b>: Grafito o Clásico, un acento con el color de una de las cuatro facciones imperiales y el <b>Modo para daltónicos</b>, que muestra la seguridad en azul (highsec), naranja (lowsec) y morado (nullsec).',
        '<b>Mostrar</b>, en la misma ventana, quita uno a uno los modos del mapa, las capas y las fichas que no uses. Sin FW tampoco salen los avisos de FW ni las filas de FW de la ficha del sistema.'
      ],
      img: ['phone'],
      tip: 'Cuando sale una versión nueva, el número de versión junto al nombre en la app de Windows se vuelve ámbar; haz clic para descargarla.' },
    { id: 'faq', h: 'Preguntas',
      qa: [
        ['SmartScreen avisa al abrir la app de Windows.', 'La app aún no tiene firma de código. Elige <b>Más información</b> y luego <b>Ejecutar de todas formas</b>. Cada versión publica hashes SHA256 para comparar. Desde la 2.7.0 los archivos llevan también procedencia de compilación de GitHub Actions: <code>gh attestation verify</code> muestra que se compilaron a partir del código del repositorio.'],
        ['La insignia dice «hace 40 min» en vez de EN VIVO.', 'Pasados 15 minutos, la insignia muestra la antigüedad de los datos. Pulsa el icono de actualizar. Durante el mantenimiento diario de ESI a las 11:00 UTC puede fallar, y el mapa usa mientras tanto los últimos datos.'],
        ['Mi ciudadela no cuenta como atracable.', 'El acceso a estructuras no se puede leer sin iniciar sesión en ESI, así que solo las estaciones NPC cuentan por sí solas. Usa clic derecho → <b>Marcar como atracable</b>.'],
        ['Un precio lleva un !', 'Está lejos de las operaciones reales de la última semana; casi seguro es una orden trampa pequeña.'],
        ['¿Cómo pongo el banner de mi corporación en la app?', 'Envía una imagen de 1200×200 con un enlace o un canal del juego a <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.'],
        ['¿Dónde mando fallos e ideas?', 'Por correo dentro del juego a Enso Mighty o a <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.']
      ] }
  ]
};
