# Cat's Eye

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · Français

![Cat's Eye](assets/banner.jpg)

Une carte 2D de New Eden pour EVE Online : itinéraires par portails et sauts de capitaux, souveraineté et
coalitions, gatecamps et ganks, Turnur et Thera, Pochven, agents de mission et prix des cinq hubs commerciaux, dans une
seule fenêtre.

| Web | App Windows |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[Dernière version](../../releases/latest)** |
| Rien à installer. Les chiffres des killmails sont recalculés toutes les 3 heures. | Portable, Windows 10/11 64 bits. Lit 90 jours de killmails sur votre PC et s’ouvre hors ligne. |

Pas de connexion, pas d’authentification ESI, pas de serveur à moi, aucune donnée personnelle. Détails dans
[Confidentialité](#confidentialité).

![Démo](assets/demo-fr.gif)

## En bref

| Partie | Ce qu’on y trouve |
|---|---|
| [Carte](#carte) | Couleurs selon la sécurité, la souveraineté, les coalitions, la guerre de faction, les pilotes sur des killmails ou la dernière heure |
| [Itinéraires](#itinéraires) | Itinéraire le plus court et plus sûr, liste à éviter, raccourcis par Turnur et Thera, Thera comme départ ou destination |
| [Gatecamps](#gatecamps) | Le flux de kills en direct de zKillboard : gatecamps en low et null, ganks en highsec, en rouge là où ça se passe maintenant, alertes pour vos signets |
| [Intel du local](#intel-du-local) | Collez le local : pilotes par alliance et corporation, et où ces groupes tuent le plus |
| [Sauts de capitaux](#sauts-de-capitaux) | Années-lumière, portée selon la classe et la compétence, un trajet de saut par les stations |
| [Fiche du système](#fiche-du-système) | Planètes, stations PNJ, services, agents de mission, heures des kills, index de souveraineté, liens vers Dotlan, zKillboard et EveWho |
| [Recherche d’agent](#recherche-dagent) | Agents par niveau, faction et division, les plus proches d’abord, et où dépenser les PL |
| [Guerre de faction](#guerre-de-faction) | Occupants, combats en cours, évolution des points de victoire, bilan des fronts et corporations de milice, insurrections pirates |
| [Marché](#marché) | Aperçu du marché avec les plus fortes variations, les pics de volume, l’indice des minéraux, la masse monétaire ISK et la carte de chaleur de Jita, cinq hubs côte à côte, carnet d’ordres, historique, marges après frais, profit par saut |
| [Dessiner ensemble](#dessiner-ensemble) | Outils de dessin sur la carte et salons chiffrés pour les FC |
| [Guide](https://catseye-eve.github.io/CatsEye/guide.html?lang=fr) | Chaque partie pas à pas, avec de vrais exemples. Le bouton **?** en haut de la carte l’ouvre |

Langues : anglais, coréen, russe, japonais, allemand, espagnol et français. La page s’ouvre dans la langue du
navigateur si c’est l’une des sept, sinon en anglais ; le menu en forme de globe la change.

**Thème de couleur** (le cercle à moitié rempli en haut) : Graphite par défaut, ou Classique, l’aspect cyan
des versions précédentes. L’accent peut suivre l'une des quatre factions impériales. Le mode daltonisme
affiche le bon et le mauvais en bleu et rouge, et la sécurité en bleu (highsec), orange (lowsec) et violet
(nullsec).

**Afficher**, dans la même fenêtre, masque un à un les modes de carte, calques et fiches inutilisés. Sans FW,
les alertes FW et les lignes FW de la fiche du système disparaissent aussi. Le choix reste sur cet appareil
uniquement.

## Carte

| Mode | La couleur montre |
|---|---|
| Sécurité | Statut de sécurité |
| Souveraineté | L’alliance qui détient le système |
| Coalitions | Territoire de la coalition, un nom par zone continue |
| Kills 7 j / 90 j | Pilotes distincts sur les killmails |
| Dernière heure | Vaisseaux détruits, PNJ détruits ou sauts (ESI) |
| FW | Faction occupante |
| Signets | Vos propres couleurs et notes |

Les systèmes actifs reçoivent des cercles plus grands et plus rouges. Une petite échelle sur la carte donne les
vrais chiffres, et la légende liste les systèmes les plus actifs. En modes souveraineté et coalitions, un clic
sur une ligne de la légende masque cette couleur ; un bouton les réaffiche toutes.

Calques : gatecamps et ganks, liaisons de Thera et Turnur (EVE-Scout, en direct), combats de souveraineté
(ADM, fenêtre de vulnérabilité), chances de sortie de Pochven (C729).

| Commande | Action |
|---|---|
| Clic droit sur un système (appui long sur mobile) | Départ, destination, éviter, couleur de signet, portée de saut, marquer comme amarrable |
| Clic droit dans le vide | Itinéraire, vue, dessin, calques et données |
| `+` `−` `Tout` `Jita` | Zoom, carte entière, Jita au centre |
| `Effacer l’itinéraire` `Effacer le dessin` | Apparaissent quand il y a un itinéraire ou un dessin à retirer |
| Crayon | Outils de dessin |
| Boutons en haut du panneau de droite | Ouvrent la fenêtre et y vont. Une fenêtre déjà visible se replie ; le dernier bouton replie tout |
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
- Liste de systèmes à éviter, gardée sur votre appareil.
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
- Le lien contient le vaisseau de saut, la JDC, la taille de trou de ver et les systèmes évités. Les systèmes évités
  par un lien ne valent que pour cet itinéraire, jusqu’à ce que vous les ajoutiez à votre liste. « Copier en texte »
  se termine par le même lien.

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
s’affiche seulement sur la page. Un clic ouvre le système. L’application Windows fait aussi clignoter son bouton dans la
barre des tâches.

## Intel du local

Dans le jeu, sélectionnez toute la liste des membres du local et copiez-la (Ctrl+A, Ctrl+C), collez-la dans la fenêtre Intel
du local du panneau de droite et appuyez sur Vérifier. Les journaux de chat marchent aussi : les noms de ceux qui parlent sont
repris.

| Élément | Contenu |
|---|---|
| Groupes | Par alliance, ou par corporation sans alliance, les plus grands d’abord. Les corporations PNJ sur une seule ligne |
| Le plus de kills à | Pour les trois plus grands groupes, les cinq systèmes avec le plus de kills récents selon les statistiques de zKillboard. Un clic ouvre le système sur la carte |
| Gatecamps et ganks | Combien de ces pilotes figurent sur des killmails de gatecamps ou de ganks de la dernière heure, tant que Gatecamps et ganks est activé |

Les noms ne partent que vers l’ESI de CCP pour connaître leur affiliation et ne sont enregistrés nulle part. Jusqu’à 2 000 noms à la fois.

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
carte suivent le trajet choisi. Chaque arrêt montre ses stations PNJ.

| Option | Effet |
|---|---|
| Moins de sauts / Par stations | Le trajet affiché dans la liste et sur la carte ; l’autre reste sur la carte en trait pâle |
| Éviter les arrêts à lanciers | Évite les arrêts où un supercuirassé lancier figurait sur une killmail ces 30 derniers jours (étiquette « Lancier N ») |
| Autres systèmes | Remplace un arrêt par un autre système à portée de ses deux voisins ; le choix reste épinglé |
| Amarrable | Les stations PNJ comptent d’office. L’accès aux citadelles n’est pas public : marquez un système comme amarrable ou comptez la souveraineté d’une coalition |
| Point de départ | Départ en highsec, dans Pochven ou à Zarzakh : l’itinéraire rejoint d’abord par portails un système où le propulseur démarre, parmi ceux à 5 portails au plus du plus proche celui qui demande le moins de sauts ; Autres points de départ compare portails et sauts |
| Par portails, puis un saut | Départ en highsec, où le propulseur de saut ne démarre pas : les systèmes à un saut de la destination, les plus proches en portails d’abord, avec le nombre de ces portails qui passent en low ou null |
| Vérifier le cyno de secours | Un système low ou null mesuré par rapport à chaque système des itinéraires par portails ; ceux au-delà de votre portée de saut sont listés avec leur distance |

![Planification des sauts](assets/demo-jump-fr.gif)

## Fiche du système

| Partie | Contenu |
|---|---|
| Installations | Planètes par type, lunes, ceintures d’astéroïdes |
| Stations PNJ | Services (réparation, équipement, clonage, retraitement en %, marché, usine, laboratoire, magasin PL et plus) et agents de mission : sécurité de niveau 1 à 5 avec leur nombre, distribution et extraction minière |
| Activité | Dernière heure, pilotes distincts sur les killmails sur 7 et 90 jours, sauts jusqu’aux hubs |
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
inclus.

## Guerre de faction

Les systèmes prennent la couleur de l’occupant. Le point grossit à mesure qu’un système approche du changement
de mains, et les systèmes vulnérables ont un anneau blanc. La légende liste les systèmes les plus contestés. La
fiche du système donne la classe selon les portails : front (un système ennemi à un saut), opérations de
commandement (à un saut d’un front allié) ou arrière-garde.

Les boutons en haut de la légende passent de l’Occupation aux Insurrections.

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
du site, l’app Windows à l’actualisation.

## Marché

L’onglet Marché à côté de la carte couvre Jita, Amarr, Dodixie, Rens et Hek.

| Partie | Contenu |
|---|---|
| Aperçu du marché | Le premier écran de l’onglet Marché. En haut, les plus fortes variations parmi les objets échangés pour 1B ISK ou plus par jour, vérifiées par les transactions et le carnet de Jita ; les pics de volume (unités du jour face à la médiane des 7 jours précédents) ; les prix du PLEX, du Large Skill Injector et du Skill Extractor. En dessous, la masse monétaire ISK avec sources et puits du rapport économique mensuel de CCP, avec environ un mois de retard, et un indice des 8 minéraux dans The Forge avec 90 jours d’historique. La carte de chaleur occupe toute la largeur en bas. Les écrans plus étroits ont deux colonnes, les téléphones une, en commençant par les pics de volume |
| Carte de chaleur | Les objets aux plus gros échanges dans The Forge, par secteur ; taille selon les ISK échangés par jour, prise en racine carrée pour que quelques géants ne remplissent pas tout ; vert en hausse et rouge en baisse sur 1 ou 7 jours, recalculée chaque jour depuis l’historique d’ESI ; une case ouvre l’objet |
| Hubs | Vente, achat, marge, moyenne échangée sur 7 jours, unités par jour, stock près du meilleur prix et une note de fiabilité, hub par hub |
| D’un hub à l’autre | Ce que rapporte d’acheter dans un hub et de revendre dans un autre, en ordre de vente ou vers les ordres d’achat, avant transport |
| Profit par saut | Une cargaison vers chaque autre hub en forceur de blocus, transport d’espace profond, transport de fret ou transport de fret hyperspatial : sauts par portails (le plus court ou highsec seulement), par Thera et Turnur ou au propulseur hyperspatial, puis unités, profit et remplissage de la soute |
| Carnet d’ordres | Ordres d’achat à gauche, ordres de vente à droite, 10 de chaque côté et plus sur demande, barres de quantité cumulée ; une ligne ouvre sauts, emplacement, portée et expiration |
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
Relations courtières 5.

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

Les bannières de corporations et d’alliances se trouvent sous le panneau de droite, et en bas de l’écran sur
mobile. S’il y en a plusieurs, une au hasard passe en premier, puis les autres suivent dans l’ordre de la liste
toutes les 8 secondes ; glissez ou utilisez les points pour passer. Pour faire afficher une bannière, envoyez
une image de 1200 × 200 (PNG, JPG, WebP ou GIF) avec un lien ou un canal en jeu à evecatseye@gmail.com.

Les avis sur Cat's Eye lui-même, comme les notes de version, apparaissent sur PC en bas à gauche de la carte. La
croix en ferme un pour de bon sur cet appareil. Afficher ou cliquer une bannière ou un avis n’est enregistré
nulle part, et les liens s’ouvrent sans dire à l’autre site d’où vous venez.

## Confidentialité

| Va vers | Quoi | Quand |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, ce dépôt | Requêtes de données de jeu publiques | À l’ouverture et au rafraîchissement |
| ESI (CCP) | Les noms de personnages collés dans Intel du local | Seulement en appuyant sur Vérifier |
| CCP eveonline.com | Requête de l’état des insurrections pirates | App Windows seulement, à l’ouverture et au rafraîchissement. La version web utilise la copie prise à la génération du site |
| Relais MQTT public | Un nombre aléatoire toutes les 30 secondes pour le compteur de connectés | Tant que la page est ouverte ; un clic sur le compteur le coupe |
| Relais MQTT public | Vos dessins, chiffrés | Seulement dans un salon partagé |
| Ce site (GitHub Pages) | Une requête pour la liste des bannières et avis et leurs images | À l’ouverture et toutes les 3 heures |
| Ce site (GitHub Pages) | Une requête pour le fichier de la carte de chaleur du marché | À l’ouverture de l’onglet Marché |

Les réglages, signets, itinéraires enregistrés et dessins restent sur votre appareil. La version web garde aussi
ses fichiers et les dernières données dans le navigateur, donc une nouvelle visite ne télécharge que ce qui a
changé et la page s’ouvre sans réseau.

## Téléchargement et rafraîchissement

| | Web | App Windows |
|---|---|---|
| Chiffres des killmails | Recalculés toutes les 3 heures | Lus sur votre PC, 90 jours. La première fois environ 220 Mo et quelques minutes, ensuite seulement les nouveaux jours |
| Données en direct | À l’ouverture, puis toutes les 5 minutes selon ce que permet chaque source (Thera et Turnur toutes les 5 minutes, ESI toutes les heures), et avec un bouton | Pareil, plus les killmails toutes les 30 minutes |
| Hors ligne | S’ouvre avec les données de la dernière visite ; sur une connexion lente, la page enregistrée s’affiche après 4 secondes | S’ouvre avec les dernières données (`%APPDATA%\CatsEye`, environ 50 Mo) |
| Installer | Menu du navigateur → Installer l’application, ou Ajouter à l’écran d’accueil sur mobile | Exe portable |
| Réseau | Votre navigateur | Le même chemin que Chrome, donc le proxy et les certificats de Windows s’appliquent |

Windows : prenez `CatsEye-<version>.exe` dans les [Releases](../../releases/latest), ou via le bouton App Windows
en haut de la version web, et lancez-le. Si votre antivirus se méfie de l’exe portable, prenez
`CatsEye-<version>-win.zip`, décompressez-le et lancez `CatsEye.exe`. L’app n’est pas encore signée, donc
SmartScreen avertira sans doute la première fois : Informations complémentaires, puis Exécuter quand même.
Chaque version liste le SHA256 de ses fichiers (PowerShell : `Get-FileHash CatsEye-<version>.exe`), et l’exe
peut d’abord passer par virustotal.com. Depuis la 2.7.0, GitHub Actions compile les fichiers de chaque version à partir du
code de ce dépôt et y joint une provenance de build signée : `gh attestation verify CatsEye-<version>.exe --repo CatsEye-EVE/CatsEye`. La version figure à côté du nom en haut à gauche, et l’app y signale
quand une version plus récente est sortie.

Le badge en haut à droite dit l’âge de la carte : EN DIRECT, puis des minutes ou des heures. Un clic montre de quand date chaque partie des données et l’heure du serveur (EVE). Si un
téléchargement échoue, par exemple pendant la maintenance quotidienne d’ESI à 11:00 UTC, la carte garde les
dernières données et dit ce qui a échoué.

Les données en direct suivent les en-têtes de cache de chaque serveur (EVE-Scout 5 minutes, ESI jusqu’à une
heure). Un rafraîchissement dans ce délai n’envoie rien ; après, seulement une vérification de changement.

## Sources des données

| Source | Utilisée pour |
|---|---|
| ESI (CCP) | Souveraineté, guerre de faction, dernière heure, ordres et historique du marché, portails, affiliation des personnages |
| CCP eveonline.com | Insurrections pirates (niveaux de corruption et de répression, seuils de victoire) |
| Données statiques de CCP | Carte, noms, stations PNJ, agents |
| Serveur d’images de CCP | Icônes des objets |
| EVE Ref | Archives quotidiennes des killmails |
| zKillboard | Gatecamps, ganks, combats de milice, heures des kills, où les groupes du local tuent le plus |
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

Créé par **Enso Mighty**. Si cela vous épargne quelques sauts, les ISK et les courriers en jeu avec des bugs ou
des idées sont les bienvenus. Contact : [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
