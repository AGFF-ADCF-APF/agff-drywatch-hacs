#!/bin/sh
# Testet die HA-Integration in einem echten Home Assistant (ohne UI), im festgenagelten Python-Container.
# pytest-homeassistant-custom-component 0.13.375 bringt Home Assistant 2026.10.4 mit; das Frontend-Paket in der
# Version, die HA verlangt, kommt dazu (die Integration hängt von frontend ab).
#   scripts/ha-test.sh [pytest-Argumente]
#   Mindestversion (hacs.json) prüfen:
#   PY_IMAGE=python:3.12.8-slim PAKET="pytest-homeassistant-custom-component==0.13.190 josepy<2" scripts/ha-test.sh
set -eu
cd "$(dirname "$0")/.."
PY_IMAGE=${PY_IMAGE:-python:3.14.4-slim}
PAKET=${PAKET:-pytest-homeassistant-custom-component==0.13.375}

docker run --rm -v "$PWD":/w:ro -w /w -v agff-drywatch-hacs-pip:/root/.cache/pip \
    -e PYTHONPATH=/w -e PAKET="$PAKET" -e PYTHONDONTWRITEBYTECODE=1 "$PY_IMAGE" sh -c \
    "pip install -q --root-user-action=ignore \$PAKET \
     && pip install -q --root-user-action=ignore \$(python -c 'import json, homeassistant.components.frontend as f, pathlib; print(*json.loads((pathlib.Path(f.__file__).parent / \"manifest.json\").read_text())[\"requirements\"])') \
     && pytest -q -p no:cacheprovider -o asyncio_mode=auto test/ha $*"
