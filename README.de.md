# Cat's Eye: Karte und Navigation für EVE Online

**Eine Karte. Jede Route. Ganz New Eden.**

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · Deutsch · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

<!-- release:start -->
**[5.0.0 · Kartenprofile und präzisere Risikohinweise](https://github.com/CatsEye-EVE/CatsEye/releases/tag/v5.0.0)**

- Neue Schätzung unter Werkzeuge. Eine eingefügte Gegenstandsliste ergibt Kauf-, Mittel- und Verkaufswert an fünf Hubs oder nach NPC-Aufträgen, die Ausbeute der Aufbereitung und das günstigste komprimierte Erz für die Mineralien. Teilen per Link. Schätzung, Gank-Risikorechner und Kampfanalyse öffnen sich auch in eigenen Fenstern.
- Neuer Transportbericht unter Werkzeuge. Er vergleicht kürzeste, sichere und Sprungantriebs-Route nach Sprüngen, aktuellen Gefahrenzeichen, üblichen Kills pro Stunde, Gank-Anreiz und Gewinn pro Sprung. Fehlen Preise oder Kill-Daten, nennt er den Grund und hält die Bewertung zurück. Eingaben und Fahrten bleiben auf dem Gerät.
- Neues kleines Routenfenster: verbleibende Sprünge, Gefahrenzeichen voraus und die Position deiner Charaktere neben dem Spiel. Verlässt du die Route, lässt sie sich vom aktuellen System neu berechnen. Das Charaktermenü zeigt Status, System, Schiff und Sprungerschöpfung aller Charaktere.
- Für jede Meldungsart lassen sich Gerät und Discord getrennt schalten. Sicherungen enthalten jetzt Lesezeichen, gemiedene Systeme und Meldungseinstellungen. Ein neuer Charakter blendet den bisherigen Vermögensverlauf nicht mehr aus.
- Kette: Mehrere Piloten können sie gleichzeitig bearbeiten, ohne fremde Änderungen zu verlieren. Dateien lassen sich zusammenführen oder ersetzen, Rückgängig behält spätere Änderungen. Verbindungen zeigen die Restmasse und welche deiner Schiffe passen. Routen warnen vor kritischen und auslaufenden Wurmlöchern.
- Sprungrouten zeigen die Wartezeit vor jedem Sprung und die Erschöpfung bei Ankunft. Für Superträger und Titanen zählen nur von dir markierte Keepstars als andockbar. Regionen mit mehr Verlusten als in früheren Stunden werden angezeigt. In der 3D-Wiedergabe springst du von Kill zu Kill und zoomst mit zwei Fingern.
- In den Einstellungen gibt es Kartenprofile für Transport, PvP, Großkampfschiffe, Wurmlöcher, Industrie und Handel. 30 oder 15 FPS begrenzen nur die Karte, Warnungen laufen weiter. Der PI-Rechner startet beim ersten Aufruf. Bei Ladefehlern kann man es erneut versuchen. Markt und Kampfloganalyse laden bei Bedarf. Auftragswarnungen bleiben auch bei geschlossenem Markttab aktiv.
- Die Route zeigt die letzte Killbeteiligung eines Dictors oder HIC. Eine Bubble ist damit nicht bestätigt. Bei fehlenden Preisen oder Fittingdaten entfällt die Gank-Einstufung. Bei Ausfall von EVE-Scout wird der letzte Stand angezeigt. Abgelaufene Verbindungen entfallen aus Routen. Gate-Warnungen berücksichtigen jeden Besuch eines Systems. Wurmlochpassagen zählen dabei nicht als Torsprünge. Ältere Abschüsse und Angreifer aus verschiedenen Abschüssen lösen keine falschen Camp-Warnungen mehr aus.
- Die Karte zeigt, welche ESI-Ebenen nicht aktualisiert wurden. Stockt der Killfeed beim Empfang, verbindet er sich nach einer Pause erneut. Beim Schließen des Tabs mit dem Killfeed übernimmt ein anderer aktiver Tab die letzten Gefechtsdaten und die Wartezeit bis zur nächsten Anfrage. Umgebungswarnungen funktionieren auch bei ausgeblendeten Abschüssen. Die Karte zeigt das Bezugssystem, die letzte Standortabfrage oder den Grund für eine Pause. Routen zeigen Verzögerungen im Killfeed an. Nach einer Unterbrechung werden Tracking-Meldungen zum selben Kill nicht erneut ausgelöst.
- Neue Piloten übernehmen keine Zusatzanfragen anderer Piloten. Alle lokal abmelden oder den Discord-Webhook löschen. Die automatische Abmeldung nach 30, 60 oder 90 Tagen Inaktivität ist in den Einstellungen verfügbar und standardmäßig aus.
- Nur mit Identitätsprüfung anmelden oder Standort und Onlinestatus, Schiff, Skills, Sprungermüdung und Wegpunkte wählen. Killmails und Aufträge separat freigeben. Fehlgeschlagene Auftragsabfragen werden nicht mehr in einer Schleife wiederholt. Aufträge und Preisverläufe werden nach Ablauf der vom Anbieter gesetzten Frist bei der nächsten Abfrage aktualisiert.
- Kette: Eine Wurmloch-Signatur wird 48 Stunden nach dem ersten Sehen als „Geschlossen“ markiert, die Signaturen einer Verbindung, wenn sie sich schließt; sie bleiben in der Liste. Signaturen älter als 24 Stunden erscheinen blasser und lassen sich auf einmal löschen. Bei deaktivierter automatischer Erfassung oder fehlgeschlagener Positionsabfrage entfernt die Kette die betroffenen Piloten aus der geteilten Standortliste.
- Datenschutz und Online-Zähler in den Einstellungen verwalten. Die Freigabe von Kette und Pilotenstandorten bei jedem Raumbeitritt bestätigen. Neue Webanmeldungen gelten für die Tab-Sitzung. Zum Wechsel alle bisherigen Konten abmelden. Beim Abschalten des Zählers endet die ID-Übertragung sofort.
- Für Desktop 5.0.0 die vollständige App herunterladen. Anmeldedaten und Discord-Webhooks werden vom Betriebssystem geschützt oder nur im Arbeitsspeicher gehalten.
- Weniger doppelte Warnungen in mehreren Tabs. Die Karte kennzeichnet gespeicherte Daten im Offlinebetrieb und aktualisiert sie bei erneuter Verbindung.
- Ungültige Karteneinstellungen werden einzeln zurückgesetzt. Bei Speicherfehlern erscheint ein Hinweis.
- Kopierte Routen enthalten Feedwarnungen und Sichtungszeiten von Dictors und HICs. Bei fehlenden Frachtpreisen entfällt die Risikowertung. Drei Anleitungen erleichtern den Einstieg.
- Nach dem Wegfall einiger ESI-Adressen wieder da: Schiffsmasse in der Kette, Wurmloch-Regionen in „Meine Assets“ und Orte in der 3D-Wiedergabe. Exportierte Ketten enthalten keine Pilotennamen. Läuft die 3D-Wiedergabe langsam, wechselt sie zu den klassischen Schiffsbildern.
<!-- release:end -->

Kostenlose Karte und Routenplaner für EVE Online, im Browser oder als Desktop-App. Eine Route zeigt gleich die Gatecamps und Roaming-Gangs auf ihr. Sprungwege für Capitals halten dort, wo man andocken kann, Thera und Turnur bieten den kürzeren Weg, wenn es einen gibt, und vor dem Transport stehen die fünf Handelshubs nebeneinander.

## Loslegen

| Web | Desktop-App |
|---|---|
| **[Karte öffnen](https://catseye-eve.github.io/CatsEye/)** | **[Neueste Version herunterladen](../../releases/latest)** |
| Keine Installation. Die Killmail-Zahlen werden alle 3 Stunden neu berechnet. | Windows 10/11, macOS 13+ und Linux x64. Liest 90 Tage Killmails auf dem eigenen PC und startet auch offline. |

Beim ersten Webbesuch öffnet sich die Infoseite. Von dort aus kannst du die Karte öffnen. Nach der ersten Synchronisierung verwendet die Desktop-App die Killmail-Tageswerte erneut und lädt fehlende Tage nach.

Karte, Routen, öffentliche Preise und Rechner funktionieren ohne Anmeldung. Persönliche Assets, Wallet-Transaktionen und Verträge erfordern EVE SSO und die jeweiligen Berechtigungen.

![Cat's Eye im Einsatz](assets/demo-de.webp)

## Was es kann

- **[Route planen](https://catseye-eve.github.io/CatsEye/guide-de.html#route)**: kürzeste und sicherere Route nebeneinander, bis zu 20 Zwischenstopps in der besten Reihenfolge, eine Meideliste und Abkürzungen über Thera und Turnur mit den Signaturen zum Warpen. „Aufstands-Lowsec (Bubbles)“ hält Routen aus Lowsec heraus, in dem Bubbles und Bomben funktionieren. Ein kleines Fenster zeigt neben dem Spiel die verbleibenden Sprünge und die Gefahr voraus.
- **[Gatecamps und Ganks](https://catseye-eve.github.io/CatsEye/guide-de.html#camps)**: der Live-Feed von zKillboard markiert gecampte Gates in Low- und Nullsec und Ganks im Highsec, auf der Karte und auf der eigenen Route.
- **[Live-Kills und Kämpfe](https://catseye-eve.github.io/CatsEye/guide-de.html#live)**: jeder Spieler-Kill der letzten Stunde auf der Karte, Kämpfe mit beiden Seiten und Roaming-Gangs entlang ihres Wegs.
- **[Sprungrouten für Capitals](https://catseye-eve.github.io/CatsEye/guide-de.html#jump)**: Reichweite für jede Klasse und Skillstufe, Sprungwege mit Halt dort, wo man andocken kann. Zu jedem Sprung stehen die Wartezeit davor und die Erschöpfung bei Ankunft.
- **[Markt und Transport](https://catseye-eve.github.io/CatsEye/guide-de.html#market)**: die fünf Hubs nebeneinander, Orderbuch, Marge nach Gebühren und Gewinn pro Sprung.
- **[Agenten finden](https://catseye-eve.github.io/CatsEye/guide-de.html#agents)**: nach Stufe, Fraktion und Abteilung, die nächsten zuerst.
- **[Wurmloch-Kette](https://catseye-eve.github.io/CatsEye/guide-de.html#chain)**: (Alpha) aus den eigenen Sprüngen aufgezeichnet, mit Signaturen, Statics, Masse und Restzeit. Auch ein Nexum-Karten-Backup (JSON) lässt sich in die Kette importieren.
- **[Wurmloch-Seiten nachschlagen](https://catseye-eve.github.io/CatsEye/guide-de.html#whref)**: Systemeffekte, Statics, Wurmlochtypen, Sprungabstand nach Masse und jede Sleeper-Seite von C1 bis C6 mit Wellen, Triggern und Blue Loot.
- **[Aufklärung](https://catseye-eve.github.io/CatsEye/guide-de.html#intel)**: D-Scan oder Local-Liste in ein Feld einfügen, beides wird selbst erkannt; Kämpfe aus Gamelogs oder Killmails auswerten und in 3D abspielen.
- **[Zeichnen und geteilte Räume](https://catseye-eve.github.io/CatsEye/guide-de.html#draw)**: auf der Karte zeichnen und es in einem verschlüsselten Raum mit der Flotte teilen.
- **[Meine Assets](https://catseye-eve.github.io/CatsEye/guide-de.html#assets)**: mit Login Gesamtwert, Assets, Orders und Transaktionen an einem Ort. Transaktionen, Gebühren und Vermögen bleiben bis zu 3 Jahre auf deinem Gerät.
- **[Werkzeuge](https://catseye-eve.github.io/CatsEye/guide-de.html#start)**: [Gegenstandsschätzung](https://catseye-eve.github.io/CatsEye/guide-de.html#ap), Gank-Risikorechner, [Transportbericht](https://catseye-eve.github.io/CatsEye/guide-de.html#trip), Wurmloch-Nachschlagewerk, PI-Gewinn und häufige Fragen in einem Tab. Die Gank-Prüfung stuft ein Fitting von „Minimaler Anreiz“ bis „Leckere Beute“ ein.
- **[Nach deinem Geschmack](https://catseye-eve.github.io/CatsEye/guide-de.html#save)**: fertige Kartenprofile für Transport, PvP, Capitals, Wurmlöcher, Industrie und Handel, ein Limit von 30 oder 15 FPS bei mehreren Clients und je Meldungsart die Wahl zwischen Gerät und [Discord](https://catseye-eve.github.io/CatsEye/guide-de.html#discord).

<p><img src="assets/guide/route-en.webp" width="260" alt="Route von Jita nach Amamake um Aufstands-Lowsec herum"> <img src="assets/guide/kills-en.webp" width="260" alt="Wann in einem System Kills passieren"> <img src="assets/guide/market-en.webp" width="260" alt="Die fünf Handelshubs nebeneinander"></p>

<p><img src="assets/guide/whsites-en.webp" width="400" alt="Sleeper-Seiten im Wurmloch-Nachschlagewerk"> <img src="assets/guide/gank-en.webp" width="400" alt="Der Gank-Risikorechner stuft einen Transporter als leckere Beute ein"></p>

<p><img src="assets/guide/ap-en.webp" width="400" alt="Gegenstandsschätzung in fünf Handelszentren"> <img src="assets/guide/trip-en.webp" width="400" alt="Transportbericht mit drei Routen im Vergleich"></p>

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

Charakterdaten bleiben auf dem Gerät. Der Onlinezähler sendet standardmäßig eine temporäre ID, Sprache, Version und Clienttyp an einen öffentlichen MQTT-Relay. Zum Abschalten auf den Zähler klicken.

<details>
<summary>Alles, was wohin geht</summary>

| Geht an | Was | Wann |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, dieses Repository | Abfragen öffentlicher Spieldaten | Beim Öffnen und beim Aktualisieren |
| ESI (Fenris) | In Local-Intel eingefügte Charakternamen | Beim Einfügen einer Local-Liste (bei ausgeschalteter Automatik nur beim Klick auf Lokal prüfen) |
| zKillboard | Charakter-IDs aus Local-Intel, bis zu 60 | Nur beim Klick auf die Lancer- und Sprung-Frachter-Prüfung |
| Fenris eveonline.com | Abfrage des Status der Piratenaufstände | Nur Desktop-App, beim Öffnen und Aktualisieren. Die Webversion nutzt die Kopie vom Seitenbau |
| Öffentliches MQTT-Relay | Eine zufällige Nummer alle 30 Sekunden für den Online-Zähler, alle 3 Minuten dieselbe Nummer mit Seitensprache, Cat's-Eye-Version und Web oder App | Solange die Seite offen ist; ein Klick auf den Zähler schaltet es ab |
| Öffentliches MQTT-Relay | Die eigenen Zeichnungen, verschlüsselt | Nur in einem geteilten Raum |
| Öffentliches MQTT-Relay | Die eigene Kette, verschlüsselt: Systeme, Verbindungen, Signaturen und vergebene Namen · Namen, IDs, Standorte und Schiffe aktiver Piloten | Nur wenn in einem geteilten Raum „Im Raum teilen“ an ist |
| Bildserver von CCP (images.evetech.net) | Abruf von Schiffsbildern und Logos von Allianzen und Corporations | Wenn D-Scan-Intel oder Local-Intel Ergebnisse zeigt |
| Statische Daten von CCP (sde.evetech.net) | ID eines Schiffstyps, eines Systems oder eines Himmelskörpers | Wenn die Kette die Masse eines gesprungenen Schiffs zählt, Meine Assets ein Wurmloch enthält oder eine 3D-Wiedergabe geöffnet wird |
| GitHub (raw.githubusercontent.com), bei Fehler diese Seite | Abfrage der Liste von Bannern und Hinweisen und ihrer Bilder | Beim Öffnen und alle 15 Minuten |
| Diese Seite (GitHub Pages) | Abfrage der Patchnotes-Datei | Beim ersten Öffnen der Patchnotes |
| Diese Seite (GitHub Pages) | Abfrage der Datei für die Markt-Heatmap | Beim Öffnen des Markt-Tabs |
| Diese Seite (GitHub Pages) | Abfrage der Datei mit den Sleeper-Seiten | Beim Öffnen der Sleeper-Seiten im Wurmloch-Nachschlagewerk |
| ESI (Fenris) | Namen aus der Verfolgung, um ihre ID zu finden | Nur beim Druck auf Verfolgen |
| Der eigene Discord-Webhook | Text der Meldung: Titel, System und Link | Nur nach dem Einfügen der eigenen Webhook-URL und solange Seite oder App offen sind |
| Web3Forms (api.web3forms.com), per Mail an evecatseye@gmail.com | Meldungstext und Art, Charaktername und ID, Cat's-Eye-Version, Seitensprache, Web oder App, Browser | Nur beim Klick auf Senden unter Fehler melden |
| Nirgendwohin | In der Kampfanalyse geöffnete Spielprotokolle, eingefügte D-Scans, die Tageswerte und die letzte Liste von Meine Assets (die Liste wird beim Abmelden gelöscht), das Transaktions- und Gebührenbuch und die Sicherungsdateien von Meine Aufzeichnungen, im Routenfenster geöffnete Nexum-Dateien | Nur auf dem eigenen Gerät gelesen und gespeichert |
| Fenris (login.eveonline.com, esi.evetech.net) | Login und die erlaubten Charakterdaten, siehe [Login](https://catseye-eve.github.io/CatsEye/guide-de.html#login) | Nur nach dem Login |

</details>

Einstellungen, Lesezeichen, gespeicherte Routen, Zeichnungen und die Kette bleiben auf dem eigenen Gerät. Die Webversion
hält auch ihre Programmdateien und die letzten Daten im Browser, sodass ein erneuter Besuch nur Geändertes lädt
und die Seite auch ohne Netz öffnet.

## Für Streamer und YouTuber

Nutzt du Cat's Eye im Stream oder im Video? Logos, ein Twitch-Panel, OBS-Overlays, ein Thumbnail-Abzeichen und eine Endkarte sind frei verwendbar. Fragen musst du nicht.

[Kit herunterladen (zip)](https://catseye-eve.github.io/CatsEye/assets/brand/cats-eye-streamer-kit.zip) · [Dateien und Nutzungsbedingungen](assets/brand/streamer-kit/README.md) · [Über-Seite](https://catseye-eve.github.io/CatsEye/about.html?lang=de)

## Banner, Fehler und Ideen

**Banner.** Unter der Karte und dem Markt erscheint ein Banner mit 1200×200. Corporations und Allianzen, EVE-Websites, YouTube-Kanäle und Streams sind willkommen. Bild (PNG, JPG, WebP oder GIF) und Link oder Ingame-Kanal an evecatseye@gmail.com.

**Fehler und Ideen.** Über die Fehlermeldung unter der Mitteilung links unten auf der Karte (EVE-Login nötig) oder per Mail an evecatseye@gmail.com. Was sich in jeder Version geändert hat, steht unter [Releases](../../releases) und in den Patch Notes der App.

## Datenquellen

| Quelle | Wofür |
|---|---|
| ESI (Fenris) | Souveränität, Fraktionskrieg, letzte Stunde, Marktaufträge und Historie, Sprungtore, Zugehörigkeit von Charakteren, Namen und Ticker von Corporations und Allianzen |
| Fenris eveonline.com | Piratenaufstände (Korruptions- und Bekämpfungsphasen, Siegschwellen) |
| Statische Daten von Fenris | Karte, Namen, NPC-Stationen, Agenten |
| Fenris-Bildserver | Gegenstandssymbole |
| EVE Ref | Tägliche Killmail-Archive |
| zKillboard | Gatecamps, Ganks, Milizkämpfe, Uhrzeiten der Kills, wo Gruppen aus dem Local am meisten töten, Lancer- und Sprung-Frachter-Geschichte der Piloten im Local |
| EVE-Scout | Turnur- und Thera-Verbindungen und Signaturen, mit Erlaubnis |
| Fuzzwork | Preisübersichten der Hubs |
| Pochven-Einstiegshandbuch von Electus Matari | Kandidaten für C729-Ausgänge |
| EVE-University-Wiki | Pochven-Eigenschaften |
| anoik.is | Statics der Wurmlöcher |
| Wormhole Site Guide (Google-Sheet von Rykki Atruin, Karr und Grubu Niminenson) | Sleeper-Seiten: Wellen, Trigger, Blue Loot, Gas- und Erzwerte |
| verite.space (StarFleetCommander) | Koalitionskarte, mit der die Kernallianzen täglich abgeglichen werden |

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
