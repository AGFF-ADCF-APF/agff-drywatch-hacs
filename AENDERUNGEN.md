# Änderungen

## 0.3.0 – 01.12.2026

- **Werte prüfen:** geführte Kontrolle vor Ort in 8 Schritten (Person, Zuluft, Abluft, Stocktemperatur an Messstellen,
  Wärmebild, Sinnesprüfung, Lüfter, Abschluss). Handmessungen werden mit den Sensoren verglichen (Toleranz 1.5 °C bzw.
  8 %-Punkte), Stocktemperaturen nach Stufen bewertet (40 / 45 / 60 / 70 °C) und mit der letzten Kontrolle an derselben
  Messstelle verglichen. Bei Alarm (über 70 °C, Brandgeruch, Absenkung) sofort «Feuerwehr 118 alarmieren».
  Gemessene Werte lassen sich als Handwerte übernehmen.
- **Journal** je Stock in Home Assistant (im Backup enthalten), mit Person, Befunden und Notiz; in der Card aufklappbar,
  als CSV herunterladbar; Admins können Einträge löschen.
- Neue Entitäten: «Letzte Kontrolle», «Kontrolle Stufe», «Kontrolle fällig» (nach 24 h, bei 45–60 °C oder in der
  Startphase nach 12 h, über 60 °C nach 4 h); Ereignis `drywatch_kontrolle` für Automationen.
- Übersicht mit Spalte «Letzte Kontrolle»; in schmalen Spalten steht der Wasserentzug unter der Phase.
- Behoben: Ein offener Dialog in der Card schloss sich, wenn die Card ihre Stöcke neu lud.

## 0.2.0 – 01.12.2026

- **Heustock als Einheit:** Ein Eintrag je Heustock mit Name, Höhe, Fläche, Lüfter und je Wert einer Quelle: Sensor, von Hand
  oder keine; die Luftmenge auch aus Druck und Lüfterkennlinie. Bestehende Einträge werden beim Start übernommen.
- **Handwerte** gelten in Home Assistant für alle Geräte (statt nur im Browser), mit Zeitpunkt und Person. Die Card markiert sie
  orange mit Alter und meldet «Berechnung stützt sich auf … Handwerte»; veraltete (Temperatur/Feuchte nach 6 h, Druck/Luftmenge
  nach 7 Tagen) rot. Sensoren lassen sich von Hand übersteuern; das läuft nach 24 h ab.
- **Statischer Druck** als neuer Wert (Sensor oder von Hand), Warnung über dem Maximaldruck des Lüfters.
- **Lüfterwahl:** zuerst alle Marken, dann die Modelle; freie Suche über Marke, Modell, kW, m³/s, rpm (auch im Grav-Plugin).
- **Card:** Einstellungen im Modal (⚙, nur Admins), mehrere Stöcke als Reiter, neue Übersichtskachel `drywatch-uebersicht`.
  Die Card-Konfiguration mit `entities:` gibt es nicht mehr; statt dessen `stock: <Name>`.
- Neue Sensoren Druck, Luftmenge und «Handwerte in Gebrauch»; Einheiten werden umgerechnet (Pa, m³/h, °F).
- Grav: Druckfeld und Lüfterwahl; Luftmenge aus der Kennlinie, wenn Lüfter und Druck angegeben sind.

## Unveröffentlicht

- Hintergrundwissen: Links «Im Lernspiel Heureka ausprobieren» auf passende Szenarien (Lüfter Tag und Nacht, vor dem Gewitter,
  Lüfter mag nicht, zu hoch gefüllt, Heu mit Tau, Nest übersehen), gleich wie in agff-app-drywatch.

## 0.1.1 – 24.11.2026

- Home Assistant: Ein in den Optionen geleerter freiwilliger Sensor (aussen, Luftmenge) oder eine geleerte feste Luftmenge
  gilt jetzt als entfernt; vorher rechnete die Integration still mit dem Wert aus der Ersteinrichtung weiter.
- Mindestversion Home Assistant 2024.12.0 (vorher 2024.7.0 angegeben, aber der Optionen-Dialog lief erst ab 2024.12).
- Integrationstests in einem echten Home Assistant (`scripts/ha-test.sh`): Einrichtung, Werte, Änderungen der Quellen,
  Luftmenge in m³/h, feste Luftmenge, fehlende Quelle, Optionen, Entladen, Auslieferung der Card.

## 0.1.0 – 24.11.2026

- Erster Stand: gemeinsamer JS-Kern aus agff-app-drywatch (Wasserentzug, Stapeldruck, Rosthöhe nach Kittl, Lüfterkennlinien
  und -vorschläge, TS-Schätzung, Phase, Empfehlung) mit Tests gegen evaporation.php.
- Web Component `<agff-drywatch>`: Luftwerte, Anlage, Ergebnis mit Warnungen, Hintergrundwissen mit Suche; für das Handy gebaut
  (eine Spalte, grosse Felder), hell und dunkel, de/fr/it/en.
- Home Assistant: Integration `drywatch` (Einrichtung im UI, Sensoren Wasserentzug, je m³, TS-Schätzung, Phase, Empfehlung,
  Luftgeschwindigkeit) und Card `custom:drywatch-card`.
- Grav: Plugin `agff-drywatch` mit Baustein `[drywatch]` (nur manuelle Eingabe).
