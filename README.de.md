# Cat's Eye: Karte und Navigation für EVE Online

**Eine Karte. Jede Route. Ganz New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · Deutsch · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.20.2 · Analyse und LP-Rangliste berichtigt, sicherere App-Updates](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.20.2)**

- Behoben (dringend): Die EVE-Anmeldung konnte enden, nachdem ein Gerät dem Abgleich beigetreten war oder Spielermeldungen im Verwaltungsfenster geprüft wurden.
- Behoben: Die LP-Rangliste zählte bei vielen Gegenständen zu wenig Handel. Die Omega-Werte in „Was Angebote wert waren“ rechnen mit dem heutigen PLEX-Preis.
- Behoben: Die Analyse von Corporations und Allianzen richtet sich nach den Verbündeten des jeweiligen Kampfes und zählt jedes Schiff, in das ein Pilot umgestiegen ist. Der Anteil der Highsec-Ganks in der Pilotenanalyse zählt nur Kills im Highsec. Der Local-Bedrohungscheck wertet auch Verluste gegen NPCs aus und erkennt Abyss-Runner.
- Die Markierungen für Streamer und YouTuber in der Analyse öffnen jetzt den Kanal des Piloten. Ständige Begleiter einer Gang werden seltener für Twinks gehalten, und ein später erstellter Hauptcharakter wird öfter gefunden.
- Behoben: Die Kampflog-Analyse zählt ein umbenanntes Log nicht mehr doppelt, und ein länger gewordenes Log ergänzt nur das Neue. Ein Sprung durch ein Gate beendet den Kampf. Schiffe, mit denen Piloten zurückkamen, stehen im Kampfbericht und in der 3D-Kampfwiedergabe.
- Behoben: Die Rechner lesen ISK-Beträge mit Nachkommastellen wie 1,000,000.00 richtig. Die Fracht eines Kurierauftrags wird nicht mehr auf mehrere Fahrten verteilt. Der PI-Gewinn kennt die 18 Systeme ohne PI, etwa Jita.
- Behoben: Auf der Karte können auch Black Ops einen Sprung im Highsec beginnen. Die Seite für Capital-Sprünge öffnet die Karte direkt bei der Sprungkarte. Die Routenprüfung unterscheidet Systeme mit gleichem koreanischen oder japanischen Namen.
- Behoben: Reicht der Speicher beim Verbinden eines Geräts mit dem Abgleich nicht, bleiben seine Einstellungen, wie sie waren. Beim Wiederherstellen einer Sicherung siehst du, wenn etwas nicht gespeichert werden konnte. Eine in einem anderen Tab gelöschte Signatur der Kette kommt nicht zurück.
- Die Ertragsstufen in Schätzung und Aufbereitung haben jetzt auch -50 % (halb) und +100 % (doppelt).
- Anleitung: rund 270 Korrekturen in sieben Sprachen, von falschen Erklärungen und Namen von Schaltflächen bis zu holprigen Sätzen.
- Desktop-App: Eine volle Festplatte oder eine neue Version, die sich nicht öffnet, kostet dich nicht mehr die installierte App. Die App selbst hat sich geändert, daher lädt sie diesmal die ganze Datei.
<!-- release:end -->

Kostenlose Karte und Routenplaner für EVE Online, im Browser oder als Desktop-App. Eine Route zeigt gleich die Gatecamps und Roaming-Gangs auf ihr. Sprungwege für Capitals halten dort, wo man andocken kann, Thera und Turnur bieten den kürzeren Weg, wenn es einen gibt, und vor dem Transport stehen die fünf Handelshubs nebeneinander.

## Loslegen

