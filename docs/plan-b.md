# Plan B – «Werte prüfen» und Journal

Stand 01.12.2026, Entwurf zur Freigabe durch Martin. Baut auf 0.2.0 auf (Stock, Quellen, Handwerte). Ziel-Version 0.3.0.

## Ziel

Wer vor Ort ist, wird Schritt für Schritt durch eine Kontrolle des Heustocks geführt: Messwerte von Hand mit den
Sensoren vergleichen, Stocktemperatur an Messstellen, Wärmebild, Sinnesprüfung, Lüfter. DryWatch bewertet jeden Schritt
(Ampel), schlägt Massnahmen vor und hält alles mit Person und Zeit in einem Journal fest. Das Wissen sagt es selbst:
«Messstellen festlegen und protokollieren. Besonders in den ersten Tagen täglich kontrollieren.»

## Ablauf in der Card (Modal, fürs Handy gebaut)

Knopf **✓ Werte prüfen** in der Card, für alle angemeldeten Personen. Jeder Schritt lässt sich überspringen, ausser
Person und Abschluss. Zurück und Weiter jederzeit; ein angefangener Ablauf bleibt im Browser, bis er gespeichert ist.

1. **Wer prüft:** Name aus dem HA-Login vorausgefüllt, frei änderbar (z. B. Hilfe ohne HA-Login). Zeit automatisch.
2. **Zuluft** (am Lüfter oder im Kanal): Temperatur und Feuchte mit dem Handmessgerät.
   - Hat die Grösse einen Sensor: Vergleich, Abweichung über der Toleranz → «Sensor prüfen: Lage, Verschmutzung,
     Kalibrierung», wahlweise den Handwert übernehmen (übersteuert 24 h).
   - Kommt die Grösse von Hand: der gemessene Wert wird der neue Handwert (Haken vorgewählt), das Alter beginnt neu.
3. **Abluft über dem Stock:** wie 2.
4. **Stocktemperatur an Messstellen** (Heusonde): je Zeile Messstelle, Tiefe (m, freiwillig), Temperatur. Namen der
   Messstellen werden aus früheren Kontrollen vorgeschlagen («Mitte», «über Kanal Nord», «Rand West» …).
   Bewertung je Messstelle nach Stufe und Anstieg seit der letzten Kontrolle an derselben Stelle.
5. **Wärmebild** (freiwillig): höchste Temperatur und Ort als Text.
6. **Sinnesprüfung:** Griffprobe, Geruch, Sicht (Auswahl, mehrere möglich), Bewertung je Antwort.
7. **Lüfter und Anlage:** läuft (dauernd / Intervall / aus), Druck abgelesen (mbar, Vergleich oder neuer Handwert),
   auffälliges Geräusch, Ansaugung frei.
8. **Abschluss:** Gesamtampel (die schlechteste Bewertung), Befunde mit Massnahmen, Notiz, welche Handwerte übernommen
   werden, **Speichern**.

Bei Stufe «Alarm» (über 70 °C, Brandgeruch, Absenkung) erscheint sofort und vor allem anderen: **Feuerwehr 118
alarmieren**, nicht umlagern, Lüfter aus, Fachstelle beiziehen (Knopf ruft 118 an, auf dem Handy).

## Bewertungsregeln (im gemeinsamen JS-Kern `src/core/pruefung.js`, mit Tests)

Vorschläge zur Freigabe; die Zahlen stehen an einer Stelle und lassen sich später leicht ändern.

| Prüfung | grün | gelb | orange | rot |
|---|---|---|---|---|
| Sensor ↔ Handmessung Temperatur | ≤ 1.5 °C | > 1.5 °C | – | – |
| Sensor ↔ Handmessung Feuchte | ≤ 8 %-Punkte | > 8 %-Punkte | – | – |
| Stocktemperatur | < 40 °C | 40–45 °C beobachten | 45–60 °C Kontrollen intensivieren | 60–70 °C sehr engmaschig, nicht umlagern, Fachstelle; > 70 °C **Alarm 118** |
| Anstieg seit letzter Kontrolle (gleiche Messstelle, innert 48 h) | < 3 °C | 3–5 °C | > 5 °C | – |

**Sinnesprüfung** (Entwurf, bitte fachlich prüfen):

