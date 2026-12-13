# Sankt Olof · Eine Kirche begehen

Eine im Browser begehbare **interpretative Rekonstruktion des heutigen Bauzustands** der Sankt Olofs kyrka in Sankt Olof, Österlen / Skåne, Schweden. Eigenständiges Projekt von genaiedu; keine offizielle Vermessung der Kirchengemeinde.

- Anwendung: https://genaiedu.github.io/sankt-olof-3d/
- Religionsregister: https://genaiedu.github.io/LearningApps/heft65wl2.html#religion
- [Rekonstruktionsnachweis und Quellen](docs/RECONSTRUCTION.md)
- [Blender-Original](blender/sankt-olof.blend) · [weboptimiertes GLB](public/assets/sankt-olof.glb)

[Westgiebel im Detail](https://genaiedu.github.io/sankt-olof-3d/?blick=westgiebel) · [Frontalaufnahme von Hans A. Rosbach](https://commons.wikimedia.org/wiki/File:St_Olofs_kyrka_20090622-46.JPG)

## Licht im Kirchenraum

[Langhaus bei Nacht](https://genaiedu.github.io/sankt-olof-3d/?blick=nave&datum=2026-12-13&zeit=23:00&wetter=sonne) · [Chor bei Nacht](https://genaiedu.github.io/sankt-olof-3d/?blick=choir&datum=2026-12-13&zeit=23:00&wetter=sonne) · [Langhaus am Mittag](https://genaiedu.github.io/sankt-olof-3d/?blick=nave&datum=2027-03-21&zeit=12:00&wetter=sonne)

Jede der sieben Messingkronen beleuchtet ihren Abschnitt des Gewölbes und den Gang darunter. Die Lichtquelle sitzt zwischen den beiden Kerzenringen. Auf den beiden siebenarmigen Leuchtern brennen bei Tag und Nacht alle 14 Kerzen. Pro Leuchter teilen sie sich eine Lichtquelle. Die beiden Kerzen auf dem Altartisch und die neun am Annenaltar, Marienaltar, Trinitätsaltar, an der Kanzel und am Taufstein leuchten einzeln. Auf dem Adventskranz richtet sich die Zahl der brennenden Kerzen weiterhin nach dem Adventssonntag. An Lucia kommt die Lichterkrone in der Vorhalle hinzu. Ein Teil des warmen Lichts fällt vom hellen Gewölbe diffus auf die Bänke und den Boden zurück. Die Anwendung berechnet diese Verteilung einmal beim Laden und passt die Helligkeit an die Kronleuchter an. Die Lichtstärken und Reichweiten sind gestalterische Annäherungen.

Beim Laden berechnet die Anwendung aus Lage, Ausrichtung und Größe der 14 Fenster ein räumliches Raster für das diffuse Himmelslicht. Dieses Licht folgt Wetter und Sonnenhöhe und erlischt nachts. Direkte Sonnenstrahlen und Mondlicht nutzen weiterhin die Schattenkarte. Die bemalten Bildfelder und die Metalloberflächen reagieren auf das einfallende Licht. Beide Grafikfassungen nutzen dieselben Lichtquellen und dasselbe Raster.

## WebGPU im Vergleich

Die [WebGPU-Testfassung](https://genaiedu.github.io/sankt-olof-3d/webgpu.html) lädt dasselbe Blender-Modell und nutzt dieselbe Flugroute, Uhr und Musik. Das Startfenster nennt die verfügbare Grafiktechnik. Falls sich WebGPU nicht initialisieren lässt, startet die Testseite mit WebGL 2. Die [reguläre Fassung](https://genaiedu.github.io/sankt-olof-3d/) bleibt bei WebGL 2. Ihre gespeicherten Einstellungen sind von der Testfassung getrennt.

Ein Klick auf die Bildrate öffnet die Auflösung, den längsten Bildabstand im letzten Messfenster von rund 1,5 Sekunden und den Wechsel zur anderen Grafiktechnik. Mit **G** lässt sich die Anzeige ein- und ausblenden. Bei 60 Bildern pro Sekunde beträgt der ideale Bildabstand etwa 16,7 Millisekunden. Einzelne lange Abstände können kurzes Ruckeln erklären. Nach dem Laden und bei einem Wechsel der Qualität kann das erstmalige Berechnen der Grafikeffekte länger dauern.

Vor dem Rundflug zeichnet die Anwendung sechs kleine Ansichten hinter dem Ladebild. Der Browser bereitet dabei die Innenausstattung, die beweglichen Türbeschläge und das Fensterlicht vor. Die Musik und die Filmzeit starten anschließend. Für einen [Test des ersten Einflugs](https://genaiedu.github.io/sankt-olof-3d/webgpu.html?grafik=webgl&t=57&datum=2026-12-13&zeit=08:00&wetter=sonne&kino=1) die Bildrate aufklappen und die Werte beim Absinken am Westgiebel und bei der Türöffnung verfolgen.

Für den direkten Vergleich am selben Gerät eignen sich der [Überflug mit WebGPU](https://genaiedu.github.io/sankt-olof-3d/webgpu.html?datum=2026-06-05&zeit=11:00&wetter=sonne) und der [Überflug mit WebGL 2](https://genaiedu.github.io/sankt-olof-3d/webgpu.html?grafik=webgl&datum=2026-06-05&zeit=11:00&wetter=sonne). Die beiden Fassungen nacheinander bei gleicher Fenstergröße und Grafikqualität starten. Die automatische Auflösung kann sich je nach Auslastung ändern. Die WebGPU-Fassung verwendet Multisampling zur Kantenglättung und eigene Materialien für Licht, Wetter und Sternenhimmel. Die zusätzliche Kontaktverschattung und der Lichtsaum der hohen WebGL-Stufe sind in der Testfassung nicht aktiv.

`npm run build` erzeugt beide HTML-Seiten und gemeinsame Medien unter `dist/`. Mit `npm run preview` lassen sich beide Fassungen lokal vergleichen.

## Bedienung

[Der Film](https://genaiedu.github.io/sankt-olof-3d/) öffnet zunächst die Startauswahl. Standard sind das aktuelle Datum und die aktuelle Uhrzeit in Sankt Olof sowie automatisches Wetter. Mit „Wetter laden und starten“ gibst du den einmaligen Abruf bei Open-Meteo frei. „Ohne externe Daten starten“ verwendet ein regionales Jahreszeitenmodell. Vor einer Entscheidung läuft weder die Filmzeit noch die Musik. Die separate Wikimedia-Fotostrecke benötigt weiterhin eine eigene Freigabe. Während das 3D-Modell lädt, erscheint eine Außenaufnahme der Kirche. Danach begleiten kurze Einblendungen die Kamera. Ein Titel nennt das Motiv und ein kurzer Satz erklärt ein sichtbares Detail. Die Texte folgen dem Sonnenstand und dem gewählten Festtag. Wechselt die Lichtphase mitten in einer Einblendung, bleibt die Formulierung zeitlich neutral. Die Bedienelemente erscheinen bei Mausbewegung, Tastendruck oder Berührung und verschwinden während des Flugs wieder.

- Ein Klick ins Bild, **F** oder das Vollbildsymbol aktiviert das Browser-Vollbild, sofern das Gerät es unterstützt. Eine bereits erteilte Freigabe für automatisches Vollbild wird genutzt. Mit **Esc** verlässt man das Vollbild.
- Die **Leertaste** pausiert den Film und setzt ihn fort. **T** schaltet die Titel aus und wieder ein. [Ohne Titel starten](https://genaiedu.github.io/sankt-olof-3d/?titel=0).
- **M** schaltet die Musik ein oder aus. Sperrt der Browser den Ton beim Öffnen, lässt er sich über „Musik an“ oder einen Klick ins Bild freischalten. Die Musik folgt bei Pausen und beim Fortsetzen der Filmzeit.
- Bei **Grafikqualität → Automatisch** passt sich die interne Auflösung während des Flugs an die Bildrate an. Auf großen Bildschirmen liegt die Obergrenze bei 1,6 Millionen Bildpunkten. Nach zwei langsamen Sekunden sinkt die Auflösung stufenweise. Nach zwölf flüssigen Sekunden kann sie wieder steigen. Die Einstellungen **Hoch** und **Sparsam** verwenden eine feste Auflösung pro Fenstergröße.
- [Der Vorführmodus](https://genaiedu.github.io/sankt-olof-3d/?kino=1) verändert keine gespeicherten Einstellungen. Bei Direktlinks zu Standpunkten ist die gewünschte Ansicht vorausgewählt. Ein Wechsel zum Rundflug ist im selben Fenster möglich.

Drei Rundflüge zeigen in neun Minuten genau 24 Stunden ab der gewählten schwedischen Ortszeit. Bei einer Zeitumstellung gilt die verstrichene Zeit, sodass die Ortsuhr zum Schluss eine Stunde vor oder hinter der Startzeit liegen kann. Zuerst geht es durch das Westportal hinein und durch das Südportal hinaus. Beim zweiten Flug folgt die Kamera einer anderen Außenroute und kehrt durch die Vorhalle zurück. Im nördlichen Schiff schwenkt sie zur Orgel. Der [dritte Rundflug](https://genaiedu.github.io/sankt-olof-3d/?t=360) beginnt nach sechs Minuten. Er steigt am Westgiebel auf, folgt dem First, umrundet den Glockengiebel und führt über die niedrigeren Dächer im Osten zurück zum Kirchhof. Am Ende steht man vor dem Westportal auf 1,66 m Augenhöhe und kann selbst weitergehen.

Das Tempo der Uhr passt sich dem Sonnenstand an. Beide Wege durchs Langhaus schließen einen Abschnitt im Freien ein. Einmal liegt dieser Abschnitt mit dem Kirchenbesuch im Tageslicht, einmal im Dunkeln. Die Reihenfolge ergibt sich aus der Startzeit. Rund um Mittsommer nutzt der Film die dunkelste Dämmerung. Die Uhr läuft ohne Sprünge vorwärts. Die Musik bestimmt weiterhin das Tempo der Kamera.

[Beispiel mit klarer Winternacht](https://genaiedu.github.io/sankt-olof-3d/?datum=2026-12-13&zeit=05:00&wetter=sonne) · [Direkt zum Dachflug](https://genaiedu.github.io/sankt-olof-3d/?datum=2026-12-13&zeit=05:00&wetter=sonne&t=360). Nachts öffnet sich der Blick über dem First, am Giebelkreuz und beim Rückflug von Osten. Die Kamera blickt weiterhin auf die Sakristei und den Grundriss hinab.

Die Flügel am [Westportal](https://genaiedu.github.io/sankt-olof-3d/?t=74), in der [Vorhalle](https://genaiedu.github.io/sankt-olof-3d/?t=145) und am [Südportal](https://genaiedu.github.io/sankt-olof-3d/?t=233) öffnen sich beim Anflug und schließen sich nach der Durchquerung. Auch beim freien Gehen öffnen sie sich von beiden Seiten. Wer im Durchgang stehen bleibt, hält die Tür offen.

Die Kamera gleitet normalerweise ohne Fotopausen durch die Kirche. Nur nach Auswahl von „Fünf Originalfotos im Film einblenden“ geht die 3D-Ansicht bei jedem Wetter an fünf Stellen in eine Originalaufnahme über und kehrt in die Szene zurück. Die Seite prüft die Bilder vor dem Start. Ist eine Aufnahme nicht verfügbar, bleibt die Kamera an dieser Stelle in Bewegung. Die Links führen jeweils zum Anflug auf das Motiv.

[Kirchhof](https://genaiedu.github.io/sankt-olof-3d/) · [Langhaus](https://genaiedu.github.io/sankt-olof-3d/?t=86) · [Hochaltar](https://genaiedu.github.io/sankt-olof-3d/?t=104) · [Glockengiebel](https://genaiedu.github.io/sankt-olof-3d/?t=164) · [Kanzel](https://genaiedu.github.io/sankt-olof-3d/?t=249)

Die Seite liefert diese fünf Bilder selbst aus. Die Bildausschnitte richten sich nach dem Bildschirm. Beim Gehen führen zwei schmale Wege seitlich an der Kniebank vorbei.

Ist WebGL 2 deaktiviert, bietet die Startseite einen ausdrücklich zu startenden Fotofilm ohne veränderliches Wetter an. Die 18 Einstellungen verwenden ausschließlich lokale Aufnahmen der Kirche mit Bildnachweisen unter „Quellen & Modell“. Auch hier funktionieren Vollbild, Pause und Titel. Die freie Begehung und Direktansichten benötigen WebGL 2.

„Selbst erkunden“ beendet die Führung vorzeitig. Beim Scrollen zur Fotostrecke oder beim Wechsel in einen anderen Tab pausiert die Fahrt. Über „Flug fortsetzen“ geht es weiter. Freigaben für externe Fotos gelten nur für diesen Besuch und lassen sich in der Fotostrecke widerrufen. Vorher lädt die Seite keine Bilder von Wikimedia.

Außen: ziehen und zoomen. Dreizehn Standpunkte führen nach außen, ins Langhaus, zum [Hochaltar](https://genaiedu.github.io/sankt-olof-3d/?blick=choir), zur [Kreuzigung im Mittelschrein](https://genaiedu.github.io/sankt-olof-3d/?blick=altarbild), [zum Taufstein](https://genaiedu.github.io/sankt-olof-3d/?blick=font), [zum Glockengiebel](https://genaiedu.github.io/sankt-olof-3d/?blick=giebel), [zum Trinitätsaltar](https://genaiedu.github.io/sankt-olof-3d/?blick=altar), [zur Kanzel](https://genaiedu.github.io/sankt-olof-3d/?blick=kanzel), [in die Vorhalle](https://genaiedu.github.io/sankt-olof-3d/?blick=vorhalle), [vor die Orgel](https://genaiedu.github.io/sankt-olof-3d/?blick=orgel) und [zum Spieltisch](https://genaiedu.github.io/sankt-olof-3d/?blick=spieltisch). „Frei begehen“ startet vor dem mittigen Westportal. Im Gehmodus: ↑/↓ oder W/S gehen vorwärts/rückwärts; ←/→ oder A/D drehen weich, solange die Taste gehalten wird. Loslassen stoppt die Drehung sofort. Im Bild ziehen zum Umsehen; optional „Maus koppeln“ und Escape zum Lösen. Auf Touchgeräten funktioniert das Steuerkreuz entsprechend. Standort und Blickrichtung erscheinen in einem schematischen Grundriss.

[Der Sternenhimmel am 13. Dezember 2026 um Mitternacht](https://genaiedu.github.io/sankt-olof-3d/?blick=sterne&datum=2026-12-13&zeit=00:00&wetter=sonne) öffnet den Blick vom Kirchhof nach Norden. Bei klarem Wetter sind die Sternbilder zu erkennen, sobald die Sonne tiefer als 18° unter dem Horizont steht. Im Zeitraffer drehen sich die Sterne um den nördlichen Himmelspol. Die Daten sind lokal enthalten.

### Wetter und Ortszeit

Für heute kombiniert die Wetterautomatik nach Freigabe den aktuellen Wetterbericht mit stündlichen Modellwerten für die folgenden Stunden. Bei abweichender Startzeit verwendet sie die zugehörigen Stundenwerte. Zurückliegende Tage werden über die jüngsten Modellläufe bzw. das [Wetterarchiv](https://open-meteo.com/en/docs/historical-weather-api) abgerufen. Der Dienst erhält IP-Adresse, Zeitraum und Koordinaten der Kirche. Der Standort des Besuchers wird nicht abgefragt. Künftige Starttage und feste Wetterlagen lösen keinen Abruf aus.

Wetterdaten von [Open-Meteo](https://open-meteo.com/) unter [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), bearbeitet und für die Szene interpoliert. Für künftige Termine, bei fehlender Freigabe und bei Ausfällen wird ein regionaltypischer Verlauf lokal erzeugt. Grundlage ist ein Tagesdatenexport für den Kirchenstandort (55,63489° N, 14,12213° O, ausgegebene Rasterzelle 55,75° N, 14,0° O, 1991–2020). Je Kalendertag werden die 15 umliegenden Tage einschließlich des Zieltags ausgewertet. Das Modell nutzt Mittelwerte für Temperatur, Wolkenanteil und Tageshöchstwind sowie Häufigkeiten von Niederschlag und Schnee. Zeitpunkt und Stärke einzelner Schauer sind illustrativ. Das Ergebnis ist keine Vorhersage. Zur Neuberechnung von `src/climate.json` dient `node tests/derive-climate.mjs export.json` mit einem Open-Meteo-Export vom 01.01.1991 bis 31.12.2020, Zeitzone Europe/Stockholm, Wind in m/s und Tagesvariablen `temperature_2m_mean,cloud_cover_mean,wind_speed_10m_max,precipitation_sum,snowfall_sum`.

Unter **Datum & Wetter** können die Besucher während der Fahrt auch eine feste Wetterlage wählen. „Film“ kehrt zur Startauswahl zurück. „Aktuelles Wetter laden“ aktiviert nach einem ausdrücklichen Klick den Abruf aktueller Daten alle 15 Minuten. Der Film behält dabei seinen Zeitraffer. Eine andere Wetterwahl beendet die laufenden Abrufe. Im freien Rundgang sind Datum, Uhrzeit und Zeitraffer einstellbar. Auch ein Link mit `?wetter=live` umgeht die Startentscheidung nicht.

### Wunschdatum und Festschmuck

Im Menü **Datum & Wetter** lässt sich während der Fahrt und beim Erkunden ein Wunschdatum eingeben oder ein Fest des gewählten Jahres auswählen. Im Film bleiben Position und Musik erhalten, während die Sonnenbahn, die Untertitel und der Schmuck zum neuen Starttag wechseln. **Festschmuck bei Tageslicht ansehen** öffnet die freie Ansicht im Chor um 12 Uhr. Der Schmuck für Lucia hängt in der Vorhalle. Ein Wechsel des Datums beendet den Live-Abruf und löst keine externe Abfrage aus.

### Innenraum

- Die Standpunkte 15 und 16 zeigen die [Malereien der Ostwand](https://genaiedu.github.io/sankt-olof-3d/?blick=fresken&zeit=12:00&wetter=sonne) und das [Gewölbe im Chor](https://genaiedu.github.io/sankt-olof-3d/?blick=gewaelbe&zeit=12:00&wetter=sonne). Die Rippen und die Zeichnung der Ranken sind Annäherungen an die Fotos.
- Die Standpunkte 17 bis 20 führen zum [Marienaltar](https://genaiedu.github.io/sankt-olof-3d/?blick=maria), zur [Madonna](https://genaiedu.github.io/sankt-olof-3d/?blick=madonna), zur [Olofsfigur](https://genaiedu.github.io/sankt-olof-3d/?blick=olof) und zum [Annenaltar](https://genaiedu.github.io/sankt-olof-3d/?blick=anna). Die Anordnung folgt dem [Kirchenführer](https://www.kyrkoguiderlundsstift.se/skane_049_text.html). Die Figuren sind fotografisch texturierte Reliefs. Die vier Flügeltüren des Marienaltars mit je zwei Heiligen sowie die Taube über Maria folgen der [Gesamtaufnahme von Gunnar Bach Pedersen](https://commons.wikimedia.org/wiki/File:St_Olof_Mariaalter.jpg). Die Öffnungswinkel und Reliefhöhen sind geschätzt.

### Bäume im Jahreslauf

Der Standpunkt **Bäume im Jahreslauf** zeigt dieselbe Krone [in der Blüte](https://genaiedu.github.io/sankt-olof-3d/?blick=baeume&datum=2026-06-05&zeit=12:00&wetter=sonne), [mit Herbstlaub](https://genaiedu.github.io/sankt-olof-3d/?blick=baeume&datum=2026-10-15&zeit=12:00&wetter=sonne) und [im Winter](https://genaiedu.github.io/sankt-olof-3d/?blick=baeume&datum=2026-12-13&zeit=12:00&wetter=sonne). In der freien Ansicht und während der 24 Filmstunden steuert das schwedische Ortsdatum den Bewuchs. Die typischen Zeitfenster sind geschätzt. Wind, Regen und Schneedecke wirken zusätzlich auf die Pflanzen.

Am [7. Juni 1749](https://sv.wikisource.org/wiki/Carl_von_Linn%C3%A9s_resa_till_Sk%C3%A5ne_1749:_7_juni) beschrieb Carl von Linné einen Eschenkranz um den Kirchhof von Sankt Olof. [Luftbild](https://commons.wikimedia.org/wiki/File:1256S-t_Olof_kyrka.jpg) und [Südansicht](https://commons.wikimedia.org/wiki/File:St_Olof_ydre1.jpg) geben Hinweise auf die unterschiedlichen Kronenformen. Die heutige Art jedes Baums ist offen.

- Die Nord- und Westseite orientiert sich an [Eschen](https://www.skogen.se/glossary/ask/). Auf die dunkelvioletten Blüten an kahlen Zweigen folgen [später Austrieb und früher Laubfall](https://www.skogen.se/svenska-trad/ask-0/).
- Für die übrigen Laubbäume dient die [Schwedische Mehlbeere](https://www.skogskunskap.se/aga-skog/fakta-om-skogen/tradslag-i-vara-skogar/oxel/) als Vorbild. Weiße Blüten im Mai und Juni, orangerote Früchte ab September, einzelne bis in den Winter. Solche Baumreihen sind in der Region etwa auf dem [Kirchhof von Östra Vemmerlöv](https://regionmuseet.se/wp-content/uploads/2020/12/R2017_003.pdf) dokumentiert. Die Übertragung auf Sankt Olof ist eine Modellannahme.
- Die niedrigen Einfassungen, Sträucher und Nadelgehölze am Waldsaum sind im Modell immergrün. Die Blüten auf den Gräbern, das Gras und der Laubwald haben eigene Jahresverläufe.

### Sonne und Fenster

Die [Nordseite](https://genaiedu.github.io/sankt-olof-3d/?t=49&zeit=08:00&wetter=sonne) zeigt zwei Spitzbögen unter einem Rundfenster. Seitlich davon liegen zwei kleine, geschwungene Glasfelder. Die beiden hohen [Westfenster](https://genaiedu.github.io/sankt-olof-3d/?t=68&zeit=08:00&wetter=sonne) haben jeweils einen durchgehenden Spitzbogen mit einem geraden Mittelpfosten. Die Innenansicht [direkt hinter dem Westportal](https://genaiedu.github.io/sankt-olof-3d/?t=82&zeit=08:00&wetter=sonne) zeigt, wie sich die Laibungen zum Kirchenschiff hin weiten.

Datum und Uhrzeit gelten für die schwedische Ortszeit. Der Film rechnet intern mit verstrichener Zeit, auch am Wochenende der Zeitumstellung. Im Menü „Datum & Wetter“ stehen die geometrische Sonnenhöhe, der Azimut von Norden über Osten, Aufgang, Untergang und Tageslänge. Die Sonne folgt dem [Verfahren nach Meeus](https://gml.noaa.gov/grad/solcalc/calcdetails.html). Bei einem freien Horizont gilt eine geometrische Höhe von −50 Bogenminuten als Aufgang oder Untergang. Für die sichtbare Sonnenscheibe und das einfallende Licht ist eine mittlere atmosphärische Brechung berücksichtigt. Dämmerungsgrenzen liegen bei −6°, −12° und −18°.

Die [Nordwand auf OpenStreetMap](https://www.openstreetmap.org/way/33798741) (© OpenStreetMap-Mitwirkende) ergibt einen ungefähren Richtungswinkel von 85,1° zum Chor. Sonne, Mond, Wind und Lageplan verwenden diese Ausrichtung. Die Schattenkarte der Sonne berücksichtigt die Fensterlaibungen, Maßwerk und Hindernisse auch im Streulicht. Der [Blick ins Langhaus zur Mittagszeit](https://genaiedu.github.io/sankt-olof-3d/?blick=nave&datum=2027-03-21&zeit=12:00&wetter=sonne) zeigt ein Beispiel. Die Gebäudemaße, Bäume und Lichtstärken sind angenähert.

### Kirchenjahr

Im Advent stehen vier rote Kerzen auf einem Tannenkranz auf dem Altar. Die Zahl der Flammen wächst mit jedem Adventssonntag. Am 13. Dezember hängt in der Vorhalle zusätzlich die weiße Lichterkrone der Lucia. Beim zweiten Durchgang senkt sich der Blick auf den Festschmuck.

Der Schmuck ist eine freie Gestaltung für den gewählten Starttag. Er bleibt während aller drei Flüge gleich. Beim freien Erkunden lässt er sich über das Datum wechseln. Die Auswahlliste berechnet Ostern, Pfingsten, Mittsommer und Advent für das gewählte Jahr. [Lucia und dritter Advent](https://genaiedu.github.io/sankt-olof-3d/?datum=2026-12-13), [Weihnachten](https://genaiedu.github.io/sankt-olof-3d/?datum=2026-12-24), [Ostern](https://genaiedu.github.io/sankt-olof-3d/?datum=2027-03-28) und [Johannistag am Taufstein](https://genaiedu.github.io/sankt-olof-3d/?datum=2027-06-24&blick=font) sind direkt anwählbar. Freigaben und Fotoauswahl werden nie durch einen Link gesetzt.

Der Johannisschmuck erscheint am 24. Juni und am [Johannissonntag nach Mittsommer](https://www.svenskakyrkan.se/johannes-doparens-dag). Zum [Olofstag am 29. Juli](https://pilgrimsvagen.se/pilgrimsveckan-pa-osterlen/) erinnert eine Krone an den Namenspatron. Weitere Gestaltungsmotive gelten dem schwedischen Nationaltag, Erntedank und dem Allerheiligenwochenende. Die Platzierung und Gestaltung der Objekte sind nicht als fotografische Dokumentation der Gemeindepraxis zu verstehen.

Unter der 3D-Ansicht stehen **14 extern geladene Fotografien** in den Abschnitten Bau/Raum, Ausstattung und Archiv. Alle sind auf Commons als Public Domain oder CC0 ausgewiesen; drei historische Außenansichten von 1900 sind ausdrücklich als solche beschriftet. Quellen, Fotografen, Rechteverweise und Prüftag stehen im Metadatenmodul `src/photo-data.js`. Bilder erscheinen unbeschnitten und lassen sich vergrößern. Es wurden dafür keine Bilddateien heruntergeladen oder ins Repository aufgenommen. Der ältere, für die Blender-Modellherstellung dokumentierte lokale Quellenbestand bleibt davon getrennt; die Browser-Fotostrecke greift nicht mehr darauf zu.

Begleittexte besitzen getrennte Sachquellen. Der anschließende Zeitstrahl enthält acht ausgewählte Stationen mit einzeln sichtbaren Quellenlinks (`src/history-data.js`). Unsicherheiten bleiben kenntlich: etwa die unterschiedliche Langhausdatierung im Kirchenführer (15. Jahrhundert) und im archäologischen Bericht (14. oder 15. Jahrhundert). Die Zeitabstände sind ausdrücklich nicht maßstäblich. Es werden keine fehlenden Ereignisse, Künstlernamen oder präzisen Herstellungsjahre ergänzt.

## Lokal starten und prüfen

Node 22 oder neuer:

```sh
npm ci
npm run dev
npm test
npm run build
```

`npm test` prüft Modell, Kollisionen, Astronomie, Lenkung, Foto-Metadaten und alle drei Flugkurven in 25-ms-Abständen inklusive Portalreihenfolge, begrenzter Blickdrehung, Augenhöhe und exakt einem vergangenen Tag. Zusätzliche Tests `node tests/browser.mjs`, `node tests/photos-browser.mjs` und `node tests/flight-browser.mjs` verwenden einen separat installierten Playwright-Testbrowser (`PLAYWRIGHT_MODULE`, optional `CHURCH_URL`). Der Fototest prüft alle 14 echten Bildabrufe sowie Einwilligung/Widerruf; der Flugtest lässt die vollständigen neun Minuten ablaufen und betritt anschließend mit den Pfeiltasten das Portal. Screenshots liegen unter `/private/tmp/church-graphics-qa`, `/private/tmp/church-photos-qa` und `/private/tmp/church-flight-qa` (mit `CHURCH_QA_DIR` änderbar). Diese Browserprüfungen gehören nicht zum Pages-Build.

`dist/` enthält ausschließlich die veröffentlichte Anwendung. Schriften, Three.js, SunCalc, Meshopt-Decoder, HDR-Umgebung und Modell kommen vom gleichen Ursprung; kein Font-, Skript- oder Material-CDN. Nur ausdrücklich freigegebene Galeriefotos werden von `upload.wikimedia.org` und `thumb.wikimedia.org` geladen, mit `no-referrer`. Die Wetterautomatik nutzt nach Freigabe `api.open-meteo.com` oder `archive-api.open-meteo.com`. Laub, Gras und Wolken entstehen lokal. Es gibt keine Analyse, Anmeldung oder Serverdatenbank. Darstellungspräferenzen und Datum werden bei verfügbarer Speicherung lokal gemerkt; die externe Bildfreigabe wird nicht gespeichert.

## In Blender bearbeiten und neu exportieren

Blender 5.2.2 LTS wurde tatsächlich zur Geometrie- und Materialerstellung verwendet. Die gepackte `.blend`-Datei enthält das Grundmodell und zwei Autorenkameras. Die quelloffene, deterministische Szenenerzeugung steht in `blender/build_church.py`. Alle Materialkarten liegen unter `blender/textures/`.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --python-exit-code 1 --python blender/build_church.py
npx gltf-transform optimize /private/tmp/sankt-olof-detailed.raw.glb public/assets/sankt-olof.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --palette false --join false
npm test
npm run build
```

Der Blender-Export erzeugt auch die Kollisions- und Landschaftsdaten. Der rohe Export bleibt lokal und wird nicht versioniert. Meshopt und WebP reduzieren die Datei ohne Geometrievereinfachung; UVs und Materialkarten bleiben erhalten. Die Szene wird nach Material und Innen-/Außenkategorie zusammengefasst. Die im Abschnitt „Ergänzungen für den Rundflug“ beschriebenen Details kommen zur Laufzeit hinzu. Die hohe Darstellung ergänzt Kontaktverschattung, Laubschatten und einen zurückhaltenden Lichtsaum; die sparsame Darstellung reduziert Laub und Gras und lässt diese Nachbearbeitung aus. Fensterbeleuchtung und Belichtung passen sich beim Betreten des Gebäudes an.

## Veröffentlichung

GitHub Pages mit „GitHub Actions“ als Quelle. `pages.yml` führt Kollisions-/Assetprüfungen und den Vite-Build aus und veröffentlicht ausschließlich `dist/`. Blender muss beim Webdeploy nicht installiert sein. Der Anwendungspfad ist relativ und funktioniert unter `/sankt-olof-3d/`.

## Genauigkeit und Rechte

Das Modell ist **kein Scan und keine metrisch genaue Replik**. Fotorealistisches PBR-Material kann die fehlende Vermessung nicht ersetzen. Alle Maße sind geschätzt, kleine Formen und Malereien vereinfacht. Die Altarfronten sind ausdrücklich gekennzeichnete fotografische Flächen. Kirchhof, Bäume und Gräber sind hypothetisch. Die App zeigt diese Einschränkungen dauerhaft und bietet 14 lizenzierte Bildreferenzen zum Vergleich sowie den Link zum offiziellen 360°-Rundgang.

Programmcode: MIT. Kombiniertes Blender-/GLB-Modell einschließlich der Rosbach-Fotoanpassungen: CC BY-SA 3.0. Referenzbilder behalten ihre individuellen Lizenzen. Poly-Haven-Materialien: CC0. Fira Sans und EB Garamond: SIL OFL. Siehe [Rechteübersicht](docs/LICENSES.md) und `public/licenses/`.

## Korrekturen vom 23. Oktober 2026

Die Nordwand des Chors besitzt wie die Südwand zwei Fenster; der mittlere Gewölbeansatz liegt auf geschlossenem Mauerwerk. Blender-Modell, Browsermodell und Kollisionsdaten wurden gemeinsam neu erzeugt. Die Änderung ist eine bewusste Anpassung der interpretativen Rekonstruktion, keine neu belegte historische Fensteranordnung.

Die Außenroute des zweiten Rundflugs liegt höher über den Baumkronen; nach dem Westportal folgt der Aufstieg zum Dach. Auch zwei knappe Stellen im ersten Rundflug sind weiter von den Bäumen abgerückt. Ein Test tastet alle drei vollständigen Kamerakurven alle 25 ms gegen die Kronenvolumen mit zusätzlichem Abstand für ausladende Blattflächen ab. Flugzeiten, Portalreihenfolge und Tagesablauf bleiben gleich.

Die zusätzliche Umgebungsverschattung berücksichtigt ausgeschnittene Blatt- und Grastexturen einschließlich der Windbewegung (`AlphaAwareSSAOPass`). Unsichtbare Teile der Pflanzenflächen schreiben keine falschen Tiefenwerte mehr und erzeugen keinen großflächigen dunklen Saum. `tests/alpha-ao-browser.mjs` prüft den tatsächlichen GPU-Normalen-/Tiefenpuffer mit einer ausgeschnittenen Textur und reproduziert zum Vergleich den Fehler des ursprünglichen SSAOPass. Aufruf wie bei den übrigen Browserprüfungen mit `PLAYWRIGHT_MODULE`.

Alle Wechsel zwischen Außen- und Innenbeleuchtung werden gemeinsam über etwa zwei Sekunden eingeblendet: Umgebungslicht, Himmelslicht, Belichtung und das diffuse Fensterlicht folgen demselben kontinuierlichen Übergang. Das gilt an West- und Südportal, bei Ein- und Ausflügen beider Touren, beim freien Gehen und beim Wechsel der Standpunkte. Ein Richtungswechsel setzt die laufende Anpassung ohne Sprung fort; die Geschwindigkeit ist unabhängig von der Bildrate. Die Innenraumerkennung schaltet dabei keinen Detailgrad um.

## Ergänzungen für den Rundflug · 12. Dezember 2026

Der Browser ergänzt das Blender-Grundmodell beim Laden. Der eigenständige GLB-Download enthält weiterhin den ursprünglichen Stand. Die drei dreiminütigen Fahrten zeigen zusammen 24 Stunden ab dem gewählten Startzeitpunkt. Für Schwenk und Neigung werden die Blickwinkel unabhängig vom Abstand zum Motiv interpoliert. Die Geschwindigkeit folgt an den Wegpunkten einer gemeinsamen Tangente.

- `src/arches.js` ersetzt Wände, Öffnungen und Maßwerk durch fließende Bogenprofile. Die Sockelzone endet beidseits der inneren Vorhallentür. [Südportal](https://genaiedu.github.io/sankt-olof-3d/?blick=portal) und [Westportal](https://genaiedu.github.io/sankt-olof-3d/?blick=westportal) haben bündige Schwellen.
- `src/portals.js` ergänzt die Türflügel und füllt den Raum bis zum spitzen Mauerbogen mit Putz. Der runde Abschluss im Westen und die abgerundeten Ecken im Süden orientieren sich an Außenaufnahmen. Die innere Tür, Beschläge und Bewegungsabläufe sind frei rekonstruiert.
- `src/glazing.js` lässt den Blick durch die 14 Fenster auf die modellierte Umgebung zu. Das Glas reflektiert je nach Blickwinkel und Tageslicht unterschiedlich stark. Die hohen Brüstungen und die Orgel begrenzen die Sicht je nach Standort.
- `src/vaults.js` bildet die acht Gewölbekappen und ihre Rippen mit den ursprünglichen Wandanschlüssen nach. Die Fugen folgen dem Verlauf der Rippen.
- `src/architecture.js` ergänzt Gesimse, Rinnen, Fallrohre, Portale, eine Holzdecke in der Vorhalle und Ausstattungsdetails. Die Maße und Ausführungen sind gestalterische Annahmen.
- `src/fittings.js` ersetzt beim Laden die ältere Giebelfront und den Trinitätsaltar. Die Schallöffnung liegt zwischen etwa 52 und 72 Prozent der Höhe bis zur Metallhaube. Ihr hölzerner Ring schließt oben an den Spitzbogen und unten an die beiden Bögen der Lamellenfelder an. Der gestufte Ziegelsockel steht westlich vor dem östlichen Pfeiler. Der Schrein verwendet das eingebettete Foto in einzelnen Feldern. Die benachbarten Bänke und die Kollisionsdaten berücksichtigen den neuen Standort.
- `src/instruments.js` ersetzt in der Webansicht die Westorgel und den Taufstein. Der erste Flug zeigt die Taufe am Chorbogen nach rund 2:13 Minuten. Auf dem Rückweg im zweiten Flug ist die Orgel bei etwa 5:05 Minuten zu sehen.
- `src/surfaces.js` stimmt die Materialwirkung aufeinander ab. Die Innenleuchten wirken innerhalb der Baukörper. Die Lichtwirkung an den Portalen ist angenähert.
- `src/grounds.js` ersetzt die getrennten Gras- und Wegeflächen durch ein zusammenhängendes Gelände mit Kieswegen, Kontaktschatten, Straßen, Feldern und Höfen. `src/vegetation.js` ergänzt die Pflanzung mit lokalen Texturen und Instanzen. Die Fernbäume bestehen aus gekreuzten, ausgeschnittenen Flächen. Diese Umgebung ist eine freie Interpretation der Landschaft. Es werden keine Orts- oder Grabdaten nachgeladen.
- `tests/flight.test.mjs` prüft die zusätzlichen Bauteile, die Stetigkeit der Bewegung und eine maximale Blickdrehung von 30 Grad pro Sekunde.

Die Webansicht ergänzt die Kanzel beim Laden über `src/pulpit.js`. Die beiden Fotos in `public/assets/textures/kanzel-*.jpg` liefern die Bildfelder. Der zweite Flug schwenkt beim Durchqueren des Langhauses zur Kanzel. Die Fotobelege und Grenzen der Rekonstruktion stehen im [Rekonstruktionsnachweis](docs/RECONSTRUCTION.md).

## Siebenarmige Leuchter im Chor

[Beide Leuchter am Hochaltar](https://genaiedu.github.io/sankt-olof-3d/?blick=choir&zeit=11:30&wetter=sonne) · [Nahansicht des Leuchters](https://genaiedu.github.io/sankt-olof-3d/?blick=leuchter&zeit=11:30&wetter=sonne)

Die Standpunkte 03 und 22 zeigen die beiden Messingleuchter im Chor. An jeder Seite des Schafts sitzen drei geschwungene Arme. Die beiden einzelnen Leuchter auf dem Altartisch sind davon unabhängig. Standpunkt 21 zeigt den Festschmuck.

In einer neuen Blender-Standardszene erzeugt `blender/build_furnishings.py` zusammen mit `blender/ornament_mesh.py` die 17 wiederverwendbaren Teile. Nach `npm ci` im Projektordner mit `npx gltf-transform meshopt blender/furnishings.raw.glb public/assets/furnishings.glb --level high` komprimieren. `src/furnishings.js` setzt die Details in der Nähe ein. `src/communion.js` platziert die beiden Leuchter. Auch bei fehlender Modelldatei bleiben die vierzehn Kerzen und ihre Fassungen erhalten. Die Tests prüfen ihre Ausrichtung und die Wege auf beiden Seiten des Chors.

## Hochaltar und Filmmusik

Die Webansicht verwendet für die beiden Altäre zusätzlich die Frontalaufnahmen von David Castor. Das Grundmodell behält seine bisherigen eingebetteten Fotos. Die Maße und die Tiefe der Reliefs sind Annäherungen. Die Quellen und den Aufbau beschreibt der [Rekonstruktionsnachweis](docs/RECONSTRUCTION.md).

„Sankt Olof – Licht über Österlen“ wurde mit Suno für den Rundflug erstellt. Der Schlussteil „Über den Dächern von Österlen“ entstand ebenfalls mit Suno auf Grundlage der ersten Aufnahme. Er setzt bei 357,4 Sekunden im ausklingenden Schlussakkord ein. Die 182,6 Sekunden lange Fortsetzung ergibt so insgesamt genau neun Minuten Musik in Stereo mit 48 kHz. Sie liegt unter `public/assets/music/licht-ueber-oesterlen.m4a`. Die Lizenz für den Programmcode bezieht sich nicht auf die Musik.

Die Kamerafahrt folgt einer Schnittliste in `src/flight.js`. Die Zeitmarken stammen aus der Takt- und Phrasenanalyse beider Aufnahmen. Am Westgiebel (1:06,88), am Hochaltar (1:48,92), bei der Rückkehr ins nördliche Schiff (4:52,08) und über der Sakristei (7:30,36) nimmt die Kamera etwas Tempo heraus. Der letzte Abstieg folgt der Reprise ab 8:38,04. Bild und Ton greifen nach Pausen und bei Direkteinstiegen dieselbe Filmsekunde auf. Bei ausgeschalteter oder blockierter Musik läuft die Fahrt nach denselben Zeitmarken weiter.

Auch zwischen den Zeitmarken folgt die Fahrt der Musik. In leisen Passagen gleitet die Kamera etwas langsamer, bei einem Crescendo zieht sie sanft an. Mit dem Schlussakkord bremst sie vor der Westtür bis zum Stillstand ab. Die festen Zeitmarken für Blickrichtungen, Türen und Fotoblenden bleiben dabei erhalten.

Im laufenden Film gleicht die Kamera kleine Zeitabweichungen mit höchstens 3,5 Prozent Tempoänderung aus. Die Musik spielt dabei mit ihrer ursprünglichen Geschwindigkeit weiter. Erst bei einem bewussten Sprung, beim Einstieg oder nach einer längeren Ladeunterbrechung wird die Tonspur bei Bedarf neu ausgerichtet.

Die Pegelkurve in `src/score-levels.json` stammt aus der fertigen Stereomischung. Alle zwei Sekunden wird die mittlere Leistung über sechs Sekunden mit einem Hann-Fenster bestimmt. `src/score-motion.js` glättet und begrenzt den Einfluss auf die Bewegung. Nach einer Änderung der Tonspur erzeugt `node tests/derive-dynamics.mjs` die Kurve mit FFmpeg neu. Bei einer geänderten Komposition müssen auch die musikalischen Zeitmarken in `src/flight.js` neu gesetzt werden.

## Festschmuck und Kirchhof im Jahreslauf

Die beiden siebenarmigen Leuchter gehören zur festen Ausstattung. Die Wahl des Datums wechselt ausschließlich den Festschmuck. Die Blumen, Schleifen, Garben, Gedenklichter und Christbäume sind gestalterische Annäherungen. Die unterschiedlichen Austriebszeiten von Esche und Mehlbeere sind ein Modell für Südschweden. Sie beschreiben keine Beobachtung einzelner Bäume vor Ort.

Die Station „Bäume im Jahreslauf“ zeigt dieselbe Krone zum Beispiel am 5. Juni, 24. Oktober und 19. Januar. Beim Näherkommen ergänzen eigene dreidimensionale Triebe die Baumkronen. Sie sitzen auf den Endpunkten der Zweige. Die Fernansicht verwendet vereinfachte Blüten- und Fruchtstände. Bei Innenaufnahmen entfällt die zusätzliche Nahdarstellung im Freien.

Zum Nachbauen nach `npm ci` die gespeicherte Datei `blender/build_seasons.py` in einer neuen Blender-Standardszene ausführen. Anschließend im Projektordner die Modelle für die Webseite komprimieren und optional die Übersicht anlegen.

```sh
npx gltf-transform meshopt blender/seasons.raw.glb public/assets/seasons.glb --level high
node blender/show_seasons.mjs
```

Die Übersicht `Vorschau/Sankt-Olof-Jahreszeiten.glb` stellt die 20 Teile zum Betrachten in unterschiedlichen Maßstäben nebeneinander. Die Webfassung platziert sie in den vorgesehenen Größen. Die Tests laden die komprimierten Modelle, prüfen beide Kerzenreihen bei allen Festen und wechseln Jahreszeit, Entfernung und Grafikqualität.
