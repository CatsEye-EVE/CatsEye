(window.WCGuide = window.WCGuide || {}).de = {
  title: "Cat's Eye – Anleitung",
  sub: 'So nutzt du Karte und Werkzeuge. Preise ändern sich. DEMO zeigt fiktive Assets.',
  open: 'Karte öffnen', toc: 'Inhalt', ex: 'Beispiel', tip: 'Tipp', lang: 'Sprache',
  sections: [
    { id: 'start', h: 'Erste Schritte',
      p: ['Cat\'s Eye gibt es als Webseite ohne Installation und als Desktop-App für Windows, macOS und Linux, die 90 Tage Killmails auf dem eigenen PC liest. Beide sehen gleich aus.'],
      list: [
        "Beim ersten Webbesuch öffnet sich die Infoseite. Von dort aus kannst du die Karte öffnen. Nach der ersten Synchronisierung verwendet die Desktop-App die Killmail-Tageswerte erneut und lädt fehlende Tage nach.",
        "Oben wechseln Sie zwischen Karte, Markt, Kette und Werkzeugen. Auf breiten Bildschirmen finden Sie Kartenmodi und Ebenen links.",
        "Ein Klick auf den Datenstand zeigt den EVE-Status. Das Personensymbol zählt nach 35 Sekunden die Sitzungen der letzten 75 Sekunden. ≈ bedeutet teilweise Verbindung oder Stichprobe. Ein Klick erlaubt die Abmeldung.",
        '<b>Links auf der Karte</b>: hinein- und herauszoomen, ganze Karte, zurück nach Jita und die Zeichenwerkzeuge (Stift).',
        'Im <b>rechten Panel</b> liegen Fenster wie Systemkarte, Route und Sprungroute. Die Knöpfe oben im Panel wählen das Fenster.',
        'Auf einem Bildschirm ab 861 Pixel Breite wandern Kartenmodi und Ebenen mit Legende und Datenquellen ins <b>linke Panel</b>, und das rechte zeigt ein Fenster nach dem anderen. × schließt das Fenster, <b>‹</b> im linken Panel klappt die Kartenleiste weg; Knöpfe auf der Karte holen beide zurück.'
      ],
      img: ['screen'],
      tip: 'Am Handy rutscht das rechte Panel nach unten, und langes Drücken auf ein System öffnet das Rechtsklick-Menü.' },
    { id: 'route', h: 'Eine Route über Sprungtore planen',
      steps: [
        'Den Start ins Feld <b>Start</b> im Routenfenster tippen, oder ein System auf der Karte rechts anklicken (am Handy lange drücken) und <b>Als Start setzen</b> wählen. Das Suchfeld oben findet Systeme ebenfalls; am PC springt die Taste <b>/</b> direkt dorthin. <b>?</b> öffnet die Liste der Tasten und Mausaktionen.',
        'Das Ziel genauso: ins Feld <b>Ziel</b> tippen oder das System rechts anklicken und <b>Als Ziel setzen</b> wählen.',
        'Zwischenstopps ins Feld <b>Über</b> tippen oder per Rechtsklick → <b>Als Zwischenstopp</b> hinzufügen, bis zu 20. Die Route besucht sie in der Reihenfolge der Liste; ↑ schiebt einen nach oben, × entfernt ihn. <b>Beste Reihenfolge</b> sortiert sie für die wenigsten Sprünge.',
        'Route und Wurmlochfenster teilen sich die Einstellungen für Wurmlöcher und Schiffsgröße. Meiden ↓ führt zur Liste der Ausnahmen. Im Wurmlochfenster lassen sich Kette und Nachschlagewerk öffnen.',
        'Das Routenfenster zeigt die kürzeste und eine sicherere Route. Die sicherere rechnet jedes Lowsec-, Nullsec- oder Wurmloch-System als 10.000 Sprünge und geht nur dorthin, wenn nichts anderes verbindet.',
        'Unter jeder Route zeigt eine Reihe von Quadraten jedes System vom Start bis zum Ziel in seiner Sicherheitsfarbe; ein roter Rahmen markiert ein Camp, ein Balken einen Wurmlochschritt. Ein Quadrat öffnet das System, ein Rechtsklick darauf zeigt dasselbe Menü wie auf der Karte. Darunter listet <b>Systeme auf der Route</b> jedes System mit den Schiffs- und Kapselabschüssen der letzten Stunde laut ESI und einem zKillboard-Link.',
        'Um ein System zu umgehen, im Rechtsklick-Menü <b>In Routen meiden</b> wählen. Dasselbe Menü meidet auch seine ganze Konstellation oder Region. Unter der Meiden-Liste halten <b>Ganzes Lowsec</b> und <b>Ganzes Nullsec</b> Routen aus diesen Gebieten heraus, <b>Alle entfernen</b> leert die Liste.',
        'Mit <b>Route speichern</b> lässt sich dieselbe Route später mit frischen Daten prüfen; <b>Als Text kopieren</b> liefert Text für Discord. <b>Link kopieren</b> liefert eine Adresse, die bei jedem dieselbe Route öffnet; derselbe Knopf in der Systemkarte öffnet das System. Der Link enthält auch Zwischenstopps, Sprungschiff, JDC, Schiffsgröße für Wurmlöcher und gemiedene Systeme; Als Text kopieren endet mit demselben Link.'
      ],
      ex: 'Von Jita nach Amamake waren es auf der kürzesten Route 15 Sprünge, 10 davon in Lowsec oder Nullsec; ein kürzerer Weg durch Thera war gerade nicht offen. Die sicherere Route über Highsec brauchte 27 Sprünge, Lowsec war dort nur Amamake selbst.',
      img: ['route'],
      tip: 'Wurmloch-Abkürzungen nutzen nur Löcher, die jetzt offen sind und zum Schiff passen. Die Schiffsgröße steht im Routenfenster unter <b>Meine Schiffsgröße</b>. <b>Nach Thera</b> und <b>Von Thera</b> machen Thera zum Ziel oder Start.' },
    { id: 'camps', h: 'Gatecamps und Ganks prüfen',
      p: ['Die Karte liest den Live-Kill-Feed von zKillboard für alle Lowsec- und Nullsec-Systeme. Neue Kills kommen in Sekunden an, und beim Öffnen wird die letzte Stunde vom neuesten Kill an rückwärts gelesen. Als Tor-Kill zählt nur ein Kill bis 300 km von einem Sprungtor.'],
      list: [
        'Füge unter Werkzeuge ein Marauder-Fitting in den Gank-Rechner ein. Die aktive Bastion-Variante verändert Resistenzen und Reparaturzyklen. EHP zeigt die Haltbarkeit vor Reparaturen, EHP/s die effektive Reparatur pro Sekunde. Mutationen sind ausgenommen.',
        '<b>Rot</b>: 2 oder mehr Kills an einem Tor in 30 Minuten oder ein Kill durch 4 oder mehr Piloten in 15 Minuten. Dort steht ein Camp. Rote Markierungen erscheinen auf der ganzen Karte, auch ohne Route.',
        '<b>Orange</b>: irgendein Tor-Kill in der letzten Stunde. Orange Markierungen erscheinen beim Hineinzoomen, auf der Route und beim gewählten System.',
        '<b>Zu dieser Stunde viel los</b>: wie viele Kills das System an diesem Wochentag um diese Zeit üblicherweise hat, auch wenn gerade niemand campt.',
        '<b>Ganks</b>: Im Highsec markiert derselbe Feed Ganks mit einem Fadenkreuz statt eines Dreiecks. Ein Gank ist ein Kill mit dem zKillboard-Label „ganked“ oder ein Kill, dessen Angreifer CONCORD im selben System innerhalb von 5 Minuten zerstört hat. Rot bei einem Gank in den letzten 15 Minuten oder 2 in 30, orange innerhalb der Stunde. Die Systemkarte listet jeden mit Schiff, verlorenen ISK und Angreifern, verlinkt zur Killmail.',
        '<b>Lesezeichen-Meldungen</b>: im Fenster Lesezeichen einschalten, dann kommt eine Meldung, wenn ein Low- oder Nullsec-System aus den Lesezeichen wegen eines Gatecamps rot wird, oder ein Highsec-System wegen eines Ganks. Das läuft, solange die Seite oder die App offen ist, auch aus einem Hintergrund-Tab. Ein Klick auf die Meldung öffnet das System.'
      ],
      ex: 'Am Freitag, 4. Dezember, gegen 23:35 EVE-Zeit gab es in Amamake um diese Zeit üblicherweise etwa 64 Kills, mehr als irgendwo sonst auf der Route ab Jita. So ein Ort verdient Vorsicht, auch ohne rote Markierung.',
      tip: 'Der Ebenen-Knopf <b>Gatecamps &amp; Ganks</b> zeigt die Zahl der roten Markierungen.' },
    { id: 'intel', h: 'Local-Intel',
      steps: [
        'Im Spiel die Mitgliederliste des Local anklicken und mit Strg+A, Strg+C ganz kopieren.',
        'Oben den Tab <b>Werkzeuge</b> öffnen, in <b>Local-Intel</b> einfügen und <b>Prüfen</b> drücken. Ein Chat-Log geht auch: daraus werden die Namen der Sprecher genommen.',
        'Die Piloten stehen nach Allianz gruppiert, ohne Allianz nach Corporation, die größten zuerst. NPC-Corporations teilen sich eine Zeile. Jede Zeile trägt das Allianzlogo, ohne Allianz das Corporation-Logo.',
        'Die drei größten Gruppen bekommen die fünf Systeme mit ihren meisten letzten Kills laut zKillboard-Statistik. Ein Klick öffnet das System auf der Karte.',
        'Ist <b>Gatecamps &amp; Ganks</b> an, steht dort auch, wie viele davon auf Gatecamp- oder Gank-Killmails der letzten Stunde vorkommen.',
        'Unter den Gruppen liest <b>N Piloten auf zKillboard prüfen</b> die zKillboard-Statistik aller Zeiten für bis zu 60 Piloten, einer alle 1,5 Sekunden, und zeigt, wer einen Lancer-Dreadnought fliegt oder verloren hat und wie viele Sprung-Frachter jeder zerstört hat, Lancer-Piloten zuerst.',
        'Eine Marke wie „Sprung-Frachter zerstört: 1“ öffnet die neueste Killmail auf zKillboard, die Zahlen dahinter die übrigen. <b>Link kopieren</b> packt die Namen in einen Link: Wer ihn öffnet, bekommt dieselbe Prüfung auf dem eigenen Bildschirm.'
      ],
      tip: 'Namen gehen an Fenris’ ESI, um die Zugehörigkeit abzufragen; die Lancer- und Sprung-Frachter-Prüfung schickt Charakter-IDs an zKillboard. Gespeichert wird nichts. Allianz- und Corporation-Logos kommen vom Bildserver von CCP (images.evetech.net).' },
    { id: 'pvp', h: 'Kampfanalyse',
      steps: [
        'Der Client schreibt jede Kampfmeldung in ein Spielprotokoll. Die Dateien liegen in <b>Dokumente\\EVE\\logs\\Gamelogs</b>, eine pro Sitzung, mit dem Namen Datum_Uhrzeit_CharakterID.txt.',
        'Im Tab <b>Werkzeuge</b> die <b>Kampfanalyse</b> öffnen, auf <b>Spielprotokolle öffnen</b> drücken und eine oder mehrere Dateien wählen, oder sie auf das Fenster ziehen. Protokolle verschiedener Charaktere gehen zusammen.',
        'Liegen zwei Minuten oder mehr zwischen Kampfzeilen, beginnt ein neuer Kampf. Die neuesten stehen oben, das System kommt vom letzten Sprung oder Abdocken davor. <b>Nur Kämpfe gegen Spieler</b> blendet Ratting und Missionen aus.',
        'Ein geöffneter Kampf zeigt ausgeteilten und erlittenen Schaden, durchschnittliche und höchste DPS, den größten Treffer und die Trefferquote. Die Zeitleiste zeigt ausgeteilten Schaden über der Linie und erlittenen darunter, 5 Sekunden pro Balken.',
        '<b>Gegner</b> listet Pilot, Ticker und Schiff, Schaden in beide Richtungen und Scram, Disruptor, Jam, Neut oder Nos zwischen beiden Seiten. <b>Meine Waffen</b> zeigt die Trefferqualität von Vernichtender Treffer bis Leichter Streifschuss und die Fehlschüsse, <b>Waffen auf mich</b> zeigt, was einen getroffen hat.',
        'Erhaltene und gegebene Fernreparatur steht getrennt nach Schilden, Panzerung und Rumpf. <b>Auf der Karte zeigen</b> öffnet das System, der zKillboard-Link zeigt die Kills dort in dieser Stunde.',
        "In der <b>3D-Wiedergabe</b> des Kampfberichts folgt ein Doppelklick einem Schiff. Ziehen dreht die Kamera, das Mausrad zoomt. Standardmäßig erscheinen offizielle 2D-Bilder von CCP mit festem Blickwinkel. Bei fehlendem Bild erscheint eine beschriftete Markierung. Flugbahnen sind geschätzt. Klassische Bilder sind für bis zu acht Typen verfügbar."
      ],
      tip: 'Die Dateien werden nur auf dem eigenen Gerät gelesen. Nichts wird hochgeladen oder gespeichert, nach dem Schließen der Seite sind sie weg. Protokolle aller sieben Client-Sprachen funktionieren.' },
    { id: 'dscan', h: 'D-Scan-Intel',
      steps: [
        'Im Spiel in die D-Scan-Ergebnisse klicken und mit Strg+A, Strg+C alles kopieren.',
        'Im Tab <b>Werkzeuge</b> das <b>D-Scan-Intel</b> öffnen und einfügen. Die Übersicht erscheint sofort, ohne Knopf.',
        'Zuerst erscheint die Ansicht <b>Nach Entfernung</b>: bis 500 km, 500–10.000 km (im Grid), bis 1 AE, 1–5 AE, 5–14,3 AE und ohne Entfernung. Jeder Bereich zeigt die Schiffsklassen mit Anzahl und Schiffsnamen; das Symbol vor der Klasse ist dasselbe wie in der Übersicht des Spiels. <b>Nach Klasse</b> zeigt die Tabelle mit der Grid-Spalte. Vor jedem Schiffsnamen steht ein Bild des Schiffs. In breiten Fenstern rückt das Einfügefeld nach links und die Bereiche verteilen sich auf mehrere Spalten.',
        'Capitals, Bubble-Schiffe (Dictors, HICs), Cyno-Schiffe (Force Recons, Black Ops) und Tarnschiffe (Bomber, Covert Ops) bekommen oben eine eigene Warnzeile.',
        '<b>Link kopieren</b> packt die Übersicht in einen Link. Wer ihn öffnet oder ins D-Scan-Feld einfügt, sieht dieselben Bereiche und Zahlen samt Zeitpunkt des Scans. Die Übersicht steckt im Teil des Links nach #, den Browser an keinen Server schicken.'
      ],
      tip: 'Auch über Discord oder den Chat weitergegebene Scans, deren Tabs zu Leerzeichen wurden, werden gelesen; Chat-Präfixe und Unterhaltungen werden übersprungen. Der eingefügte Text wird nur auf diesem Gerät gelesen und nirgends hingeschickt. Schiffsnamen erscheinen in der Sprache der Seite. Schiffsbilder kommen vom Bildserver von CCP (images.evetech.net).' },
    { id: 'live', h: 'Live-Kills und Kämpfe',
      p: ['Der Live-Feed von zKillboard liefert Spielerkills aus ganz New Eden. Mit der Ebene <b>Live-Kills</b> erscheinen die Kills der letzten Stunde als Punkte auf der Karte; ein neuer Kill schickt einen Ring aus seinem System. Je größer der Punkt, desto mehr ISK gingen verloren. Mit der Ebene öffnet sich auch das Fenster <b>Live-Kills</b>; <b>Zeichen auf der Karte</b> oben darin erklärt jede Markierung.'],
      list: [
        'Von den Live-Kills aus sind D-Scan, lokale Aufklärung und Kampfanalyse direkt erreichbar.',
        'Mit − klappst du das Kampffenster ein, mit + öffnest du die aktualisierte Übersicht. Systeme bleiben auswählbar.',
        '<b>Infokarte am System</b>: ein Klick auf ein System mit Kills in der letzten Stunde öffnet daneben eine Infokarte mit dem Kampf dort, den letzten fünf Kills (Corporation des Opfers, Zahl der Angreifer) und den Gangs, die durchkamen. Auf dem Handy erscheint sie am unteren Kartenrand. Ein System mit einem Kampf oder einer Roaming-Gang öffnet das Fenster Live-Kills direkt bei diesem Kampf oder dieser Gang, aufgeklappt; auf dem Handy ohne Infokarte. <b>In Live-Kills öffnen</b> unten auf der Karte tut dasselbe.',
        '<b>Kämpfe</b>: sechs oder mehr verlorene Schiffe in einem System ohne Pause über 10 Minuten und Verluste auf beiden Seiten ergeben einen Kampf; einseitige Verluste brauchen 15 Schiffe. Ein Kampf über eine Stunde zählt weiter ab dem ersten Kill (bis 6 Stunden). Ein laufender Kampf bekommt einen roten Ring und darüber eine kleine Tabelle, oben der Systemname, darunter eine Zeile je Seite, etwa „Team A · 34 Piloten · 9 verloren · 1,4B“ über „Team B · 21 Piloten · 6 verloren · 3,2B“; ein Klick auf die Tabelle öffnet die Details. Die Zeilen nennen die Piloten jeder Seite, die Schiffe, die diese Seite verloren hat, und ihren Wert. Das Fenster Live-Kills zeigt jeden Kampf in einer Zeile mit denselben Zahlen; ein Klick auf die Zeile klappt ihn auf. Aufgeklappt und in der Karte neben einem System stehen beide Seiten mit Piloten, verlorenen Schiffen und ISK nebeneinander; der Balken darunter ist der Anteil verlorener Schiffe. Eine Zeile darunter nennt die Seite, die mehr zerstört hat, etwa „Team B: 9 zerstört, 6 verloren“, damit ein Sieg der kleineren Seite sofort zu sehen ist. Im Tab <b>Kämpfe</b> des Fensters <b>Live-Kills</b> stehen die Allianzen und Corporations beider Seiten, die Zahl der Piloten, verlorene Schiffe und ISK und der zKill-Kampfbericht. Neben dem Systemnamen steht der Ticker des Sov-Inhabers, im Lowsec der Sicherheitsstatus. Ein Kampf, in dem CONCORD mindestens die Hälfte der Schiffe zerstört hat, heißt Gank statt Kampf, und ein Kampf mit über 100B Verlust funkelt im goldenen Rahmen.',
        '<b>Roaming-Gangs</b>: dieselben Piloten auf mehreren Killmails innerhalb von 45 Minuten bilden eine Gang. Eine Gang mit Kills in zwei oder mehr Systemen wird als Weg mit Pfeil gezeichnet. Eine Gang, die in einen Kampf geriet und danach keinen Kill mehr hat, erscheint nur als dieser Kampf. Die Marke daran nennt die Piloten: „Gang (5)“, bei einem Piloten „Solo“. Bis zu 10 Gangs, die sich in den letzten 30 Minuten bewegt haben, sind zu sehen; <b>Auf der Karte</b> in der Liste hebt eine hervor.',
        '<b>Routenwarnung</b>: Eine Roaming-Gang auf der Route oder bis 3 Sprünge daneben fügt dem Routenfenster eine rote Zeile <b>Roaming-Gang in der Nähe</b> hinzu.',
        '<b>Große Kills</b>: Kills über 1 Mrd. ISK sammeln sich im Tab <b>Große Kills</b>; über 20 Mrd. ISK stehen sie außerdem 5 Minuten in der Benachrichtigungsliste.',
        '<b>Großkampf-Benachrichtigung</b>: im Fenster Live-Kills einschalten und Schiffszahl (10 bis 200) und ISK-Summe (5 bis 300 Mrd.) wählen, ab denen ein Kampf groß ist; Standard 30 Schiffe oder 20 Mrd. ISK.'
      ],
      tip: 'Funktioniert in der Web-Version und der App. Beim ersten Öffnen wird die letzte Stunde vom neuesten Kill rückwärts gefüllt.' },
    { id: 'track', h: 'Piloten, Corporations und Allianzen verfolgen',
      steps: [
        'Den vollen Namen eines Charakters, einer Corporation oder Allianz ins Fenster <b>Verfolgung</b> eingeben und <b>Verfolgen</b> drücken. Der Knopf <b>Verfolgen</b> neben Namen in den Kampf- und Gang-Listen tut dasselbe. Bis zu 50 Einträge sind möglich.',
        'Taucht ein Ziel auf einer Killmail auf, sammeln sich Kills und Verluste in der Liste, und die Karte verbindet die zuletzt durchflogenen Systeme mit einer Linie in der Farbe des Ziels; das Farbquadrat vor dem Namen ändert sie. Das Protokoll hält 24 Stunden.',
        '<b>Benachrichtigen, wenn sie auf einer Killmail auftauchen</b> einschalten, um Browser- oder App-Benachrichtigungen zu bekommen. Meldungen zum selben Namen werden gebündelt, eine alle 5 Minuten.'
      ],
      tip: 'Bekannt sind nur Killmails: ob jemand online ist oder wo er gerade ist, lässt sich nicht sagen. Liste und Protokoll bleiben auf diesem Gerät und enthalten nur Killmails, die gelesen wurden, während Seite oder App offen waren.' },
    { id: 'discord', h: 'Benachrichtigungen in Discord',
      steps: [
        'In Discord beim Kanal, der die Meldungen bekommen soll, auf das Zahnrad (<b>Kanal bearbeiten</b>) klicken, dann <b>Integrationen</b> → <b>Webhooks</b> → <b>Neuer Webhook</b>. Dafür braucht man auf dem Server die Berechtigung „Webhooks verwalten“.',
        'Den neuen Webhook öffnen, benennen und <b>Webhook-URL kopieren</b> drücken. Die Adresse beginnt mit <code>https://discord.com/api/webhooks/</code>.',
        'In Cat\'s Eye unter dem Fenster <b>Verfolgung</b> die <b>Discord-Benachrichtigungen</b> aufklappen, die Adresse einfügen und <b>Testen</b> drücken. Erscheint „Testmeldung.“ im Kanal, ist alles verbunden.',
        'Ab jetzt gehen alle eingeschalteten Benachrichtigungen (Gatecamps, Ganks und FW bei Lesezeichen, Verfolgung, große Kämpfe) auch in diesen Kanal. Ein leeres Feld beendet das Senden.'
      ],
      tip: 'Wer die Webhook-Adresse kennt, kann in den Kanal schreiben; sie gehört also nicht an öffentliche Stellen. Dieses Gerät schickt die Meldungen selbst, solange Seite oder App offen sind, und speichert die Adresse nur hier.' },
    { id: 'jump', h: 'Sprungrouten für Capitals',
      steps: [
        'Im Fenster Sprungroute die Schiffsklasse (Dreadnought, Trägerschiff und Truppenunterstützer, Sprung-Frachter und andere) und die Stufe von Jump Drive Calibration wählen.',
        'Start und Ziel im Routenfenster eintippen oder per Rechtsklick setzen. Zwischenstopps aus dem Routenfenster gelten auch hier: jeder Abschnitt läuft bis zum nächsten Stopp.',
        'In Pochven und Zarzakh startet kein Sprungantrieb, im Highsec auch nicht, außer bei Sprung-Frachtern: Ein Sprung-Frachter springt direkt aus dem Highsec, nur nicht hinein. Sonst beginnt die Route mit einem <b>Startsystem</b>, das man per Tor erreicht: unter den Systemen höchstens 5 Tore hinter dem nächsten das mit den wenigsten Sprüngen. <b>Andere Startsysteme</b> stellt Tore und Sprünge gegenüber. Gatecamps und belebte Low/Null-Systeme unterwegs (100+ Charaktere auf Killmails in 7 Tagen oder 5+ Verluste in der letzten Stunde) bekommen eine Warnung; die Wahl selbst bleibt.',
        'Zwei Routen erscheinen nebeneinander. <b>Wenigste Sprünge</b> nimmt die wenigsten Sprünge; <b>Über Stationen</b> dockt an jedem Stopp an. Bis zur eigenen Wahl zeigt ein Sprung-Frachter Über Stationen, andere Schiffe Wenigste Sprünge.',
        '<b>Andere Systeme</b> neben einem Stopp ersetzt ihn durch ein System in Reichweite beider Nachbarn.',
        '<b>Per Tor hin, dann ein Sprung</b>: Das Fenster zeigt die Systeme einen Sprung vom ersten Stopp oder vom Ziel entfernt, die mit den wenigsten Toren zuerst, wie viele dieser Tore in Low oder Null führen und Warnungen zu Camps und belebten Systemen. Ein Sprung-Frachter im Highsec bekommt nur Highsec-Systeme, die er allein über Highsec-Tore erreicht, und vergleicht sie mit der direkten Sprungroute oben. Aus Lowsec oder Null erscheint die Liste, wenn das Ziel 2 oder mehr Sprünge entfernt ist; <b>Von hier springen</b> macht ein System zum Startsystem.',
        '<b>Notfall-Cyno prüfen</b>: Ein Low- oder Nullsec-System eintippen, dann wird jedes System der Torrouten an der Sprungreichweite von dort gemessen. Systeme außer Reichweite stehen mit ihrer Entfernung da.'
      ],
      ex: 'Ein Trägerschiff mit JDC V von Jita nach VFK-IV: in Jita startet der Antrieb nicht, also geht es zuerst über 6 Tore nach Aunenen. Von dort sind es wenigstens 2 Sprünge und 13,3 LJ mit 1 Stopp ohne Station. Über Stationen braucht es 3 Sprünge und 13,5 LJ, dafür kann man an jedem Stopp andocken.',
      img: ['jump'],
      tip: 'Andockrechte für Zitadellen sind nicht öffentlich. Systeme mit eigenen Strukturen per Rechtsklick → <b>Als andockbar markieren</b> kennzeichnen oder die ganze Souveränität einer Koalition als andockbar zählen. Eine weitere Option lässt Stopps aus, an denen in den letzten 30 Tagen ein Lancer-Dreadnought auf Killmails war.' },
    { id: 'system', h: 'Die Systemkarte',
      p: ['Ein Klick auf ein System öffnet rechts seine Karte.'],
      list: [
        'Unter den Entfernungen zu Handelszentren lässt sich das Lesezeichen für Farbe und Notiz aufklappen. Die Pilotenstatistik vergleicht 7 und 90 Tage.',
        '<b>Einrichtungen</b>: Planeten nach Typ, Monde, Asteroidengürtel, NPC-Stationen mit Diensten (Reparatur, Klonen, Aufbereitung in %, LP-Shop und mehr) und Stufen der Missionsagenten.',
        '<b>Aktivität</b>: Kills und Sprünge der letzten Stunde, wie viele Piloten in 7 und 90 Tagen auf Killmails standen, Sprünge zu den Handelshubs.',
        '<b>Souveränität</b>: die besitzende Allianz und ihr ADM. Ein Klick auf ADM zeigt Militär-, Industrie- und Strategieindex, den Tag, seit dem das System gehalten wird, und ob es der Allianz-Hauptsitz ist.',
        '<b>Uhrzeiten der Kills</b>: Kills nach Wochentag und Stunde in EVE-Zeit, die Allianzen und Corporations mit den meisten Kills und die gefährlichsten Tore.'
      ],
      img: ['system', 'kills'],
      tip: 'Namen von Allianzen, Corporations und Orten öffnen zKillboard. Neben dem Souveränitätshalter und in der Zeile <b>Andere Tools</b> ganz unten: Dotlan, EveWho und zKillboard.' },
    { id: 'modes', h: 'Kartenmodi und Legende',
      list: [
        '<b>Sicherheit</b>, <b>Souveränität</b> und <b>Koalitionen</b> färben die Karte nach Gebiet. Der Koalitionsmodus ordnet Allianzen nach gemeinsamen Killmails aus 90 Tagen zu. Die Koalitionsnamen folgen der Koalitionskarte von verite.space, und die Kernallianzen werden täglich mit ihr abgeglichen. Allianzen, die dort neutral sind, werden auch über Killmails keiner Koalition zugeordnet.',
        '<b>7-Tage-Kills</b>, <b>90-Tage-Kills</b> und <b>Letzte Stunde</b> zeigen Aktivität als größere, rötere Kreise. Die Skala unten links nennt die echten Zahlen.',
        '<b>CRAB-Beacons (7 Tage)</b> in der Liste <b>Letzte Stunde</b> markiert Systeme, in denen laut Killmails der letzten 7 Tage ein CONCORD Rogue Analysis Beacon zerstört wurde. Besitzer zerstören ihr Beacon meist selbst am Ende eines Durchlaufs, daher zeigt dies, wo CRAB-Sites geflogen werden. Ein heller Ring bedeutet ein Beacon-Killmail im Live-Feed der letzten Stunde; die Systeminfo nennt die Zahlen für 7 und 90 Tage und wer dort am meisten fliegt. Ein laufendes Beacon steht nicht in ESI.',
        '<b>FW</b> zeigt Besatzer und wie nah ein System dem Wechsel ist; <b>Lesezeichen</b> zeigt nur die eigenen Farben.',
        '<b>FW</b> und <b>Aufstände</b> sind zwei Knöpfe in der oberen Leiste; beide öffnen das Fenster <b>Fraktionskrieg</b>. Der Umschalter oben darin macht dasselbe. Besetzung zeigt, wo Milizen gerade kämpfen (roter Ring: 15 Min., gestrichelt gelb: 1 Stunde), die Änderung der Siegpunkte aus den ESI-Ständen alle 30 Minuten (Dreiecke), die Frontlage und die Miliz-Corporations. Aufstände zeigt Korruptions- und Bekämpfungsphasen und die Einsatzbasen von Angel Cartel und Guristas Pirates.',
        'Im Legendenfenster schaltet ein Klick auf eine Koalitions- oder Allianzzeile ihre Farbe aus und wieder ein.'
      ],
      img: ['modes'] },
    { id: 'agents', h: 'Agenten finden',
      steps: [
        'In der Agentensuche Abteilung (Sicherheit, Vertrieb, Bergbau), Stufe, Fraktion oder Corporation sowie Highsec, Lowsec oder Nullsec wählen.',
        'Passende NPC-Stationen stehen nach Nähe zum gewählten System sortiert in der Liste und als violette Rauten auf der Karte. Der Knopf <b>Agenten</b> unter „Ebenen“ schaltet die Rauten ein und aus. Neben jeder Raute steht die Zahl der passenden Agenten im System, etwa L4 ×3.',
        'Ein LP-Etikett heißt, dass der LP-Shop der Corporation des Agenten in derselben Station ist. Die Abteilung <b>LP-Shops</b> sucht nur Orte zum Ausgeben von LP. Mit <b>NPC-Stationen</b> findet man NPC-Stationen unabhängig von Agenten. Steht Fraktion auf Alle, kommt zuerst die nächste Station jeder Fraktion, eine Zeile pro Fraktion.'
      ],
      ex: 'Sicherheitsagenten der Stufe 4 des Caldari State im Highsec: 104 Stationen.',
      img: ['agents'] },
    { id: 'chain', h: 'Wurmlochkette (Alpha)',
      steps: [
        'Der Tab <b>Kette</b> oben ist im Alphatest. Ansicht und Speicherung können sich ändern; wichtige Ketten daher mit <b>Exportieren</b> als Datei sichern.',
        'Einloggen und <b>Automatisch erfassen</b> einschalten: Springt ein eingeloggter Charakter durch ein Wurmloch, kommen System und Verbindung binnen 10 Sekunden in die Kette. Von Hand: Systemnamen suchen und hinzufügen (oder eine freie Stelle der Fläche rechtsklicken, um es dort abzulegen), dann ein System rechtsklicken (am Handy lange drücken) und <b>Verbinden mit …</b> wählen.',
        'Ein Klick auf ein System zeigt rechts (am Handy unten) Klasse, Effekt, Statics sowie letzte Kills und Sprünge. Die Liste des Sondenscanners im Spiel mit Strg+A, Strg+C kopieren und einfügen, um Signaturen hinzuzufügen; beim erneuten Einfügen fallen verschwundene weg. Mit der Maus über dem farbigen Effekt-Quadrat eines Systems erscheinen die Werte des Effekts; das Systemfenster rechts zeigt sie immer.',
        'Ein Klick auf eine Verbindung nimmt Wurmlochtyp, Schiffsgröße, Masse und Lebensende (EOL) auf. Bei der Typwahl stehen die Statics des Systems oben. Springt ein angemeldeter Charakter durch eine Verbindung, bleiben Schiff, Masse und Zeit dort vermerkt; sobald die durchgeflogene Masse (bei ±10 % Schwankung des Lochs) sicher Reduziert oder Kritisch ergibt, wechselt der Massezustand von selbst. Von Hand ändern geht weiterhin.',
        'Im Rechtsklickmenü stehen <b>Umbenennen</b>, damit J213429 etwa „Katzenhaus“ heißt, sowie <b>Heimat</b> und <b>Fixieren</b>. Ein fixiertes System bleibt an seinem Platz, übersteht das Aufräumen abgelaufener Einträge und <b>Alles löschen</b> und lässt sich nicht löschen.',
        'Strg+Mausrad oder zwei Finger zoomen, <b>Einpassen</b> zeigt die ganze Kette. Auf hohen Bildschirmen wie bei Handys läuft die Kette von oben nach unten.',
        'Das Rechtsklickmenü gibt einem System auch eine <b>Farbmarke</b>, die seinen Kasten leuchten lässt: blau sicher, grün freundlich, gelb Vorsicht, rot Gefahr, violett Sonstiges. Das Menü einer Verbindung setzt die Masse (<b>Reduziert</b>, <b>Kritisch</b>) und die Lebensdauer: <b>EOL</b> unter 4 Stunden oder <b>Super EOL</b> unter 1 Stunde, auf der Linie mit der Restzeit; eine Super-EOL-Linie blinkt. Eine Verbindung schließt sich 48 Stunden nach dem Fund von selbst (früher, wenn ihr Typ kürzer lebt), EOL 4 Stunden nach dem Markieren, Super EOL nach 1 Stunde. Sechs Ziffern reichen für ein Wurmloch: 105443 ist J105443. Dasselbe Menü markiert eine <b>Blase</b> am Wurmloch in einem der beiden Systeme, als rote Blase an diesem Ende. Linien knicken rechtwinklig ab: Die Verbindungen eines Systems laufen über einen Stamm und zweigen zu jedem System ab.',
        'Mit gedrückter Umschalttaste auf der leeren Fläche einen Rahmen ziehen wählt alle Systeme darin (mit Strg oder Cmd kommen sie zur Auswahl dazu); Umschalt oder Strg (Cmd auf dem Mac) mit Klick nimmt eines hinzu oder heraus, Strg+A wählt alle. Eines der gewählten Systeme ziehen verschiebt alle zusammen. Per Rechtsklick werden alle fixiert, gelöst, farbig markiert oder gelöscht, ebenso mit Entf. Ein Rechtsklick auf die leere Fläche bietet das Löschen ebenfalls an, mit der Anzahl (etwa <b>7 löschen</b>). <b>Rückgängig</b> in der Meldung oder Strg+Z holt Gelöschtes oder Geleertes zurück. Die letzten 10 Löschungen lassen sich nacheinander zurücknehmen, auch nach Neuladen oder Neustart der App, 48 Stunden lang.',
        'Die leere Fläche mit einer beliebigen Maustaste ziehen verschiebt sie. Am Handy mit einem Finger verschieben; langes Drücken auf eine leere Stelle startet die Rahmenauswahl. Systeme rasten an einem unsichtbaren Raster ein, damit Reihen und Spalten fluchten; mit Alt beim Ziehen frei platzieren.',
        'Mit der Ebene <b>Kette</b> auf der Karte können Routen durch die Kette führen, und ihre Ausgänge bekommen einen Doppelring.',
        'Einem geteilten Raum beitreten und <b>Im Raum teilen</b> einschalten: Wer es einschaltet, führt seine Kette mit den anderen zusammen. Beim gleichen System gilt die neueste Änderung, die Anordnung bleibt je Gerät. Im Raum schaltet sich das Teilen selbst ein; ausgeschaltet bleibt es auf diesem Gerät aus. <b>Aktualisieren</b> in der Leiste liest Standorte, Kills und Sprünge neu und fragt den Raum sofort nach allen Ketten und Charakteren.'
      ],
      tip: 'Die Kette wird nur auf diesem Gerät gespeichert. Mit Automatisch erfassen wird der Standort auch gelesen, wenn die Seite im Hintergrund ist. Nur mit Im Raum teilen geht die Kette (Systeme, Verbindungen, Signaturen und vergebene Namen) mit dem Raumcode verschlüsselt über das öffentliche Relay. Dabei werden auch Name, System und Schiff deiner eingeloggten Charaktere gesendet; die anderen sehen sie im Systempanel unter <b>Gerade jetzt</b>. Die Statics stammen von anoik.is.' },
    { id: 'market', h: 'Den Markt lesen',
      steps: [
        'Der Tab <b>Markt</b> öffnet mit dem <b>Marktüberblick</b>. Unter dem Titel stehen die Uhrzeit der Jita-Preise und der letzte Tag der Tageshistorie. Karten für den Tag: größte Bewegungen (Jita-Verkaufspreis bei jedem Build der Webversion gegen 24 Stunden davor), Umsatzspitze heute (Gegenstände, die im Orderbuch von The Forge seit dem vorigen Build der Webversion weit über dem Üblichen gefüllt wurden, mit der gefüllten Seite), Volumenspitzen (Stückzahl des Tages gegen das Übliche), Preise für PLEX und Skill-Injektoren. Langsamere Kennzahlen: ISK-Geldmenge mit Faucets und Sinks aus dem Monatlichen Wirtschaftsbericht von Fenris und der Mineralienindex. Ganz unten die Heatmap der umsatzstärksten Gegenstände in The Forge nach Bereichen (größere Kachel, mehr Umsatz; grün steigend, rot fallend über 24 Std. oder 7 Tage). Eine Kachel oder Zeile öffnet den Gegenstand.',
        'Den Tab <b>Markt</b> öffnen und einen Gegenstand suchen. Alle Sprachen der Seite und Englisch funktionieren.',
        'Eine Tabelle zeigt Verkauf, Kauf, Marge, 7-Tage-Handelsdurchschnitt, Stück pro Tag und eine Verlässlichkeitsbewertung für Jita, Amarr, Dodixie, Rens und Hek.',
        'Verkauf und Kauf sind der Preis für 2 % einer Tagesmenge, durch das Orderbuch gerechnet, nicht der einzelne oberste Auftrag. Liegt oben ein kleiner Auftrag, steht beim Preis <b>nach Volumen</b>.',
        'Ein <b>!</b> markiert einen Preis weit weg von den echten Abschlüssen der letzten Woche. Wo nur Lockaufträge übrig sind, wird keine Marge gezeigt.',
        'Unter <b>Gebühren</b> trägt man Accounting, Broker Relations, Ansehen und NPC-Station oder Spielerstruktur ein; jede Marge rechnet damit.'
      ],
      img: ['heat', 'market', 'book'],
      tip: 'Unten im Tab Aufträge steht ein Orderbuch wie im Spiel, im Tab Preisentwicklung ein Tagesdiagramm mit Tabelle. Häufig genutzte Gegenstände mit ☆ auf die Beobachtungsliste setzen.' },
    { id: 'haul', h: 'Gewinn pro Sprung',
      steps: [
        'Auf der Seite eines Gegenstands über der Tabelle <b>In … kaufen, an einem anderen Hub verkaufen</b> Schiff und Route wählen.',
        'Schiffe: Blockade Runner, Deep Space Transport, Frachter oder Sprung-Frachter. Routen: kürzeste über Tore, nur Highsec, mit Thera und Turnur oder per Sprungantrieb.',
        '<b>In Kaufaufträge</b> bedient die Kaufaufträge des anderen Hubs vom besten Preis abwärts. <b>Als Verkaufsauftrag</b> verkauft höchstens eine Tagesmenge zu höchstens dem Median der Tageshöchstpreise der letzten 7 Tage.',
        'Jeder Hub zeigt Sprünge, Stück, Gewinn, Füllstand des Frachtraums und den Gewinn pro Sprung.'
      ],
      ex: 'Mobile Depots, in Jita zu 1.427.000 gekauft und in Amarr als Verkaufsauftrag eingestellt (137 pro Tag), brachten nach Gebühren 88,68 Mio. ISK. Ein Sprung-Frachter schafft das in 6 Sprüngen, 14,78 Mio. pro Sprung; ein Deep Space Transport über Highsec-Tore braucht 34 Sprünge, etwa 2,61 Mio. pro Sprung.',
      img: ['haul'],
      tip: 'Treibstoff des Sprung-Frachters, Sprungmüdigkeit und das Risiko unterwegs sind nicht eingerechnet. Preise ändern sich, also vor dem Beladen noch einmal prüfen.' },
    { id: 'assets', h: 'Meine Assets und Transaktionen',
      steps: [
        'Wähle in den Transaktionen Start- und Enddatum und in der Artikelansicht einen Artikel für Käufe und Verkäufe nach Datum. Auf der Asset-Karte zeigt Jita → Liste zeigen nur dieses System. DEMO verwendet Beispieldaten.',
        'Die Besitzkarte aktiviert die Kartenebene für deinen Besitz. Hast du die Liste für ein einzelnes System geöffnet, kehrst du dorthin zurück.',
        'Anmelden, den Tab <b>Markt</b> öffnen und links <b>Meine Assets</b> drücken. Beim ersten Mal erscheint <b>Mit Asset- und Wallet-Zugriff anmelden</b>: einmal pro Charakter drücken und bestätigen.',
        'Oben steht das geschätzte Gesamtvermögen: Wert der Gegenstände plus Wallet-Guthaben, dazu die Änderung seit dem letzten Eintrag. Der <b>Vermögensverlauf</b> darunter bekommt an jedem Tag, an dem die Seite geöffnet wird, einen Punkt und zeigt 7, 30 oder 90 Tage. Der Balken <b>Aufteilung</b> daneben teilt die Summe nach Marktgruppe, Ort oder Charakter. Die <b>Markt-Treuhand</b> offener Kaufaufträge wird mitgezählt, und Gegenstände in Verkaufsaufträgen zählen mit dem Hinweis <b>Verkaufsauftrag</b> zu den Gegenständen.',
        '<b>Nach Gegenstand</b> fasst gleiche Gegenstände aller Orte zusammen und zeigt Menge, Stückpreis, Schätzwert und Anteil; ein Klick auf die Zahl der Orte zeigt, wo sie liegen. <b>Nach Ort</b> ist die Liste pro Station und Struktur. Ins Suchfeld kommt ein Gegenstand oder Ort, ein Systemname öffnet das System auf der Karte. Gegenstände in der Besitzsicherheit stehen gesammelt als <b>Besitzsicherheit</b> ganz oben. <b>Nur diese zeigen</b> in der Zeile darüber lässt nur sie stehen, bei mehreren Charakteren mit dem Besitzer. Ursprüngliche Struktur und Restzeit liefert ESI nicht; die zeigt das Asset-Fenster im Spiel.',
        '<b>Transaktionen</b> zeigt Verkäufe und Käufe der letzten 7 oder 30 Tage, den Saldo und das Wallet-Guthaben, darunter Tagesbalken: Verkäufe über der Linie, Käufe darunter. <b>Nach Artikel</b> nennt den Ø-Kauf- und Ø-Verkaufspreis und die realisierte Spanne je Gegenstand, <b>Abschlüsse</b> listet die Geschäfte nach Tagen. ESI hält nur etwa die letzten 30 Tage.',
        '<b>Verträge</b> links listet, was Ihre Charaktere in den letzten 30 Tagen erstellt, zugewiesen bekommen oder angenommen haben: Art, Status, Preis oder Belohnung und Sicherheit, Gegenseite, Ort und Restzeit. Die Reiter <b>Aktiv</b> und <b>Beendet</b> teilen sie auf, ein Klick auf eine Zeile zeigt den Inhalt. Beim ersten Mal je Charakter einmal <b>Mit Vertragszugriff anmelden</b> drücken.',
        'Unter <b>Ebenen</b> auf der Karte <b>Meine Assets</b> einschalten: Jedes System mit Assets bekommt ein goldenes Quadrat und einen Wert wie 12.3B. Die Zeile <b>Meine Assets</b> in der Systemkarte grenzt die Liste im Markt auf dieses System ein. Ab 1B wird der Wert blau, ab 1T leuchtet er golden. Assets im Wurmlochraum und in Thera haben keinen Platz auf der Karte und stehen deshalb im Kasten <b>Assets im Wurmlochraum</b> in der freien Fläche bei den Jove-Regionen.'
      ],
      img: ['assetmap', 'assetlist'],
      tip: 'Die Werte beruhen auf Fenris-Durchschnittspreisen, wie die Schätzung im Asset-Fenster des Spiels. Blaupausenkopien zählen 0. Assets in einer Struktur ohne Andockrecht erscheinen als Struktur ohne Namen. Der Vermögensverlauf wird nur auf diesem Gerät gespeichert, PC und Handy haben also getrennte Kurven. Der Spielserver erneuert die Asset-Liste einmal pro Stunde. Wer vorher auf Aktualisieren drückt, sieht die Uhrzeit der nächsten Erneuerung.' },
    { id: 'draw', h: 'Zeichnen und geteilte Räume',
      steps: [
        'Der Stift links auf der Karte öffnet die Zeichenwerkzeuge. Linien und Pfeile rasten an Systemen ein, und Zeichnungen bleiben beim Verschieben und Zoomen an ihrem Platz. Der Kreis umschließt den aufgezogenen Rahmen, sodass jedes System im Rahmen im Kreis liegt. Rechteck und Dreieck folgen demselben Rahmen.',
        'Oben auf das Personen-Symbol klicken und <b>Raum erstellen</b> wählen, um einen Raumcode zu bekommen. Code oder Link verschicken, und alle zeichnen auf derselben Karte.',
        'Solange man im Raum ist, zeigt das Symbol die Zahl der Teilnehmer. Zeichnungen laufen mit dem Raumcode verschlüsselt über ein öffentliches Relay, das nichts speichert.'
      ],
      img: ['draw'],
      tip: 'Betreibt die Allianz ein eigenes Relay, dessen wss://-Adresse im Raumfenster unter <b>Eigenes Relay</b> eintragen.' },
    { id: 'login', h: 'Login (optional)',
      p: ['Karte, Routen, öffentliche Preise und Rechner funktionieren ohne Anmeldung. Persönliche Assets, Wallet-Transaktionen und Verträge erfordern EVE SSO und die jeweiligen Berechtigungen.'],
      steps: [
        'Oben <b>EVE-Login (optional)</b> drücken. Das Fenster zeigt, was gelesen wird und wie es ohne Login geht. <b>Mit EVE Online anmelden</b> öffnet die Anmeldeseite von Fenris.',
        'Auf der Seite von Fenris den Charakter wählen und die acht Berechtigungen bestätigen, danach geht es zurück zur Karte. Der Knopf zeigt jetzt den Namen des Charakters.',
        'Im selben Fenster lassen sich Charaktere hinzufügen oder wechseln. <b>Abmelden</b> entfernt einen Charakter und widerruft sein Token bei Fenris.'
      ],
      list: [
        '<b>Standort</b>: Solange der Charakter online ist, markiert die Karte sein System, und <b>Ab meinem Standort</b> im Routenfenster setzt den Start. Warnungen bis 3 Sprünge zählen dann ab dem Standort. Ist der Zielscheiben-Knopf links auf der Karte (<b>Meinem Standort folgen</b>) an, springt die Karte bei jedem Sprung zu dir. Er ist anfangs an; noch einmal drücken schaltet ihn aus.',
        '<b>Nach Hause</b>: Jeder Charakter hat ein Heimatsystem. Ein System auf der Karte oder in der Kette rechts anklicken und <b>Als mein Zuhause setzen</b> wählen, oder oben im Charaktermenü <b>Ändern</b> nutzen. <b>Nach Hause</b> im Routenfenster oder im Rechtsklickmenü der Karte sucht den Weg von deinem Standort nach Hause. Liegt das Zuhause im Wurmloch, nutzt es die Verbindungen des Ketten-Tabs: die Torroute bis zum Eingang, danach die Wurmlöcher der Reihe nach mit ihren Signaturen.',
        '<b>Schiff, Skills, Erschöpfung</b>: Das Fenster Sprungroute bekommt die Schiffsklasse, die Stufe von Jump Drive Calibration und die Restzeit der Sprungerschöpfung. Die Gebühren im Markt-Tab nehmen Accounting und Broker Relations aus den Skills; <b>Meine Skills laden</b> unter Gebühren liest sie neu. <b>Mein Ansehen laden</b> fragt nach einer weiteren Berechtigung und trägt dann das Ansehen bei Corp und Fraktion des Hub-Besitzers ein.',
        '<b>Wegpunkte</b>: Jede Route bekommt <b>An den Autopiloten im Spiel senden</b>, und <b>Im Spiel Kurs setzen</b> im Rechtsklickmenü schickt ein einzelnes System. Routen mit Wurmloch-Abschnitten lassen sich nicht senden.',
        '<b>Killmails</b>: Die Kampfanalyse zeigt die eigenen letzten Kills und Verluste und dazu die, die zum gewählten Kampf passen.',
        '<b>Marktaufträge</b>: <b>Meine Aufträge</b> im Markt-Tab übernimmt die Aufträge aus dem Spiel und prüft alle 5 Minuten, ob man vorne liegt oder unterboten wurde. Die Schaltfläche oben in <b>Meine Aufträge</b> schaltet die Unterbietungs-Hinweise ab. Aufträge für denselben Artikel am selben Ort, die sich nur im Preis unterscheiden, stehen in einer Zeile; ein Klick klappt sie auf. Im Orderbuch sind die eigenen Aufträge umrandet und mit <b>Meins</b> markiert. <b>Meine Assets</b> liest dieselben Aufträge, um Gegenstände in Verkaufsaufträgen und die Treuhand der Kaufaufträge mitzuzählen.',
        '<b>Assets und Wallet</b>: Meine Assets und Transaktionen im Markt-Tab und die Ebene <b>Meine Assets</b> auf der Karte. Dieser Zugriff wird beim ersten Öffnen eigens bestätigt und liest auch die Namen der Strukturen, in denen Assets liegen.'
      ],
      tip: 'Tokens bleiben auf diesem Gerät und gehen nur an Fenris. Die Berechtigung für Ansehen wird nur über „Mein Ansehen laden“ unter Gebühren erfragt. Auch der Asset- und Wallet-Zugriff wird erst beim ersten Öffnen von Meine Assets oder Transaktionen erfragt. Keine Berechtigungen für Mail, Kontakte oder Corporation. Ohne Login gibt man Start, Schiff, Stufe und Erschöpfung selbst ein und trägt für Meine Aufträge den Preis auf der Artikelseite ein.' },
    { id: 'save', h: 'Speichern, Web und Desktop-App',
      list: [
        '⚙ → Kompakte UI klappt auf dem Handy Menü und Details ein. Die Suche bleibt sichtbar. Über ☰ Menü und die untere Taste lassen sich beide getrennt öffnen. Die Auswahl bleibt auf dem Gerät. Unten sind Standardansicht und kompakte Ansicht zu sehen.',
        'Lesezeichenfarben, gemiedene Systeme, gespeicherte Routen, Zeichnungen und Einstellungen bleiben auf diesem Gerät.',
        'Die Webseite lädt beim Öffnen frische Daten und danach alle 5 Minuten (Thera und Turnur alle 5 Minuten, die ESI-Zahlen stündlich); die Killmail-Zahlen werden alle 3 Stunden neu berechnet. Nach einem Besuch öffnet die Seite auch ohne Netz, mit den Daten dieses Besuchs. Über das Browsermenü lässt sich die Seite als App installieren (am Handy: Zum Startbildschirm). Bei langsamer Verbindung erscheint nach 4 Sekunden die gespeicherte Seite.',
        'Die Desktop-App (Windows, macOS, Linux) macht es genauso, liest alle 30 Minuten 90 Tage Killmails auf dem PC und startet offline mit den letzten Daten.',
        'Die Sprache wird oben rechts gewechselt: Koreanisch, Englisch, Russisch, Japanisch, Deutsch, Spanisch und Französisch.',
        'Das Zahnrad oben öffnet die <b>Einstellungen</b>. Dort wechselt das <b>Farbthema</b> zwischen Graphit, Klassisch und Hell (ein helles Thema für den Tag), mit einer Akzentfarbe aus einer der vier Imperiumsfraktionen und dem <b>Farbenblindheitsmodus</b>, der Sicherheit in Blau (Highsec), Orange (Lowsec) und Violett (Nullsec) zeigt. Die <b>Textgröße</b> (Groß, Größer) vergrößert die Schrift in den Fenstern und die Namen auf der Karte. <b>Mausrad-Zoom umkehren</b> dreht die Richtung des Mausrads um. Unter <b>Wichtige Namen</b> lässt sich eine eigene Sprache für System-, Regions-, Gegenstands- und Schiffsnamen wählen, etwa eine koreanische Oberfläche mit englischen Namen. Die Suche versteht beide Sprachen.',
        '<b>Anzeigen</b> im selben Fenster blendet ungenutzte Kartenmodi, Ebenen und Karten einzeln aus. <b>Einfach</b> behält Sicherheit, Souveränität, Route und Legende, <b>Alles zeigen</b> holt alles zurück. Was aus ist, lädt auch nichts: Ohne Thera, Turnur und das Wurmloch-Fenster wird EVE-Scout nicht gefragt, ohne FW werden FW-Statistik, Milizranglisten und Aufstandsstatus nicht abgefragt. FW-Meldungen und die FW-Zeilen der Systemkarte entfallen ebenfalls. Sind alle Ebenen aus, verschwindet auch ihr Kasten.'
      ],
      img: ['phone', 'compact'],
      tip: 'Ist eine neue Version da, wird die Versionsanzeige neben dem Namen in der Desktop-App orange; ein Klick lädt sie herunter.' },
    { id: 'faq', h: 'Fragen',
      qa: [
        ['SmartScreen warnt beim Start der Windows-App.', 'Die App ist noch nicht codesigniert. <b>Weitere Informationen</b> und dann <b>Trotzdem ausführen</b> wählen. Jedes Release nennt SHA256-Prüfsummen zum Vergleichen. Ab 2.7.0 tragen die Dateien auch eine Build-Provenienz von GitHub Actions: <code>gh attestation verify</code> zeigt, dass sie aus dem Quellcode des Repositorys gebaut wurden.'],
        ['macOS öffnet die App beim ersten Mal nicht.', 'Die App ist nicht von Apple notarisiert. In <b>Systemeinstellungen</b> → <b>Datenschutz &amp; Sicherheit</b> auf <b>Dennoch öffnen</b> klicken. Im Terminal geht es mit <code>xattr -dr com.apple.quarantine /Applications/CatsEye.app</code>.'],
        ['Statt LIVE steht „vor 40 Min.“ da.', 'Nach 15 Minuten zeigt das Abzeichen das Alter der Daten. Das Aktualisieren-Symbol drücken. Während der täglichen ESI-Downtime um 11:00 UTC kann das scheitern; die Karte nutzt dann die letzten Daten.'],
        ['Meine Zitadelle zählt nicht als andockbar.', 'Zugriffsrechte auf Strukturen werden auch mit Login nicht gelesen, daher zählen nur NPC-Stationen von selbst. Rechtsklick → <b>Als andockbar markieren</b> nutzen.'],
        ['Neben einem Preis steht ein !', 'Er liegt weit weg von den echten Abschlüssen der letzten Woche, meist ein kleiner Lockauftrag.'],
        ['Wie kommt mein Banner in die App?', 'Corporations und Allianzen, Websites rund um EVE, YouTube-Kanäle und Streams sind willkommen. Ein Bild in 1200×200 mit Link oder Chatkanal im Spiel an <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a> schicken.'],
        ['Wohin mit Fehlern und Ideen?', 'Per Mail im Spiel an Enso Mighty oder an <a href="mailto:evecatseye@gmail.com">evecatseye@gmail.com</a>. Am PC öffnet ein Klick auf die Mailadresse unten links das Fehlerformular im Hinweisfenster, dort stehen Fehler, Vorschlag, Anfrage und Sonstiges zur Wahl. Auf Handys öffnet der Reiter <b>Hinweise · Patchnotes · Fehler</b> über der Legende unten links auf der Karte dasselbe Fenster, und ein Tipp auf die Mailadresse führt ebenfalls zur Fehlermeldung.']
      ] }
  ]
};
