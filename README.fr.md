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

La connexion est facultative : tout sauf Mes biens marche sans elle. Pas de serveur à moi, aucune donnée
personnelle. Si vous vous connectez, le jeton reste sur votre appareil et ne va qu’à Fenris. Détails dans
[Connexion](https://catseye-eve.github.io/CatsEye/guide-fr.html#login) et [Confidentialité](#confidentialité).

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
| [Carte](https://catseye-eve.github.io/CatsEye/guide-fr.html#modes) | Couleurs selon la sécurité, la souveraineté, les coalitions, la guerre de faction, les pilotes sur des killmails, la dernière heure ou les balises CRAB |
| [Chaîne de trous de ver](https://catseye-eve.github.io/CatsEye/guide-fr.html#chain) | Alpha : une chaîne enregistrée d’après vos sauts après connexion, signatures, statics, couleurs par effet, verrouillage, base et noms à vous, itinéraires par la chaîne, partage au salon, sélection au cadre pour verrouiller ou supprimer plusieurs systèmes à la fois, marques de couleur, masse réduite ou critique, EOL et super EOL, une grille invisible d’alignement |
| [Itinéraires](https://catseye-eve.github.io/CatsEye/guide-fr.html#route) | Itinéraire le plus court et plus sûr, étapes dans le meilleur ordre, éviter des systèmes, constellations, régions ou tout le lowsec ou nullsec, raccourcis par Turnur et Thera, Thera comme départ ou destination |
| [Gatecamps](https://catseye-eve.github.io/CatsEye/guide-fr.html#camps) | Le flux de kills en direct de zKillboard : gatecamps en low et null, ganks en highsec, en rouge là où ça se passe maintenant, alertes pour vos signets |
| [Kills en direct](https://catseye-eve.github.io/CatsEye/guide-fr.html#live) | Tous les kills de joueurs de la dernière heure sur la carte, les combats en cours avec les deux camps, les gangs en roaming le long de leur trajet et une alerte si l’un d’eux est près de votre itinéraire |
| [Suivi](https://catseye-eve.github.io/CatsEye/guide-fr.html#track) | Personnages, corporations et alliances suivis : où ils apparaissent sur des killmails, alertes dans le navigateur, l’app ou votre salon Discord |
| [Intel du local](https://catseye-eve.github.io/CatsEye/guide-fr.html#intel) | Collez le local : pilotes par alliance et corporation, où ces groupes tuent le plus, et qui vole en lancier ou tue des transports de fret hyperspatiaux, avec des liens vers ces killmails et un lien pour partager le résultat |
| [Analyse de combat](https://catseye-eve.github.io/CatsEye/guide-fr.html#pvp) | Vos propres journaux de jeu, lus sur votre appareil : dégâts dans les deux sens, DPS, qui a tenu qui, armes, qualité des coups, réparations |
| [Intel D-scan](https://catseye-eve.github.io/CatsEye/guide-fr.html#dscan) | Collez un D-scan : vaisseaux par tranche de distance et par classe avec les icônes de classe du jeu, alertes pour les capitaux et les vaisseaux à bulle, cyno et camouflés, et un lien qui montre le même résumé à qui l’ouvre |
| [Sauts de capitaux](https://catseye-eve.github.io/CatsEye/guide-fr.html#jump) | Années-lumière, portée selon la classe et la compétence, un trajet de saut par les stations |
| [Fiche du système](https://catseye-eve.github.io/CatsEye/guide-fr.html#system) | Planètes, stations PNJ, services, agents de mission, heures des kills, index de souveraineté, liens vers Dotlan, zKillboard et EveWho |
| [Recherche d’agent](https://catseye-eve.github.io/CatsEye/guide-fr.html#agents) | Agents par niveau, faction et division, les plus proches d’abord, avec leur nombre sur la carte, où dépenser les PL et la station NPC la plus proche de chaque faction |
| [Guerre de faction](https://catseye-eve.github.io/CatsEye/guide-fr.html#modes) | Occupants, combats en cours, évolution des points de victoire, bilan des fronts et corporations de milice, insurrections pirates |
| [Marché](https://catseye-eve.github.io/CatsEye/guide-fr.html#market) | Aperçu du marché avec les plus fortes variations sur 24 heures au prix de vente de Jita, les pics intrajournaliers, les pics de volume, l’indice des minéraux, la masse monétaire ISK et la carte de chaleur de Jita, cinq hubs côte à côte, carnet d’ordres, historique, marges après frais, profit par saut |
| [Mes biens](https://catseye-eve.github.io/CatsEye/guide-fr.html#assets) | Connecté : patrimoine avec évolution quotidienne et répartition, biens par objet ou par lieu aux prix moyens de Fenris avec les ordres de vente et le dépôt des ordres d’achat, les objets du système de protection des biens regroupés en haut, transactions du marché par objet et par jour, un calque de la carte avec la valeur par système, un cadre pour les biens en trou de ver et une page Contrats |
| [Dessiner ensemble](https://catseye-eve.github.io/CatsEye/guide-fr.html#draw) | Outils de dessin sur la carte et salons chiffrés pour les FC |
| [Connexion](https://catseye-eve.github.io/CatsEye/guide-fr.html#login) | Position, vaisseau, compétences, épuisement de saut, killmails, ordres, biens, portefeuille et contrats lus depuis le personnage, itinéraires vers le pilotage automatique du jeu. Sans connexion tout marche pareil, sauf Mes biens |
| [Guide](https://catseye-eve.github.io/CatsEye/guide-fr.html) | Chaque partie pas à pas, avec de vrais exemples. Le bouton **?** en haut de la carte l’ouvre |

Langues : anglais, coréen, russe, japonais, allemand, espagnol et français. La page s’ouvre dans la langue du
navigateur si c’est l’une des sept, sinon en anglais ; le menu en forme de globe la change.

## Confidentialité

| Va vers | Quoi | Quand |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, ce dépôt | Requêtes de données de jeu publiques | À l’ouverture et au rafraîchissement |
| ESI (Fenris) | Les noms de personnages collés dans Intel du local | Seulement en appuyant sur Vérifier |
| zKillboard | Identifiants de personnage d’Intel du local, jusqu’à 60 | Seulement en appuyant sur la vérification des lanciers et des transports de fret hyperspatiaux |
| Fenris eveonline.com | Requête de l’état des insurrections pirates | App de bureau seulement, à l’ouverture et au rafraîchissement. La version web utilise la copie prise à la génération du site |
| Relais MQTT public | Un nombre aléatoire toutes les 30 secondes pour le compteur de connectés, et toutes les 3 minutes le même nombre avec la langue de la page, la version de Cat's Eye et web ou app | Tant que la page est ouverte ; un clic sur le compteur le coupe |
| Relais MQTT public | Vos dessins, chiffrés | Seulement dans un salon partagé |
| Relais MQTT public | Votre chaîne, chiffrée : systèmes, liaisons, signatures et noms donnés | Seulement avec Partager au salon actif dans un salon partagé |
| Serveur d’images de CCP (images.evetech.net) | Demandes d’images de vaisseaux et de logos d’alliance et de corporation | Quand Intel D-scan ou Intel du local affiche des résultats |
| GitHub (raw.githubusercontent.com), ou ce site en cas d’échec | Une requête pour la liste des bannières et avis et leurs images | À l’ouverture et toutes les 15 minutes |
| Ce site (GitHub Pages) | Une requête pour le fichier des notes de mise à jour | À la première ouverture des notes de mise à jour |
| Ce site (GitHub Pages) | Une requête pour le fichier de la carte de chaleur du marché | À l’ouverture de l’onglet Marché |
| ESI (Fenris) | Noms saisis dans Suivi, pour trouver leur ID | Seulement quand vous appuyez sur Suivre |
| Votre webhook Discord | Texte de l’alerte : titre, système et lien | Seulement après avoir collé votre propre URL de webhook, tant que la page ou l’app est ouverte |
| Web3Forms (api.web3forms.com), par mail à evecatseye@gmail.com | Votre message et son type, nom et ID du personnage, version de Cat's Eye, langue de la page, web ou app, navigateur | Seulement quand vous appuyez sur Envoyer sous Signaler un bug |
| Nulle part | Journaux de jeu ouverts dans Analyse de combat, D-scans collés, totaux quotidiens de Mes biens | Lus et gardés sur votre appareil seulement |
| Fenris (login.eveonline.com, esi.evetech.net) | Connexion, puis les données du personnage que vous avez autorisées : voir [Connexion](https://catseye-eve.github.io/CatsEye/guide-fr.html#login) | Seulement après connexion |

Les réglages, signets, itinéraires enregistrés, dessins et la chaîne restent sur votre appareil. La version web garde aussi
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
| ESI (Fenris) | Souveraineté, guerre de faction, dernière heure, ordres et historique du marché, portails, affiliation des personnages, noms et tickers des corporations et alliances |
| Fenris eveonline.com | Insurrections pirates (niveaux de corruption et de répression, seuils de victoire) |
| Données statiques de Fenris | Carte, noms, stations PNJ, agents |
| Serveur d’images de Fenris | Icônes des objets |
| EVE Ref | Archives quotidiennes des killmails |
| zKillboard | Gatecamps, ganks, combats de milice, heures des kills, où les groupes du local tuent le plus, historique de lanciers et de transports de fret hyperspatiaux des pilotes du local |
| EVE-Scout | Liaisons et signatures de Turnur et Thera, avec autorisation |
| Fuzzwork | Résumés des prix des hubs |
| Manuel d’entrée dans Pochven d’Electus Matari | Candidats de sortie C729 |
| Wiki d’EVE University | Particularités de Pochven |
| anoik.is | Statics des trous de ver |
| verite.space (StarFleetCommander) | Carte des coalitions sur laquelle les alliances principales sont recalées chaque jour |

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
