# agff-drywatch-hacs

**Zweck:** DryWatch aus einem JS-Kern für Home Assistant (HACS-Integration, Lovelace-Card) und als Grav-Plugin `[drywatch]`.
Auslieferung über HACS bzw. ZIP, keine eigene Web-Adresse. Repo öffentlich (HACS verlangt es). Kein Grav-Projekt; Datenschutz,
Deploy, Pushes und Commits nach `~/git/CLAUDE.md`.

**Einstiegspunkte**
- `src/core/` Physik, Lager, Lüfter (reine Funktionen); `src/ui/`, `src/card/`, `src/grav/`
- `custom_components/drywatch/` HA-Integration (Python, `physik.py`); `grav/` Grav-Plugin
- `test/vektoren.json` Referenzwerte für JS und Python; `scripts/`, `ha-test/`

**Befehle** (Node nur im Container)
- `scripts/build.sh` Tests, Card und Grav-ZIP; `scripts/build.sh test` nur Tests
- `scripts/ha-test.sh` Integrationstest in echtem Home Assistant
- `cd ha-test && docker compose up -d` → Test-HA http://192.168.0.73:8123 (nur LAN)

**Abhängigkeiten:** `node:22.11.0-alpine`, esbuild; Home Assistant ab 2024.12; Rechenkern, Wissenstexte und Lüfterliste sind
Kopien aus `agff-app-drywatch`; Wissens-Links zeigen auf apps.graswachstum.ch/drywatch/.

**Fallstricke**
- Nach Änderungen in `src/` bauen und `frontend/drywatch-card.js` mitcommitten (HACS lädt das Repo, nicht den Build)
- Version gleich halten in `package.json`, `manifest.json`, `const.py`, `grav/blueprints.yaml`
- Physik gibt es doppelt (JS und Python): beide gegen `vektoren.json` prüfen
- Kopien aus `agff-app-drywatch` laufen ohne Abgleich auseinander: Änderungen dort hier nachführen
- Öffentliches Repo: keine Zugangsdaten