| Web | Desktop-App |
|---|---|
| **[Karte öffnen](https://catseye-eve.github.io/CatsEye/)** | **[Neueste Version herunterladen](../../releases/latest)** |
| Keine Installation. Die Killmail-Zahlen werden etwa stündlich neu berechnet. | Windows 10/11, macOS 13+ und Linux x64. Liest 90 Tage Killmails auf dem eigenen PC und startet auch offline. |

Beim ersten Webbesuch öffnet sich die Infoseite. Von dort aus kannst du die Karte öffnen. Nach der ersten Synchronisierung verwendet die Desktop-App die Killmail-Tageswerte erneut und lädt fehlende Tage nach.

Karte, Routen, öffentliche Preise und Rechner funktionieren ohne Anmeldung. Persönliche Assets, Wallet-Transaktionen und Verträge erfordern EVE SSO und die jeweiligen Berechtigungen.

![Cat's Eye im Einsatz](assets/demo-de.webp)

## Was es kann

### Karte und Routen

- **[Route planen](https://catseye-eve.github.io/CatsEye/guide-de.html#route)**: kürzeste und sicherere Route nebeneinander, bis zu 20 Zwischenstopps in der besten Reihenfolge, eine Meideliste und Abkürzungen über Thera und Turnur mit den Signaturen zum Warpen. „Aufstands-Lowsec (Bubbles)“ hält Routen aus Lowsec heraus, in dem Bubbles und Bomben funktionieren. Ein kleines Fenster zeigt neben dem Spiel die verbleibenden Sprünge und die Gefahr voraus.
- **[Sprungrouten für Capitals](https://catseye-eve.github.io/CatsEye/guide-de.html#jump)**: Start und Ziel im Sprungfenster eingeben; Reichweite für jede Klasse und Skillstufe, Sprungwege mit Halt dort, wo man andocken kann. Zu jedem Sprung stehen die Wartezeit davor und die Erschöpfung bei Ankunft.
- **[Agenten finden](https://catseye-eve.github.io/CatsEye/guide-de.html#agents)**: nach Stufe, Fraktion und Abteilung, die nächsten zuerst.
- **[Zeichnen und geteilte Räume](https://catseye-eve.github.io/CatsEye/guide-de.html#draw)**: auf der Karte zeichnen und es in einem verschlüsselten Raum mit der Flotte teilen.

### Intel und Kämpfe

- **[Gatecamps und Ganks](https://catseye-eve.github.io/CatsEye/guide-de.html#camps)**: der Live-Feed von zKillboard markiert gecampte Gates in Low- und Nullsec und Ganks im Highsec, auf der Karte und auf der eigenen Route.
- **[Live-Kills und Kämpfe](https://catseye-eve.github.io/CatsEye/guide-de.html#live)**: jeder Spieler-Kill der letzten Stunde auf der Karte, Kämpfe mit beiden Seiten und Roaming-Gangs entlang ihres Wegs.
- **[Sektoraktivität](https://catseye-eve.github.io/CatsEye/guide-de.html#act)**: Eine Anzeigetafel vergleicht die Kills der letzten 7 Tage in Highsec, Lowsec, Nullsec, Wurmlöchern und Pochven mit dem Jahresdurchschnitt, dazu den Raum der vier Imperien und das Handelsvolumen der vier Hubs, samt Diagramm und auffälligen Regionen. ISK-Spender sehen auch, wer in jeder Region aktiv ist und wo gekämpft wird.
- **[D-Scan & Local-Intel](https://catseye-eve.github.io/CatsEye/guide-de.html#intel)**: D-Scan oder Local-Liste in ein Feld einfügen, beides wird selbst erkannt. Mit EVE-Anmeldung zeigt der Local-Bedrohungscheck darunter, wer gefährlich ist und wer zusammen fliegt, drei Listen am Tag. Die [Kampflog-Analyse](https://catseye-eve.github.io/CatsEye/guide-de.html#pvp) wertet Kämpfe aus Gamelogs oder Killmails aus: Schaden, DPS, Trefferquote und Gegner.
- **[Piloten- & Corp-Analyse](https://catseye-eve.github.io/CatsEye/guide-de.html#opi)**: mit EVE anmelden und einen Piloten eingeben: Gefahr, aktive Zeiten, übliche Schiffe, verlorene Fittings, wahrscheinliche Twinks und der nächste Kampf. Zu einer Corporation oder Allianz zeigt sie, wann, wo und womit sie kämpft, samt den Hauptdoktrinen; ISK-Spender sehen mehr Doktrinen, wahrscheinliche FCs, Änderungen der letzten 30 Tage und die Bilanz gegen die eigene Corporation. Am Tag drei Piloten und eine Corporation oder Allianz, aus öffentlichen Killmails.

### Markt und Assets

- **[Markt und Transport](https://catseye-eve.github.io/CatsEye/guide-de.html#market)**: die fünf Hubs nebeneinander, Orderbuch, Marge nach Gebühren und Gewinn pro Sprung. Die [Gegenstandsschätzung](https://catseye-eve.github.io/CatsEye/guide-de.html#ap) zeigt, was eine eingefügte Liste in jedem Hub wert ist.
- **[Meine Assets](https://catseye-eve.github.io/CatsEye/guide-de.html#assets)**: mit Login Gesamtwert, Assets, Orders und Transaktionen an einem Ort. Transaktionen, Gebühren und Vermögen bleiben bis zu 3 Jahre auf deinem Gerät.

### Industrie und Transport

- **[PI-Gewinn](https://catseye-eve.github.io/CatsEye/#utab-pi)**: was jedes Produkt am Tag bringt, bis hinunter zum Rohstoff. Mit Systemen bleibt nur übrig, was deren Planeten hergeben.
- **[Aufbereitung](https://catseye-eve.github.io/CatsEye/#utab-re) und [komprimiertes Erz](https://catseye-eve.github.io/CatsEye/#utab-ore)**: verkaufen oder aufbereiten, Posten für Posten, und das günstigste komprimierte Erz für deine Mineralien. Die Materialpreise stehen im selben Tab.
- **[LP-Rechner](https://catseye-eve.github.io/CatsEye/#utab-lp)**: welches Angebot im LP-Shop einer Corporation zu heutigen Preisen pro LP am meisten ISK bringt; ISK, Gegenstände und Blaupausenmaterial sind abgezogen. Mit deinem Login liest er deine LP auch selbst aus.
- **[Transportrechner](https://catseye-eve.github.io/CatsEye/guide-de.html#trip)**: drei Routen für Fitting und Ladung mit Gefahr, Zahl der Fahrten und Gewinn pro Sprung. Der [Gank-Risikorechner](https://catseye-eve.github.io/CatsEye/#utab-gank) stuft dein Schiff von „Minimaler Anreiz“ bis „Leckere Beute“ ein.

### Wurmlöcher

- **[Wurmloch-Kette](https://catseye-eve.github.io/CatsEye/guide-de.html#chain)**: (Alpha) aus den eigenen Sprüngen aufgezeichnet, mit Signaturen, Statics, Masse und Restzeit. Auch ein Nexum-Karten-Backup (JSON) lässt sich in die Kette importieren.
- **[Wurmloch-Seiten nachschlagen](https://catseye-eve.github.io/CatsEye/guide-de.html#whref)**: Systemeffekte, Statics, Wurmlochtypen, Sprungabstand nach Masse und jede Sleeper-Seite von C1 bis C6 mit Wellen, Triggern und Blue Loot.

### Werkzeuge und Einstellungen

- **[Werkzeuge](https://catseye-eve.github.io/CatsEye/guide-de.html#start)**: Im Tab Werkzeuge stehen Intel, Sprung- und Gate-Routen, die Anleitung, häufige Fragen, Datenschutz und Lizenz.
- **[Nach deinem Geschmack](https://catseye-eve.github.io/CatsEye/guide-de.html#save)**: fertige Kartenprofile für Transport, PvP, Capitals, Wurmlöcher, Industrie und Handel, ein Limit von 30 oder 15 FPS bei mehreren Clients und je Meldungsart die Wahl zwischen Gerät und [Discord](https://catseye-eve.github.io/CatsEye/guide-de.html#discord).

<p><img src="assets/guide/route-de.webp" width="260" alt="Route von Jita nach Amamake um Aufstands-Lowsec herum"> <img src="assets/guide/kills-de.webp" width="260" alt="Wann in einem System Kills passieren"> <img src="assets/guide/market-de.webp" width="260" alt="Die fünf Handelshubs nebeneinander"></p>

<p><img src="assets/guide/opi-de.webp" width="260" alt="Analyse eines erfundenen Piloten"> <img src="assets/guide/jump-de.webp" width="260" alt="Sprungroute mit Start und Ziel im Sprungfenster"> <img src="assets/guide/home-de.webp" width="260" alt="Werkzeuge nach Aufgabe geordnet"></p>

<p><img src="assets/guide/whsites-de.webp" width="400" alt="Sleeper-Seiten im Wurmloch-Nachschlagewerk"> <img src="assets/guide/gank-de.webp" width="400" alt="Der Gank-Risikorechner stuft einen Transporter als leckere Beute ein"></p>

<p><img src="assets/guide/ap-de.webp" width="400" alt="Gegenstandsschätzung in fünf Handelszentren"> <img src="assets/guide/trip-de.webp" width="400" alt="Transportrechner mit drei Routen im Vergleich"></p>

<p><img src="assets/guide/pi-de.webp" width="400" alt="Was jedes PI-Produkt am Tag bringt"> <img src="assets/guide/re-de.webp" width="400" alt="Verkaufen und Aufbereiten im Vergleich, Posten für Posten"></p>

Jeder Teil wird in der [Anleitung](https://catseye-eve.github.io/CatsEye/guide-de.html) Schritt für Schritt mit Beispielen erklärt. Der **?**-Knopf oben auf der Karte öffnet sie auch.

Sprachen: Deutsch, Englisch, Koreanisch, Russisch, Japanisch, Spanisch und Französisch. Die Karte öffnet sich in der Sprache des Browsers, das Globus-Menü oben wechselt sie.

## Desktop-App installieren

### Windows 10/11

`CatsEye-<Version>.exe` aus dem [neuesten Release](../../releases/latest) holen und starten, eine Installation braucht es nicht. Die App ist noch nicht codesigniert, daher warnt SmartScreen beim ersten Start wahrscheinlich: Weitere Informationen, dann Trotzdem ausführen. Mag der Virenscanner die exe nicht, `CatsEye-<Version>-win.zip` nehmen, entpacken und `CatsEye.exe` starten.

### macOS 13+

`CatsEye-<Version>-mac.dmg` öffnen und CatsEye in den Ordner Programme ziehen. Läuft auf Apple Silicon und Intel. Die App ist nicht von Apple notarisiert, daher wird der erste Start blockiert: Systemeinstellungen → Datenschutz & Sicherheit → Dennoch öffnen.

### Linux x64

Ubuntu und Debian: `sudo apt install ./CatsEye-<Version>-linux-amd64.deb`, dann `catseye` starten. Unter Ubuntu 24.04 und neuer das .deb nehmen: es installiert das AppArmor-Profil, das die Sandbox braucht. Andere Distributionen: `CatsEye-<Version>-linux-x86_64.AppImage`, `chmod +x`, dann starten.

Der erste Start lädt etwa 220 MB Killmails und dauert ein paar Minuten, danach kommen nur neue Tage dazu. Erscheint eine neue Version, lädt die App sie selbst herunter und zeigt oben links den Knopf „Update anwenden“. Ab 4.6.0 kommen Releases, die nur die Karte, ihre Daten oder die Ansichten ändern, mit wenigen MB, ohne dass die App-Datei neu heruntergeladen werden muss. Nur die seltenen Releases, die die App selbst ändern, kommen als vollständiger Download über den Knopf „Aktualisieren“. 5.0.0 gehört dazu.

<details>
<summary>Dateien prüfen und wo die Daten liegen</summary>

- Jedes Release nennt die SHA256 seiner Dateien. Windows: `Get-FileHash CatsEye-<Version>.exe` in PowerShell; macOS und Linux: `SHA256SUMS-mac.txt` und `SHA256SUMS-linux.txt`.
- Ab 2.7.0 baut GitHub Actions die Release-Dateien aus dem Quellcode dieses Repositorys und hängt eine signierte Build-Provenienz an: `gh attestation verify CatsEye-<Version>.exe --repo CatsEye-EVE/CatsEye`.
- Die exe kann vorher durch virustotal.com laufen.
- Auf dem Mac geht statt der Systemeinstellungen auch `xattr -dr com.apple.quarantine /Applications/CatsEye.app` im Terminal.
- Die Daten (etwa 50 MB) liegen in `%APPDATA%\CatsEye` (Windows), `~/Library/Application Support/CatsEye` (macOS) oder `~/.config/CatsEye` (Linux).

</details>

## Login ist optional

Karte, Routen, öffentliche Preise und Rechner funktionieren ohne Anmeldung. Persönliche Assets, Wallet-Transaktionen und Verträge erfordern EVE SSO und die jeweiligen Berechtigungen. Ohne Auswahl wird nur die Identität bestätigt. Weitere Rechte lassen sich im Charaktermenü hinzufügen. Killmails und Aufträge werden in den jeweiligen Funktionen freigegeben.

Eine neue Anmeldung auf der Website gilt, bis du den Tab schließt. Die Desktop-App behält Anmeldungen, vom Betriebssystem verschlüsselt. Eine Webanmeldung von vor 5.0.0 bleibt, bis du „Auf diesem Gerät alle abmelden“ wählst. Normale Token gehen nur an EVE und ESI. Beim Betreten eines gesperrten Raums erhält ein prüfendes Mitglied ein separates verschlüsseltes publicData-Token. Rechte für Mail, Kontakte oder Corporation werden nie verlangt. Mehr in der [Anleitung](https://catseye-eve.github.io/CatsEye/guide-de.html#login).

## Datenschutz

Charakterdaten bleiben auf dem Gerät. Der Onlinezähler sendet standardmäßig eine temporäre ID, Sprache, Version und Clienttyp an einen öffentlichen MQTT-Relay. Einmal am Tag meldet die App ohne ID an den Speicher von Cat's Eye, dass sie genutzt wurde. Zum Abschalten auf den Zähler klicken.

<details>
<summary>Alles, was wohin geht</summary>

| Geht an | Was | Wann |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, dieses Repository | Abfragen öffentlicher Spieldaten | Beim Öffnen und beim Aktualisieren |
| ESI (Fenris) | In D-Scan & Local-Intel eingefügte Charakternamen | Beim Einfügen einer Local-Liste (bei ausgeschalteter Automatik nur beim Klick auf Lokal prüfen) |
| zKillboard | IDs von bis zu 8 Gruppen und 20 Piloten einer eingefügten Local-Liste | Beim Abfragen einer Local-Liste, um zu zeigen, was sie meist tun und fliegen; weitere Piloten nur per Knopf oder bei der Lancer- und Sprung-Frachter-Prüfung (bis zu 60) |
| ESI (Fenris), zKillboard | Der in die Piloten- & Corp-Analyse eingegebene Name · IDs des Piloten, seiner Mitflieger und der in Bios genannten Charaktere, IDs der Piloten in einer Local-Liste | Beim Start der Piloten- & Corp-Analyse oder des Local-Bedrohungschecks (Anmeldung nötig). Sind Local-Liste und D-Scan eingefügt, bis zu 15 Piloten für die Zuordnung zu Schiffen |
| Meldungsspeicher von Cat's Eye (Cloudflare) | Der Pilot und was du über ihn meldest, deine Charakter-ID, das Datum und was die öffentlichen Aufzeichnungen ergaben · eine EVE-Anmeldung, die nur deinen Namen bestätigt | Nur wenn du unter der Analyse eines Piloten bei Melden auf Senden klickst |
| Speicher für kurze Links von Cat's Eye (Cloudflare) | Die Kurzfassung von der ersten Seite einer Analyse oder die Typen, Zahlen und Entfernungsbereiche der Schiffe und Objekte eines D-Scans und die Namen einer Lokal-Liste, dazu die Zeit, 365 Tage lang · kein Login, nichts darüber, wer sie erstellt hat | Nur wenn du Kurzen Link kopieren oder Als kurzen Link teilen klickst oder einen solchen Link öffnest |
| Abgleichspeicher von Cat's Eye (Cloudflare) | Deine Einstellungen, auf deinem Gerät verschlüsselt (der Code dazu wird nicht gesendet), die IDs der verbundenen Charaktere, Zahl der Geräte, Daten · ein einmaliger EVE-Login für den Abgleich (fragt nach dem Wegpunkt-Recht, nutzt es nie) | Nur wenn ein Mitglied den Geräteabgleich einschaltet. Ausschalten oder alles löschen im Charaktermenü |
| Fenris eveonline.com | Abfrage des Status der Piratenaufstände | Nur Desktop-App, beim Öffnen und Aktualisieren. Die Webversion nutzt die Kopie vom Seitenbau |
| Öffentliches MQTT-Relay | Eine zufällige Nummer alle 30 Sekunden für den Online-Zähler, alle 3 Minuten dieselbe Nummer mit Seitensprache, Cat's-Eye-Version und Web oder App | Solange die Seite offen ist; ein Klick auf den Zähler schaltet es ab |
| Speicher für Nutzerzahlen von Cat's Eye (Cloudflare) | Seitensprache, Version, Web oder App, ob es das erste Mal in dieser Woche, in diesem Monat oder überhaupt ist, die gezeigte Online-Zahl · keine ID, gespeichert werden nur Tagessummen | Einmal am Tag, wenn die Seite länger als 20 Sekunden auf dem Bildschirm war; mit dem Zähler abgeschaltet |
| Öffentliches MQTT-Relay | Die eigenen Zeichnungen, verschlüsselt | Nur in einem geteilten Raum |
| Öffentliches MQTT-Relay | Die eigene Kette, verschlüsselt: Systeme, Verbindungen, Signaturen und vergebene Namen · Namen, IDs, Standorte und Schiffe aktiver Piloten | Nur wenn in einem geteilten Raum „Im Raum teilen“ an ist |
| Bildserver von CCP (images.evetech.net) | Abruf von Schiffsbildern, Pilotenporträts und Logos von Allianzen und Corporations | Wenn D-Scan & Local-Intel Ergebnisse zeigt |
| Statische Daten von CCP (sde.evetech.net) | ID eines Schiffstyps, eines Systems oder eines Himmelskörpers | Wenn die Kette die Masse eines gesprungenen Schiffs zählt, Meine Assets ein Wurmloch enthält oder eine 3D-Wiedergabe geöffnet wird |
| GitHub (raw.githubusercontent.com), bei Fehler diese Seite | Abfrage der Liste von Bannern und Hinweisen und ihrer Bilder | Beim Öffnen und alle 15 Minuten |
| Diese Seite (GitHub Pages) | Abfrage der Patchnotes-Datei | Beim ersten Öffnen der Patchnotes |
| Diese Seite (GitHub Pages) | Abfrage der Datei für die Markt-Heatmap | Beim Öffnen des Markt-Tabs |
| Diese Seite (GitHub Pages) | Abfrage der Datei mit den Sleeper-Seiten | Beim Öffnen der Sleeper-Seiten im Wurmloch-Nachschlagewerk |
| ESI (Fenris) | Namen aus der Verfolgung, um ihre ID zu finden | Nur beim Druck auf Verfolgen |
| Der eigene Discord-Webhook | Text der Meldung: Titel, System und Link | Nur nach dem Einfügen der eigenen Webhook-URL und solange Seite oder App offen sind |
| Web3Forms (api.web3forms.com), per Mail an evecatseye@gmail.com | Meldungstext und Art, Charaktername und ID, Cat's-Eye-Version, Seitensprache, Web oder App, Browser | Nur beim Klick auf Senden unter Fehler melden |
| Nirgendwohin | In der Kampflog-Analyse geöffnete Spielprotokolle, der Text eingefügter D-Scans, die Tageswerte und die letzte Liste von Meine Assets (die Liste wird beim Abmelden gelöscht), das Transaktions- und Gebührenbuch und die Sicherungsdateien von Meine Aufzeichnungen, im Routenfenster geöffnete Nexum-Dateien | Nur auf dem eigenen Gerät gelesen und gespeichert |
| Fenris (login.eveonline.com, esi.evetech.net) | Login und die erlaubten Charakterdaten, siehe [Login](https://catseye-eve.github.io/CatsEye/guide-de.html#login) | Nur nach dem Login |

</details>

Einstellungen, Lesezeichen, gespeicherte Routen, Zeichnungen und die Kette bleiben auf dem eigenen Gerät. Die Webversion
hält auch ihre Programmdateien und die letzten Daten im Browser, sodass ein erneuter Besuch nur Geändertes lädt
und die Seite auch ohne Netz öffnet.
Schaltet ein Mitglied den Geräteabgleich ein, liegen Einstellungen, Lesezeichen und gespeicherte Routen verschlüsselt auch im Abgleichspeicher.

## Für Streamer und YouTuber

Nutzt du Cat's Eye im Stream oder im Video? Logos, ein Twitch-Panel, OBS-Overlays, ein Thumbnail-Abzeichen und eine Endkarte sind frei verwendbar. Fragen musst du nicht.

[Kit herunterladen (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Dateien und Nutzungsbedingungen](assets/brand/streamer-kit/README.md) · [Über-Seite](https://catseye-eve.github.io/CatsEye/about.html?lang=de)

## Banner, Fehler und Ideen

**Banner.** Ein Banner mit 1200×200 erscheint auf jeder Seite der App und bleibt auf dem Handy am unteren Bildschirmrand. Corporations und Allianzen, EVE-Websites, YouTube-Kanäle und Streams sind willkommen. Bild (PNG, JPG, WebP oder GIF) und Link oder Ingame-Kanal an evecatseye@gmail.com.

**Fehler und Ideen.** Über die Fehlermeldung unter der Mitteilung links unten auf der Karte (EVE-Login nötig) oder per Mail an evecatseye@gmail.com. Was sich in jeder Version geändert hat, steht unter [Releases](../../releases) und in den Patch Notes der App.

## Datenquellen

| Quelle | Wofür |
|---|---|
| ESI (Fenris) | Souveränität, Fraktionskrieg, letzte Stunde, Marktaufträge und Historie, Sprungtore, Zugehörigkeit von Charakteren, Namen und Ticker von Corporations und Allianzen |
| Fenris eveonline.com | Piratenaufstände (Korruptions- und Bekämpfungsphasen, Siegschwellen) |
| Statische Daten von Fenris | Karte, Namen, NPC-Stationen, Agenten |
| Fenris-Bildserver | Gegenstandssymbole |
| EVE Ref | Tägliche Killmail-Archive |
| zKillboard | Gatecamps, Ganks, Milizkämpfe, Uhrzeiten der Kills, wo Gruppen aus dem Local am meisten töten, was Gruppen und Piloten im Local meist tun und fliegen, Lancer- und Sprung-Frachter-Geschichte der Piloten im Local, Piloten- & Corp-Analyse und Local-Bedrohungscheck |
| EVE-Scout | Turnur- und Thera-Verbindungen und Signaturen, mit Erlaubnis |
| Fuzzwork | Preisübersichten der Hubs |
| Pochven-Einstiegshandbuch von Electus Matari | Kandidaten für C729-Ausgänge |
| EVE-University-Wiki | Pochven-Eigenschaften |
| anoik.is | Statics der Wurmlöcher |
| Wormhole Site Guide (Google-Sheet von Rykki Atruin, Karr und Grubu Niminenson) | Sleeper-Seiten: Wellen, Trigger, Blue Loot, Gas- und Erzwerte |
| verite.space (StarFleetCommander) | Koalitionskarte, mit der die Kernallianzen täglich abgeglichen werden |
| EVE Store, Steam und EVE-News | Preise und Daten der PLEX- und Omega-Angebote |
| Europäische Zentralbank (frankfurter.dev), Bank of Russia | Wechselkurse auf der Seite der Angebote |
| CEVE-History (MRD-E) | Liste der PLEX- und Omega-Angebote zum Abgleich |

Danke an alle.

## Lizenz

Alle Rechte vorbehalten. Cat's Eye darf heruntergeladen, ausgeführt und hier im Code gelesen werden. Ändern,
in andere Projekte kopieren oder anderswo veröffentlichen braucht die Erlaubnis von Enso Mighty. Siehe
[LICENSE](LICENSE).

## Credits

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

Erstellt von **Enso Mighty**. Wenn es ein paar Sprünge spart, sind ISK und Mails im Spiel mit Fehlern oder
Ideen willkommen. Kontakt: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. This is a fan-made tool, not
affiliated with or endorsed by CCP hf.
