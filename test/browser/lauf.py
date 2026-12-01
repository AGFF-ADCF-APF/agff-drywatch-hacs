# Prüft die Cards im Browser (Chromium, Playwright) gegen test/browser/index.html: Reiter, Handwert eingeben, Einstellungen,
# Lüfterwahl, Speichern. Schreibt Bildschirmfotos und meldet Fehler der Seite. Aufruf: scripts/browser-test.sh
import threading, http.server, functools, sys, json
from playwright.sync_api import sync_playwright
web, aus = sys.argv[1], sys.argv[2]
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=web)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch()
    fehler = []
    for breite, name in ((400, "handy"), (900, "breit")):
        pg = b.new_page(viewport={"width": breite, "height": 900})
        pg.on("console", lambda m: fehler.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: (fehler.append(f"pageerror: {e}"), print("SEITENFEHLER:", e, flush=True)))
        pg.goto("http://127.0.0.1:8765/test/browser/index.html")
        pg.wait_for_timeout(600)
        pg.screenshot(path=f"{aus}/{name}-ost.png", full_page=True)
        if name == "handy":
            # Reiter West
            pg.locator("drywatch-card").locator("button[role=tab]", has_text="West").click()
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{aus}/handy-west.png", full_page=True)
            # Handwert eingeben (Zuluft Temperatur)
            inp = pg.locator("drywatch-card agff-drywatch").locator('input[data-k="t2"]')
            inp.fill("21.5"); inp.press("Enter"); pg.wait_for_timeout(200)
            # Einstellungen
            pg.locator("drywatch-card").locator("#zahnrad").click()
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{aus}/handy-modal.png", full_page=False)
            pg.locator("drywatch-card").locator("#m-wahl").click()
            pg.wait_for_timeout(200)
            pg.locator("drywatch-card agff-luefter-wahl").locator("li", has_text="Stabag").first.click()
            pg.wait_for_timeout(200)
            pg.locator("drywatch-card agff-luefter-wahl").scroll_into_view_if_needed()
            pg.screenshot(path=f"{aus}/handy-marke.png", full_page=False)
            such = pg.locator("drywatch-card agff-luefter-wahl").locator("input")
            such.fill("7.5 kW 12 m3/s"); pg.wait_for_timeout(200)
            pg.screenshot(path=f"{aus}/handy-suche.png", full_page=False)
            pg.locator("drywatch-card agff-luefter-wahl").locator("li[data-i]").first.click()
            pg.wait_for_timeout(200)
            pg.locator("drywatch-card").locator("#m-speichern").click()
            pg.wait_for_timeout(300)
            # Werte prüfen (Stock Ost)
            karte = pg.locator("drywatch-card")
            karte.locator("button[role=tab]", has_text="Ost").click(); pg.wait_for_timeout(300)
            karte.locator("#pruefen").click(); pg.wait_for_timeout(400)
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Person (vorausgefüllt)
            karte.locator('input[data-pfad="zuluft.t"]').fill("24.5")            # Sensor 22 → Abweichung
            karte.locator('input[data-pfad="zuluft.rf"]').fill("50")
            pg.wait_for_timeout(150)
            pg.screenshot(path=f"{aus}/pruef-zuluft.png")
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Abluft
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Messstellen
            karte.locator('input[data-ms="0"][data-feld="t"]').fill("47")
            pg.wait_for_timeout(150)
            pg.screenshot(path=f"{aus}/pruef-messstellen.png")
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Wärmebild
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Sinne
            karte.locator('input[data-sinn="geruch"][value="brand"]').check()
            pg.wait_for_timeout(150)
            pg.screenshot(path=f"{aus}/pruef-alarm.png")
            karte.locator('input[data-sinn="geruch"][value="brand"]').uncheck()
            karte.locator('input[data-sinn="griff"][value="zaeh"]').check()
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(150)          # Lüfter
            karte.locator('button[data-l="betrieb"][data-wert="dauer"]').click()
            karte.locator('input[data-pfad="luefter.druck"]').fill("3.6")
            karte.locator("#p-weiter").click(); pg.wait_for_timeout(200)          # Abschluss
            karte.locator("#p-notiz").fill("Nest über Kanal Nord")
            pg.screenshot(path=f"{aus}/pruef-abschluss.png", full_page=False)
            karte.locator("#p-speichern").click(); pg.wait_for_timeout(300)
            karte.locator("#journal").click(); pg.wait_for_timeout(300)
            karte.locator(".journal summary").first.click(); pg.wait_for_timeout(150)
            pg.screenshot(path=f"{aus}/journal.png", full_page=False)
            karte.locator("[data-zu]").first.click()
            pg.wait_for_timeout(100)
            pg.screenshot(path=f"{aus}/handy-ost-kontrolle.png", full_page=True)
            aufrufe = pg.evaluate("window.aufrufe")
            gespeichert = [a for a in aufrufe if a.get("type") == "drywatch/kontrolle_speichern"]
            if not gespeichert:
                fehler.append("Kontrolle nicht gespeichert")
            else:
                g = gespeichert[0]
                print("gespeichert:", g["stufe"], g["max_temp"], g["person"], g["uebernehmen"], [b["text"] for b in g["befunde"]])
                if g["stufe"] != "orange" or g["max_temp"] != 47:
                    fehler.append("Bewertung unerwartet")
    print("FEHLER:", fehler)
    b.close()
    sys.exit(1 if fehler else 0)
