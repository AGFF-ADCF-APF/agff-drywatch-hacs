// <agff-drywatch>: Bedienoberfläche als Web Component (Shadow DOM, ohne Abhängigkeiten).
//
// Zwei Betriebsarten:
// - eigenständig (Grav): alle Werte von Hand, im Browser gespeichert (Attribut speicher); Lüfterwahl im Panel,
//   mit Druck und Lüfter rechnet das Panel die Luftmenge aus der Kennlinie.
// - modus="ha" (Lovelace-Card): Werte und Herkunft kommen von der Integration über .quellen, .werte und .luefter.
//   Eingaben gehen als Ereignisse hinaus: «drywatch-handwert» {k, wert} und «drywatch-handwert-loeschen» {k};
//   die Card schreibt sie in Home Assistant.
//
// Attribute: sprache (de|fr|it|en|rm), datei-basis (URL für Merkblätter/Bilder), hoehe, flaeche, luftmenge,
//            speicher (Schlüssel für localStorage, leer = nicht speichern), ohne-wissen, modus
import { auswerten } from '../core/index.js';
import { uebersetzer } from './texte.js';
import { markdownZuHtml } from './markdown.js';
import { WISSEN } from './wissen.js';
import { STIL } from './stil.js';
import './luefter-wahl.js';

const KLIMA = [
    { id: '1', ort: 'aussen' },
    { id: '2', ort: 'zuluft' },
    { id: '3', ort: 'abluft' }
];
const VORGABE = { t1: 18, h1: 70, t2: 20, h2: 60, t3: 16, h3: 88, hoehe: 600, flaeche: 100, luftmenge: 11, druckMbar: null };
const RECHNEN = ['t2', 'h2', 't3', 'h3']; // ohne diese kein Ergebnis
const fmt = (v, n) => (Number.isFinite(v) ? v.toFixed(n) : '–');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zahl = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(+v) ? +v : null);

