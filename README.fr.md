# Cat's Eye

**See New Eden Differently.**

One map. Every route. Your entire New Eden.<br>
A free, comprehensive mapping and navigation platform for EVE Online. Built by a capsuleer, for capsuleers.

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · Français

![Cat's Eye](assets/banner.jpg)

Une carte et un outil de navigation gratuits pour EVE Online. La carte, le calcul d’itinéraire, le risque en chemin, les
sauts de capitaux, les raccourcis par trous de ver et les données de marché sont reliés dans une seule fenêtre. Un itinéraire
montre les gatecamps et les gangs en roaming sur son chemin. Un trajet de sauts préfère les systèmes où l’on peut docker.
Thera et Turnur proposent le chemin court quand il existe, et les cinq hubs commerciaux se comparent côte à côte avant un
transport.

| Web | App de bureau |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[Dernière version](../../releases/latest)** |
| Rien à installer. Les chiffres des killmails sont recalculés toutes les 3 heures. | Windows 10/11, macOS 12+ et Linux x64. Lit 90 jours de killmails sur votre PC et s’ouvre hors ligne. |

La connexion est facultative : toutes les fonctions marchent sans elle. Pas de serveur à moi, aucune donnée
personnelle. Si vous vous connectez, le jeton reste sur votre appareil et ne va qu’à CCP. Détails dans
[Connexion](#connexion-facultative) et [Confidentialité](#confidentialité).

![Démo](assets/demo-fr.gif)

## En pratique

Trois trajets du mercredi 2 décembre 2026, vers 08:55 heure EVE. Les chiffres sont ceux de la carte à ce moment-là.
Les liens ouvrent la même vue avec les données du jour.

### De Jita à Amamake

Le plus court faisait 12 sauts, dont deux par Thera : entrée par la signature SAI-210 à Faurent, warp sur JAO-735
dans Thera et sortie par QOF-456 à Eystur. L’itinéraire plus sûr, par le highsec, faisait 27 sauts.
[Ouvrir cet itinéraire](https://catseye-eve.github.io/CatsEye/#route=30000142-30002537).

Amamake n’avait pas de camp. La fiche du système comptait pourtant environ 12 kills à cette heure-là un jour normal,
surtout entre 19 h et 22 h heure EVE, et le samedi est le pire jour. Un tel endroit mérite de la prudence, même sans
marque rouge.

<p><img src="assets/guide/route-en.webp" width="300" alt="Itinéraire de Jita à Amamake par Thera"> <img src="assets/guide/kills-en.webp" width="300" alt="Heures des kills à Amamake"></p>

### Un porte-vaisseaux de Jita à VFK-IV

Un porte-vaisseaux ne peut pas sauter depuis la highsec, donc l’itinéraire prend d’abord 6 portails jusqu’à Aunenen. De là, le moins
de sauts, c’est 2 sauts et 13,3 AL avec 1 arrêt sans station. Par stations, c’est 3 sauts et 13,5 AL, avec un
amarrage possible à chaque arrêt. [Ouvrir ce plan](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=cap&j=5) pour un porte-vaisseaux au niveau V.

Un transport de fret hyperspatial saute directement depuis Jita : 3 sauts et 22,9 AL par Aunenen et Iitanmadan.
[Ouvrir le plan du transport de fret](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=jf&j=5).

### Des Mobile Depot de Jita à Amarr

Achetés à Jita à 1 494 000 et mis en vente à Amarr (141 par jour), ils ont rapporté 113,91 M ISK après frais. Un
transport de fret hyperspatial le fait en 6 sauts, soit 18,99 M par saut. Un transport d’espace profond par les
portails du highsec demande 34 sauts, environ 3,35 M par saut. Le [guide](https://catseye-eve.github.io/CatsEye/guide-fr.html#haul) explique le
calcul du tableau.

<img src="assets/guide/haul-en.webp" width="640" alt="Profit par saut des Mobile Depot de Jita vers les autres hubs">

## En bref

| Partie | Ce qu’on y trouve |
|---|---|
| [Carte](#carte) | Couleurs selon la sécurité, la souveraineté, les coalitions, la guerre de faction, les pilotes sur des killmails, la dernière heure ou les balises CRAB |
| [Itinéraires](#itinéraires) | Itinéraire le plus court et plus sûr, étapes dans le meilleur ordre, éviter des systèmes, constellations, régions ou tout le lowsec ou nullsec, raccourcis par Turnur et Thera, Thera comme départ ou destination |
| [Gatecamps](#gatecamps) | Le flux de kills en direct de zKillboard : gatecamps en low et null, ganks en highsec, en rouge là où ça se passe maintenant, alertes pour vos signets |
| [Kills en direct](#kills-et-combats-en-direct) | Tous les kills de joueurs de la dernière heure sur la carte, les combats en cours avec les deux camps, les gangs en roaming le long de leur trajet et une alerte si l’un d’eux est près de votre itinéraire |
| [Suivi](#suivi-et-alertes-discord) | Personnages, corporations et alliances suivis : où ils apparaissent sur des killmails, alertes dans le navigateur, l’app ou votre salon Discord |
| [Intel du local](#intel-du-local) | Collez le local : pilotes par alliance et corporation, où ces groupes tuent le plus, et qui vole en lancier ou tue des transports de fret hyperspatiaux |
| [Analyse de combat](#analyse-de-combat) | Vos propres journaux de jeu, lus sur votre appareil : dégâts dans les deux sens, DPS, qui a tenu qui, armes, qualité des coups, réparations |
| [Sauts de capitaux](#sauts-de-capitaux) | Années-lumière, portée selon la classe et la compétence, un trajet de saut par les stations |
| [Fiche du système](#fiche-du-système) | Planètes, stations PNJ, services, agents de mission, heures des kills, index de souveraineté, liens vers Dotlan, zKillboard et EveWho |
| [Recherche d’agent](#recherche-dagent) | Agents par niveau, faction et division, les plus proches d’abord, et où dépenser les PL |
| [Guerre de faction](#guerre-de-faction) | Occupants, combats en cours, évolution des points de victoire, bilan des fronts et corporations de milice, insurrections pirates |
| [Marché](#marché) | Aperçu du marché avec les plus fortes variations sur 24 heures au prix de vente de Jita, les pics intrajournaliers, les pics de volume, l’indice des minéraux, la masse monétaire ISK et la carte de chaleur de Jita, cinq hubs côte à côte, carnet d’ordres, historique, marges après frais, profit par saut |
| [Dessiner ensemble](#dessiner-ensemble) | Outils de dessin sur la carte et salons chiffrés pour les FC |
| [Connexion](#connexion-facultative) | Position, vaisseau, compétences, épuisement de saut, killmails et ordres lus depuis le personnage, itinéraires vers le pilotage automatique du jeu. Sans connexion tout marche pareil |
| [Guide](https://catseye-eve.github.io/CatsEye/guide-fr.html) | Chaque partie pas à pas, avec de vrais exemples. Le bouton **?** en haut de la carte l’ouvre |

Langues : anglais, coréen, russe, japonais, allemand, espagnol et français. La page s’ouvre dans la langue du
navigateur si c’est l’une des sept, sinon en anglais ; le menu en forme de globe la change.

Les **Réglages** (la roue dentée en haut) regroupent le thème de couleur et ce qui s’affiche. **Thème de couleur** : Graphite par défaut, Classique, l’aspect cyan
des versions précédentes, ou Clair, un thème lumineux pour la journée. L’accent peut suivre l'une des quatre factions impériales. Le mode daltonisme
affiche le bon et le mauvais en bleu et rouge, et la sécurité en bleu (highsec), orange (lowsec) et violet
(nullsec). La taille du texte (Grande, Plus grande) agrandit le texte des panneaux et les noms sur la carte. **Inverser le zoom à la molette** inverse le sens de la molette.

**Afficher**, dans la même fenêtre, masque un à un les modes de carte, calques et fiches inutilisés. **Simple**
garde Sécurité, Souveraineté, Itinéraire et la légende ; **Tout afficher** remet tout. Ce qui est masqué ne télécharge
plus rien : sans Thera, Turnur et la fenêtre des trous de ver, EVE-Scout n’est pas interrogé ; sans FW, les
statistiques FW, les classements des milices et l’état des insurrections ne sont pas demandés, et les alertes FW et
les lignes FW de la fiche du système disparaissent aussi ; avec Coalitions et Souveraineté masquées toutes les deux,
la liste des coalitions n’est pas téléchargée. Le choix reste sur cet appareil uniquement.

**Disposition.** Sur un écran de 861 pixels de large ou plus, la vue de la carte (modes, calques, légende) a son
propre panneau à gauche et les outils à droite montrent une fenêtre à la fois. Chaque panneau se ferme pour laisser
la place à la carte, et un bouton sur la carte le rouvre. Sur téléphone, un seul panneau reste sous la carte.

## Carte

| Mode | La couleur montre |
|---|---|
| Sécurité | Statut de sécurité |
| Souveraineté | L’alliance qui détient le système |
| Coalitions | Territoire de la coalition, un nom par zone continue |
| Kills 7 j / 90 j | Pilotes distincts sur les killmails |
| Dernière heure | Vaisseaux détruits, PNJ détruits ou sauts (ESI), ou balises CRAB : où une Balise d’analyse de renégats de CONCORD a été détruite d’après les killmails sur 7 jours, anneau clair pour la dernière heure du flux en direct |
| FW | Faction occupante |
| Signets | Vos propres couleurs et notes |

Les systèmes actifs reçoivent des cercles plus grands et plus rouges. Une petite échelle sur la carte donne les
vrais chiffres, et la légende liste les systèmes les plus actifs. En modes souveraineté et coalitions, un clic
sur une ligne de la légende masque cette couleur ; un bouton les réaffiche toutes.

Calques : gatecamps et ganks, liaisons de Thera et Turnur (EVE-Scout, en direct), combats de souveraineté
(ADM, fenêtre de vulnérabilité), chances de sortie de Pochven (C729).

| Commande | Action |
|---|---|
| Clic droit sur un système (appui long sur mobile) | Départ, destination, étape, éviter le système, sa constellation ou sa région, couleur de signet, portée de saut, marquer comme amarrable |
| Clic droit sur un carré de la rangée d’un itinéraire | Le même menu pour ce système |
| Clic droit dans le vide | Itinéraire, vue, dessin, calques et données |
| `+` `−` `Tout` `Jita` | Zoom, carte entière, Jita au centre |
| `Effacer l’itinéraire` `Effacer le dessin` | Apparaissent quand il y a un itinéraire ou un dessin à retirer |
| Crayon | Outils de dessin |
| Boutons en haut du panneau de droite | Choisissent la fenêtre. Sur grand écran le panneau en montre une à la fois et × la ferme. Sur téléphone le bouton fait défiler jusqu’à la fenêtre, replie celle déjà visible, et le dernier bouton replie tout |
| `‹` sur le panneau de gauche, `Outils` sur la carte | Fermer le panneau de carte, rouvrir les outils (grands écrans) |
| En-têtes des fenêtres | Restent en haut du panneau pendant le défilement, pour replier un long itinéraire de n’importe où |
| Bord gauche du panneau | Glisser pour changer la largeur, double-clic pour la largeur par défaut. Les écrans larges et ultra-larges commencent plus large |
| `/` | Place le curseur dans la recherche (sur l’onglet Marché, la recherche d’objets) |
| `?` | Liste des touches et actions de la souris |

## Itinéraires

- Tapez le départ et la destination dans la fenêtre d’itinéraire, ou fixez-les par clic droit sur la carte.
- Itinéraire le plus court et plus sûr côte à côte. Le plus sûr compte chaque système lowsec, nullsec ou de trou
  de ver qu’il traverse comme 10 000 sauts, donc il n’y passe que si rien d’autre ne relie.
- Chaque itinéraire s’affiche en une rangée de carrés, un système par carré du départ à la destination dans sa
  couleur de sécurité. Une barre marque un passage par trou de ver, un cadre rouge un système campé, et un carré
  ouvre ce système.
- **Étapes** : jusqu’à 20 systèmes entre le départ et la destination, saisis dans le champ Via ou ajoutés par clic droit →
  Ajouter comme étape. L’itinéraire les suit dans l’ordre de la liste ; ↑ en remonte une, × la retire. **Meilleur ordre**
  les réordonne pour le moins de sauts (exact jusqu’à 12 étapes, une approximation proche au-delà). La carte les numérote
  et les carrés d’une étape sont encadrés.
- Liste à éviter, gardée sur votre appareil : des systèmes, des constellations ou régions entières (clic droit → Éviter
  dans les itinéraires : avec le nom de la constellation ou de la région), et tout le lowsec ou tout le nullsec d’un
  interrupteur chacun. Tout retirer la vide.
- Les liaisons de Turnur et Thera adaptées à votre vaisseau servent de raccourcis. Chaque étape par trou de ver
  montre la signature sur laquelle warper : l’entrée, la sortie dans Thera et le côté d’arrivée. « Copier en
  texte » les garde.
- **Vers Thera** fixe Thera comme destination. L’itinéraire s’arrête à l’entrée la plus proche adaptée à votre
  vaisseau et montre le système d’entrée, la signature, le type de trou, le temps restant et la signature côté
  Thera.
- **Depuis Thera** fait partir l’itinéraire de Thera. Il sort par la sortie la plus proche de la destination et
  montre la signature dans Thera et celle où vous arrivez. « Inverser » passe de l’un à l’autre.
- Enregistrez un itinéraire pour le revérifier plus tard avec des données fraîches, ou copiez-le en texte. **Copier
  le lien** donne une adresse qui ouvre le même itinéraire chez n’importe qui ; la fiche du système en a une pour le système.
- Le lien contient les étapes, le vaisseau de saut, la JDC, la taille de trou de ver et les systèmes évités. Les systèmes évités
  par un lien ne valent que pour cet itinéraire, jusqu’à ce que vous les ajoutiez à votre liste. « Copier en texte »
  se termine par le même lien.

Sous chaque itinéraire, *Systèmes de l’itinéraire* donne chaque système avec les vaisseaux et capsules détruits dans la dernière heure selon ESI et un lien vers sa page zKillboard.

## Gatecamps

| Élément | Règle |
|---|---|
| Vérifié | Tous les systèmes lowsec et nullsec, par le flux en direct de zKillboard (R2Z2) : les nouveaux kills arrivent en quelques secondes, et à l’ouverture l’heure passée est lue du plus récent au plus ancien. En pause quand la page est en arrière-plan, sauf si les alertes de signets sont activées |
| Compté | Kills zKillboard de la dernière heure à moins de 300 km d’un portail stellaire |
| Rouge | 2 kills ou plus sur un portail en 30 minutes, ou un kill par 4 pilotes ou plus dans les 15 dernières. Visible sur toute la carte |
| Ambre | N’importe quel kill à un portail dans la dernière heure. Visible en zoomant, sur votre itinéraire et pour le système sélectionné |
| Sur votre itinéraire | Un anneau, une étiquette CAMP et si le camp est sur un portail que vous allez prendre |
| Danger habituel | Les kills habituels ce jour de la semaine autour de l’heure actuelle : les kills du dernier mois répartis selon l’activité par jour et par heure de zKillboard. Affiché même sans camp |

En highsec, le même flux signale les ganks :

| Élément | Règle |
|---|---|
| Comptés | Les kills marqués « ganked » par zKillboard et ceux dont un assaillant a été détruit par CONCORD dans le même système en moins de 5 minutes (le marquage peut arriver après le flux) |
| Rouge | Un gank dans les 15 dernières minutes, ou 2 ou plus en 30. Sur toute la carte |
| Ambre | Tout gank dans la dernière heure. En zoomant, sur votre itinéraire et pour le système sélectionné |
| Repère | Un viseur au lieu du triangle de camp ; sur votre itinéraire, un anneau et l’étiquette GANK |
| Fiche du système | Chaque gank avec vaisseau, ISK perdus, assaillants et heure, avec un lien vers le killmail |

**Alertes de signets** : à activer dans la fenêtre Signets. Cat's Eye prévient une fois quand un système low ou null de vos
signets passe au rouge pour un gatecamp, ou un système highsec pour un gank. Cela fonctionne tant que la page ou l’application
est ouverte, et le flux reste lu dans un onglet en arrière-plan. Sans autorisation de notifications du navigateur, l’alerte
s’affiche seulement sur la page. Un clic ouvre le système. L’app de bureau fait aussi clignoter son icône dans la
barre des tâches ou le Dock.

## Kills et combats en direct

Le calque Kills en direct lit le flux en direct de zKillboard pour tout New Eden. Les kills de la dernière heure sont des
points sur la carte, plus gros quand plus d’ISK ont été perdus, et un nouveau kill fait partir un anneau de son système.

Le calque ouvre aussi la fenêtre Kills en direct ; *Lire la carte*, en haut, explique les marques. L’étiquette d’un combat est un petit tableau au-dessus de l’anneau : le nom du système en haut, puis une ligne par camp, comme « Équipe A · 34 pilotes · 9 perdus · 1,4B » au-dessus de « Équipe B · 21 pilotes · 6 perdus · 3,2B ». Un clic sur le tableau ouvre le détail du combat. Les lignes donnent les pilotes de chaque camp, les vaisseaux perdus par ce camp et leur valeur. Un gang qui finit dans un combat sans kill après n’apparaît que comme combat. Dans un combat déplié, une ligne nomme le camp qui a détruit le plus, par exemple « Équipe B : 9 détruits, 6 perdus ». La fenêtre Kills en direct affiche chaque combat sur une ligne qu’un clic déplie. Déplié, et dans la carte à côté d’un système, on voit côte à côte les pilotes, les vaisseaux perdus et l’ISK perdu de chaque camp. Celle d’un gang donne ses pilotes (« Gang de 5 », ou « Solo »). Un clic sur un système avec des kills dans la dernière heure ouvre à côté une fiche avec le combat sur place, les cinq derniers kills et les gangs passés par là ; sur téléphone, elle se place en bas de la carte. Un système avec un combat ou un gang itinérant ouvre la fenêtre Kills en direct directement sur ce combat ou ce gang, déplié. Corporations et alliances portent leur ticker devant : `[TICK] Nom`. À côté du nom du système figure le ticker du détenteur de la souveraineté, ou le statut de sécurité en lowsec. Un combat où CONCORD a détruit au moins la moitié des vaisseaux est marqué Gank au lieu de Combat, et un combat de plus de 100B détruits scintille dans un cadre doré.

| Élément | Règle |
|---|---|
| Combat | Six vaisseaux perdus ou plus dans un système sans pause de plus de 10 minutes, avec des pertes des deux côtés ; avec des pertes d’un seul côté, il en faut 15. Les camps se déduisent de qui a tiré sur qui. Un combat en cours porte un anneau rouge et, pour chaque camp, ses pilotes et les vaisseaux perdus. Un combat de plus d’une heure compte depuis son premier kill (jusqu’à 6 heures) |
| Détail du combat | Alliances et corporations de chaque camp, pilotes, vaisseaux et ISK perdus, rapport de bataille zKill |
| Gang en roaming | Des killmails à moins de 45 minutes d’écart avec deux pilotes en commun (un seul si les deux avaient au plus deux attaquants) forment un gang. Un gang qui a tué dans deux systèmes ou plus est tracé comme un chemin fléché ; jusqu’à 10 ayant bougé dans les 30 dernières minutes |
| Alerte sur l’itinéraire | Un gang sur votre itinéraire ou à 3 sauts ajoute une ligne rouge dans la fenêtre d’itinéraire |
| Gros kills | Plus de 1 Md ISK dans leur propre onglet ; au-delà de 20 Md ISK, aussi 5 minutes dans la liste des alertes |
| Alerte de gros combat | En option : combats au-delà d’un nombre de vaisseaux (10 à 200) ou d’une valeur en ISK (5 à 300 Md) que vous choisissez, 30 vaisseaux ou 20 Md ISK par défaut |

## Suivi et alertes Discord

Saisissez le nom complet d’un personnage, d’une corporation ou d’une alliance dans la fenêtre Suivi, ou appuyez sur Suivre à
côté d’un nom dans les listes de combats et de gangs. Jusqu’à 50. Leurs kills et pertes des dernières 24 heures s’ajoutent à
la liste, et la carte relie les systèmes traversés d’une ligne à la couleur du nom ; le carré de couleur devant le nom la change. Seuls les killmails sont connus : ni la présence en jeu
ni la position actuelle.

Les alertes des signets, du suivi et des gros combats peuvent aussi partir dans un salon Discord :

1. Dans Discord, ouvrez les paramètres du salon (Modifier le salon), puis Intégrations → Webhooks → Nouveau webhook, et
   appuyez sur Copier l’URL du webhook. Il faut la permission Gérer les webhooks sur ce serveur.
2. Dans Cat's Eye, dépliez Alertes Discord sous la fenêtre Suivi, collez l’URL et appuyez sur Tester.

Votre appareil envoie lui-même les alertes tant que la page ou l’app est ouverte, et l’URL reste sur votre appareil. Toute
personne qui a l’URL peut écrire dans ce salon : ne la publiez pas.

## Intel du local

Dans le jeu, sélectionnez toute la liste des membres du local et copiez-la (Ctrl+A, Ctrl+C), collez-la dans la fenêtre Intel
du local du panneau de droite et appuyez sur Vérifier. Les journaux de chat marchent aussi : les noms de ceux qui parlent sont
repris.

| Élément | Contenu |
|---|---|
| Groupes | Par alliance, ou par corporation sans alliance, les plus grands d’abord. Les corporations PNJ sur une seule ligne |
| Le plus de kills à | Pour les trois plus grands groupes, les cinq systèmes avec le plus de kills récents selon les statistiques de zKillboard. Un clic ouvre le système sur la carte |
| Gatecamps et ganks | Combien de ces pilotes figurent sur des killmails de gatecamps ou de ganks de la dernière heure, tant que Gatecamps et ganks est activé |
| Lanciers et kills de transports de fret hyperspatiaux | En option, un bouton sous les groupes : les statistiques de zKillboard depuis toujours pour 60 pilotes au plus, un toutes les 1,5 seconde. Liste qui vole ou a perdu un supercuirassé lancier et combien de transports de fret hyperspatiaux chacun a détruits, les pilotes de lanciers d’abord |

Les noms partent vers l’ESI de CCP pour connaître leur affiliation ; la vérification des lanciers et des transports de fret hyperspatiaux envoie les identifiants de personnage à zKillboard. Rien n’est enregistré. Jusqu’à 2 000 noms à la fois.

## Analyse de combat

Le client écrit chaque message de combat dans un journal de jeu, dans Documents\EVE\logs\Gamelogs, un fichier par
session nommé date_heure_IDpersonnage.txt. Ouvrez ces fichiers dans la fenêtre Analyse de combat ou déposez-les
dessus. Plusieurs fichiers à la fois passent, y compris de personnages différents.

| Élément | Contenu |
|---|---|
| Combats | Lignes de combat sans pause de deux minutes ou plus, les plus récents d’abord, dans le système du dernier saut ou désamarrage avant eux. Par défaut, seulement les combats contre des joueurs |
| Chiffres | Dégâts infligés et subis, DPS moyen et maximal (pas de 5 secondes), plus gros coup, taux de réussite |
| Chronologie | Dégâts infligés au-dessus de la ligne, subis en dessous, 5 secondes par barre |
| Adversaires | Pilote, ticker et vaisseau, dégâts dans les deux sens, qui a scramblé, disrupté, jammé ou neuté qui |
| Armes | Vos armes avec leurs dégâts, leur taux de réussite et la qualité des coups de Détruit à Égratigne et les ratés, plus les armes qui vous ont touché |
| Soutien | Réparations à distance reçues et données par couche, capaciteur perdu aux neuts et nos |
| Liens | Le système sur la carte et les kills liés sur zKillboard pour ce système et cette heure |

Les fichiers sont lus dans le navigateur ou l’app, sur votre appareil. Rien n’est envoyé ni enregistré ; fermer la
page les oublie. Les journaux des clients anglais, coréen, russe, japonais, allemand, espagnol et français marchent
tous.

## Sauts de capitaux

Années-lumière entre deux systèmes quelconques, et portée de chaque classe selon votre niveau d’Étalonnage du
propulseur hyperspatial.

| Classe | Base | Niveau V |
|---|---|---|
| Dreadnought, porte-vaisseaux, auxiliaire d’armée | 3,5 AL | 7,0 AL |
| Porte-vaisseaux de commandement | 3,75 AL | 7,5 AL |
| Supercuirassé lancier | 4,0 AL | 8,0 AL |
| Super porte-vaisseaux, titan | 3,0 AL | 6,0 AL |
| Forces spéciales | 4,0 AL | 8,0 AL |
| Transport de fret hyperspatial, Rorqual | 5,0 AL | 10,0 AL |

Il y a deux trajets de saut. « Moins de sauts » prend le moins de sauts, puis le moins d’arrêts sans amarrage,
puis le moins d’années-lumière. « Par stations » s’amarre à chaque arrêt même si cela coûte des sauts ; là où
les stations seules ne suffisent pas, il garde le moins possible d’arrêts sans station. La liste des arrêts et la
carte suivent le trajet choisi. Chaque arrêt montre ses stations PNJ. Les étapes de la fenêtre d’itinéraire valent aussi ici :
chaque tronçon va jusqu’à l’étape suivante, et une étape en highsec ou à Pochven, où aucun saut ne peut arriver, est signalée.

| Option | Effet |
|---|---|
| Moins de sauts / Par stations | Le trajet affiché dans la liste et sur la carte ; l’autre reste sur la carte en trait pâle. Tant que rien n’est choisi : Par stations pour un transport de fret hyperspatial, Moins de sauts pour les autres vaisseaux |
| Éviter les arrêts à lanciers | Évite les arrêts où un supercuirassé lancier figurait sur une killmail ces 30 derniers jours (étiquette « Lancier N ») |
| Autres systèmes | Remplace un arrêt par un autre système à portée de ses deux voisins ; le choix reste épinglé |
| Amarrable | Les stations PNJ comptent d’office. L’accès aux citadelles n’est pas public : marquez un système comme amarrable ou comptez la souveraineté d’une coalition |
| Point de départ | Départ dans Pochven ou à Zarzakh, ou en highsec avec tout vaisseau sauf un transport de fret hyperspatial : l’itinéraire rejoint d’abord par portails un système où le propulseur démarre, parmi ceux à 5 portails au plus du plus proche celui qui demande le moins de sauts ; Autres points de départ compare portails et sauts. Les gatecamps et systèmes low/null animés du trajet par portails reçoivent un avertissement ; le choix ne change pas |
| Par portails, puis un saut | Les systèmes à un saut de la première étape ou de la destination, les plus proches en portails d’abord, avec le nombre de ces portails qui passent en low ou null et les mêmes avertissements. Un transport de fret hyperspatial en highsec reçoit les systèmes de highsec qu’il atteint par des portails de highsec seulement ; il peut aussi sauter directement depuis la highsec. Depuis le lowsec ou le nullsec, la liste apparaît quand la cible est à 2 sauts ou plus . « Sauter d’ici » en fait le point de départ |
| Vérifier le cyno de secours | Un système low ou null mesuré par rapport à chaque système des itinéraires par portails ; ceux au-delà de votre portée de saut sont listés avec leur distance |

![Planification des sauts](assets/demo-jump-fr.gif)

## Fiche du système

| Partie | Contenu |
|---|---|
| Installations | Planètes par type, lunes, ceintures d’astéroïdes |
| Stations PNJ | Services (réparation, équipement, clonage, retraitement en %, marché, usine, laboratoire, magasin PL et plus) et agents de mission : sécurité de niveau 1 à 5 avec leur nombre, distribution et extraction minière |
| Activité | Dernière heure, pilotes distincts sur les killmails sur 7 et 90 jours, sauts jusqu’aux hubs, balises CRAB détruites et qui les fait |
| Souveraineté | Propriétaire et ADM. Un clic sur l’ADM montre l’index militaire, l’index de souveraineté et l’index stratégique, la date de début de la revendication et si c’est la capitale de l’alliance |
| Heures des kills | Carte de chaleur jour × heure de zKillboard en heure EVE, les alliances et corporations qui tuent le plus, les portails avec le plus de kills |
| Liens | Les noms d’alliances, de corporations et de lieux ouvrent zKillboard. À côté du détenteur de la souveraineté, Dotlan et EveWho ; en bas, la ligne Autres outils : système et carte de la région sur Dotlan, zKillboard |
| Guerre de faction | Occupant, statut, progression en % et son évolution depuis la dernière mise à jour, classe de front, combats de milice de la dernière heure, niveaux d’insurrection |
| Lanciers | Killmails avec un supercuirassé lancier ces 30 derniers jours (lowsec et nullsec) |

Les installations et les heures des kills se replient depuis leur en-tête et restent repliées.

## Recherche d’agent

Choisissez une division (sécurité, distribution, extraction minière), un niveau, une faction ou une corporation
et highsec, lowsec ou nullsec. La fiche liste les stations PNJ qui ont ces agents, triées par sauts depuis le
système sélectionné, et les marque de losanges violets sur la carte. Une étiquette PL veut dire que la
corporation de l’agent a son magasin PL dans la même station ; la division « Magasins PL » montre où dépenser
les PL d’une corporation. Agents de base seulement : les agents d’histoire, de FW et d’événement ne sont pas
inclus. Le bouton « Agents » dans « Calques » affiche ou masque les losanges.

## Guerre de faction

Les systèmes prennent la couleur de l’occupant. Le point grossit à mesure qu’un système approche du changement
de mains, et les systèmes vulnérables ont un anneau blanc. La fenêtre Guerre des factions liste les systèmes les plus contestés. La
fiche du système donne la classe selon les portails : front (un système ennemi à un saut), opérations de
commandement (à un saut d’un front allié) ou arrière-garde.

FW et Insurrections sont deux boutons de la barre du haut, et chacun ouvre la fenêtre Guerre des factions. Le sélecteur en haut de cette fenêtre fait la même chose ;
la légende ne garde que les couleurs.

| Partie | Ce qu’elle montre |
|---|---|
| Combats en cours | Kills de zKillboard avec un pilote de milice d’un côté ou de l’autre : anneau rouge dans les 15 dernières minutes, anneau ambré en pointillé dans l’heure. La fiche du système liste les kills, les pertes par faction et les derniers killmails. |
| Évolution des points de victoire | ESI met à jour l’occupation toutes les 30 minutes. Un triangle marque les systèmes dont les points de victoire ont bougé de plus de 0,1 % depuis la dernière mise à jour (▲ couleur des attaquants, ▼ des défenseurs). |
| Bilan des fronts | Systèmes, pilotes, et kills et points de victoire d’hier ou des 7 derniers jours par faction. ESI les compte une fois par jour. |
| Corporations de milice | Les 5 meilleures corporations par kills et par points de victoire. |
| Insurrections | Les insurrections du Cartel angel et des Pirates guristas. Niveau de corruption : taille et intensité du point violet. Niveau de répression : anneau bleu clair. Base d’opérations avancée : losange. Le nombre de systèmes à 100 % de corruption et à 100 % de répression figure à côté du seuil de victoire. |

Avec les alertes de signets, les systèmes FW alertent aussi d’un kill de milice dans les 15 dernières minutes et du
passage en vulnérable. Les données d’insurrection viennent de l’état des insurrections de CCP sur eveonline.com. Le
navigateur ne peut pas lire cette adresse directement : la version web les prend toutes les 3 heures à la génération
du site, l’app de bureau à l’actualisation.

## Marché

L’onglet Marché à côté de la carte couvre Jita, Amarr, Dodixie, Rens et Hek.

| Partie | Contenu |
|---|---|
| Aperçu du marché | Le premier écran de l’onglet Marché. Sous le titre figurent l’heure des prix de Jita et le dernier jour de l’historique quotidien. Cartes du jour : les plus fortes variations parmi les objets échangés pour 5B ISK ou plus par jour (sur 24 heures, d’après le prix de vente à Jita 4-4 à chaque génération du site face à celle de la veille ; sur 7 jours, d’après le prix moyen, vérifiées par les transactions et le carnet de Jita) ; le pic intrajournalier (le carnet d’ordres de The Forge comparé entre deux générations du site espacées de 1 à 12 heures : objets avec 2B ISK exécutés sur 5 ordres ou plus et au moins 5 fois la part habituelle de ces heures, avec le côté exécuté) ; les pics de volume (sur 1 jour, unités du jour face à la médiane des 7 jours précédents ; sur 7 jours, la dernière semaine face à la semaine médiane des trois précédentes) ; les prix de vente du PLEX, du Large Skill Injector et du Skill Extractor à la dernière génération. Indicateurs plus lents : la masse monétaire ISK avec sources et puits du rapport économique mensuel de CCP, avec environ un mois de retard, et un indice des 8 minéraux dans The Forge avec 90 jours d’historique. La carte de chaleur occupe toute la largeur en bas, colorée par la même variation sur 24 heures ou 7 jours. Les écrans plus étroits ont deux colonnes, les téléphones une, en commençant par le pic intrajournalier |
| Carte de chaleur | Les objets aux plus gros échanges dans The Forge, par secteur ; taille selon les ISK échangés par jour, prise en racine carrée pour que quelques géants ne remplissent pas tout ; vert en hausse et rouge en baisse sur 1 ou 7 jours, recalculée chaque jour depuis l’historique d’ESI ; une case ouvre l’objet |
| Hubs | Vente, achat, marge, moyenne échangée sur 7 jours, unités par jour, stock près du meilleur prix et une note de fiabilité, hub par hub |
| D’un hub à l’autre | Ce que rapporte d’acheter dans un hub et de revendre dans un autre, en ordre de vente ou vers les ordres d’achat, avant transport |
| Profit par saut | Une cargaison vers chaque autre hub en forceur de blocus, transport d’espace profond, transport de fret ou transport de fret hyperspatial : sauts par portails (le plus court ou highsec seulement), par Thera et Turnur ou au propulseur hyperspatial, puis unités, profit et remplissage de la soute |
| Carnet d’ordres | Ordres d’achat à gauche, ordres de vente à droite, 10 de chaque côté et plus sur demande, barres de quantité cumulée ; une ligne ouvre sauts, emplacement, portée et expiration. Connecté, vos propres ordres sont encadrés et marqués Le mien |
| Historique des prix | Moyenne journalière avec le plus haut et le plus bas du jour, volume et un tableau |

![Marché](assets/demo-market-fr.gif)

Les prix de vente et d’achat sont ce que rapporteraient 2 % d’une journée de volume (au moins une unité), en
parcourant le carnet d’ordres. Un seul petit ordre en tête ne fixe plus le prix : au-delà de 1 % d’écart, le
prix est marqué « au volume », et le premier ordre brut reste visible dans le carnet. Un « ! » signale un prix
loin des vrais échanges de la semaine ; quand il ne reste que des ordres pièges, la marge n’est pas affichée.

Le profit par saut achète les ordres de vente du hub de départ, du moins cher au plus cher, tant qu’ils restent
rentables dans l’autre hub. Là-bas, la cargaison va vers les ordres d’achat ou part en ordre de vente : au plus
une journée de volume, à un prix qui ne dépasse pas la médiane des plus hauts journaliers des 7 derniers jours.
Les frais suivent les réglages des frais. Le carburant du transport de fret hyperspatial, la fatigue de saut et
le risque en route ne sont pas comptés.

Listes de minéraux, produits de glace, matériaux lunaires, blocs de carburant, matériaux planétaires, gaz,
matériaux récupérés et PLEX, une liste de suivi et tout l’arbre du marché ; chaque liste peut comparer deux
hubs. La recherche marche dans les sept langues. Les prix du PLEX viennent de son marché commun à tout le
cluster.

Les marges retirent les frais tels que les donne le texte des compétences en jeu. Par défaut : Comptabilité 5,
Relations courtières 5. Avec la connexion EVE, les niveaux viennent du personnage ; Charger mes compétences, dans
Frais, les relit.

| Frais | Règle |
|---|---|
| Taxe sur les ventes | 7,5 % × (1 − 0,11 × Comptabilité) |
| Frais de courtage en station PNJ | 3 % − 0,3 % × Relations courtières − 0,03 % × réputation de faction − 0,02 % × réputation de corporation |
| Structure de joueur | Le taux du propriétaire plus 0,5 % de SCC ; compétences et réputations ne comptent pas |

Les frais de modification d’ordre et le minimum de 100 ISK par ordre ne sont pas comptés. La fiabilité vient des
jours d’échanges et des ISK échangés sur 30 jours, du stock près du meilleur prix et de l’écart des prix avec la
moyenne sur 30 jours ; les raisons s’affichent au survol.

## Dessiner ensemble

Le crayon sous les boutons de zoom ouvre les outils de dessin : crayon, ligne, flèche, cercle, texte, gomme,
couleurs, annuler, masquer et tout effacer. Les lignes et les flèches s’aimantent aux systèmes, et les dessins
restent en place quand on déplace ou zoome. Ils sont enregistrés sur votre appareil.

| Salon partagé | Détail |
|---|---|
| Ouvrir | L’icône du salon partagé en haut, le bouton salon des outils de dessin (crayon) ou le menu du clic droit. Dans un salon, l’icône montre combien de personnes y sont |
| Rejoindre | Code du salon ou lien |
| Relais | MQTT public (broker.emqx.io, puis broker.hivemq.com) ou un relais `wss://` propre à l’alliance |
| Chiffrement | AES-GCM avec une clé tirée du code du salon ; le sujet est un hachage du code |
| Stocké sur le relais | Rien. Qui arrive plus tard reçoit les dessins de quelqu’un déjà dans le salon |

Toute personne ayant le code peut entrer. Hors d’un salon, aucun dessin n’est envoyé.

## Coalitions

Les noms des coalitions et leurs alliances principales viennent de [`data/coalitions.json`](data/coalitions.json).
L’app relit la dernière version de ce dépôt à chaque rafraîchissement, donc une correction là-bas arrive chez
tout le monde sans nouvelle version. Toute autre alliance est placée selon ceux avec qui elle se bat : si au
moins 30 % de ses kills sur 90 jours ont été partagés avec une coalition, avec une nette avance sur les autres,
elle rejoint celle-ci (marquée d’un * dans la liste). Les groupes qui se battent ensemble hors de la liste
apparaissent à part, sous le nom de leur plus grande alliance.

## Bannières et avis

Les bannières se trouvent sous le panneau de droite, et en bas de l’écran sur mobile. Corporations et
alliances, sites sur EVE, chaînes YouTube et streams sont les bienvenus. S’il y en a plusieurs, une au hasard passe en premier, puis les autres suivent dans l’ordre de la liste
toutes les 8 secondes ; glissez ou utilisez les points pour passer. Pour faire afficher une bannière, envoyez
une image de 1200 × 200 (PNG, JPG, WebP ou GIF) avec un lien ou un canal en jeu à evecatseye@gmail.com.

Les avis sur Cat's Eye lui-même, comme les notes de version, apparaissent sur PC en bas à gauche de la carte. La
croix en ferme un pour de bon sur cet appareil. Afficher ou cliquer une bannière ou un avis n’est enregistré
nulle part, et les liens s’ouvrent sans dire à l’autre site d’où vous venez.

## Connexion (facultative)

La connexion est facultative. Toutes les fonctions marchent de la même façon sans elle : elle remplit seulement ce que
vous saisiriez ou choisiriez vous-même. Le bouton de connexion EVE en haut ouvre la page de connexion de CCP, où vous
choisissez le personnage.

| Connecté | Sans connexion |
|---|---|
| Votre système sur la carte et comme départ d’itinéraire, alertes à 3 sauts de vous (tant que le personnage est en ligne) | Saisir le départ ; les alertes partent du départ de l’itinéraire |
| Le vaisseau actuel fixe la classe pour l’itinéraire de saut | Choisir la classe |
| Niveau d’Étalonnage du propulseur hyperspatial lu dans les compétences | Choisir le niveau |
| Niveaux de Comptabilité et Relations courtières pour les frais, lus dans les compétences | Choisir les niveaux dans Frais |
| Temps restant d’épuisement de saut | Saisir le temps restant en h:mm |
| L’itinéraire part au pilotage automatique du jeu en étapes, un seul système depuis le menu du clic droit | Copier l’itinéraire en texte |
| Vos kills et pertes récents à côté de l’analyse de combat, rapprochés de chaque combat | Journaux du jeu et zKillboard |
| Mes ordres dans l’onglet Marché avec vos ordres du jeu : premier ou de combien vous êtes dépassé, avec une alerte désactivable. Vos ordres sont aussi marqués dans le carnet d’ordres | Saisir votre prix sur la page de l’objet (jusqu’à 50, gardés sur l’appareil) |
| « Charger mes réputations » dans Frais : réputations envers la corporation et la faction propriétaires du hub pour les frais de courtage (cette autorisation n’est demandée que par ce bouton) | Saisir les réputations dans Frais |

CCP demande d’approuver huit autorisations, listées dans la fenêtre de connexion : position, statut en ligne, vaisseau
actuel, compétences, épuisement de saut, étapes, vos killmails et vos ordres du marché. Les réputations sont demandées à part,
seulement avec « Charger mes réputations » dans Frais. Rien pour le portefeuille, le courrier, les contacts, les corporations ou les structures. Plusieurs personnages peuvent être ajoutés ;
un seul est actif à la fois.

Aucun serveur à moi entre les deux. Le jeton de rafraîchissement est gardé dans ce navigateur ou cette app seulement,
le jeton d’accès de courte durée en mémoire seulement, et chaque requête part de votre appareil vers CCP :
login.eveonline.com, esi.evetech.net et images.evetech.net pour le portrait. La position n’est lue que lorsque le
personnage est en ligne et la page visible, pas plus souvent que le cache d’ESI ne le permet. L’app de bureau ouvre la
page de connexion dans sa propre fenêtre, qui ne garde aucun cookie. Se déconnecter retire le personnage et révoque le
jeton chez CCP ; le lien en bas de la fenêtre ouvre la liste des applications autorisées chez CCP, où l’accès peut
aussi être retiré.

## Confidentialité

| Va vers | Quoi | Quand |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, ce dépôt | Requêtes de données de jeu publiques | À l’ouverture et au rafraîchissement |
| ESI (CCP) | Les noms de personnages collés dans Intel du local | Seulement en appuyant sur Vérifier |
| zKillboard | Identifiants de personnage d’Intel du local, jusqu’à 60 | Seulement en appuyant sur la vérification des lanciers et des transports de fret hyperspatiaux |
| CCP eveonline.com | Requête de l’état des insurrections pirates | App de bureau seulement, à l’ouverture et au rafraîchissement. La version web utilise la copie prise à la génération du site |
| Relais MQTT public | Un nombre aléatoire toutes les 30 secondes pour le compteur de connectés | Tant que la page est ouverte ; un clic sur le compteur le coupe |
| Relais MQTT public | Vos dessins, chiffrés | Seulement dans un salon partagé |
| Ce site (GitHub Pages) | Une requête pour la liste des bannières et avis et leurs images | À l’ouverture et toutes les 3 heures |
| Ce site (GitHub Pages) | Une requête pour le fichier de la carte de chaleur du marché | À l’ouverture de l’onglet Marché |
| ESI (CCP) | Noms saisis dans Suivi, pour trouver leur ID | Seulement quand vous appuyez sur Suivre |
| Votre webhook Discord | Texte de l’alerte : titre, système et lien | Seulement après avoir collé votre propre URL de webhook, tant que la page ou l’app est ouverte |
| Nulle part | Journaux de jeu ouverts dans Analyse de combat | Lus sur votre appareil seulement |
| CCP (login.eveonline.com, esi.evetech.net) | Connexion, puis les données du personnage que vous avez autorisées : voir [Connexion](#connexion-facultative) | Seulement après connexion |

Les réglages, signets, itinéraires enregistrés et dessins restent sur votre appareil. La version web garde aussi
ses fichiers et les dernières données dans le navigateur, donc une nouvelle visite ne télécharge que ce qui a
changé et la page s’ouvre sans réseau.

## Téléchargement et rafraîchissement

| | Web | App de bureau |
|---|---|---|
| Chiffres des killmails | Recalculés toutes les 3 heures | Lus sur votre PC, 90 jours. La première fois environ 220 Mo et quelques minutes, ensuite seulement les nouveaux jours |
| Données en direct | À l’ouverture, puis toutes les 5 minutes selon ce que permet chaque source (Thera et Turnur toutes les 5 minutes, ESI toutes les heures), et avec un bouton | Pareil, plus les killmails toutes les 30 minutes |
| Hors ligne | S’ouvre avec les données de la dernière visite ; sur une connexion lente, la page enregistrée s’affiche après 4 secondes | S’ouvre avec les dernières données, environ 50 Mo (`%APPDATA%\CatsEye`, sous macOS `~/Library/Application Support/CatsEye`, sous Linux `~/.config/CatsEye`) |
| Installer | Menu du navigateur → Installer l’application, ou Ajouter à l’écran d’accueil sur mobile | Exe portable, dmg, deb ou AppImage |
| Réseau | Votre navigateur | Le même chemin que Chrome, donc le proxy et les certificats du système s’appliquent |

Windows : prenez `CatsEye-<version>.exe` dans les [Releases](../../releases/latest), ou via le menu de téléchargement en haut de la version web (Windows, macOS, Linux), et lancez-le. Si votre antivirus se méfie de l’exe portable, prenez
`CatsEye-<version>-win.zip`, décompressez-le et lancez `CatsEye.exe`. L’app n’est pas encore signée, donc
SmartScreen avertira sans doute la première fois : Informations complémentaires, puis Exécuter quand même.
Chaque version liste le SHA256 de ses fichiers (PowerShell : `Get-FileHash CatsEye-<version>.exe`), et l’exe
peut d’abord passer par virustotal.com. Depuis la 2.7.0, GitHub Actions compile les fichiers de chaque version à partir du
code de ce dépôt et y joint une provenance de build signée : `gh attestation verify CatsEye-<version>.exe --repo CatsEye-EVE/CatsEye`. La version figure à côté du nom en haut à gauche, et l’app y signale
quand une version plus récente est sortie.

macOS 12 ou plus récent, Apple Silicon et Intel : ouvrez `CatsEye-<version>-mac.dmg` et glissez CatsEye dans Applications.
L’app n’est pas notarisée par Apple, donc le premier lancement est bloqué : Réglages Système → Confidentialité et sécurité →
Ouvrir quand même, ou `xattr -dr com.apple.quarantine /Applications/CatsEye.app` dans le Terminal.

Linux x64 : `CatsEye-<version>-linux-amd64.deb` pour Ubuntu et Debian (`sudo apt install ./CatsEye-<version>-linux-amd64.deb`,
puis `catseye`), ou `CatsEye-<version>-linux-x86_64.AppImage` pour les autres distributions (`chmod +x`, puis lancez-le). Sous
Ubuntu 24.04 et plus récent, prenez le .deb : il installe le profil AppArmor dont le bac à sable de Chromium a besoin. Les
empreintes macOS et Linux sont dans `SHA256SUMS-mac.txt` et `SHA256SUMS-linux.txt`.

Le badge en haut à droite dit l’âge de la carte : EN DIRECT, puis des minutes ou des heures. Un clic montre l’heure du serveur (EVE) et les joueurs connectés à côté de l’heure locale, et pour chaque partie de la carte : de quand elle date, d’où elle vient et à quelle fréquence elle est relue. La liste des coalitions est revérifiée toutes les 5 minutes ; sa date change quand la liste elle-même est modifiée. Si un
téléchargement échoue, par exemple pendant la maintenance quotidienne d’ESI à 11:00 UTC, la carte garde les
dernières données et dit ce qui a échoué.

Les données en direct suivent les en-têtes de cache de chaque serveur (EVE-Scout 5 minutes, ESI jusqu’à une
heure). Un rafraîchissement dans ce délai n’envoie rien ; après, seulement une vérification de changement.

## Sources des données

| Source | Utilisée pour |
|---|---|
| ESI (CCP) | Souveraineté, guerre de faction, dernière heure, ordres et historique du marché, portails, affiliation des personnages, noms et tickers des corporations et alliances |
| CCP eveonline.com | Insurrections pirates (niveaux de corruption et de répression, seuils de victoire) |
| Données statiques de CCP | Carte, noms, stations PNJ, agents |
| Serveur d’images de CCP | Icônes des objets |
| EVE Ref | Archives quotidiennes des killmails |
| zKillboard | Gatecamps, ganks, combats de milice, heures des kills, où les groupes du local tuent le plus, historique de lanciers et de transports de fret hyperspatiaux des pilotes du local |
| EVE-Scout | Liaisons et signatures de Turnur et Thera, avec autorisation |
| Fuzzwork | Résumés des prix des hubs |
| Manuel d’entrée dans Pochven d’Electus Matari | Candidats de sortie C729 |
| Wiki d’EVE University | Particularités de Pochven |
| verite.space (StarFleetCommander) | La première liste des coalitions |

Merci à eux tous.

## Compilation

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<version>.exe et -win.zip
```

Données de la carte : `python3 tools/killers.py fetch CACHE`, puis
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` s’ouvre aussi directement dans un navigateur.

## Licence

Tous droits réservés. Vous pouvez télécharger Cat's Eye, le lancer et lire le code ici. Le modifier, le copier
dans d’autres projets ou le publier ailleurs demande l’autorisation d’Enso Mighty. Voir [LICENSE](LICENSE).

## Crédits

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

Créé par **Enso Mighty**. Si cela vous épargne quelques sauts, les ISK et les courriers en jeu avec des bugs ou
des idées sont les bienvenus. Contact : [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
