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
        pg.on("pageerror", lambda e: fehler.append(f"pageerror: {e}"))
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
            print(json.dumps(pg.evaluate("window.aufrufe"), ensure_ascii=False)[:1500])
    print("FEHLER:", fehler)
    b.close()
    sys.exit(1 if fehler else 0)
