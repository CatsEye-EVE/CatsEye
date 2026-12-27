# Cat's Eye : carte et navigation pour EVE Online

**Une carte. Chaque itinéraire. Tout New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · Français

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · Analyses et classement des PL corrigés, mises à jour plus sûres](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- Corrigé (urgent) : la connexion EVE pouvait prendre fin après l’ajout d’un appareil à la synchro ou après la lecture des signalements des joueurs dans la fenêtre d’administration.
- Corrigé : le classement des PL comptait trop peu de ventes pour de nombreux objets. Les calculs Oméga de « Ce que valait chaque promo » utilisent le prix du PLEX du jour.
- Corrigé : l’analyse des corporations et alliances suit les alliés de chaque combat et compte tous les vaisseaux pris en cours de route par un pilote. La part de ganks en highsec de l’analyse de pilote ne compte que les kills en highsec. L’analyse des menaces du local regarde aussi les pertes contre des PNJ et reconnaît les coureurs des Abysses.
- Les marques de streameur et de youtubeur de l’analyse ouvrent maintenant la chaîne du pilote. Les compagnons habituels d’un gang sont moins souvent pris pour des alts, et un perso principal créé plus tard est trouvé plus souvent.
- Corrigé : l’analyse du journal de combat ne compte plus deux fois un journal renommé, et d’un journal qui a grandi elle n’ajoute que le nouveau. Un saut par un portail termine le combat. Les vaisseaux avec lesquels des pilotes sont revenus figurent dans le rapport de combat et le replay 3D.
- Corrigé : les calculateurs lisent correctement les montants d’ISK avec décimales, comme 1,000,000.00. La cargaison d’un contrat de livraison n’est plus répartie sur plusieurs trajets. Le bénéfice PI connaît les 18 systèmes où la PI est impossible, comme Jita.
- Corrigé : sur la carte, les Black Ops peuvent aussi commencer un saut en highsec. La page des sauts de capitaux ouvre la carte directement sur la carte de saut. La vérification d’itinéraire distingue les systèmes au même nom coréen ou japonais.
- Corrigé : si l’espace manque quand un appareil rejoint la synchro, ses réglages restent tels quels. La restauration d’une sauvegarde signale ce qui n’a pas pu être enregistré. Une signature de la chaîne supprimée dans un autre onglet ne revient plus.
- Les niveaux de rendement de l’estimation et du retraitement comprennent maintenant -50 % (moitié) et +100 % (double).
- Guide : environ 270 corrections en sept langues, des explications et noms de boutons erronés aux phrases maladroites.
- Application de bureau : un disque plein ou une nouvelle version qui ne s’ouvre pas ne vous font plus perdre l’application installée. L’application elle-même a changé : cette fois, le fichier complet est téléchargé.
<!-- release:end -->

Carte et planificateur d’itinéraires gratuits pour EVE Online, dans le navigateur ou en app de bureau. Un itinéraire montre tout de suite les gatecamps et les gangs en roaming sur son chemin. Les sauts de capitaux s’arrêtent là où l’on peut docker, Thera et Turnur proposent le chemin court quand il existe, et les cinq hubs commerciaux se comparent côte à côte avant un transport.

## Commencer

| Web | App de bureau |
|---|---|
| **[Ouvrir la carte](https://catseye-eve.github.io/CatsEye/)** | **[Télécharger la dernière version](../../releases/latest)** |
| Rien à installer. Les chiffres des killmails sont recalculés environ toutes les heures. | Windows 10/11, macOS 13+ et Linux x64. Lit 90 jours de killmails sur votre PC et s’ouvre hors ligne. |

À la première visite, la page de présentation vous permet d’ouvrir la carte. Après la première synchronisation, l’application réutilise les bilans journaliers de killmails et récupère les jours manquants.

La carte, les itinéraires, les prix publics et les calculateurs sont accessibles sans connexion. Les biens personnels, les transactions du portefeuille et les contrats nécessitent EVE SSO et les autorisations correspondantes.

![Cat's Eye en action](assets/demo-fr.webp)

## Ce qu’on peut faire

### Carte et itinéraires

- **[Préparer un itinéraire](https://catseye-eve.github.io/CatsEye/guide-fr.html#route)** : le plus court et le plus sûr côte à côte, jusqu’à 20 étapes dans le meilleur ordre, une liste de systèmes à éviter et des raccourcis par Thera et Turnur avec les signatures où warper. « Lowsec d’insurrection (bulles) » tient les itinéraires hors du lowsec où bulles et bombes fonctionnent. Une petite fenêtre garde à côté du jeu les sauts restants et le danger devant vous.
- **[Sauts de capitaux](https://catseye-eve.github.io/CatsEye/guide-fr.html#jump)** : saisissez départ et arrivée dans le panneau de saut ; la portée de chaque classe et niveau de compétence, et des trajets de sauts qui s’arrêtent là où l’on peut docker. Chaque saut indique l’attente avant de sauter et l’épuisement à l’arrivée.
- **[Trouver des agents](https://catseye-eve.github.io/CatsEye/guide-fr.html#agents)** : par niveau, faction et division, les plus proches d’abord.
- **[Dessin et salons partagés](https://catseye-eve.github.io/CatsEye/guide-fr.html#draw)** : dessinez sur la carte et partagez-le avec votre flotte dans un salon chiffré.

### Intel et combats

- **[Gatecamps et ganks](https://catseye-eve.github.io/CatsEye/guide-fr.html#camps)** : le flux en direct de zKillboard signale les portails campés en low et null et les ganks en highsec, sur la carte et sur votre itinéraire.
- **[Kills et combats en direct](https://catseye-eve.github.io/CatsEye/guide-fr.html#live)** : chaque kill de joueur de la dernière heure sur la carte, les combats avec les deux camps et les gangs en roaming avec leur trajet.
- **[Activité des secteurs](https://catseye-eve.github.io/CatsEye/guide-fr.html#act)** : un tableau compare les kills des 7 derniers jours en highsec, lowsec, nullsec, trous de ver et Pochven à la moyenne sur un an, ainsi que l’espace des quatre empires et le volume des quatre hubs, avec un graphique et les régions qui se distinguent. Les donateurs d’ISK voient aussi les groupes actifs et les systèmes disputés de chaque région.
- **[D-scan et intel du local](https://catseye-eve.github.io/CatsEye/guide-fr.html#intel)** : collez un d-scan ou une liste du local dans une seule zone, ils sont reconnus seuls. Avec la connexion EVE, l’analyse des menaces du local, juste en dessous, montre qui est dangereux et qui vole ensemble, trois listes par jour. [Analyse du journal de combat](https://catseye-eve.github.io/CatsEye/guide-fr.html#pvp) décortique un combat depuis vos logs ou killmails : dégâts, DPS, taux de réussite et adversaires.
- **[Analyse de pilote et corpo](https://catseye-eve.github.io/CatsEye/guide-fr.html#opi)** : connectez-vous avec EVE et saisissez un pilote : danger, heures d’activité, vaisseaux habituels, fits perdus, alts probables et prochain combat. Pour une corporation ou une alliance : quand, où et avec quoi elle se bat, avec ses doctrines principales ; les donateurs d’ISK voient plus de doctrines, les FC probables, l’évolution sur 30 jours et le bilan contre leur propre corporation. Par jour, trois pilotes et une corporation ou alliance, d’après les killmails publics.

### Marché et biens

- **[Marché et transport](https://catseye-eve.github.io/CatsEye/guide-fr.html#market)** : les cinq hubs côte à côte, carnet d’ordres, marge après frais et profit par saut. L’[estimation d’objets](https://catseye-eve.github.io/CatsEye/guide-fr.html#ap) donne la valeur d’une liste collée dans chaque hub.
- **[Mes biens](https://catseye-eve.github.io/CatsEye/guide-fr.html#assets)** : une fois connecté, valeur nette, biens, ordres et transactions au même endroit. Transactions, frais et valeur nette restent sur votre appareil jusqu’à 3 ans.

### Industrie et transport

- **[Bénéfice PI](https://catseye-eve.github.io/CatsEye/#utab-pi)** : ce que rapporte chaque produit par jour, jusqu’à ses matériaux. Ajoutez des systèmes et seul ce que leurs planètes permettent reste affiché.
- **[Retraitement](https://catseye-eve.github.io/CatsEye/#utab-re) et [minerai compressé](https://catseye-eve.github.io/CatsEye/#utab-ore)** : vendre ou retraiter, objet par objet, et le minerai compressé le moins cher pour vos minéraux. Les prix des matériaux sont dans le même onglet.
- **[Calculateur de PL](https://catseye-eve.github.io/CatsEye/#utab-lp)** : quelle offre du magasin de PL d’une corporation laisse le plus d’ISK par PL aux prix du jour, une fois déduits les ISK, les objets et les matériaux des plans. Avec votre connexion, il peut aussi lire vos PL.
- **[Calculateur de transport](https://catseye-eve.github.io/CatsEye/guide-fr.html#trip)** : trois itinéraires pour votre fit et votre cargaison, avec le danger, le nombre de voyages et le profit par saut. Le [calculateur de risque de gank](https://catseye-eve.github.io/CatsEye/#utab-gank) note votre vaisseau de « Incitation minime » à « Proie juteuse ».

### Trous de ver

- **[Chaîne de trous de ver](https://catseye-eve.github.io/CatsEye/guide-fr.html#chain)** : (alpha) enregistrée à partir de vos sauts, avec signatures, statics, masse et temps restant. Une sauvegarde de carte Nexum (JSON) peut aussi être importée dans la chaîne.
- **[Consulter les sites de trous de ver](https://catseye-eve.github.io/CatsEye/guide-fr.html#whref)** : effets de système, statiques, types de trous de ver, distance de saut selon la masse et chaque site dormeur de C1 à C6 avec ses vagues, déclencheurs et butin bleu.

### Outils et réglages

- **[Outils](https://catseye-eve.github.io/CatsEye/guide-fr.html#start)** : l’onglet Outils réunit l’intel, les itinéraires de saut et par portails, le guide, les questions fréquentes, la confidentialité et la licence.
- **[À votre façon](https://catseye-eve.github.io/CatsEye/guide-fr.html#save)** : des profils de carte prêts pour le transport, le PvP, les capitaux, les trous de ver, l’industrie et le commerce, une limite de 30 ou 15 FPS pour plusieurs clients, et pour chaque type d’alerte, l’appareil ou [Discord](https://catseye-eve.github.io/CatsEye/guide-fr.html#discord).

<p><img src="assets/guide/route-fr.webp" width="260" alt="Itinéraire de Jita à Amamake en évitant le lowsec d’insurrection"> <img src="assets/guide/kills-fr.webp" width="260" alt="Quand les kills ont lieu dans un système"> <img src="assets/guide/market-fr.webp" width="260" alt="Les cinq hubs commerciaux côte à côte"></p>

<p><img src="assets/guide/opi-fr.webp" width="260" alt="Analyse d’un pilote fictif"> <img src="assets/guide/jump-fr.webp" width="260" alt="Itinéraire de saut avec départ et arrivée dans le panneau de saut"> <img src="assets/guide/home-fr.webp" width="260" alt="Outils classés selon ce que vous voulez faire"></p>

<p><img src="assets/guide/whsites-fr.webp" width="400" alt="Sites dormeurs dans la référence des trous de ver"> <img src="assets/guide/gank-fr.webp" width="400" alt="Le calculateur de risque de gank note un transporteur comme proie juteuse"></p>

<p><img src="assets/guide/ap-fr.webp" width="400" alt="Estimation d’objets dans cinq hubs"> <img src="assets/guide/trip-fr.webp" width="400" alt="Calculateur de transport comparant trois routes"></p>

<p><img src="assets/guide/pi-fr.webp" width="400" alt="Ce que rapporte chaque produit PI par jour"> <img src="assets/guide/re-fr.webp" width="400" alt="Vendre ou retraiter, comparé objet par objet"></p>

Chaque partie est expliquée pas à pas, avec des exemples, dans le [guide](https://catseye-eve.github.io/CatsEye/guide-fr.html). Le bouton **?** en haut de la carte l’ouvre aussi.

Langues : français, anglais, coréen, russe, japonais, allemand et espagnol. La carte s’ouvre dans la langue du navigateur, et le menu du globe en haut la change.

## Installer l’app de bureau

### Windows 10/11

Prenez `CatsEye-<version>.exe` dans la [dernière version](../../releases/latest) et lancez-le, rien à installer. L’app n’est pas encore signée, donc SmartScreen avertira sans doute la première fois : Informations complémentaires, puis Exécuter quand même. Si votre antivirus se méfie de l’exe, prenez `CatsEye-<version>-win.zip`, décompressez-le et lancez `CatsEye.exe`.

### macOS 13+

Ouvrez `CatsEye-<version>-mac.dmg` et glissez CatsEye dans Applications. Fonctionne sur Apple Silicon et Intel. L’app n’est pas notarisée par Apple, donc le premier lancement est bloqué : Réglages Système → Confidentialité et sécurité → Ouvrir quand même.

### Linux x64

Ubuntu et Debian : `sudo apt install ./CatsEye-<version>-linux-amd64.deb`, puis `catseye`. Sous Ubuntu 24.04 et plus récent, prenez le .deb : il installe le profil AppArmor dont le bac à sable a besoin. Autres distributions : `CatsEye-<version>-linux-x86_64.AppImage`, `chmod +x`, puis lancez-le.

Le premier lancement télécharge environ 220 Mo de killmails et prend quelques minutes ; ensuite, seuls les nouveaux jours arrivent. Quand une nouvelle version sort, l’app la télécharge d’elle-même et affiche en haut à gauche le bouton Appliquer la mise à jour. Depuis 4.6.0, les versions qui ne changent que la carte, ses données ou ses écrans arrivent en quelques Mo, sans retélécharger le fichier de l’app. Seules les rares versions qui changent l’app elle-même se téléchargent en entier avec le bouton Mettre à jour. La 5.0.0 en fait partie.

<details>
<summary>Vérifier les fichiers et où sont gardées les données</summary>

- Chaque version liste le SHA256 de ses fichiers. Windows : `Get-FileHash CatsEye-<version>.exe` dans PowerShell ; macOS et Linux : `SHA256SUMS-mac.txt` et `SHA256SUMS-linux.txt`.
- Depuis la 2.7.0, GitHub Actions compile les fichiers de chaque version à partir du code de ce dépôt et y joint une provenance de build signée : `gh attestation verify CatsEye-<version>.exe --repo CatsEye-EVE/CatsEye`.
- L’exe peut d’abord passer par virustotal.com.
- Sur macOS, à la place des Réglages, `xattr -dr com.apple.quarantine /Applications/CatsEye.app` dans le Terminal marche aussi.
- Les données (environ 50 Mo) sont dans `%APPDATA%\CatsEye` (Windows), `~/Library/Application Support/CatsEye` (macOS) ou `~/.config/CatsEye` (Linux).

</details>

## La connexion est facultative

La carte, les itinéraires, les prix publics et les calculateurs sont accessibles sans connexion. Les biens personnels, les transactions du portefeuille et les contrats nécessitent EVE SSO et les autorisations correspondantes. Sans sélection, seule votre identité est vérifiée. Ajoutez des droits depuis le menu du personnage. Autorisez les rapports de combat et les ordres dans les outils correspondants.

Une nouvelle connexion sur le site dure jusqu’à la fermeture de l’onglet. L’application de bureau conserve les connexions, chiffrées par le système d’exploitation. Une connexion web antérieure à la 5.0.0 reste active jusqu’à « Tout déconnecter sur cet appareil ». Les jetons ordinaires ne sont transmis qu’à EVE et ESI. À l’entrée dans un salon verrouillé, un membre reçoit un jeton publicData distinct et chiffré pour vérifier votre identité. Les droits sur le courrier, les contacts ou la corporation ne sont jamais demandés. Plus de détails dans le [guide](https://catseye-eve.github.io/CatsEye/guide-fr.html#login).

## Confidentialité

Les données des personnages restent sur votre appareil. Par défaut, le compteur transmet un identifiant temporaire, la langue, la version et le type de client à un relais MQTT public et, une fois par jour, l’application signale sans identifiant au stockage de Cat's Eye qu’elle a été utilisée. Cliquez sur le compteur pour le désactiver.

<details>
<summary>Tout ce qui est envoyé, et où</summary>

| Va vers | Quoi | Quand |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, ce dépôt | Requêtes de données de jeu publiques | À l’ouverture et au rafraîchissement |
| ESI (Fenris) | Les noms de personnages collés dans D-scan et intel du local | Au collage d’une liste du local (vérification automatique désactivée : seulement en appuyant sur Vérifier le local) |
| zKillboard | Identifiants de 8 groupes et 20 pilotes au plus d’une liste de local collée | À la recherche d’une liste de local, pour montrer ce qu’ils font et pilotent le plus ; les autres pilotes seulement par le bouton ou par la vérification des lanciers et des transports de fret hyperspatiaux (jusqu’à 60) |
| ESI (Fenris), zKillboard | Le nom saisi dans Analyse de pilote et corpo · les identifiants du pilote et de ceux qui volent avec lui ou sont nommés dans une bio, ceux des pilotes d’une liste du local | En lançant Analyse de pilote et corpo ou l’Analyse des menaces du local (connexion requise). Si une liste du local et un d-scan sont collés, jusqu’à 15 pilotes pour les rapprocher des vaisseaux |
| Stockage des signalements de Cat's Eye (Cloudflare) | Le pilote et ce que vous signalez, l’identifiant de votre personnage, la date et ce que montraient les archives publiques · une connexion EVE qui confirme seulement votre nom | Seulement en appuyant sur Envoyer dans Signaler, sous l’analyse d’un pilote |
| Stockage des liens courts de Cat's Eye (Cloudflare) | Le résumé de la première page d’une analyse, ou les types, nombres et tranches de distance des vaisseaux et objets d’un d-scan et les noms d’une liste du local, et l’heure, pendant 365 jours · aucune connexion, rien sur l’auteur du lien | Seulement en appuyant sur Copier le lien court ou Partager par lien court, ou en ouvrant un tel lien |
| Stockage de synchro de Cat's Eye (Cloudflare) | Vos réglages, chiffrés sur votre appareil (le code qui les ouvre n’est pas envoyé), les identifiants des personnages liés, le nombre d’appareils, les dates · une connexion EVE unique pour la synchro (demande le droit d’étape, jamais utilisé) | Seulement si un membre active la synchro entre appareils. À désactiver ou à effacer dans le menu du personnage |
| Fenris eveonline.com | Requête de l’état des insurrections pirates | App de bureau seulement, à l’ouverture et au rafraîchissement. La version web utilise la copie prise à la génération du site |
| Relais MQTT public | Un nombre aléatoire toutes les 30 secondes pour le compteur de connectés, et toutes les 3 minutes le même nombre avec la langue de la page, la version de Cat's Eye et web ou app | Tant que la page est ouverte ; un clic sur le compteur le coupe |
| Stockage du nombre d’utilisateurs de Cat's Eye (Cloudflare) | Langue de la page, version, web ou app, si c’est la première fois cette semaine, ce mois-ci ou depuis toujours, le nombre de connectés affiché · aucun identifiant, seules les sommes par jour sont gardées | Une fois par jour, quand la page est restée à l’écran plus de 20 secondes ; désactivé avec le compteur |
| Relais MQTT public | Vos dessins, chiffrés | Seulement dans un salon partagé |
| Relais MQTT public | Votre chaîne, chiffrée : systèmes, liaisons, signatures et noms donnés · noms, identifiants, positions et vaisseaux des pilotes en ligne | Seulement avec Partager au salon actif dans un salon partagé |
| Serveur d’images de CCP (images.evetech.net) | Demandes d’images de vaisseaux, de portraits de pilotes et de logos d’alliance et de corporation | Quand D-scan et intel du local affiche des résultats |
| Données statiques de CCP (sde.evetech.net) | ID d’un type de vaisseau, d’un système ou d’un corps céleste | Quand la chaîne compte la masse d’un vaisseau passé, que Mes biens contient un trou de ver ou qu’un replay 3D s’ouvre |
| GitHub (raw.githubusercontent.com), ou ce site en cas d’échec | Une requête pour la liste des bannières et avis et leurs images | À l’ouverture et toutes les 15 minutes |
| Ce site (GitHub Pages) | Une requête pour le fichier des notes de mise à jour | À la première ouverture des notes de mise à jour |
| Ce site (GitHub Pages) | Une requête pour le fichier de la carte de chaleur du marché | À l’ouverture de l’onglet Marché |
| Ce site (GitHub Pages) | Une requête pour le fichier des sites dormeurs | À l’ouverture des Sites dormeurs dans la référence des trous de ver |
| ESI (Fenris) | Noms saisis dans Suivi, pour trouver leur ID | Seulement quand vous appuyez sur Suivre |
| Votre webhook Discord | Texte de l’alerte : titre, système et lien | Seulement après avoir collé votre propre URL de webhook, tant que la page ou l’app est ouverte |
| Web3Forms (api.web3forms.com), par mail à evecatseye@gmail.com | Votre message et son type, nom et ID du personnage, version de Cat's Eye, langue de la page, web ou app, navigateur | Seulement quand vous appuyez sur Envoyer sous Signaler un bug |
| Nulle part | Journaux de jeu ouverts dans Analyse du journal de combat, texte des D-scans collés, totaux quotidiens et dernière liste de Mes biens (la déconnexion efface la liste), registre des transactions et frais et fichiers de sauvegarde de Mes archives, fichiers Nexum ouverts dans l’itinéraire | Lus et gardés sur votre appareil seulement |
| Fenris (login.eveonline.com, esi.evetech.net) | Connexion, puis les données du personnage que vous avez autorisées : voir [Connexion](https://catseye-eve.github.io/CatsEye/guide-fr.html#login) | Seulement après connexion |

</details>

Les réglages, signets, itinéraires enregistrés, dessins et la chaîne restent sur votre appareil. La version web garde aussi
ses fichiers et les dernières données dans le navigateur, donc une nouvelle visite ne télécharge que ce qui a
changé et la page s’ouvre sans réseau.
Si un membre active la synchro entre appareils, réglages, signets et itinéraires enregistrés sont aussi gardés, chiffrés, dans le stockage de synchro.

## Pour les streamers et youtubeurs

Vous utilisez Cat's Eye en stream ou en vidéo ? Les logos, un panneau Twitch, des overlays OBS, un badge de miniature et un écran de fin sont libres d’usage. Inutile de demander.

[Télécharger le kit (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Fichiers et conditions d’utilisation](assets/brand/streamer-kit/README.md) · [Page « À propos »](https://catseye-eve.github.io/CatsEye/about.html?lang=fr)

## Bannières, bugs et idées

**Bannières.** Une bannière 1200×200 s’affiche sur toutes les pages de l’app et reste en bas de l’écran sur téléphone. Corporations et alliances, sites EVE, chaînes YouTube et streams sont les bienvenus. Envoyez l’image (PNG, JPG, WebP ou GIF) et son lien ou canal en jeu à evecatseye@gmail.com.

**Bugs et idées.** Par le signalement de bug sous l’annonce, en bas à gauche de la carte (connexion EVE nécessaire), ou par mail à evecatseye@gmail.com. Les changements de chaque version sont dans les [Releases](../../releases) et dans les notes de patch de l’app.

## Sources des données

| Source | Utilisée pour |
|---|---|
| ESI (Fenris) | Souveraineté, guerre de faction, dernière heure, ordres et historique du marché, portails, affiliation des personnages, noms et tickers des corporations et alliances |
| Fenris eveonline.com | Insurrections pirates (niveaux de corruption et de répression, seuils de victoire) |
| Données statiques de Fenris | Carte, noms, stations PNJ, agents |
| Serveur d’images de Fenris | Icônes des objets |
| EVE Ref | Archives quotidiennes des killmails |
| zKillboard | Gatecamps, ganks, combats de milice, heures des kills, où les groupes du local tuent le plus, ce que groupes et pilotes du local font et pilotent le plus, historique de lanciers et de transports de fret hyperspatiaux des pilotes du local, analyse de pilote et corpo et analyse des menaces du local |
| EVE-Scout | Liaisons et signatures de Turnur et Thera, avec autorisation |
| Fuzzwork | Résumés des prix des hubs |
| Manuel d’entrée dans Pochven d’Electus Matari | Candidats de sortie C729 |
| Wiki d’EVE University | Particularités de Pochven |
| anoik.is | Statics des trous de ver |
| Wormhole Site Guide (feuille Google de Rykki Atruin, Karr et Grubu Niminenson) | Sites dormeurs : vagues, déclencheurs, butin bleu, valeur du gaz et du minerai |
| verite.space (StarFleetCommander) | Carte des coalitions sur laquelle les alliances principales sont recalées chaque jour |
| EVE Store, Steam et actualités EVE | Prix et dates des promos PLEX et Oméga |
| Banque centrale européenne (frankfurter.dev), Banque de Russie | Taux de change de la page des promos |
| CEVE-History (MRD-E) | Liste des promos PLEX et Oméga, pour comparaison |

Merci à eux tous.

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
