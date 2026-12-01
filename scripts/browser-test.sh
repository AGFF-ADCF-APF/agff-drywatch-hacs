#!/bin/sh
# Cards im Browser prüfen, ohne Home Assistant (nachgebautes hass in test/browser/index.html).
# Bildschirmfotos landen in dist/browser/. Vorher scripts/build.sh (die Card wird aus dem Repo geladen).
set -eu
cd "$(dirname "$0")/.."
IMAGE=mcr.microsoft.com/playwright/python:v1.49.0-noble
mkdir -p dist/browser
docker run --rm -v "$PWD":/w:ro -v "$PWD/dist/browser":/aus "$IMAGE" sh -c \
    'pip install -q --break-system-packages playwright==1.49.0 >/dev/null 2>&1 && python3 /w/test/browser/lauf.py /w /aus > /tmp/lauf.txt 2>&1; s=$?; grep -v "GET /" /tmp/lauf.txt; chmod -R a+rw /aus; exit $s'
