# Cat's Eye

**See New Eden Differently.**

One map. Every route. Your entire New Eden.<br>
A free, comprehensive mapping and navigation platform for EVE Online. Built by a capsuleer, for capsuleers.

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md) · [Русский](README.ru.md) · Deutsch · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

Eine kostenlose Karte und Navigationshilfe für EVE Online. Karte, Routenplanung, das Risiko unterwegs, Sprungplanung
für Capitals, Wurmloch-Abkürzungen und Marktdaten hängen in einem Fenster zusammen. Eine Route zeigt die Gatecamps und
Roaming-Gangs auf ihr. Ein Sprungweg bevorzugt Systeme, in denen man andocken kann. Thera und Turnur bieten den kürzeren
Weg, wenn es einen gibt, und vor dem Transport stehen die fünf Handelshubs nebeneinander.

| Web | Desktop-App |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[Neuestes Release](../../releases/latest)** |
| Keine Installation. Die Killmail-Zahlen werden alle 3 Stunden neu berechnet. | Windows 10/11, macOS 12+ und Linux x64. Liest 90 Tage Killmails auf dem eigenen PC und startet auch offline. |

Der Login ist optional: Alle Funktionen gehen auch ohne ihn. Kein eigener Server, keine persönlichen Daten. Wer sich
anmeldet, behält das Token auf dem eigenen Gerät, und es geht nur an CCP. Details unter [Login](#login-optional) und
[Datenschutz](#datenschutz).

![Demo](assets/demo-de.gif)

## So sieht das aus

Drei Fahrten vom Mittwoch, 2. Dezember 2026, gegen 08:55 EVE-Zeit. Die Zahlen hat die Karte in dem Moment gezeigt.
Die Links öffnen dieselbe Ansicht mit aktuellen Daten.

### Von Jita nach Amamake

Auf der kürzesten Route waren es 12 Sprünge, zwei davon durch Thera: hinein über die Signatur SAI-210 in Faurent,
in Thera zu JAO-735 warpen und bei QOF-456 in Eystur herauskommen. Die sicherere Route über Highsec brauchte 27
Sprünge. [Diese Route öffnen](https://catseye-eve.github.io/CatsEye/#route=30000142-30002537).

In Amamake stand kein Camp. Die Systemkarte zeigte trotzdem etwa 12 Kills zu dieser Stunde an einem normalen Tag,
die meisten zwischen 19 und 22 Uhr EVE-Zeit, samstags am meisten. So ein Ort verdient Vorsicht, auch ohne rote
Markierung.

<p><img src="assets/guide/route-en.webp" width="300" alt="Route von Jita nach Amamake durch Thera"> <img src="assets/guide/kills-en.webp" width="300" alt="Wann in Amamake gekillt wird"></p>

### Ein Trägerschiff von Jita nach VFK-IV

Ein Trägerschiff kann nicht aus dem Highsec springen, also geht es zuerst über 6 Tore nach Aunenen. Von dort sind es wenigstens 2 Sprünge
und 13,3 LJ mit 1 Stopp ohne Station. Über Stationen braucht es 3 Sprünge und 13,5 LJ, dafür kann man an jedem Stopp
andocken. [Diesen Sprungplan öffnen](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=cap&j=5) für ein Trägerschiff mit JDC V.

Ein Sprung-Frachter springt direkt aus Jita: 3 Sprünge und 22,9 LJ über Aunenen und Iitanmadan.
[Plan für Sprung-Frachter öffnen](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=jf&j=5).

### Mobile Depots von Jita nach Amarr

In Jita zu 1.494.000 gekauft und in Amarr als Verkaufsauftrag eingestellt (141 pro Tag), brachten sie nach Gebühren
113,91 Mio. ISK. Ein Sprung-Frachter schafft das in 6 Sprüngen, 18,99 Mio. pro Sprung. Ein Deep Space Transport über
Highsec-Tore braucht 34 Sprünge, etwa 3,35 Mio. pro Sprung. Wie die Tabelle rechnet, steht in der
[Anleitung](https://catseye-eve.github.io/CatsEye/guide-de.html#haul).

<img src="assets/guide/haul-en.webp" width="640" alt="Gewinn pro Sprung für Mobile Depots von Jita zu den anderen Handelszentren">

## Auf einen Blick

| Bereich | Inhalt |
|---|---|
| [Karte](#karte) | Farben nach Sicherheit, Souveränität, Koalitionen, Fraktionskrieg, Piloten auf Killmails, der letzten Stunde oder CRAB-Beacons |
| [Routen](#routen) | Kürzeste und sicherere Route, Zwischenstopps in der besten Reihenfolge, Meiden nach System, Konstellation, Region oder Sicherheit, Abkürzungen über Turnur und Thera, Thera als Start oder Ziel |
| [Gatecamps](#gatecamps) | Der Live-Kill-Feed von zKillboard: Gatecamps in Low- und Nullsec, Ganks im Highsec, rot, wo es gerade passiert, Meldungen für Lesezeichen |
| [Live-Kills](#live-kills-und-kämpfe) | Jeder Spielerkill der letzten Stunde auf der Karte, laufende Kämpfe mit beiden Seiten, Roaming-Gangs entlang ihres Wegs und eine Warnung, wenn eine nahe der Route ist |
| [Verfolgung](#verfolgung-und-discord-benachrichtigungen) | Charaktere, Corporations und Allianzen, denen man folgt: wo sie auf Killmails auftauchen, Meldungen im Browser, in der App oder im eigenen Discord-Kanal |
| [Local-Intel](#local-intel) | Local einfügen: Piloten nach Allianz und Corporation, wo diese Gruppen am meisten töten, und wer Lancer fliegt oder Sprung-Frachter abschießt |
| [Kampfanalyse](#kampfanalyse) | Die eigenen Spielprotokolle, gelesen auf dem eigenen Gerät: Schaden in beide Richtungen, DPS, wer wen festhielt, Waffen, Trefferqualität, Reparaturen |
| [Capital-Sprünge](#capital-sprünge) | Lichtjahre, Reichweite je Klasse und Skill, eine Sprungroute über Stationen |
| [Systemkarte](#systemkarte) | Planeten, NPC-Stationen, Dienste, Missionsagenten, Uhrzeiten der Kills, Souveränitätsindizes, Links zu Dotlan, zKillboard und EveWho |
| [Agentensuche](#agentensuche) | Agenten nach Stufe, Fraktion und Abteilung, die nächsten zuerst, und wo man LP ausgibt |
| [Fraktionskrieg](#fraktionskrieg) | Besatzer, laufende Kämpfe, Änderung der Siegpunkte, Frontlage und Miliz-Corporations, Piratenaufstände |
| [Markt](#markt) | Marktüberblick mit den größten Bewegungen in 24 Std. nach Jita-Verkaufspreis, Umsatzspitzen des Tages, Volumenspitzen, Mineralienindex, ISK-Geldmenge und Heatmap des Jita-Markts, fünf Hubs nebeneinander, Orderbuch, Preisentwicklung, Margen nach Gebühren, Gewinn pro Sprung |
| [Gemeinsam zeichnen](#gemeinsam-zeichnen) | Zeichenwerkzeuge auf der Karte und verschlüsselte Räume für FCs |
| [Login](#login-optional) | Standort, Schiff, Skills, Sprungerschöpfung, Killmails und Marktaufträge aus dem Charakter, Routen an den Autopiloten im Spiel. Ohne Login geht alles genauso |
| [Anleitung](https://catseye-eve.github.io/CatsEye/guide-de.html) | Jeder Teil Schritt für Schritt mit echten Beispielen. Der Knopf **?** oben auf der Karte öffnet sie |

Sprachen: Englisch, Koreanisch, Russisch, Japanisch, Deutsch, Spanisch, Französisch. Die Seite öffnet in der
Browsersprache, wenn sie eine dieser sieben ist, sonst auf Englisch; das Globus-Menü wechselt sie.

**Einstellungen** (das Zahnrad oben) enthalten das Farbthema und die Auswahl, was angezeigt wird. **Farbthema**: Standard ist Graphit, Klassisch bringt den cyanfarbenen Look
früherer Versionen zurück, Hell ist ein helles Thema für den Tag. Die Akzentfarbe kann einer der vier Imperiumsfraktionen folgen. Der
Farbenblindheitsmodus zeigt gut und schlecht in Blau und Rot, Sicherheit in Blau (Highsec), Orange (Lowsec)
und Violett (Nullsec). Die Textgröße (Groß, Größer) vergrößert die Schrift in den Fenstern und die Namen
auf der Karte. **Mausrad-Zoom umkehren** dreht die Richtung des Mausrads um.

**Anzeigen** im selben Fenster blendet ungenutzte Kartenmodi, Ebenen und Karten einzeln aus. **Einfach** behält
Sicherheit, Souveränität, Route und Legende; **Alles zeigen** holt alles zurück. Was aus ist, lädt auch nichts mehr:
Ohne Thera, Turnur und das Wurmloch-Fenster wird EVE-Scout nicht gefragt. Ohne FW werden FW-Statistik,
Milizranglisten und Aufstandsstatus nicht abgefragt, und FW-Meldungen und die FW-Zeilen der Systemkarte entfallen.
Sind Koalitionen und Souveränität beide aus, bleibt die Koalitionsliste auf dem Server. Die Auswahl bleibt nur auf
diesem Gerät.

**Aufteilung.** Auf einem Bildschirm ab 861 Pixel Breite hat die Kartenansicht (Modi, Ebenen, Legende) links ein
eigenes Panel, und die Werkzeuge rechts zeigen ein Fenster nach dem anderen. Jedes Panel lässt sich schließen, damit
die Karte Platz bekommt; ein Knopf auf der Karte holt es zurück. Telefone behalten ein Panel unter der Karte.

## Karte

| Modus | Die Farbe zeigt |
|---|---|
| Sicherheit | Sicherheitsstatus |
| Souveränität | Die besitzende Allianz |
| Koalitionen | Gebiet der Koalition, ein Name pro zusammenhängendem Gebiet |
| 7-/90-Tage-Kills | Verschiedene Piloten auf Killmails |
| Letzte Stunde | Schiffsabschüsse, NPC-Abschüsse oder Sprünge (ESI), oder CRAB-Beacons: wo laut Killmails der letzten 7 Tage ein CONCORD Rogue Analysis Beacon zerstört wurde, heller Ring für die letzte Stunde im Live-Feed |
| FW | Besetzende Fraktion |
| Lesezeichen | Eigene Farben und Notizen |

Belebte Systeme bekommen größere, rötere Kreise. Eine kleine Skala auf der Karte nennt die echten Zahlen,
und die Legende listet die aktivsten Systeme. In den Modi Souveränität und Koalitionen blendet ein Klick auf
eine Zeile der Legende diese Farbe aus; ein Knopf holt alle zurück.

Ebenen: Gatecamps und Ganks, Thera- und Turnur-Verbindungen (EVE-Scout, live),
Souveränitätskämpfe (ADM, Verwundbarkeitsfenster), Chancen für Pochven-Ausgänge (C729).

| Bedienung | Wirkung |
|---|---|
| Rechtsklick auf ein System (am Handy lange drücken) | Start, Ziel, Zwischenstopp, das System, seine Konstellation oder Region meiden, Lesezeichenfarbe, Sprungreichweite, als andockbar markieren |
| Rechtsklick auf ein Feld in der Reihe einer Route | Dasselbe Menü für dieses System |
| Rechtsklick ins Leere | Route, Ansicht, Zeichnen, Ebenen und Daten |
| `+` `−` `Alles` `Jita` | Zoom, ganze Karte, Jita in der Mitte |
| `Route löschen` `Zeichnung löschen` | Erscheinen, wenn es eine Route oder Zeichnung zu entfernen gibt |
| Stift | Zeichenwerkzeuge |
| Knöpfe oben im rechten Panel | Wählen das Fenster. Auf breiten Bildschirmen zeigt das Panel eins nach dem anderen, × schließt es. Auf dem Telefon scrollt der Knopf zum Fenster, klappt ein schon sichtbares zu, und der letzte Knopf klappt alle zu |
| `‹` im linken Panel, `Werkzeuge` auf der Karte | Kartenleiste schließen, Werkzeuge zurückholen (breite Bildschirme) |
| Fensterköpfe | Bleiben beim Scrollen oben im Panel, sodass sich eine lange Route von überall zuklappen lässt |
| Linker Rand des Panels | Ziehen ändert die Breite, Doppelklick setzt sie zurück. Breite und Ultrawide-Bildschirme starten breiter |
| `/` | Setzt den Cursor ins Suchfeld (im Markt-Tab in die Gegenstandssuche) |
| `?` | Liste der Tasten und Mausaktionen |

## Routen

- Start und Ziel im Routenfenster eintippen oder per Rechtsklick auf der Karte setzen.
- Kürzeste und sicherere Route nebeneinander. Die sicherere Route rechnet jedes Lowsec-, Nullsec- oder
  Wurmloch-System, das sie betritt, als 10.000 Sprünge und geht nur dorthin, wenn nichts anderes verbindet.
- Jede Route erscheint als Reihe von Quadraten, ein System pro Quadrat vom Start bis zum Ziel in seiner
  Sicherheitsfarbe. Ein Balken markiert einen Wurmlochschritt, ein roter Rahmen ein gecamptes System, und ein
  Quadrat öffnet das System.
- **Zwischenstopps**: bis zu 20 Systeme zwischen Start und Ziel, im Feld Über eingetippt oder per Rechtsklick → Als Zwischenstopp.
  Die Route besucht sie in der Reihenfolge der Liste; ↑ schiebt einen nach oben, × entfernt ihn. **Beste Reihenfolge** sortiert
  sie auf die wenigsten Sprünge (exakt bis 12 Stopps, darüber eine enge Näherung). Die Karte nummeriert sie, ihre Felder
  in der Route sind umrandet.
- Meideliste, gespeichert auf dem eigenen Gerät: einzelne Systeme, ganze Konstellationen oder Regionen (Rechtsklick →
  In Routen meiden: mit dem Namen der Konstellation oder Region) und ganzes Lowsec oder Nullsec mit je einem Schalter.
  Alle entfernen leert sie.
- Turnur- und Thera-Verbindungen, die zur Schiffsgröße passen, dienen als Abkürzungen. Jeder
  Wurmlochschritt zeigt die Signatur zum Anwarpen: den Eingang, den Ausgang in Thera und die Ankunftsseite.
  „Als Text kopieren“ behält sie.
- **Nach Thera** setzt Thera als Ziel. Die Route endet am nächsten Eingang, der zum Schiff passt, und zeigt
  das Eingangssystem, die Signatur, den Lochtyp, die Restzeit und die Signatur auf der Thera-Seite.
- **Von Thera** startet die Route stattdessen in Thera. Sie verlässt Thera über den Ausgang, der dem Ziel
  am nächsten kommt, und zeigt die Signatur in Thera und die, an der man ankommt. „Tauschen“ macht aus dem
  einen das andere.
- Eine Route speichern und später mit Live-Daten erneut prüfen, oder als Text kopieren. **Link kopieren**
  liefert eine Adresse, die bei jedem dieselbe Route öffnet; die Systemkarte hat eine für das System.
- Der Link enthält Zwischenstopps, Sprungschiff, JDC, Wurmlochgröße und gemiedene Systeme. Systeme, die ein Link meidet, gelten nur
  für diese Route, bis sie in die eigene Liste übernommen werden. Als Text kopieren endet mit demselben Link.

Unter jeder Route listet *Systeme auf der Route* jedes System mit den Schiffs- und Kapselabschüssen der letzten Stunde laut ESI und einem Link zur zKillboard-Seite.

## Gatecamps

| Punkt | Regel |
|---|---|
| Geprüft | Alle Lowsec- und Nullsec-Systeme, über den Live-Feed von zKillboard (R2Z2): neue Kills kommen in Sekunden, beim Öffnen wird die letzte Stunde von neu nach alt gelesen. Pausiert, solange die Seite im Hintergrund ist, außer bei aktiven Lesezeichen-Meldungen |
| Gezählt | zKillboard-Kills der letzten Stunde bis 300 km von einem Sprungtor |
| Rot | 2+ Kills an einem Tor in 30 Minuten oder ein Kill durch 4+ Piloten in den letzten 15. Auf der ganzen Karte sichtbar |
| Orange | Irgendein Tor-Kill in der letzten Stunde. Sichtbar beim Hineinzoomen, auf der Route und beim gewählten System |
| Auf der Route | Ein Ring, ein CAMP-Etikett und ob das Camp an einem Tor liegt, das man benutzt |
| Übliche Gefahr | Kills, die an diesem Wochentag rund um die aktuelle Stunde üblich sind: die Kills des letzten Monats, verteilt nach der Wochentags- und Stundenaktivität von zKillboard. Wird auch ohne Camp angezeigt |

Im Highsec zeigt derselbe Feed stattdessen Ganks:

| Punkt | Regel |
|---|---|
| Gezählt | Kills mit dem zKillboard-Label „ganked“ und Kills, deren Angreifer CONCORD im selben System innerhalb von 5 Minuten zerstört hat (das Label kann später kommen als der Feed) |
| Rot | Ein Gank in den letzten 15 Minuten oder 2+ in 30. Auf der ganzen Karte |
| Orange | Irgendein Gank in der letzten Stunde. Beim Hineinzoomen, auf der Route und beim gewählten System |
| Zeichen | Ein Fadenkreuz statt des Camp-Dreiecks; auf der Route ein Ring und ein GANK-Schild |
| Systemkarte | Jeder Gank mit Schiff, verlorenen ISK, Angreifern und Zeit, verlinkt zur Killmail |

**Lesezeichen-Meldungen** werden im Fenster Lesezeichen eingeschaltet. Dann meldet Cat's Eye einmal, wenn ein Low- oder
Nullsec-System aus den Lesezeichen wegen eines Gatecamps rot wird, oder ein Highsec-System wegen eines Ganks. Das läuft,
solange die Seite oder die App offen ist, und der Feed wird auch in einem Hintergrund-Tab weiter gelesen. Ohne Erlaubnis
für Browser-Benachrichtigungen erscheint die Meldung nur auf der Seite. Ein Klick öffnet das System. Die Desktop-App lässt
zusätzlich ihr Symbol in Taskleiste oder Dock blinken.

## Live-Kills und Kämpfe

Die Ebene Live-Kills liest den Live-Feed von zKillboard für ganz New Eden. Die Kills der letzten Stunde sind Punkte auf der
Karte, größer bei mehr verlorenen ISK, und ein neuer Kill schickt einen Ring aus seinem System.

Die Ebene öffnet auch das Fenster Live-Kills; *Zeichen auf der Karte* oben darin erklärt die Markierungen. Die Marke eines Kampfes ist eine kleine Tabelle über dem Ring: oben der Systemname, darunter eine Zeile je Seite, etwa „Team A · 34 Piloten · 9 verloren · 1,4B“ über „Team B · 21 Piloten · 6 verloren · 3,2B“. Ein Klick auf die Tabelle öffnet die Details. Die Zeilen nennen die Piloten jeder Seite, die Schiffe, die diese Seite verloren hat, und ihren Wert. Eine Gang, die in einen Kampf geriet und danach keinen Kill mehr hat, erscheint nur als Kampf. Im aufgeklappten Kampf nennt eine Zeile die Seite, die mehr zerstört hat, etwa „Team B: 9 zerstört, 6 verloren“. Im Fenster Live-Kills steht jeder Kampf in einer Zeile, ein Klick klappt ihn auf. Aufgeklappt und in der Karte neben einem System sieht man für jede Seite Piloten, verlorene Schiffe und verlorene ISK nebeneinander. Die Marke einer Gang nennt ihre Piloten („Gang (5)“ oder „Solo“). Ein Klick auf ein System mit Kills in der letzten Stunde öffnet daneben eine Infokarte mit dem Kampf dort, den letzten fünf Kills und den Gangs, die durchkamen; auf dem Handy sitzt sie am unteren Kartenrand. Ein System mit einem Kampf oder einer Roaming-Gang öffnet das Fenster Live-Kills direkt bei diesem Kampf oder dieser Gang, aufgeklappt. Corporations und Allianzen stehen mit Ticker vorn: `[TICK] Name`. Neben dem Systemnamen steht der Ticker des Sov-Inhabers, im Lowsec der Sicherheitsstatus. Ein Kampf, in dem CONCORD mindestens die Hälfte der Schiffe zerstört hat, heißt Gank statt Kampf, und ein Kampf mit über 100B Verlust funkelt im goldenen Rahmen.

| Teil | Regel |
|---|---|
| Kampf | Sechs oder mehr verlorene Schiffe in einem System ohne Pause über 10 Minuten und Verluste auf beiden Seiten; einseitige Verluste brauchen 15 Schiffe. Die Seiten ergeben sich daraus, wer auf wen geschossen hat. Ein laufender Kampf bekommt einen roten Ring und für jede Seite ihre Piloten und verlorenen Schiffe. Ein Kampf über eine Stunde zählt weiter ab dem ersten Kill (bis 6 Stunden) |
| Kampfdetails | Allianzen und Corporations beider Seiten, Piloten, verlorene Schiffe und ISK, zKill-Kampfbericht |
| Roaming-Gang | Killmails innerhalb von 45 Minuten mit zwei gemeinsamen Piloten (einem, wenn beide höchstens zwei Angreifer hatten) bilden eine Gang. Eine Gang mit Kills in zwei oder mehr Systemen wird als Weg mit Pfeil gezeichnet; bis zu 10, die sich in den letzten 30 Minuten bewegt haben |
| Routenwarnung | Eine Gang auf der Route oder bis 3 Sprünge daneben fügt dem Routenfenster eine rote Zeile hinzu |
| Große Kills | Über 1 Mrd. ISK in einem eigenen Tab; über 20 Mrd. ISK zusätzlich 5 Minuten in der Benachrichtigungsliste |
| Großkampf-Meldung | Wahlweise: Kämpfe über eine gewählte Schiffszahl (10 bis 200) oder ISK-Summe (5 bis 300 Mrd.), Standard 30 Schiffe oder 20 Mrd. ISK |

## Verfolgung und Discord-Benachrichtigungen

Den vollen Namen eines Charakters, einer Corporation oder Allianz ins Fenster Verfolgung eingeben oder neben einem Namen in
den Kampf- und Gang-Listen auf Verfolgen drücken. Bis zu 50. Kills und Verluste der letzten 24 Stunden sammeln sich in der
Liste, und die Karte verbindet die durchflogenen Systeme mit einer Linie in der Farbe des Ziels; das Farbquadrat vor dem Namen ändert sie. Bekannt sind nur Killmails: ob jemand
online ist oder wo er gerade ist, lässt sich nicht sagen.

Meldungen zu Lesezeichen, Verfolgung und großen Kämpfen können auch in einen Discord-Kanal gehen:

1. In Discord die Kanaleinstellungen öffnen (Kanal bearbeiten), dann Integrationen → Webhooks → Neuer Webhook, und
   Webhook-URL kopieren drücken. Dafür braucht man auf dem Server die Berechtigung „Webhooks verwalten“.
2. In Cat's Eye unter dem Fenster Verfolgung die Discord-Benachrichtigungen aufklappen, die URL einfügen und Testen drücken.

Das eigene Gerät schickt die Meldungen selbst, solange Seite oder App offen sind, und die URL bleibt auf dem Gerät. Wer die
URL kennt, kann in den Kanal schreiben; sie gehört also nicht an öffentliche Stellen.

## Local-Intel

Im Spiel die ganze Mitgliederliste des Local markieren und kopieren (Strg+A, Strg+C), im Fenster Local-Intel im rechten
Panel einfügen und Prüfen drücken. Chat-Logs gehen auch: daraus werden die Namen der Sprecher genommen.

| Punkt | Inhalt |
|---|---|
| Gruppen | Nach Allianz, ohne Allianz nach Corporation, die größten zuerst. NPC-Corporations in einer Zeile |
| Die meisten Kills in | Für die drei größten Gruppen die fünf Systeme mit den meisten letzten Kills laut zKillboard-Statistik. Ein Klick öffnet das System auf der Karte |
| Gatecamps & Ganks | Wie viele dieser Piloten auf Gatecamp- oder Gank-Killmails der letzten Stunde stehen, solange Gatecamps & Ganks an ist |
| Lancer und Sprung-Frachter-Kills | Wahlweise, ein Knopf unter den Gruppen: die zKillboard-Statistik aller Zeiten für bis zu 60 Piloten, einer alle 1,5 Sekunden. Zeigt, wer einen Lancer-Dreadnought fliegt oder verloren hat und wie viele Sprung-Frachter jeder zerstört hat, Lancer-Piloten zuerst |

Namen gehen an CCPs ESI, um die Zugehörigkeit abzufragen; die Lancer- und Sprung-Frachter-Prüfung schickt Charakter-IDs an zKillboard.
Nichts wird gespeichert. Bis zu 2.000 Namen auf einmal.

## Kampfanalyse

Der Client schreibt jede Kampfmeldung in ein Spielprotokoll in Dokumente\EVE\logs\Gamelogs, eine Datei pro Sitzung
mit dem Namen Datum_Uhrzeit_CharakterID.txt. Diese Dateien im Fenster Kampfanalyse öffnen oder darauf ziehen. Mehrere
Dateien auf einmal gehen, auch von verschiedenen Charakteren.

| Punkt | Inhalt |
|---|---|
| Kämpfe | Kampfzeilen ohne Pause von zwei Minuten oder mehr, die neuesten zuerst, im System des letzten Sprungs oder Abdockens davor. Standardmäßig nur Kämpfe gegen Spieler |
| Zahlen | Ausgeteilter und erlittener Schaden, durchschnittliche und höchste DPS (5-Sekunden-Schritte), größter Treffer, Trefferquote |
| Zeitleiste | Ausgeteilter Schaden über der Linie, erlittener darunter, 5 Sekunden pro Balken |
| Gegner | Pilot, Ticker und Schiff, Schaden in beide Richtungen, wer wen gescrammt, gepunktet, gejammt oder geneutet hat |
| Waffen | Die eigenen Waffen mit Schaden, Trefferquote und Trefferqualität von Vernichtender Treffer bis Leichter Streifschuss und Fehlschüssen, dazu die Waffen, die einen getroffen haben |
| Unterstützung | Erhaltene und gegebene Fernreparatur je Schicht, durch Neuts und Nos verlorene Energie |
| Links | Das System auf der Karte und die zugehörigen Kills bei zKillboard für dieses System und diese Stunde |

Die Dateien werden im Browser oder in der App auf dem eigenen Gerät gelesen. Nichts wird hochgeladen oder gespeichert;
nach dem Schließen der Seite sind sie weg. Protokolle der englischen, koreanischen, russischen, japanischen, deutschen,
spanischen und französischen Clients funktionieren.

## Capital-Sprünge

Lichtjahre zwischen zwei beliebigen Systemen und die Reichweite jeder Klasse auf der eigenen Stufe von Jump
Drive Calibration.

| Klasse | Basis | JDC V |
|---|---|---|
| Dreadnought, Trägerschiff, Truppenunterstützer | 3,5 LJ | 7,0 LJ |
| Kommandoträgerschiff | 3,75 LJ | 7,5 LJ |
| Lancer-Dreadnought | 4,0 LJ | 8,0 LJ |
| Supercarrier, Titan | 3,0 LJ | 6,0 LJ |
| Black Ops | 4,0 LJ | 8,0 LJ |
| Sprung-Frachter, Rorqual | 5,0 LJ | 10,0 LJ |

Es gibt zwei Sprungrouten. „Wenigste Sprünge“ nimmt die wenigsten Sprünge, dann die wenigsten Stopps ohne
Andockmöglichkeit, dann die wenigsten Lichtjahre. „Über Stationen“ dockt an jedem Stopp an, auch wenn das
Sprünge kostet; wo Stationen allein nicht reichen, bleiben die Stopps ohne Station so wenige wie möglich.
Stoppliste und Karte folgen der gewählten Route. Jeder Stopp zeigt seine NPC-Stationen. Zwischenstopps aus dem Routenfenster
gelten auch hier: jeder Abschnitt führt zum nächsten Stopp, und ein Stopp im Highsec oder in Pochven, wo kein Sprung landen kann,
wird im Fenster genannt.

| Option | Wirkung |
|---|---|
| Wenigste Sprünge / Über Stationen | Welche Route Stoppliste und Karte zeigen; die andere bleibt als blasse Linie auf der Karte. Bis zur eigenen Wahl: Über Stationen für Sprung-Frachter, Wenigste Sprünge für andere Schiffe |
| Lancer-Stopps auslassen | Meidet Stopps, an denen in den letzten 30 Tagen ein Lancer-Dreadnought auf einer Killmail war (Etikett „Lancer N“) |
| Andere Systeme | Ersetzt einen Stopp durch ein anderes System in Reichweite beider Nachbarn; die Wahl bleibt fixiert |
| Andockbar | NPC-Stationen zählen von selbst. Der Zugang zu Zitadellen ist nicht öffentlich: ein System als andockbar markieren oder die Souveränität einer Koalition zählen |
| Startsystem | Start in Pochven oder Zarzakh, oder im Highsec mit jedem Schiff außer einem Sprung-Frachter: die Route geht zuerst per Tor zu einem System, in dem der Antrieb startet, unter den Systemen höchstens 5 Tore hinter dem nächsten das mit den wenigsten Sprüngen; Andere Startsysteme stellt Tore und Sprünge gegenüber. Gatecamps und belebte Low/Null-Systeme auf dem Torweg bekommen eine Warnung, die Wahl bleibt |
| Per Tor hin, dann ein Sprung | Die Systeme einen Sprung vom ersten Stopp oder vom Ziel entfernt, die mit den wenigsten Toren zuerst, wie viele dieser Tore in Low oder Null führen, mit denselben Warnungen. Ein Sprung-Frachter im Highsec bekommt nur Highsec-Systeme, die er allein über Highsec-Tore erreicht; er kann auch direkt aus dem Highsec springen. Aus Low oder Null erscheint die Liste, wenn das Ziel 2 oder mehr Sprünge entfernt ist. **Von hier springen** macht ein System zum Startsystem |
| Notfall-Cyno prüfen | Ein Low- oder Nullsec-System gegen jedes System der Torrouten gemessen; Systeme außer Sprungreichweite stehen mit ihrer Entfernung da |

![Sprungplanung](assets/demo-jump-de.gif)

## Systemkarte

| Teil | Inhalt |
|---|---|
| Einrichtungen | Planeten nach Typ, Monde, Asteroidengürtel |
| NPC-Stationen | Dienste (Reparatur, Ausrüstung, Klonen, Aufbereitung in %, Markt, Fabrik, Labor, LP-Shop und mehr) und Missionsagenten: Sicherheit L1 bis L5 mit Anzahl, Vertrieb und Bergbau |
| Aktivität | Letzte Stunde, verschiedene Piloten auf Killmails über 7 und 90 Tage, Sprünge zu den Handelshubs, zerstörte CRAB-Beacons und wer sie fliegt |
| Souveränität | Besitzer und ADM. Ein Klick auf ADM zeigt Militär-, Industrie- und Strategieindex, den Tag, seit dem das System gehalten wird, und ob es der Allianz-Hauptsitz ist |
| Uhrzeiten der Kills | Heatmap Wochentag × Stunde von zKillboard in EVE-Zeit, die Allianzen und Corporations mit den meisten Kills, die Tore mit den meisten Kills |
| Links | Namen von Allianzen, Corporations und Orten öffnen zKillboard. Neben dem Souveränitätshalter Dotlan und EveWho, unten die Zeile Andere Tools: Dotlan-System, Dotlan-Regionskarte, zKillboard |
| Fraktionskrieg | Besatzer, Status, Fortschritt in % und Änderung seit dem letzten Stand, Frontklasse, Milizkämpfe der letzten Stunde, Aufstandsphasen |
| Lancer | Killmails mit einem Lancer-Dreadnought in den letzten 30 Tagen (Lowsec und Nullsec) |

Einrichtungen und Uhrzeiten der Kills klappen über ihre Köpfe zu und bleiben zugeklappt.

## Agentensuche

Abteilung (Sicherheit, Vertrieb, Bergbau), Stufe, Fraktion oder Corporation und Highsec, Lowsec oder
Nullsec wählen. Die Karte listet die NPC-Stationen mit diesen Agenten, sortiert nach Sprüngen vom gewählten
System, und markiert sie mit violetten Rauten auf der Karte. Ein LP-Etikett heißt, dass die Corporation
des Agenten ihren LP-Shop in derselben Station hat; die Abteilung „LP-Shops“ zeigt, wo man die LP einer
Corporation ausgeben kann. Nur Basisagenten: Story-, FW- und Event-Agenten sind nicht enthalten. Die
Rauten schaltet der Knopf „Agenten“ unter „Ebenen“ ein und aus.

## Fraktionskrieg

Systeme tragen die Farbe des Besatzers. Der Punkt wächst, je näher ein System einem Wechsel ist, und
verwundbare Systeme bekommen einen weißen Ring. Das Fenster Fraktionskrieg listet die am stärksten umkämpften Systeme. Die
Systemkarte nennt die Klasse nach Sprungtoren: Kriegsfront (ein feindliches System einen Sprung entfernt),
Zweitfront (einen Sprung von einer befreundeten Kriegsfront) oder Drittfront.

FW und Aufstände sind zwei Knöpfe in der oberen Leiste; beide öffnen das Fenster Fraktionskrieg, und der Umschalter oben darin macht dasselbe;
die Legende zeigt nur noch die Farben.

| Teil | Inhalt |
|---|---|
| Kämpfe jetzt | Kills von zKillboard mit einem Milizpiloten auf einer der beiden Seiten: roter Ring in den letzten 15 Minuten, gestrichelter gelber Ring in der letzten Stunde. Die Systemkarte zeigt die Kills, Verluste je Fraktion und die letzten Killmails. |
| Änderung der Siegpunkte | ESI aktualisiert die Besetzung alle 30 Minuten. Ein Dreieck markiert Systeme, deren Siegpunkte sich seit dem letzten Stand um mehr als 0,1 % bewegt haben (▲ Farbe der Angreifer, ▼ der Verteidiger). |
| Frontlage | Systeme, Piloten sowie Kills und Siegpunkte von gestern oder den letzten 7 Tagen je Fraktion. ESI zählt sie einmal am Tag. |
| Miliz-Corporations | Die 5 besten Corporations nach Kills und nach Siegpunkten. |
| Aufstände | Die Aufstände von Angel Cartel und Guristas Pirates. Korruptionsphase: Größe und Tiefe des violetten Punkts. Bekämpfungsphase: hellblauer Ring. Einsatzbasis: Raute. Die Zahl der Systeme mit 100 % Korruption und 100 % Bekämpfung steht neben der Siegschwelle. |

Mit Lesezeichen-Meldungen melden FW-Systeme zusätzlich Miliz-Kills der letzten 15 Minuten und den Wechsel auf
verwundbar. Die Aufstandsdaten stammen aus CCPs Aufstandsstatus auf eveonline.com. Browser können diese Adresse nicht
direkt lesen, daher holt die Webversion sie alle 3 Stunden beim Seitenbau und die Desktop-App beim Aktualisieren.

## Markt

Der Markt-Tab neben der Karte deckt Jita, Amarr, Dodixie, Rens und Hek ab.

| Teil | Inhalt |
|---|---|
| Marktüberblick | Der erste Bildschirm des Markt-Tabs. Unter dem Titel stehen die Uhrzeit der Jita-Preise und der letzte Tag der Tageshistorie. Karten für den Tag: größte Bewegungen unter Gegenständen ab 5B ISK Umsatz pro Tag (über 24 Std. nach dem Verkaufspreis in Jita 4-4 bei jedem Bau der Webversion gegen den Bau einen Tag davor; über 7 Tage nach dem Durchschnittspreis, geprüft an den Abschlüssen und am Jita-Orderbuch); Umsatzspitze heute (das Orderbuch von The Forge zwischen zwei Builds der Webversion im Abstand von 1 bis 12 Stunden verglichen: Gegenstände mit 2B ISK gefüllt über mindestens 5 Aufträge und mindestens dem 5-Fachen des üblichen Anteils dieser Stunden, mit der gefüllten Seite); Volumenspitzen (bei 1 Tag die Stückzahl des Tages gegen den Median der 7 Tage davor, bei 7 Tagen die letzte Woche gegen die Median-Woche der drei davor); Verkaufspreise für PLEX, Large Skill Injector und Skill Extractor beim letzten Bau. Langsamere Kennzahlen: die ISK-Geldmenge mit Faucets und Sinks aus dem Monatlichen Wirtschaftsbericht von CCP, etwa einen Monat im Rückstand, und ein Index der 8 Mineralien in The Forge mit 90 Tagen Verlauf. Die Heatmap liegt ganz unten über die volle Breite, gefärbt nach derselben Änderung über 24 Std. oder 7 Tage. Schmalere Bildschirme zeigen zwei Spalten, Handys eine, beginnend mit der Umsatzspitze heute |
| Heatmap | Die umsatzstärksten Gegenstände in The Forge nach Bereichen; Kachelgröße nach ISK-Umsatz pro Tag, als Quadratwurzel, damit wenige Riesen nicht alles füllen; grün steigend und rot fallend über 1 oder 7 Tage, täglich aus der ESI-Historie neu berechnet; eine Kachel öffnet den Gegenstand |
| Hubs | Verkauf, Kauf, Marge, 7-Tage-Handelsdurchschnitt, Stück pro Tag, Bestand nahe dem besten Preis und eine Verlässlichkeitsbewertung, Hub für Hub |
| Hub zu Hub | Was Kaufen an einem Hub und Verkaufen an einem anderen bringt, als Verkaufsauftrag oder in Kaufaufträge, vor dem Transport |
| Gewinn pro Sprung | Eine Ladung zu jedem anderen Hub in Blockade Runner, Deep Space Transport, Frachter oder Sprung-Frachter: Sprünge über Tore (kürzeste oder nur Highsec), über Thera und Turnur oder per Sprungantrieb, dazu Stück, Gewinn und wie voll der Frachtraum ist |
| Orderbuch | Kaufaufträge links, Verkaufsaufträge rechts, je 10 mit mehr auf Wunsch, Balken für die kumulierte Menge; eine Zeile öffnet Sprünge, Standort, Reichweite und Ablauf. Mit Login sind die eigenen Aufträge umrandet und mit Meins markiert |
| Preisentwicklung | Tagesdurchschnitt mit Tageshoch und -tief, Volumen und eine Tabelle |

![Markt](assets/demo-market-de.gif)

Verkauf und Kauf sind der Preis für 2 % einer Tagesmenge (mindestens ein Stück), durch das Orderbuch
gerechnet. Ein einzelner kleiner Auftrag ganz oben bestimmt den Preis nicht mehr: ab 1 % Unterschied heißt
der Preis „nach Volumen“, und der rohe oberste Auftrag bleibt im Orderbuch sichtbar. Ein „!“ markiert einen
Preis weit weg von den echten Abschlüssen der letzten Woche; wenn nur noch Lockaufträge übrig sind, wird
keine Marge gezeigt.

Gewinn pro Sprung kauft die Verkaufsaufträge des Start-Hubs, die billigsten zuerst, solange sie am anderen
Hub noch Gewinn bringen. Dort geht die Ladung in Kaufaufträge oder als Verkaufsauftrag hinaus: höchstens eine
Tagesmenge und höchstens zum Median der Tageshöchstpreise der letzten 7 Tage. Gebühren folgen den
Gebühreneinstellungen. Treibstoff des Sprung-Frachters, Sprungmüdigkeit und das Risiko unterwegs sind nicht
eingerechnet.

Listen für Mineralien, Eisprodukte, Mondmaterialien, Treibstoffblöcke, Planetenmaterialien, Gas, Bergung
und PLEX, eine Beobachtungsliste und der ganze Marktbaum; jede Liste kann zwei Hubs vergleichen. Die Suche
funktioniert in allen sieben Sprachen. PLEX-Preise kommen von seinem clusterweiten Markt.

Margen ziehen die Gebühren so ab, wie sie im Skilltext im Spiel stehen. Standard: Accounting 5, Broker
Relations 5. Mit dem EVE-Login kommen die Stufen vom Charakter; Meine Skills laden unter Gebühren liest sie neu.

| Gebühr | Regel |
|---|---|
| Umsatzsteuer | 7,5 % × (1 − 0,11 × Accounting) |
| NPC-Maklergebühr | 3 % − 0,3 % × Broker Relations − 0,03 % × Fraktionsansehen − 0,02 % × Corp-Ansehen |
| Spielerstruktur | Satz des Besitzers plus 0,5 % SCC; Skills und Ansehen gelten nicht |

Kosten fürs Neueinstellen und das Minimum von 100 ISK pro Auftrag sind nicht eingerechnet. Die
Verlässlichkeit ergibt sich aus Handelstagen und gehandelten ISK über 30 Tage, dem Bestand nahe dem besten
Preis und dem Abstand der Preise zum 30-Tage-Durchschnitt; die Gründe stehen im Tooltip.

## Gemeinsam zeichnen

Der Stift unter den Zoomknöpfen öffnet die Zeichenwerkzeuge: Stift, Linie, Pfeil, Kreis, Text, Radierer,
Farben, Rückgängig, Ausblenden und Löschen. Linien und Pfeile rasten an Systemen ein, und Zeichnungen bleiben
beim Verschieben und Zoomen an ihrem Platz. Sie werden auf dem eigenen Gerät gespeichert.

| Geteilter Raum | Detail |
|---|---|
| Öffnen | Das Raum-Symbol oben, der Raum-Knopf in den Zeichenwerkzeugen (Stift) oder das Rechtsklick-Menü. Im Raum zeigt das Symbol, wie viele darin sind |
| Beitreten | Raumcode oder Link |
| Relay | Öffentliches MQTT (broker.emqx.io, dann broker.hivemq.com) oder ein eigenes `wss://`-Relay der Allianz |
| Verschlüsselung | AES-GCM mit einem Schlüssel aus dem Raumcode; das Topic ist ein Hash des Codes |
| Auf dem Relay gespeichert | Nichts. Wer später beitritt, bekommt die Zeichnungen von jemandem im Raum |

Wer den Code hat, kann beitreten. Außerhalb eines Raums wird keine Zeichnung gesendet.

## Koalitionen

Koalitionsnamen und ihre Kernallianzen stehen in [`data/coalitions.json`](data/coalitions.json). Die App
liest bei jeder Aktualisierung die neueste Fassung aus diesem Repository, sodass eine Korrektur dort alle ohne
neues Release erreicht. Jede andere Allianz wird danach eingeordnet, mit wem sie kämpft: hat sie in 90 Tagen
mindestens 30 % ihrer Kills mit einer Koalition geteilt, mit klarem Vorsprung vor den anderen, gehört sie zu
dieser (in der Liste mit * markiert). Gruppen, die außerhalb der Liste zusammen kämpfen, erscheinen für sich,
benannt nach ihrer größten Allianz.

## Banner und Hinweise

Banner stehen unter dem rechten Panel, am Handy unten am Bildschirm. Corporations und Allianzen, Websites
rund um EVE, YouTube-Kanäle und Streams sind willkommen. Bei
mehreren kommt zuerst ein zufälliges, dann folgen die anderen in Listenreihenfolge alle 8 Sekunden; Wischen
oder die Punkte blättern weiter. Für ein eigenes Banner ein Bild in 1200 × 200 (PNG, JPG, WebP oder GIF)
mit einem Link oder einem Chatkanal im Spiel an evecatseye@gmail.com schicken.

Hinweise zu Cat's Eye selbst, etwa Versionshinweise, erscheinen am PC unten links auf der Karte. × schließt
einen Hinweis auf diesem Gerät dauerhaft. Das Anzeigen oder Anklicken von Bannern und Hinweisen wird nirgends
erfasst, und Links öffnen sich, ohne der anderen Seite zu verraten, woher man kommt.

## Login (optional)

Der Login ist optional. Alle Funktionen gehen ohne ihn genauso; er füllt nur aus, was man sonst selbst eingibt oder
auswählt. Der EVE-Login-Knopf oben öffnet die Anmeldeseite von CCP, dort wählt man den Charakter.

| Mit Login | Ohne Login |
|---|---|
| Eigenes System auf der Karte und als Routenstart, Warnungen bis 3 Sprünge um einen herum (solange der Charakter online ist) | Start von Hand eingeben, Warnungen ab dem Routenstart |
| Das aktuelle Schiff bestimmt die Schiffsklasse der Sprungroute | Schiffsklasse auswählen |
| Stufe von Jump Drive Calibration aus den Skills | Stufe auswählen |
| Stufen von Accounting und Broker Relations für die Gebühren aus den Skills | Stufen unter Gebühren auswählen |
| Restzeit der Sprungerschöpfung | Restzeit als h:mm eingeben |
| Route als Wegpunkte an den Autopiloten im Spiel, ein einzelnes System über das Rechtsklickmenü | Route als Text kopieren |
| Eigene letzte Kills und Verluste neben der Kampfanalyse, jedem Kampf zugeordnet | Spiel-Logs und zKillboard |
| Meine Aufträge im Markt-Tab mit den Aufträgen aus dem Spiel: Platz 1 oder um wie viel unterboten, mit abschaltbarer Warnung. Im Orderbuch sind die eigenen Aufträge markiert | Eigenen Preis auf der Artikelseite eingeben (bis 50, auf dem Gerät gespeichert) |
| „Mein Ansehen laden“ unter Gebühren: Ansehen bei Corp und Fraktion des Hub-Besitzers für die Maklergebühr (diese Berechtigung wird nur über diese Schaltfläche erfragt) | Ansehen unter Gebühren eingeben |

CCP fragt nach acht Berechtigungen, die im Login-Fenster stehen: Standort, Online-Status, aktuelles Schiff, Skills,
Sprungerschöpfung, Wegpunkte, eigene Killmails und eigene Marktaufträge. Ansehen wird getrennt erfragt, nur über „Mein Ansehen laden“
unter Gebühren. Nichts für Wallet, Mail, Kontakte, Corporations oder Strukturen. Mehrere Charaktere lassen sich hinzufügen, aktiv ist jeweils einer.

Dazwischen liegt kein Server von mir. Das Refresh-Token bleibt nur in diesem Browser oder der App, das kurzlebige
Access-Token nur im Speicher, und jede Anfrage geht vom eigenen Gerät direkt an CCP: login.eveonline.com,
esi.evetech.net und images.evetech.net für das Porträt. Der Standort wird nur gelesen, solange der Charakter online
und die Seite sichtbar ist, und nicht öfter, als der ESI-Cache erlaubt. Die Desktop-App öffnet die Anmeldeseite in
einem eigenen Fenster, das keine Cookies behält. Abmelden entfernt den Charakter und widerruft das Token bei CCP; der
Link unten im Fenster öffnet die Liste der autorisierten Apps bei CCP, dort lässt sich der Zugriff ebenfalls entziehen.

## Datenschutz

| Geht an | Was | Wann |
|---|---|---|
| ESI, EVE-Scout, EVE Ref, zKillboard, Fuzzwork, dieses Repository | Abfragen öffentlicher Spieldaten | Beim Öffnen und beim Aktualisieren |
| ESI (CCP) | In Local-Intel eingefügte Charakternamen | Nur beim Klick auf Prüfen |
| zKillboard | Charakter-IDs aus Local-Intel, bis zu 60 | Nur beim Klick auf die Lancer- und Sprung-Frachter-Prüfung |
| CCP eveonline.com | Abfrage des Status der Piratenaufstände | Nur Desktop-App, beim Öffnen und Aktualisieren. Die Webversion nutzt die Kopie vom Seitenbau |
| Öffentliches MQTT-Relay | Eine zufällige Nummer alle 30 Sekunden für den Online-Zähler | Solange die Seite offen ist; ein Klick auf den Zähler schaltet es ab |
| Öffentliches MQTT-Relay | Die eigenen Zeichnungen, verschlüsselt | Nur in einem geteilten Raum |
| Diese Seite (GitHub Pages) | Abfrage der Liste von Bannern und Hinweisen und ihrer Bilder | Beim Öffnen und alle 3 Stunden |
| Diese Seite (GitHub Pages) | Abfrage der Datei für die Markt-Heatmap | Beim Öffnen des Markt-Tabs |
| ESI (CCP) | Namen aus der Verfolgung, um ihre ID zu finden | Nur beim Druck auf Verfolgen |
| Der eigene Discord-Webhook | Text der Meldung: Titel, System und Link | Nur nach dem Einfügen der eigenen Webhook-URL und solange Seite oder App offen sind |
| Nirgendwohin | In der Kampfanalyse geöffnete Spielprotokolle | Nur auf dem eigenen Gerät gelesen |
| CCP (login.eveonline.com, esi.evetech.net) | Login und die erlaubten Charakterdaten, siehe [Login](#login-optional) | Nur nach dem Login |

Einstellungen, Lesezeichen, gespeicherte Routen und Zeichnungen bleiben auf dem eigenen Gerät. Die Webversion
hält auch ihre Programmdateien und die letzten Daten im Browser, sodass ein erneuter Besuch nur Geändertes lädt
und die Seite auch ohne Netz öffnet.

## Download und Aktualisierung

| | Web | Desktop-App |
|---|---|---|
| Killmail-Zahlen | Alle 3 Stunden neu berechnet | Auf dem eigenen PC gelesen, 90 Tage. Erster Start etwa 220 MB und ein paar Minuten, danach nur neue Tage |
| Live-Daten | Beim Öffnen, danach alle 5 Minuten, soweit die Quelle es zulässt (Thera und Turnur alle 5 Minuten, ESI stündlich), und per Knopf | Ebenso, dazu Killmails alle 30 Minuten |
| Offline | Startet mit den Daten des letzten Besuchs; bei langsamer Verbindung erscheint nach 4 Sekunden die gespeicherte Seite | Startet mit den letzten Daten, etwa 50 MB (`%APPDATA%\CatsEye`, unter macOS `~/Library/Application Support/CatsEye`, unter Linux `~/.config/CatsEye`) |
| Installieren | Browsermenü → App installieren, am Handy Zum Startbildschirm hinzufügen | Portable exe, dmg, deb oder AppImage |
| Netzwerk | Der eigene Browser | Derselbe Weg wie Chrome, also gelten Proxy und Zertifikate des Systems |

Windows: `CatsEye-<Version>.exe` aus den [Releases](../../releases/latest) oder über das Download-Menü oben in der Webversion (Windows, macOS, Linux) holen und starten. Mag der Virenscanner die portable exe nicht, `CatsEye-<Version>-win.zip`
nehmen, entpacken und `CatsEye.exe` starten. Die App ist noch nicht codesigniert, daher warnt SmartScreen
beim ersten Start wahrscheinlich: Weitere Informationen, dann Trotzdem ausführen. Jedes Release nennt die
SHA256 seiner Dateien (PowerShell: `Get-FileHash CatsEye-<Version>.exe`), und die exe kann vorher durch
virustotal.com laufen. Ab 2.7.0 baut GitHub Actions die Release-Dateien aus dem Quellcode dieses Repositorys und hängt eine
signierte Build-Provenienz an: `gh attestation verify CatsEye-<Version>.exe --repo CatsEye-EVE/CatsEye`. Die Version steht oben links neben dem Namen, und die App zeigt dort an, wenn ein neueres
Release da ist.

macOS 12 oder neuer, Apple Silicon und Intel: `CatsEye-<Version>-mac.dmg` öffnen und CatsEye in den Ordner Programme
ziehen. Die App ist nicht von Apple notarisiert, daher wird der erste Start blockiert: Systemeinstellungen → Datenschutz &
Sicherheit → Dennoch öffnen, oder im Terminal `xattr -dr com.apple.quarantine /Applications/CatsEye.app`.

Linux x64: `CatsEye-<Version>-linux-amd64.deb` für Ubuntu und Debian (`sudo apt install ./CatsEye-<Version>-linux-amd64.deb`,
dann `catseye` starten) oder `CatsEye-<Version>-linux-x86_64.AppImage` für andere Distributionen (`chmod +x`, dann starten).
Unter Ubuntu 24.04 und neuer das .deb nehmen: es installiert das AppArmor-Profil, das die Sandbox von Chromium braucht. Die
Prüfsummen für macOS und Linux stehen in `SHA256SUMS-mac.txt` und `SHA256SUMS-linux.txt`.

Das Abzeichen oben rechts sagt, wie alt die Karte ist: LIVE, danach Minuten oder Stunden. Ein Klick zeigt die Serverzeit (EVE) mit den Spielern online neben der Ortszeit und für jeden Teil der Karte, von wann er ist, woher er kommt und wie oft er geladen wird. Die Koalitionsliste wird alle 5 Minuten neu geprüft; ihr Datum ändert sich, wenn die Liste selbst bearbeitet wird. Schlägt ein
Download fehl, etwa während der täglichen ESI-Downtime um 11:00 UTC, behält die Karte die letzten Daten und
sagt, was fehlgeschlagen ist.

Live-Daten folgen den Cache-Headern jedes Servers (EVE-Scout 5 Minuten, ESI bis zu einer Stunde). Eine
Aktualisierung innerhalb dieser Zeit sendet nichts; danach nur eine Prüfung, ob sich etwas geändert hat.

## Datenquellen

| Quelle | Wofür |
|---|---|
| ESI (CCP) | Souveränität, Fraktionskrieg, letzte Stunde, Marktaufträge und Historie, Sprungtore, Zugehörigkeit von Charakteren, Namen und Ticker von Corporations und Allianzen |
| CCP eveonline.com | Piratenaufstände (Korruptions- und Bekämpfungsphasen, Siegschwellen) |
| Statische Daten von CCP | Karte, Namen, NPC-Stationen, Agenten |
| CCP-Bildserver | Gegenstandssymbole |
| EVE Ref | Tägliche Killmail-Archive |
| zKillboard | Gatecamps, Ganks, Milizkämpfe, Uhrzeiten der Kills, wo Gruppen aus dem Local am meisten töten, Lancer- und Sprung-Frachter-Geschichte der Piloten im Local |
| EVE-Scout | Turnur- und Thera-Verbindungen und Signaturen, mit Erlaubnis |
| Fuzzwork | Preisübersichten der Hubs |
| Pochven-Einstiegshandbuch von Electus Matari | Kandidaten für C729-Ausgänge |
| EVE-University-Wiki | Pochven-Eigenschaften |
| verite.space (StarFleetCommander) | Die erste Koalitionsliste |

Danke an alle.

## Build

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<Version>.exe und -win.zip
```

Kartendaten: `python3 tools/killers.py fetch CACHE`, dann
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`.
`map.html` öffnet sich auch direkt im Browser.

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
