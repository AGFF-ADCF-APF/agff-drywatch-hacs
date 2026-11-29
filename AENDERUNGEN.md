# Änderungen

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
