(window.WCGuide = window.WCGuide || {}).fr = {
  title: "Guide de Cat's Eye",
  sub: 'Comment utiliser chaque partie, avec de vrais exemples. Les chiffres des exemples datent du 2 décembre 2026 et seront un peu différents quand vous ouvrirez la carte.',
  open: 'Ouvrir la carte', toc: 'Sommaire', ex: 'Exemple', tip: 'Astuce', lang: 'Langue',
  sections: [
    { id: 'start', h: 'Premiers pas',
      p: ['Cat\'s Eye existe en page web sans installation et en app de bureau pour Windows, macOS et Linux qui lit 90 jours de killmails sur votre PC. Les deux se ressemblent.'],
      list: [
        'La <b>barre du haut</b> contient les onglets Carte et Marché, les modes de carte (sécurité, souveraineté, coalitions, kills, dernière heure, FW, insurrections, signets) et les calques (gatecamps et ganks, kills en direct, Thera, Turnur, combats de souveraineté, sorties de Pochven).',
        '<b>En haut à droite</b>, le badge EN DIRECT indique la fraîcheur des données ; un clic montre de quand date chaque partie et l’heure du serveur (EVE) à côté de l’heure locale. L’icône d’une personne avec un nombre indique combien de personnes ont Cat\'s Eye ouvert, l’icône à deux personnes ouvre le salon partagé, la flèche circulaire rafraîchit et le point d’interrogation ouvre ce guide.',
        '<b>À gauche de la carte</b> : zoom avant et arrière, carte entière, retour à Jita et outils de dessin (crayon).',
        'Le <b>panneau de droite</b> empile des fenêtres comme la fiche du système, l’itinéraire et l’itinéraire de saut. Les boutons en haut du panneau mènent directement à chaque fenêtre.'
      ],
      img: ['screen'],
      tip: 'Sur mobile, le panneau de droite passe en bas de l’écran, et un appui long sur un système ouvre le menu du clic droit.' },
    { id: 'route', h: 'Préparer un itinéraire par portails',
      steps: [
        'Tapez le départ dans la case <b>Départ</b> de la fenêtre d’itinéraire, ou faites un clic droit sur un système (appui long sur mobile) et choisissez <b>Définir comme départ</b>. La recherche en haut trouve aussi un système ; sur PC, la touche <b>/</b> y place directement le curseur. <b>?</b> ouvre la liste des touches et actions de la souris.',
        'Pareil pour la destination : tapez-la dans la case <b>Arrivée</b>, ou faites un clic droit sur le système et choisissez <b>Définir comme destination</b>.',
        'La fenêtre d’itinéraire montre le plus court et un plus sûr. Le plus sûr compte chaque système lowsec, nullsec ou de trou de ver comme 10 000 sauts, il n’y passe donc que si rien d’autre ne relie.',
        'Sous chaque itinéraire, une rangée de carrés montre chaque système du départ à la destination dans sa couleur de sécurité ; un cadre rouge marque un camp et une barre un passage par trou de ver. Un carré ouvre ce système. En dessous, <b>Systèmes de l’itinéraire</b> donne chaque système avec les vaisseaux et capsules détruits dans la dernière heure selon ESI et un lien zKillboard.',
        'Pour tenir un système à l’écart, choisissez <b>Éviter dans les itinéraires</b> dans son menu.',
        '<b>Enregistrer l’itinéraire</b> permet de le revérifier plus tard avec des données fraîches, et <b>Copier en texte</b> donne un texte à coller dans Discord. <b>Copier le lien</b> donne une adresse qui ouvre le même itinéraire chez n’importe qui ; le même bouton dans la fiche du système ouvre ce système. Le lien contient aussi le vaisseau de saut, la JDC, la taille de vaisseau pour les trous de ver et les systèmes évités, et « Copier en texte » se termine par le même lien.'
      ],
      ex: 'De Jita à Amamake, le plus court faisait 12 sauts, dont deux par Thera : entrée par la signature SAI-210 à Faurent, warp sur JAO-735 dans Thera et sortie par QOF-456 à Eystur. L’itinéraire plus sûr, par le highsec, faisait 27 sauts.',
      img: ['route'],
      tip: 'Les raccourcis par trou de ver n’utilisent que des trous ouverts maintenant et adaptés à votre vaisseau. La taille se choisit dans la fenêtre d’itinéraire sous <b>Taille de mon vaisseau</b>. <b>Vers Thera</b> et <b>Depuis Thera</b> font de Thera la destination ou le départ.' },
    { id: 'camps', h: 'Repérer les gatecamps et les ganks',
      p: ['La carte lit le flux de kills en direct de zKillboard pour tous les systèmes lowsec et nullsec. Les nouveaux kills arrivent en quelques secondes, et à l’ouverture l’heure passée est lue à rebours depuis le kill le plus récent. Seul un kill à moins de 300 km d’un portail stellaire compte comme kill au portail.'],
      list: [
        '<b>Rouge</b> : 2 kills ou plus sur un portail en 30 minutes, ou un kill par 4 pilotes ou plus en 15. Considérez qu’il y a un camp. Les marques rouges apparaissent sur toute la carte, même sans itinéraire.',
        '<b>Ambre</b> : un kill à un portail dans la dernière heure. Les marques ambre apparaissent en zoomant, sur l’itinéraire et pour le système sélectionné.',
        '<b>Chaud à cette heure</b> : le nombre de kills habituel dans ce système ce jour de la semaine à cette heure, même sans camp en ce moment.',
        '<b>Ganks</b> : en highsec, le même flux signale les ganks par un viseur au lieu d’un triangle. Un gank est un kill marqué « ganked » par zKillboard, ou un kill dont un assaillant a été détruit par CONCORD dans le même système en moins de 5 minutes. Rouge pour un gank dans les 15 dernières minutes ou 2 en 30, ambre dans l’heure. La fiche du système liste chacun avec le vaisseau, les ISK perdus et les assaillants, avec un lien vers le killmail.',
        '<b>Alertes de signets</b> : activez-les dans la fenêtre Signets pour recevoir une alerte quand un système low ou null de vos signets passe au rouge pour un gatecamp, ou un système highsec pour un gank. Elles fonctionnent tant que la page ou l’application est ouverte, même depuis un onglet en arrière-plan. Un clic sur l’alerte ouvre le système.'
      ],
      ex: 'Vers 08:55 heure EVE le mercredi 2 décembre, Amamake n’avait pas de camp, mais compte d’habitude environ 12 kills à cette heure-là. Un tel endroit mérite de la prudence, même sans marque rouge.',
      tip: 'Le bouton du calque <b>Gatecamps et ganks</b> affiche le nombre de repères rouges.' },
    { id: 'intel', h: 'Intel du local',
      steps: [
        'Dans le jeu, cliquez dans la liste des membres du local et copiez-la entière avec Ctrl+A, Ctrl+C.',
        'Collez-la dans la fenêtre <b>Intel du local</b>, sous Signets dans le panneau de droite, et appuyez sur <b>Vérifier</b>. Un journal de chat marche aussi : les noms de ceux qui parlent sont repris.',
        'Les pilotes sont groupés par alliance, ou par corporation sans alliance, les plus grands d’abord. Les corporations PNJ partagent une ligne.',
        'Les trois plus grands groupes reçoivent les cinq systèmes où ils ont le plus tué ces derniers temps, selon les statistiques de zKillboard. Un clic ouvre le système sur la carte.',
        'Avec <b>Gatecamps et ganks</b> activé, elle indique aussi combien figurent sur des killmails de gatecamps ou de ganks de la dernière heure.'
      ],
      tip: 'Les noms ne partent que vers l’ESI de CCP pour connaître leur affiliation et ne sont enregistrés nulle part.' },
    { id: 'live', h: 'Kills et combats en direct',
      p: ['Le flux en direct de zKillboard apporte les kills de joueurs de tout New Eden. Activez le calque <b>Kills en direct</b> : les kills de la dernière heure apparaissent en points sur la carte, et un nouveau kill fait partir un anneau de son système. Plus le point est gros, plus d’ISK ont été perdus. Le calque ouvre aussi la fenêtre <b>Kills en direct</b> ; <b>Lire la carte</b>, en haut, explique chaque marque.'],
      list: [
        '<b>Fiche à côté du système</b> : un clic sur un système avec des kills dans la dernière heure ouvre à côté une fiche avec le combat sur place, les cinq derniers kills (corporation de la victime, nombre d’attaquants) et les gangs passés par là. Sur téléphone, la fiche se place en bas de la carte. Un système avec un combat ou un gang itinérant ouvre la fenêtre Kills en direct directement sur ce combat ou ce gang, déplié ; sur téléphone, sans la fiche. <b>Ouvrir dans Kills en direct</b>, au bas de la fiche, fait de même.',
        '<b>Combats</b> : six vaisseaux perdus ou plus dans un système sans pause de plus de 10 minutes, avec des pertes des deux côtés, forment un combat ; avec des pertes d’un seul côté, il en faut 15. Un combat en cours porte un anneau rouge et une étiquette comme « Combat 34 (9 perdus) contre 21 (6 perdus) » : les pilotes de chaque camp et les vaisseaux perdus par ce camp. La fenêtre Kills en direct et la carte à côté d’un système placent les deux camps côte à côte avec pilotes, vaisseaux perdus et ISK perdu ; la barre en dessous est la part des vaisseaux perdus. Une ligne en dessous nomme le camp qui a détruit le plus, par exemple « Camp de 21 : 9 détruits, 6 perdus » : la victoire du petit camp se lit tout de suite. L’onglet <b>Combats</b> de la fenêtre <b>Kills en direct</b> donne les alliances et corporations de chaque camp, le nombre de pilotes, les vaisseaux et ISK perdus et le rapport de bataille zKill.',
        '<b>Gangs en roaming</b> : les mêmes pilotes sur plusieurs killmails en moins de 45 minutes forment un gang. Un gang qui a tué dans deux systèmes ou plus est tracé comme un chemin fléché. Son étiquette donne les pilotes : « Gang de 5 », ou « Solo » pour un seul. Jusqu’à 10 gangs ayant bougé dans les 30 dernières minutes sont affichés ; <b>Voir sur la carte</b> dans la liste en met un en avant.',
        '<b>Alerte sur l’itinéraire</b> : un gang en roaming sur votre itinéraire ou à 3 sauts ajoute une ligne rouge <b>Gang en roaming à proximité</b> dans la fenêtre d’itinéraire.',
        '<b>Gros kills</b> : les kills de plus de 1 Md ISK sont réunis dans l’onglet <b>Gros kills</b> ; au-delà de 20 Md ISK, ils restent aussi 5 minutes dans la liste des alertes.',
        '<b>Alerte de gros combat</b> : activez-la dans la fenêtre Kills en direct pour être prévenu des combats de plus de 30 vaisseaux ou 20 Md ISK.'
      ],
      tip: 'Fonctionne dans la version web et l’app. À la première ouverture, la dernière heure se remplit du kill le plus récent vers les plus anciens.' },
    { id: 'track', h: 'Suivre pilotes, corporations et alliances',
      steps: [
        'Saisissez le nom complet d’un personnage, d’une corporation ou d’une alliance dans la fenêtre <b>Suivi</b> et appuyez sur <b>Suivre</b>. Le bouton <b>Suivre</b> à côté des noms dans les listes de combats et de gangs fait de même. Jusqu’à 50 suivis.',
        'Quand ils apparaissent sur un killmail, kills et pertes s’ajoutent à la liste, et la carte relie les systèmes traversés d’une ligne à la couleur du nom ; le carré de couleur devant le nom la change. Le journal garde 24 heures.',
        'Activez <b>M’alerter quand ils apparaissent sur un killmail</b> pour les notifications du navigateur ou de l’app. Les alertes d’un même nom sont regroupées, une toutes les 5 minutes.'
      ],
      tip: 'Seuls les killmails sont connus : ni la présence en jeu ni la position actuelle. La liste et son journal restent sur cet appareil et ne contiennent que les killmails lus pendant que la page ou l’app était ouverte.' },
    { id: 'discord', h: 'Alertes dans Discord',
      steps: [
        'Dans Discord, ouvrez la roue dentée du salon qui recevra les alertes (<b>Modifier le salon</b>), puis <b>Intégrations</b> → <b>Webhooks</b> → <b>Nouveau webhook</b>. Il faut la permission Gérer les webhooks sur ce serveur.',
        'Ouvrez le nouveau webhook, nommez-le et appuyez sur <b>Copier l’URL du webhook</b>. L’adresse commence par <code>https://discord.com/api/webhooks/</code>.',
        'Dans Cat\'s Eye, dépliez <b>Alertes Discord</b> sous la fenêtre <b>Suivi</b>, collez l’adresse et appuyez sur <b>Tester</b>. Si « Alerte de test. » arrive dans le salon, c’est branché.',
        'Toutes les alertes activées (gatecamps, ganks et FW des signets, suivi, gros combats) partent désormais aussi dans ce salon. Videz le champ pour arrêter.'
      ],
      tip: 'Toute personne qui connaît l’adresse du webhook peut écrire dans ce salon : ne la publiez pas. Cet appareil envoie lui-même les alertes tant que la page ou l’app est ouverte, et l’adresse n’est enregistrée que sur lui.' },
    { id: 'jump', h: 'Itinéraires de saut des capitaux',
      steps: [
        'Dans la fenêtre d’itinéraire de saut, choisissez la classe de vaisseau (dreadnought, porte-vaisseaux et auxiliaire d’armée, transport de fret hyperspatial et autres) et votre niveau d’Étalonnage du propulseur hyperspatial.',
        'Tapez le départ et la destination dans la fenêtre d’itinéraire, ou fixez-les par clic droit.',
        'Dans Pochven et à Zarzakh, le propulseur de saut ne démarre pas, en highsec non plus sauf pour les transports de fret hyperspatiaux : ils sautent directement depuis la highsec et ne peuvent seulement pas y entrer. Sinon, l’itinéraire commence par un <b>point de départ</b> à rejoindre par portails : parmi les systèmes à 5 portails au plus du plus proche, celui qui demande le moins de sauts. <b>Autres points de départ</b> compare portails et sauts. Les gatecamps et les systèmes low/null animés sur le trajet (100+ personnages sur des killmails en 7 jours, ou 5+ pertes dans la dernière heure) reçoivent un avertissement ; le choix reste le vôtre.',
        'Deux trajets s’affichent côte à côte. <b>Moins de sauts</b> prend le moins de sauts ; <b>Par stations</b> s’amarre à chaque arrêt.',
        '<b>Autres systèmes</b> à côté d’un arrêt le remplace par un autre système à portée de ses deux voisins.',
        '<b>Par portails, puis un saut</b> : si le départ est en highsec, la fenêtre liste les systèmes à un saut de la destination, les plus proches en portails d’abord, avec le nombre de ces portails qui passent en low ou null et des avertissements pour les camps et systèmes animés. Un transport de fret hyperspatial peut comparer avec l’itinéraire de saut direct ci-dessus.',
        '<b>Vérifier le cyno de secours</b> : tapez un système low ou null, et chaque système des itinéraires par portails est mesuré par rapport à votre portée de saut depuis ce système. Ceux hors de portée sont listés avec leur distance.'
      ],
      ex: 'Un porte-vaisseaux au niveau V de Jita à VFK-IV : le propulseur ne démarre pas dans Jita, donc l’itinéraire prend d’abord 6 portails jusqu’à Aunenen. De là, moins de sauts, c’est 2 sauts et 13,3 AL avec 1 arrêt sans station. Par stations, c’est 3 sauts et 13,5 AL, avec un amarrage possible à chaque arrêt.',
      img: ['jump'],
      tip: 'Les droits d’amarrage des citadelles ne sont pas publics : marquez les systèmes où vous avez vos structures par clic droit → <b>Marquer comme amarrable</b>, ou comptez comme amarrable toute la souveraineté d’une coalition. Une autre option évite les arrêts où un supercuirassé lancier figurait sur des killmails ces 30 derniers jours.' },
    { id: 'system', h: 'La fiche du système',
      p: ['Cliquez sur un système et sa fiche s’ouvre à droite.'],
      list: [
        '<b>Installations</b> : planètes par type, lunes, ceintures, stations PNJ avec leurs services (réparation, clonage, retraitement en %, magasin PL et plus) et niveaux des agents de mission.',
        '<b>Activité</b> : kills et sauts de la dernière heure, nombre de pilotes vus sur des killmails sur 7 et 90 jours, sauts jusqu’aux hubs.',
        '<b>Souveraineté</b> : l’alliance propriétaire et son ADM. Un clic sur l’ADM montre l’index militaire, l’index de souveraineté et l’index stratégique, la date de début de la revendication et si c’est la capitale de l’alliance.',
        '<b>Heures des kills</b> : kills par jour de la semaine et par heure en heure EVE, les alliances et corporations qui tuent le plus, et les portails les plus dangereux.'
      ],
      img: ['system', 'kills'],
      tip: 'Les noms d’alliances, de corporations et de lieux ouvrent zKillboard. À côté du détenteur de la souveraineté et dans la ligne <b>Autres outils</b> en bas : Dotlan, EveWho et zKillboard.' },
    { id: 'modes', h: 'Modes de carte et légende',
      list: [
        '<b>Sécurité</b>, <b>Souveraineté</b> et <b>Coalitions</b> colorent la carte par zone. Le mode coalitions range les alliances selon les killmails partagés sur 90 jours.',
        '<b>Kills 7 j</b>, <b>Kills 90 j</b> et <b>Dernière heure</b> montrent l’activité par des cercles plus grands et plus rouges. L’échelle en bas à gauche donne les vrais chiffres.',
        '<b>Balises CRAB (7 jours)</b> dans la liste <b>Dernière heure</b> marque les systèmes où une Balise d’analyse de renégats de CONCORD a été détruite d’après les killmails des 7 derniers jours. Le propriétaire détruit le plus souvent sa balise à la fin, ce qui montre où l’on fait des CRAB. Un anneau clair signale un killmail de balise dans le flux en direct de la dernière heure ; les infos du système donnent les chiffres sur 7 et 90 jours et qui en fait le plus. Une balise active n’apparaît pas dans ESI.',
        '<b>FW</b> montre les occupants et la proximité de chaque système avec un changement de mains ; <b>Signets</b> ne montre que vos couleurs.',
        '<b>FW</b> et <b>Insurrections</b> sont deux boutons de la barre du haut, et chacun ouvre la fenêtre <b>Guerre des factions</b>. Le sélecteur en haut de cette fenêtre fait la même chose. L’occupation montre où les milices se battent en ce moment (anneau rouge : 15 min, ambré en pointillé : 1 heure), l’évolution des points de victoire selon les mises à jour ESI toutes les 30 minutes (triangles), le bilan des fronts et les corporations de milice. Les insurrections montrent les niveaux de corruption et de répression et les bases d’opérations avancées du Cartel angel et des Pirates guristas.',
        'Dans la fenêtre de légende, un clic sur la ligne d’une coalition ou d’une alliance masque puis réaffiche sa couleur.'
      ],
      img: ['modes'] },
    { id: 'agents', h: 'Trouver des agents',
      steps: [
        'Dans la recherche d’agent, choisissez une division (sécurité, distribution, extraction minière), un niveau, une faction ou une corporation, et highsec, lowsec ou nullsec.',
        'Les stations PNJ qui conviennent sont listées de la plus proche à la plus lointaine depuis le système sélectionné, et marquées sur la carte par des losanges violets.',
        'Une étiquette PL signifie que le magasin PL de la corporation de l’agent est dans la même station. La division <b>Magasins PL</b> ne cherche que les endroits où dépenser des PL.'
      ],
      ex: 'Agents de sécurité de niveau 4 de l’État caldari en highsec : 104 stations.',
      img: ['agents'] },
    { id: 'market', h: 'Lire le marché',
      steps: [
        'L’onglet <b>Marché</b> s’ouvre sur l’<b>aperçu du marché</b>. Sous le titre figurent l’heure des prix de Jita et le dernier jour de l’historique quotidien. Cartes du jour : les plus fortes variations (prix de vente à Jita à chaque génération du site face à 24 heures plus tôt), le pic intrajournalier (objets exécutés bien au-delà de l’habituel dans le carnet d’ordres de The Forge depuis la génération précédente du site, avec le côté exécuté), les pics de volume (unités du jour face à l’habituel) et les prix du PLEX et des injecteurs de compétences. Indicateurs plus lents : la masse monétaire ISK avec sources et puits du rapport économique mensuel de CCP, et l’indice des minéraux. Tout en bas, la carte de chaleur des objets aux plus gros échanges dans The Forge par secteur (case plus grande, plus d’ISK ; vert en hausse, rouge en baisse sur 24 heures ou 7 jours). Une case ou une ligne ouvre l’objet.',
        'Ouvrez l’onglet <b>Marché</b> et cherchez un objet. Toutes les langues de la page et l’anglais fonctionnent.',
        'Un tableau montre vente, achat, marge, moyenne échangée sur 7 jours, unités par jour et une note de fiabilité pour Jita, Amarr, Dodixie, Rens et Hek.',
        'Vente et achat sont le prix de 2 % d’une journée de volume en parcourant le carnet d’ordres, pas le seul premier ordre. Quand un petit ordre est en tête, le prix est marqué <b>au volume</b>.',
        'Un <b>!</b> signale un prix loin des vrais échanges de la semaine. Là où il ne reste que des ordres pièges, aucune marge n’est affichée.',
        'Le bouton <b>Frais</b> prend vos niveaux de Comptabilité et de Relations courtières, vos réputations et le type d’endroit (station PNJ ou structure de joueur) ; toutes les marges en tiennent compte.'
      ],
      img: ['heat', 'market', 'book'],
      tip: 'En bas, l’onglet Ordres contient un carnet d’ordres comme en jeu, et Historique des prix un graphique journalier avec un tableau. Appuyez sur ☆ sur les objets que vous regardez souvent pour les garder dans la liste de suivi.' },
    { id: 'haul', h: 'Profit par saut',
      steps: [
        'Sur la page d’un objet, choisissez le vaisseau et l’itinéraire au-dessus du tableau <b>Acheter à … , vendre dans un autre hub</b>.',
        'Vaisseaux : forceur de blocus, transport d’espace profond, transport de fret ou transport de fret hyperspatial. Itinéraires : le plus court par portails, highsec seulement, avec Thera et Turnur, ou au propulseur hyperspatial.',
        '<b>Vers les ordres d’achat</b> remplit les ordres d’achat de l’autre hub en partant du meilleur prix. <b>En ordre de vente</b> vend au plus une journée de volume, à un prix qui ne dépasse pas la médiane des plus hauts journaliers des 7 derniers jours.',
        'Chaque hub affiche les sauts, les unités, le profit, le remplissage de la soute et le profit par saut.'
      ],
      ex: 'Des Mobile Depot achetés à Jita à 1 494 000 et mis en vente à Amarr (141 par jour) ont rapporté 113,91 M ISK après frais. Un transport de fret hyperspatial le fait en 6 sauts, soit 18,99 M par saut ; un transport d’espace profond par les portails du highsec demande 34 sauts, environ 3,35 M par saut.',
      img: ['haul'],
      tip: 'Le carburant du transport de fret hyperspatial, la fatigue de saut et le risque en route ne sont pas comptés. Les prix bougent : vérifiez encore avant de charger.' },
    { id: 'draw', h: 'Dessin et salons partagés',
      steps: [
        'Le crayon à gauche de la carte ouvre les outils de dessin. Les lignes et les flèches s’aimantent aux systèmes, et les dessins restent en place quand on déplace ou zoome.',
        'Cliquez sur l’icône de personnes en haut puis <b>Créer un salon</b> pour obtenir un code. Envoyez le code ou le lien, et tout le monde dessine sur la même carte.',
        'Tant que vous êtes dans un salon, l’icône montre le nombre de personnes. Les dessins passent chiffrés avec le code du salon par un relais public qui ne garde rien.'
      ],
      img: ['draw'],
      tip: 'Si votre alliance a son propre relais, saisissez son adresse wss:// sous <b>Votre propre relais</b> dans la fenêtre du salon.' },
    { id: 'save', h: 'Enregistrement, web et app de bureau',
      list: [
        'Les couleurs des signets, les systèmes évités, les itinéraires enregistrés, les dessins et les réglages restent sur cet appareil. Pas de connexion ni d’authentification ESI.',
        'La version web charge des données fraîches à l’ouverture puis toutes les 5 minutes (Thera et Turnur toutes les 5 minutes, les chiffres d’ESI toutes les heures) ; les chiffres des killmails sont recalculés toutes les 3 heures. Après une visite, la page s’ouvre aussi sans réseau, avec les données de cette visite. Le menu du navigateur permet de l’installer comme application (Ajouter à l’écran d’accueil sur mobile). Sur une connexion lente, la page enregistrée s’affiche après 4 secondes.',
        'L’app de bureau (Windows, macOS, Linux) fait de même, lit toutes les 30 minutes 90 jours de killmails sur votre PC et s’ouvre hors ligne avec les dernières données.',
        'La langue se change en haut à droite : coréen, anglais, russe, japonais, allemand, espagnol et français.',
        'Le cercle à moitié rempli en haut change le <b>Thème de couleur</b> : Graphite ou Classique, un accent aux couleurs de l’une des quatre factions impériales et le <b>Mode daltonisme</b>, qui affiche la sécurité en bleu (highsec), orange (lowsec) et violet (nullsec). La <b>Taille du texte</b> (Grande, Plus grande) agrandit le texte des panneaux et les noms sur la carte.',
        '<b>Afficher</b>, dans la même fenêtre, masque un à un les modes de carte, calques et fiches inutilisés. Sans FW, les alertes FW et les lignes FW de la fiche du système disparaissent aussi.'
      ],
      img: ['phone'],
      tip: 'Quand une nouvelle version sort, le numéro de version à côté du nom dans l’app de bureau passe en ambre ; cliquez dessus pour la télécharger.' },
    { id: 'faq', h: 'Questions',
      qa: [
        ['SmartScreen avertit au lancement de l’app Windows.', 'L’app n’est pas encore signée. Choisissez <b>Informations complémentaires</b> puis <b>Exécuter quand même</b>. Chaque version publie des empreintes SHA256 pour comparer. Depuis la 2.7.0, les fichiers portent aussi une provenance de build GitHub Actions : <code>gh attestation verify</code> montre qu’ils ont été compilés depuis le code du dépôt.'],
        ['macOS refuse d’ouvrir l’app la première fois.', 'L’app n’est pas notarisée par Apple. Allez dans <b>Réglages Système</b> → <b>Confidentialité et sécurité</b> et choisissez <b>Ouvrir quand même</b>. Dans le Terminal, <code>xattr -dr com.apple.quarantine /Applications/CatsEye.app</code> fait la même chose.'],
        ['Le badge indique « il y a 40 min » au lieu de EN DIRECT.', 'Après 15 minutes, le badge montre l’âge des données. Appuyez sur l’icône de rafraîchissement. Pendant la maintenance quotidienne d’ESI à 11:00 UTC, cela peut échouer ; la carte garde alors les dernières données.'],
        ['Ma citadelle ne compte pas comme amarrable.', 'L’accès aux structures ne peut pas être lu sans connexion ESI, donc seules les stations PNJ comptent d’office. Utilisez clic droit → <b>Marquer comme amarrable</b>.'],
        ['Un prix porte un !', 'Il est loin des vrais échanges de la semaine ; c’est sans doute un petit ordre piège.'],
        ['Comment faire afficher ma bannière ?', 'Corporations et alliances, sites sur EVE, chaînes YouTube et streams sont les bienvenus. Envoyez une image de 1200×200 avec un lien ou un canal en jeu à <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.'],
        ['Où signaler des bugs ou proposer des idées ?', 'Par courrier en jeu à Enso Mighty, ou à <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>.']
      ] }
  ]
};