export class DrywatchPanel extends HTMLElement {
    static get observedAttributes() {
        return ['sprache', 'datei-basis', 'hoehe', 'flaeche', 'luftmenge'];
    }

    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._werte = { ...VORGABE };
        this._quellen = null; // HA: Schlüssel → {art, alter_h, veraltet, sensor_wert}
        this._luefter = null;
        this._bearbeite = new Set(); // Sensorfelder, die gerade von Hand übersteuert werden
        this._gebaut = false;
    }

    get ha() {
        return this.getAttribute('modus') === 'ha';
    }

    connectedCallback() {
        if (!this.ha) {
            this._ladeGespeichert();
            for (const k of ['hoehe', 'flaeche', 'luftmenge']) {
                const a = parseFloat(this.getAttribute(k));
                if (Number.isFinite(a) && this._gespeichert?.[k] === undefined) this._werte[k] = a;
            }
        }
        this._baue();
    }

    attributeChangedCallback() {
        if (this._gebaut) this._baue();
    }

    // --- Schnittstelle für die Card ------------------------------------------------------------------------------

    /** Werte je Schlüssel (t1…h3, druckMbar, luftmenge, hoehe, flaeche); null = kein Wert */
    set werte(w) {
        for (const [k, v] of Object.entries(w || {})) this._werte[k] = zahl(v);
        this._aktualisiere();
    }

    /** Herkunft je Schlüssel: { t2: {art:'sensor'|'hand'|'uebersteuert'|'kennlinie'|'keine', alter_h, veraltet, sensor_wert} } */
    set quellen(q) {
        this._quellen = q || null;
        this._aktualisiere();
    }

    set luefter(l) {
        this._luefter = l || null;
        this._aktualisiere();
    }

    get luefter() {
        return this._luefter;
    }

    /** Alles auf einmal (Card): { werte, quellen, luefter } – zeichnet nur einmal */
    setze({ werte, quellen, luefter }) {
        for (const [k, v] of Object.entries(werte || {})) this._werte[k] = zahl(v);
        this._quellen = quellen || null;
        this._luefter = luefter || null;
        this._aktualisiere();
    }

    _aktualisiere() {
        if (!this._gebaut) return;
        this._fuelleEingaben();
        this._rechne();
    }

    get t() {
        return uebersetzer(this.getAttribute('sprache') || document.documentElement.lang);
    }

    // --- Speicher (nur eigenständig) -----------------------------------------------------------------------------

    _ladeGespeichert() {
        const s = this.getAttribute('speicher');
        this._gespeichert = null;
        if (!s) return;
        try {
            const g = JSON.parse(localStorage.getItem(s) || 'null');
            if (g && typeof g === 'object') {
                this._gespeichert = g;
                for (const [k, v] of Object.entries(g)) {
                    if (k in VORGABE && (v === null || Number.isFinite(v))) this._werte[k] = v;
                }
                if (g.luefter && Array.isArray(g.luefter.punkte)) this._luefter = g.luefter;
            }
        } catch { /* kein Speicher: Vorgaben bleiben */ }
    }

    _speichere() {
        const s = this.getAttribute('speicher');
        if (!s || this.ha) return;
        try { localStorage.setItem(s, JSON.stringify({ ...this._werte, luefter: this._luefter })); } catch { /* ignorieren */ }
    }

    // --- Aufbau --------------------------------------------------------------------------------------------------

    _feld(k, label, schritt) {
        return `<label class="feld" data-feld="${k}">
            <span class="lbl">${esc(label)}<span class="tag" hidden></span></span>
            <input type="number" inputmode="decimal" step="${schritt}" data-k="${k}">
            <span class="aktion" hidden><span class="sensorwert"></span><button type="button" class="knopf klein-knopf"></button></span>
        </label>`;
    }

    _baue() {
        const t = this.t;
        const ohneWissen = this.hasAttribute('ohne-wissen');
        this.shadowRoot.innerHTML = `<style>${STIL}</style>
        <div class="dw">
            ${this.ha ? '' : `<header><h2>${esc(t('titel'))}</h2><p>${esc(t('untertitel'))}</p></header>`}

            <section class="karte ergebnis" aria-live="polite">
                <div class="gross"><span class="wert" id="wasserLh">–</span><span class="einheit">l/h</span></div>
                <div class="klein">${esc(t('wasser_lh'))} · <span id="wasserM3">–</span> g/m³ ${esc(t('wasser_m3'))}</div>
                <div class="phase" id="phase"></div>
                <div class="empfehlung" id="empfehlung"></div>
                <dl class="kennzahlen">
                    <div><dt>${esc(t('ts'))}</dt><dd><span id="ts">–</span> %</dd></div>
                    <div><dt>${esc(t('geschwindigkeit'))}</dt><dd><span class="ampel" id="ampelV"></span><span id="v">–</span> m/s</dd></div>
                </dl>
                <p class="band" id="band" hidden></p>
                <ul class="warnungen" id="warnungen"></ul>
                <p class="hinweis">${esc(t('ts_hinweis'))}</p>
            </section>

            <section class="karte">
                <h3>${esc(t('messwerte'))}</h3>
                <div class="klima">
                    ${KLIMA.map(o => `<fieldset data-ort="${o.id}"><legend>${esc(t(o.ort))}</legend>
                        ${this._feld('t' + o.id, t('temperatur'), '0.1')}
                        ${this._feld('h' + o.id, t('feuchte'), '1')}
                    </fieldset>`).join('')}
                </div>
            </section>

            <section class="karte">
                <h3>${esc(t('anlage'))}</h3>
                <div class="raster">
                    ${this._feld('hoehe', t('hoehe'), '10')}
                    ${this._feld('flaeche', t('flaeche'), '1')}
                    ${this._feld('druckMbar', t('druck'), '0.1')}
                    ${this._feld('luftmenge', t('luftmenge'), '0.1')}
                </div>
                <div class="luefter">
                    <div class="lbl">${esc(t('luefter'))}</div>
                    <div class="luefter-zeile"><span id="luefterName"></span>
                        ${this.ha ? '' : `<button type="button" class="knopf" id="luefterWahl"></button>
                        <button type="button" class="knopf" id="luefterWeg" hidden>${esc(t('luefter_entfernen'))}</button>`}
                    </div>
                    ${this.ha ? '' : '<agff-luefter-wahl id="wahl" hidden></agff-luefter-wahl>'}
                </div>
            </section>

            ${ohneWissen ? '' : `<section class="karte wissen">
                <h3>${esc(t('wissen'))}</h3>
                <input type="search" id="suche" placeholder="${esc(t('wissen_suche'))}" aria-label="${esc(t('wissen_suche'))}">
                <div id="artikel"></div>
            </section>`}
        </div>`;

        const $ = id => this.shadowRoot.getElementById(id);
        this.shadowRoot.querySelectorAll('input[data-k]').forEach(inp => {
            const k = inp.dataset.k;
            if (this.ha) {
                inp.addEventListener('change', () => this._handEingabe(k, inp.value));
                inp.addEventListener('blur', () => {
                    if (this._bearbeite.has(k) && this._quellen?.[k]?.art === 'sensor') {
                        this._bearbeite.delete(k);
                        this._fuelleEingaben();
                    }
                });
            } else {
                inp.addEventListener('input', () => {
                    this._werte[k] = zahl(inp.value);
                    this._rechne();
                    this._speichere();
                });
            }
        });
        this.shadowRoot.querySelectorAll('.feld .knopf').forEach(b => {
            b.addEventListener('click', e => {
                e.preventDefault();
                const k = b.closest('.feld').dataset.feld;
                const art = this._quellen?.[k]?.art;
                if (art === 'uebersteuert') this._melde('drywatch-handwert-loeschen', { k });
                else if (art === 'sensor') {
                    this._bearbeite.add(k);
                    this._fuelleEingaben();
                    const inp = this.shadowRoot.querySelector(`input[data-k="${k}"]`);
                    inp.focus();
                    inp.select();
                }
            });
        });
        if (!this.ha) {
            const wahl = $('wahl');
            $('luefterWahl').addEventListener('click', () => {
                wahl.hidden = !wahl.hidden;
                if (!wahl.hidden) wahl.focus();
            });
            $('luefterWeg').addEventListener('click', () => { this._luefter = null; this._speichere(); this._aktualisiere(); });
            wahl.addEventListener('luefter-gewaehlt', e => {
                this._luefter = e.detail;
                wahl.hidden = true;
                this._speichere();
                this._aktualisiere();
            });
            wahl.setAttribute('sprache', this.getAttribute('sprache') || '');
        }
        if (!ohneWissen) {
            this._zeigeWissen('');
            $('suche').addEventListener('input', e => this._zeigeWissen(e.target.value));
        }
        this._gebaut = true;
        this._fuelleEingaben();
        this._rechne();
    }

    _melde(name, detail) {
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }

    _handEingabe(k, text) {
        const wert = zahl(text);
        this._bearbeite.delete(k);
        if (wert === null) this._melde('drywatch-handwert-loeschen', { k });
        else this._melde('drywatch-handwert', { k, wert });
    }

    /** Grav: Luftmenge aus der Kennlinie, wenn Lüfter und Druck da sind. */
    _ausKennlinie() {
        return !this.ha && this._luefter && Number.isFinite(this._werte.druckMbar);
    }

    _alter(h) {
        const t = this.t;
        if (!Number.isFinite(h)) return '';
        if (h < 1) return t('vor_min', { n: Math.max(1, Math.round(h * 60)) });
        if (h < 48) return t('vor_h', { n: Math.round(h) });
        return t('vor_tage', { n: Math.round(h / 24) });
    }

    _fuelleEingaben() {
        const t = this.t;
        const q = this._quellen;
        this.shadowRoot.querySelectorAll('input[data-k]').forEach(inp => {
            const k = inp.dataset.k;
            const feld = inp.closest('.feld');
            const tag = feld.querySelector('.tag');
            const aktion = feld.querySelector('.aktion');
            const knopf = aktion.querySelector('.knopf');
            let art = q?.[k]?.art ?? (this.ha && (k === 'hoehe' || k === 'flaeche') ? 'anlage' : 'hand');
            if (k === 'luftmenge' && this._ausKennlinie()) art = 'kennlinie';
            const info = q?.[k] || {};
            const bearbeite = this._bearbeite.has(k);

            feld.hidden = art === 'keine' && k !== 'luftmenge';
            // Grav: alles ist von Hand, dort nichts markieren ausser «aus Kennlinie»
            feld.dataset.art = this.ha || art === 'kennlinie' ? art : '';
            feld.classList.toggle('veraltet', !!info.veraltet);

            let wert = this._werte[k];
            if (k === 'luftmenge' && art === 'kennlinie' && !this.ha) wert = this._letztes?.luftmenge ?? null;
            const editierbar = this.ha ? art === 'hand' || art === 'uebersteuert' || bearbeite : art !== 'kennlinie';
            if (!editierbar || this.shadowRoot.activeElement !== inp) inp.value = wert ?? '';
            inp.readOnly = !editierbar;
            inp.placeholder = art === 'keine' ? t('keine') : '';

            // Schild und Aktion je Herkunft (eigenständig nur «aus Kennlinie»)
            let schild = '';
            let knopfText = '';
            let sensorwert = '';
            if (this.ha && q) {
                if (art === 'sensor') { schild = t('sensor'); knopfText = bearbeite ? '' : t('uebersteuern'); }
                else if (art === 'hand') {
                    schild = [t('hand'), info.veraltet ? t('veraltet') : '', this._alter(info.alter_h)].filter(Boolean).join(' · ');
                }
                else if (art === 'uebersteuert') {
                    schild = [t('statt_sensor'), this._alter(info.alter_h)].filter(Boolean).join(' · ');
                    knopfText = t('zurueck_sensor');
                    if (Number.isFinite(info.sensor_wert)) sensorwert = t('sensor_war', { w: fmt(info.sensor_wert, k.startsWith('h') ? 0 : 1) });
                }
                else if (art === 'kennlinie') schild = t('kennlinie');
                else if (art === 'keine' && k === 'luftmenge') schild = t('keine');
            } else if (art === 'kennlinie') schild = t('kennlinie');
            tag.textContent = schild;
            tag.hidden = !schild;
            knopf.textContent = knopfText;
            aktion.querySelector('.sensorwert').textContent = sensorwert;
            aktion.hidden = !knopfText && !sensorwert;
            knopf.hidden = !knopfText;
        });
        // Aussen ganz ausblenden, wenn beide Werte nicht erfasst werden
        this.shadowRoot.querySelectorAll('fieldset[data-ort]').forEach(fs => {
            fs.hidden = [...fs.querySelectorAll('.feld')].every(f => f.hidden);
        });
        // Lüfter
        const name = this.shadowRoot.getElementById('luefterName');
        if (name) {
            name.textContent = this._luefter ? `${this._luefter.marke ?? ''} ${this._luefter.modell || this._luefter.name}`.trim() : t('luefter_keiner');
            name.title = this._luefter?.name || '';
        }
        const wahl = this.shadowRoot.getElementById('luefterWahl');
        if (wahl) {
            wahl.textContent = this._luefter ? t('luefter_aendern') : t('luefter_waehlen');
            this.shadowRoot.getElementById('luefterWeg').hidden = !this._luefter;
        }
    }

    _zeigeWissen(suche) {
        const ziel = this.shadowRoot.getElementById('artikel');
        const basis = this.getAttribute('datei-basis') || undefined;
        const q = suche.trim().toLowerCase();
        const treffer = WISSEN.filter(a => !q || (a.titel + ' ' + a.text).toLowerCase().includes(q));
        ziel.innerHTML = treffer.length
            ? treffer.map(a => `<details${q ? ' open' : ''}><summary>${esc(a.titel)}</summary>
                <div class="md">${markdownZuHtml(a.text, basis)}</div></details>`).join('')
            : `<p class="hinweis">${esc(this.t('nichts_gefunden'))}</p>`;
    }

    _band() {
        const q = this._quellen;
        if (!this.ha || !q) return null;
        const benutzt = [...RECHNEN, 'luftmenge'];
        if (q.luftmenge?.art === 'kennlinie') benutzt.push('druckMbar');
        const hand = benutzt.filter(k => ['hand', 'uebersteuert'].includes(q[k]?.art) && Number.isFinite(this._werte[k]));
        return { n: hand.length, veraltet: hand.filter(k => q[k]?.veraltet).length };
    }

    _rechne() {
        const w = this._werte;
        const t = this.t;
        const $ = id => this.shadowRoot.getElementById(id);

        const band = this._band();
        $('band').hidden = !band?.n;
        if (band?.n) {
            $('band').textContent = [t('band_hand', { n: band.n }), band.veraltet ? t('band_veraltet', { n: band.veraltet }) : '']
                .filter(Boolean).join(' ');
            $('band').dataset.veraltet = band.veraltet ? 'ja' : '';
        }

        if (!RECHNEN.every(k => Number.isFinite(w[k]))) {
            for (const id of ['wasserLh', 'wasserM3', 'ts', 'v']) $(id).textContent = '–';
            $('phase').textContent = '';
            $('phase').hidden = true;
            $('empfehlung').textContent = t('fehlt');
            $('warnungen').innerHTML = '';
            this._letztes = null;
            if (!this.ha) this._fuelleEingaben();
            return;
        }
        const klima = { t1: w.t1, h1: w.h1, t2: w.t2, h2: w.h2, t3: w.t3, h3: w.h3 };
        const kennlinie = this._ausKennlinie();
        const luftmengeBekannt = kennlinie || Number.isFinite(w.luftmenge);
        const r = auswerten({
            klima, hoehe: w.hoehe, flaeche: w.flaeche,
            luftmenge: kennlinie ? undefined : w.luftmenge,
            luefter: kennlinie || (this._luefter && Number.isFinite(w.druckMbar)) ? this._luefter : undefined,
            druckMbar: w.druckMbar
        });
        this._letztes = r;

        $('wasserLh').textContent = luftmengeBekannt ? fmt(r.wasserLh, 0) : '–';
        $('wasserLh').dataset.ampel = r.ampel.wasser;
        $('wasserM3').textContent = fmt(r.wasserProM3, 2);
        $('ts').textContent = fmt(r.ts, 0);
        $('v').textContent = luftmengeBekannt ? fmt(r.geschwindigkeit, 2) : '–';
        $('ampelV').dataset.ampel = luftmengeBekannt ? r.ampel.geschwindigkeit || '' : '';
        const ph = $('phase');
        ph.hidden = false;
        ph.textContent = t('phase.' + r.phase.id);
        ph.dataset.phase = r.phase.id;
        $('empfehlung').textContent = t('empfehlung.' + r.empfehlung);

        const warn = [];
        if (r.befeuchtung) warn.push(['rot', t('warn_befeuchtung')]);
        if (r.abluftWaermerAlsZuluft) warn.push(['gelb', t('warn_abluft_warm')]);
        if (luftmengeBekannt && r.ampel.geschwindigkeit === 'rot') warn.push(['rot', t('warn_geschw_rot')]);
        if (luftmengeBekannt && r.ampel.geschwindigkeit === 'gelb') warn.push(['gelb', t('warn_geschw_gelb')]);
        if (r.ampel.druck === 'rot') warn.push(['rot', t('warn_druck_max')]);
        $('warnungen').innerHTML = warn.map(([a, txt]) => `<li data-ampel="${a}">${esc(txt)}</li>`).join('');

        if (kennlinie) this._fuelleEingaben(); // berechnete Luftmenge anzeigen
        this._melde('drywatch-ergebnis', r);
    }
}

if (!customElements.get('agff-drywatch')) customElements.define('agff-drywatch', DrywatchPanel);