| Bereich | Antwort | Bewertung |
|---|---|---|
| Griffprobe | raschelt, bricht trocken | grün |
| | zäh, biegsam, kühl | gelb |
| | klamm, feucht, warm in der Hand | orange |
| | nass, Wasser lässt sich auswinden | rot |
| Geruch | frisch, aromatisch | grün |
| | leicht süsslich, brotartig (beginnende Erwärmung) | gelb |
| | muffig, schimmlig | orange |
| | Tabak, Karamell, Röstgeruch (starke Erhitzung) | rot |
| | Brand- oder Schwelgeruch | **Alarm 118** |
| Sicht | unauffällig | grün |
| | Schimmel, Staubentwicklung | orange |
| | Dampf oder Kondenswasser über dem Stock / unter dem Dach | orange |
| | Absenkung oder Trichter an der Oberfläche | **Alarm 118** (Hohlbrand möglich) |

## Journal in Home Assistant

- Eigene Ablage der Integration je Stock (`.storage/drywatch.journal.<eintrag>`), damit in jedem HA-Backup. Nichts davon
  ins Repo; Namen bleiben auf dem Betrieb.
- Eintrag: Zeit, Person (Name, dazu HA-Benutzer-ID wenn angemeldet), Messwerte je Schritt, Befunde mit Stufe und Text,
  Gesamtstufe, Notiz, übernommene Handwerte.
- WebSocket: `drywatch/journal` (lesen, seitenweise), `drywatch/kontrolle_speichern` (alle Angemeldeten),
  `drywatch/journal_loeschen` (einzelner Eintrag, nur Admins, für Fehleingaben).
- Neue Entitäten je Stock:
  - `sensor.<stock>_letzte_kontrolle` (Zeitpunkt; Attribute Person, Stufe, höchste Stocktemperatur),
  - `sensor.<stock>_kontrolle_stufe` (gruen/gelb/orange/rot/alarm),
  - `binary_sensor.<stock>_kontrolle_faellig` (an, wenn die nächste Kontrolle fällig ist, siehe Intervalle).
- Ereignis `drywatch_kontrolle` beim Speichern → Automationen, z. B. Benachrichtigung bei «rot» oder «alarm».
- Card: Bereich **Journal** (Liste mit Ampel, Person, Zeit, wichtigste Werte; Eintrag aufklappen), **CSV-Export**.
- Übersichtskachel: neue Spalte «Letzte Kontrolle» (vor 5 h, Ampel; rot hinterlegt, wenn fällig).
- Wird ein Stock gelöscht, fragt HA nach; das Journal geht mit. Vorher als CSV sichern (Hinweis im README).

## Kontrolle fällig (Vorschlag)

| Lage | nächste Kontrolle nach |
|---|---|
| normal (letzte Stufe grün/gelb) | 24 h |
| letzte Stocktemperatur 45–60 °C oder Stufe orange | 12 h |
| über 60 °C oder Stufe rot | 4 h |
| Startphase (TS < 60 %) | 12 h |

## Umfang

- Fotos (Wärmebild) im Journal: **noch nicht** (Ablage, Grösse, Personen im Bild) – später, wenn gewünscht.
- Grav: Prüfablauf und Journal **zuerst nur in HA**; in Grav später mit Journal im Browser und CSV.
- Automatische Plausibilisierung ohne Kontrolle (z. B. Sensor «eingefroren», seit Stunden derselbe Wert): als Ausbau
  danach, nicht in 0.3.0.

## Umsetzung in Schritten (je ein Commit, Tests grün)

1. **Kern:** `pruefung.js` (Vergleich, Stufen, Anstieg, Sinne, Gesamtstufe, fällig-Intervall), Texte de/fr/it/en, JS-Tests;
   Python-Port von Stufe und Intervall gegen gemeinsame Vektoren.
2. **Integration:** Journal-Ablage, WebSocket, Sensoren, binary_sensor, Ereignis, Übernahme der Handwerte. HA-Tests.
3. **Card:** Prüf-Modal (8 Schritte), Journal mit CSV, Spalte in der Übersicht. Browser-Test mit nachgebautem HA.
4. **Abschluss:** Test-HA, README, AENDERUNGEN, 0.3.0, Prüfung durch Martin, Push.

## Entscheide von Martin vor dem Start

1. Toleranzen Sensorvergleich: Temperatur ± 1.5 °C, Feuchte ± 8 %-Punkte?
2. Stufen der Stocktemperatur (Tabelle oben, mit «40–45 °C beobachten» als Lücke im Wissen gefüllt) und Anstieg > 5 °C
   seit der letzten Kontrolle als orange?
3. Sinnesprüfung: Antworten und Bewertungen wie im Entwurf? (Ergänzungen und Wortlaut gerne direkt.)
4. Person: HA-Login vorausgefüllt und frei änderbar?
5. Intervalle «Kontrolle fällig» wie vorgeschlagen?
6. Fotos und Grav später?
