# agff-drywatch-hacs

**Zweck:** DryWatch aus einem JS-Kern für Home Assistant (HACS-Integration, Lovelace-Card) und als Grav-Plugin `[drywatch]`.
Auslieferung über HACS bzw. ZIP, keine eigene Web-Adresse. Repo öffentlich (HACS verlangt es). Kein Grav-Projekt; Datenschutz,
Deploy, Pushes und Commits nach `~/git/CLAUDE.md`.

**Einstiegspunkte**
- `src/core/` Physik, Lager, Lüfter (reine Funktionen); `src/ui/` (Panel, Lüfterwahl), `src/card/` (Card, Übersicht), `src/grav/`
- `custom_components/drywatch/` HA-Integration: `stock.py` (Quellen, Rechnung), `number.py` (Handwerte), `journal.py`
  (Kontrollen), `websocket.py` (Card ↔ Integration), `physik.py`; `grav/` Grav-Plugin
- `docs/plan-a.md`, `docs/plan-b.md` Entscheide zu 0.2.0 (Quellen, Handwerte, Stöcke) und 0.3.0 (Werte prüfen, Journal,
  Grenzwerte); Grenzwerte zentral in `src/core/pruefung.js` (fällig-Intervall auch in `physik.py`)
- `test/vektoren.json` Referenzwerte für JS und Python; `scripts/`, `ha-test/`

**Befehle** (Node nur im Container)
- `scripts/build.sh` Tests, Card und Grav-ZIP; `scripts/build.sh test` nur Tests
- `scripts/ha-test.sh` Integrationstest in echtem Home Assistant; `scripts/browser-test.sh` Cards im Browser
- `cd ha-test && docker compose up -d` → Test-HA http://192.168.0.73:8123 (nur LAN)

**Abhängigkeiten:** `node:22.11.0-alpine`, esbuild; Home Assistant ab 2024.12; Rechenkern, Wissenstexte und Lüfterliste sind
Kopien aus `agff-app-drywatch`; Wissens-Links zeigen auf apps.graswachstum.ch/drywatch/.

**Fallstricke**
- Nach Änderungen in `src/` bauen und `frontend/drywatch-card.js` mitcommitten (HACS lädt das Repo, nicht den Build)
- Version gleich halten in `package.json`, `manifest.json`, `const.py`, `grav/blueprints.yaml`
- Physik und Kennlinie gibt es doppelt (JS und Python): beide gegen `vektoren.json` prüfen
- Card im Browser prüfen ohne HA: `scripts/browser-test.sh` (Playwright, nachgebautes `hass` in `test/browser/`)
- Kopien aus `agff-app-drywatch` laufen ohne Abgleich auseinander: Änderungen dort hier nachführen
- Öffentliches Repo: keine Zugangsdaten; Journal mit Personennamen bleibt im HA des Betriebs, Testdaten nie ins Repo
