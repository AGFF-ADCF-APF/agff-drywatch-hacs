// Lovelace-Cards für Home Assistant, geladen von der Integration custom_components/drywatch.
//
// type: custom:drywatch-card
// stock: Heustock Ost      # Name oder Eintrag-ID; ohne Angabe: der einzige Stock, bei mehreren alle als Reiter
// ansicht: tabs            # alle Stöcke als Reiter
// wissen: false            # Hintergrundwissen ausblenden
//
// type: custom:drywatch-uebersicht   # eine Zeile je Stock
//
// Die Card liest Stöcke und Quellen über den WebSocket-Befehl drywatch/stoecke, Werte aus den Zuständen in HA und
// schreibt Handwerte mit number.set_value bzw. drywatch.handwert_loeschen. Einstellungen (⚙) nur für Admins.
import '../ui/drywatch-panel.js';
import '../ui/luefter-wahl.js';
import { luefterZeile } from '../ui/luefter-wahl.js';
import { uebersetzer } from '../ui/texte.js';
import { PruefDialog, PRUEF_STIL } from './pruefung-dialog.js';

// Grössen der Integration → Schlüssel im Panel, erlaubte Quellen
const GROESSEN = {
    t_aussen: { kern: 't1', quellen: ['sensor', 'hand', 'keine'] },
    rf_aussen: { kern: 'h1', quellen: ['sensor', 'hand', 'keine'] },
    t_zuluft: { kern: 't2', quellen: ['sensor', 'hand'] },
    rf_zuluft: { kern: 'h2', quellen: ['sensor', 'hand'] },
    t_abluft: { kern: 't3', quellen: ['sensor', 'hand'] },
    rf_abluft: { kern: 'h3', quellen: ['sensor', 'hand'] },
    druck: { kern: 'druckMbar', quellen: ['sensor', 'hand', 'keine'] },
    luftmenge: { kern: 'luftmenge', quellen: ['sensor', 'hand', 'kennlinie', 'keine'] }
};
const KERN_ZU_G = Object.fromEntries(Object.entries(GROESSEN).map(([g, d]) => [d.kern, g]));
const EINRICHTEN = '/config/integrations/integration/drywatch';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zahl = s => (s && !['unknown', 'unavailable', ''].includes(s.state) && Number.isFinite(+s.state) ? +s.state : null);

function temperatur(v, einheit) {
    if (einheit === '°F') return (v - 32) * 5 / 9;
    if (einheit === 'K') return v - 273.15;
    return v;
}

/** Wert eines Quellsensors (Temperatur, Feuchte) in °C bzw. % */
function sensorWert(hass, g, entity) {
    const s = hass.states[entity];
    const v = zahl(s);
    if (v === null) return null;
    return g.startsWith('t_') ? temperatur(v, s.attributes?.unit_of_measurement) : v;
}

/** «vor 5 h» aus ISO-Zeit */
export function vorZeit(t, iso) {
    const ms = Date.now() - Date.parse(iso);
    if (!Number.isFinite(ms)) return '';
    const h = ms / 3.6e6;
    if (h < 1) return t('vor_min', { n: Math.max(1, Math.round(h * 60)) });
    if (h < 48) return t('vor_h', { n: Math.round(h) });
    return t('vor_tage', { n: Math.round(h / 24) });
}

const csvFeld = v => {
    const s = String(v ?? '');
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function navigiere(pfad) {
    history.pushState(null, '', pfad);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
}

/** Gemeinsam für beide Cards: Stöcke über WebSocket holen (gedrosselt), Sprache, Texte */
class Basis extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._stoecke = null;
        this._admin = false;
        this._holtSeit = 0;
    }

    get t() {
        return uebersetzer(this._hass?.locale?.language || this._hass?.language || 'de');
    }

    async _hole(sofort = false) {
        if (!this._hass) return;
        const jetzt = Date.now();
        if (!sofort && jetzt - this._holtSeit < 5000) return;
        this._holtSeit = jetzt;
        try {
            const r = await this._hass.callWS({ type: 'drywatch/stoecke' });
            this._stoecke = r.stoecke;
            this._admin = r.admin;
        } catch (e) {
            this._stoecke = [];
            this._fehler = e?.message || String(e);
        }
        this._zeichne();
    }

    /** Fehlt eine Entität eines Stocks (z. B. nach Neuladen), neu holen */
    _pruefeEntitaeten(stock) {
        if (!stock.geladen) return;
        const fehlt = [...Object.values(stock.hand), ...Object.values(stock.sensoren)].some(e => !this._hass.states[e]);
        if (fehlt) this._hole();
    }

    getCardSize() {
        return 8;
    }
}

const CARD_STIL = `
:host { display: block; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
ha-card { display: block; padding: 12px; }
.kopf { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.reiter { display: flex; gap: 4px; flex-wrap: wrap; flex: 1 1 auto; min-width: 0; }
.reiter button { font: inherit; min-height: 40px; padding: 6px 12px; border-radius: 999px; cursor: pointer;
    border: 1px solid var(--divider-color, #d6ddd2); background: transparent; color: var(--primary-text-color); }
.reiter button[aria-selected="true"] { background: var(--primary-color, #3d7a2a); color: var(--text-primary-color, #fff);
    border-color: var(--primary-color, #3d7a2a); font-weight: 700; }
.name { font-weight: 700; flex: 1 1 auto; }
.zahnrad { font: inherit; font-size: 1.2rem; min-width: 44px; min-height: 44px; border-radius: 50%; cursor: pointer;
    border: 1px solid var(--divider-color, #d6ddd2); background: transparent; color: var(--primary-text-color); }
.leer { padding: 8px 0; display: grid; gap: 10px; justify-items: start; }
.knopf { font: inherit; min-height: 44px; padding: 8px 14px; border-radius: 8px; cursor: pointer;
    border: 1px solid var(--divider-color, #d6ddd2); background: var(--secondary-background-color, #f3f6f1);
    color: var(--primary-text-color); }
.knopf.haupt { background: var(--primary-color, #3d7a2a); color: var(--text-primary-color, #fff); border-color: transparent; font-weight: 700; }
dialog { border: 0; border-radius: 16px; padding: 0; width: min(640px, calc(100vw - 16px)); max-height: calc(100vh - 32px);
    background: var(--card-background-color, #fff); color: var(--primary-text-color); }
dialog::backdrop { background: rgba(0, 0, 0, .45); }
.modal { display: grid; grid-template-rows: auto 1fr auto; max-height: calc(100vh - 32px); }
.modal header, .modal footer { padding: 12px 16px; display: flex; gap: 8px; align-items: center; }
.modal header { border-bottom: 1px solid var(--divider-color, #d6ddd2); justify-content: space-between; }
.modal header h2 { margin: 0; font-size: 1.15rem; }
.modal footer { border-top: 1px solid var(--divider-color, #d6ddd2); justify-content: flex-end; flex-wrap: wrap; }
.modal footer .links { margin-right: auto; }
.inhalt { overflow-y: auto; padding: 12px 16px; display: grid; gap: 14px; }
.raster { display: grid; gap: 8px; grid-template-columns: 1fr 1fr; }
label.f { display: grid; gap: 2px; font-size: .8rem; color: var(--secondary-text-color); min-width: 0; }
input, select { font: inherit; font-size: 16px; min-height: 44px; width: 100%; padding: 8px 10px; border-radius: 8px;
    border: 1px solid var(--divider-color, #d6ddd2); background: var(--secondary-background-color, #f3f6f1);
    color: var(--primary-text-color); min-width: 0; }
h3 { margin: 0; font-size: 1rem; }
.quelle { display: grid; gap: 6px; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); align-items: end;
    border-top: 1px solid var(--divider-color, #d6ddd2); padding-top: 8px; }
.quelle .gname { grid-column: 1 / -1; font-weight: 700; font-size: .9rem; }
.alle { display: flex; gap: 6px; align-items: center; font-size: .85rem; }
.alle input { width: auto; min-height: 0; }
.luefter-info { font-size: .85rem; color: var(--secondary-text-color); overflow-wrap: anywhere; }
.fehler { color: var(--error-color, #c62828); font-weight: 700; }
.aktionen { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; }
.kontrolle { font-size: .85rem; color: var(--secondary-text-color); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.kontrolle[data-faellig] .wann { color: var(--error-color, #c62828); font-weight: 700; }
.journal { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.journal details { border: 1px solid var(--divider-color, #d6ddd2); border-radius: 8px; padding: 0 10px; }
.journal summary { cursor: pointer; min-height: 44px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 8px 0; }
.journal .zeit { font-weight: 700; }
.journal dl { display: grid; grid-template-columns: minmax(0, 38%) minmax(0, 1fr); gap: 2px 10px; font-size: .85rem; margin: 0 0 10px; }
.journal dt { color: var(--secondary-text-color); }
.journal dd { margin: 0; overflow-wrap: anywhere; }
.meldung { position: sticky; bottom: 8px; margin-top: 8px; padding: 8px 12px; border-radius: 8px; background: #2e7d32; color: #fff; font-weight: 700; }
${PRUEF_STIL}
@media (max-width: 480px) { .quelle { grid-template-columns: 1fr; } .raster { grid-template-columns: 1fr; } }
`;

class DrywatchCard extends Basis {
    setConfig(config) {
        if (!config || typeof config !== 'object') throw new Error('drywatch-card: Konfiguration fehlt');
        if (config.entities) throw new Error('drywatch-card: «entities» gibt es nicht mehr. Sensoren wählt man jetzt im Heustock (⚙ in der Card). Statt entities: «stock: <Name>».');
        this._config = config;
        this._auswahl = null;
        this._gebaut = false;
        if (this._hass) this._zeichne();
    }

    set hass(hass) {
        const erstes = !this._hass;
        this._hass = hass;
        if (erstes || this._stoecke === null) { this._hole(true); return; }
        this._aktualisiere();
    }

    // --- Auswahl der Stöcke ------------------------------------------------------------------------------------------

    _sichtbare() {
        const alle = this._stoecke || [];
        const c = this._config;
        if (c.ansicht === 'tabs' || (!c.stock && alle.length > 1)) return alle;
        if (!c.stock) return alle.slice(0, 1);
        return alle.filter(s => s.entry_id === c.stock || s.name.toLowerCase() === String(c.stock).toLowerCase());
    }

    _aktueller() {
        const sichtbar = this._sichtbare();
        return sichtbar.find(s => s.entry_id === this._auswahl) || sichtbar[0] || null;
    }

    // --- Zeichnen ----------------------------------------------------------------------------------------------------

    _zeichne() {
        if (!this._config || !this._hass) return;
        // Offenen Dialog (Prüfung, Journal, Einstellungen) nicht wegzeichnen; nach dem Schliessen nachholen
        const offen = this.shadowRoot.getElementById('modal');
        if (offen?.open) { this._spaeter = true; return; }
        this._spaeter = false;
        const t = this.t;
        const sichtbar = this._sichtbare();
        const stock = this._aktueller();
        if (this._stoecke === null) {
            this.shadowRoot.innerHTML = `<style>${CARD_STIL}</style><ha-card><p>${esc(t('laedt'))}</p></ha-card>`;
            this._gebaut = false;
            return;
        }
        if (!stock) {
            const text = this._config.stock && this._stoecke.length ? t('stock_unbekannt', { s: this._config.stock }) : t('kein_stock');
            this.shadowRoot.innerHTML = `<style>${CARD_STIL}</style><ha-card><div class="leer"><p>${esc(text)}</p>
                ${this._admin ? `<button class="knopf haupt" id="einrichten">${esc(t('stock_einrichten'))}</button>` : ''}</div></ha-card>`;
            this.shadowRoot.getElementById('einrichten')?.addEventListener('click', () => navigiere(EINRICHTEN));
            this._gebaut = false;
            return;
        }
        this._auswahl = stock.entry_id;
        const reiter = sichtbar.length > 1
            ? `<div class="reiter" role="tablist">${sichtbar.map(s => `<button role="tab" data-id="${esc(s.entry_id)}"
                aria-selected="${s.entry_id === stock.entry_id}">${esc(s.name)}</button>`).join('')}</div>`
            : `<div class="name">${esc(stock.name)}</div>`;
        this.shadowRoot.innerHTML = `<style>${CARD_STIL}</style><ha-card>
            <div class="kopf">${reiter}
                ${this._admin ? `<button class="zahnrad" id="zahnrad" title="${esc(t('einstellungen'))}" aria-label="${esc(t('einstellungen'))}">⚙</button>` : ''}
            </div>
            <div class="aktionen">
                <button class="knopf haupt" id="pruefen">${esc(t('pruefen'))}</button>
                <button class="knopf" id="journal">${esc(t('journal'))}</button>
                <span class="kontrolle" id="kontrolle"></span>
            </div>
            <div class="meldung" id="meldung" hidden></div>
            <agff-drywatch modus="ha" sprache="${esc(this._hass.locale?.language || this._hass.language || 'de')}"
                ${this._config.wissen === false ? 'ohne-wissen' : ''}
                ${this._config.datei_basis ? `datei-basis="${esc(this._config.datei_basis)}"` : ''}></agff-drywatch>
            <dialog id="modal"></dialog>
        </ha-card>`;
        const $ = id => this.shadowRoot.getElementById(id);
        this.shadowRoot.querySelectorAll('.reiter button').forEach(b => b.addEventListener('click', () => {
            this._auswahl = b.dataset.id;
            this._zeichne();
        }));
        $('zahnrad')?.addEventListener('click', () => this._oeffneEinstellungen());
        $('pruefen').addEventListener('click', () => this._oeffnePruefung());
        $('modal').addEventListener('close', () => { if (this._spaeter) this._zeichne(); });
        $('journal').addEventListener('click', () => this._oeffneJournal());
        const panel = this.shadowRoot.querySelector('agff-drywatch');
        panel.addEventListener('drywatch-handwert', e => this._setzeHandwert(e.detail.k, e.detail.wert));
        panel.addEventListener('drywatch-handwert-loeschen', e => this._loescheHandwert(e.detail.k));
        this._panel = panel;
        this._zuletzt = null;
        this._gebaut = true;
        this._aktualisiere();
    }

    /** Werte und Herkunft aus den Zuständen in HA an das Panel geben */
    _aktualisiere() {
        if (!this._gebaut) { this._zeichne(); return; }
        const stock = this._aktueller();
        if (!stock) return;
        this._pruefeEntitaeten(stock);
        const hass = this._hass;
        const hw = hass.states[stock.sensoren.handwerte];
        const herkunftServer = hw?.attributes?.quellen || {};
        const veraltet = new Set(hw?.attributes?.veraltet || []);
        const werte = { hoehe: stock.hoehe, flaeche: stock.flaeche };
        const quellen = {};
        const jetzt = Date.now();
        for (const [g, d] of Object.entries(GROESSEN)) {
            const q = stock.quellen[g]?.quelle || 'keine';
            const art = herkunftServer[g] || q;
            const hand = hass.states[stock.hand[g]];
            const gesetzt = hand?.attributes?.gesetzt ? Date.parse(hand.attributes.gesetzt) : NaN;
            // auf Minuten gerundet, damit nicht jede Sekunde neu gezeichnet wird
            const alter_h = Number.isFinite(gesetzt) ? Math.floor((jetzt - gesetzt) / 60000) / 60 : null;
            let wert = null;
            if (art === 'hand' || art === 'uebersteuert') wert = zahl(hand);
            else if (art === 'sensor') wert = g === 'druck' || g === 'luftmenge'
                ? zahl(hass.states[stock.sensoren[g]]) : sensorWert(hass, g, stock.quellen[g].entity);
            else if (art === 'kennlinie') wert = zahl(hass.states[stock.sensoren.luftmenge]);
            werte[d.kern] = wert;
            quellen[d.kern] = {
                art, alter_h, veraltet: veraltet.has(g),
                sensor_wert: art === 'uebersteuert' ? sensorWert(hass, g, stock.quellen[g].entity) : null
            };
        }
        this._zeigeKontrolle(stock);
        // Nur neu zeichnen, wenn sich etwas geändert hat (hass kommt bei jeder Zustandsänderung in HA)
        const daten = { werte, quellen, luefter: stock.luefter };
        const schluessel = JSON.stringify(daten);
        if (schluessel === this._zuletzt) return;
        this._zuletzt = schluessel;
        this._panel.setze(daten);
    }

    _zeigeKontrolle(stock) {
        const t = this.t;
        const el = this.shadowRoot.getElementById('kontrolle');
        if (!el) return;
        const lk = this._hass.states[stock.sensoren.letzte_kontrolle];
        const faellig = this._hass.states[stock.sensoren.kontrolle_faellig]?.state === 'on';
        const zeit = lk && !['unknown', 'unavailable'].includes(lk.state) ? lk.state : null;
        const stufe = lk?.attributes?.stufe;
        el.toggleAttribute('data-faellig', faellig);
        el.innerHTML = `${esc(t('letzte_kontrolle'))}: <span class="wann">${esc(zeit ? vorZeit(t, zeit) : t('nie'))}${faellig ? ` · ${esc(t('faellig'))}` : ''}</span>
            ${zeit && stufe ? `<span class="stufe" data-stufe="${esc(stufe)}">${esc(t('stufe.' + stufe))}</span>` : ''}
            ${zeit && lk.attributes?.person ? `· ${esc(lk.attributes.person)}` : ''}`;
    }

    _meldung(text) {
        const el = this.shadowRoot.getElementById('meldung');
        if (!el) return;
        el.textContent = text;
        el.hidden = false;
        clearTimeout(this._meldungZeit);
        this._meldungZeit = setTimeout(() => { el.hidden = true; }, 4000);
    }

    // --- Werte prüfen und Journal ----------------------------------------------------------------------------------

    async _ladeJournal(stock, vor) {
        return this._hass.callWS({ type: 'drywatch/journal', entry_id: stock.entry_id, limit: 20, ...(vor ? { vor } : {}) });
    }

    async _oeffnePruefung() {
        const stock = this._aktueller();
        if (!stock) return;
        let vorherige = [];
        try { vorherige = (await this._ladeJournal(stock)).eintraege; } catch { /* ohne frühere Kontrollen weiter */ }
        const hass = this._hass;
        const sensorwerte = {};
        for (const g of ['t_zuluft', 'rf_zuluft', 't_abluft', 'rf_abluft']) {
            if (stock.quellen[g]?.quelle === 'sensor') sensorwerte[g] = sensorWert(hass, g, stock.quellen[g].entity);
        }
        if (stock.quellen.druck?.quelle === 'sensor') sensorwerte.druck = zahl(hass.states[stock.sensoren.druck]);
        const phase = hass.states[stock.sensoren.phase]?.state;
        new PruefDialog(this.shadowRoot.getElementById('modal'), {
            hass, stock, sensorwerte, vorherige, t: this.t,
            phase: ['start', 'haupt', 'end', 'lager'].includes(phase) ? phase : null,
            gespeichert: () => this._meldung(this.t('gespeichert'))
        }).oeffne();
    }

    async _oeffneJournal() {
        const stock = this._aktueller();
        if (!stock) return;
        this._journal = { stock, eintraege: [], mehr: false };
        const modal = this.shadowRoot.getElementById('modal');
        try {
            const r = await this._ladeJournal(stock);
            Object.assign(this._journal, r);
        } catch (e) {
            this._journal.fehler = e?.message || String(e);
        }
        this._zeichneJournal();
        if (!modal.open) modal.showModal();
    }

    _zeichneJournal() {
        const t = this.t;
        const j = this._journal;
        const modal = this.shadowRoot.getElementById('modal');
        const datum = iso => new Date(iso).toLocaleString(this._hass.locale?.language || 'de', { dateStyle: 'short', timeStyle: 'short' });
        const befund = x => {
            const w = { ...x.werte };
            if (w.groesse) w.groesse = t(w.groesse);
            return `<li data-stufe="${esc(x.stufe)}"><span class="stufe" data-stufe="${esc(x.stufe)}">${esc(t('stufe.' + x.stufe))}</span> ${esc(t(x.text, w))}</li>`;
        };
        const zeilen = j.eintraege.map(e => {
            const k = e.kontrolle || {};
            const luft = (ort) => k[ort] && (k[ort].t != null || k[ort].rf != null) ? `${k[ort].t ?? '–'} °C · ${k[ort].rf ?? '–'} %` : '';
            const ms = (k.messstellen || []).filter(m => m.t != null).map(m => `${m.name || '?'}${m.tiefe != null ? ` (${m.tiefe} m)` : ''}: ${m.t} °C`).join(', ');
            const sinne = Object.entries(k.sinne || {}).flatMap(([b, ids]) => (ids || []).map(id => t(`sinn.${b}.${id}`))).join(', ');
            const l = k.luefter || {};
            const angaben = [
                [t('s.zuluft'), luft('zuluft')], [t('s.abluft'), luft('abluft')], [t('s.messstellen'), ms],
                [t('s.waermebild'), k.waermebild?.t != null ? `${k.waermebild.t} °C ${k.waermebild.ort || ''}` : ''],
                [t('s.sinne'), sinne],
                [t('f.betrieb'), [l.betrieb ? t('betrieb.' + l.betrieb) : '', l.druck != null ? `${l.druck} mbar` : ''].filter(Boolean).join(' · ')],
                [t('f.notiz'), e.notiz],
                [t('j.uebernommen'), Object.entries(e.uebernommen || {}).map(([g, w]) => `${t('g.' + g)} ${w}`).join(', ')]
            ].filter(([, v]) => v);
            return `<li><details><summary><span class="zeit">${esc(datum(e.zeit))}</span>
                    <span class="stufe" data-stufe="${esc(e.stufe)}">${esc(t('stufe.' + e.stufe))}</span>
                    ${e.max_temp != null ? `<span>${esc(t('j.max', { t: Number(e.max_temp).toFixed(1) }))}</span>` : ''}
                    <span>${esc(e.person)}</span></summary>
                ${(e.befunde || []).length ? `<ul class="befunde">${e.befunde.map(befund).join('')}</ul>` : `<p>${esc(t('keine_befunde'))}</p>`}
                <dl>${angaben.map(([k2, v]) => `<dt>${esc(k2)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
                ${this._admin ? `<p><button type="button" class="knopf" data-loeschen="${esc(e.id)}">${esc(t('j.loeschen'))}</button></p>` : ''}
            </details></li>`;
        }).join('');
        modal.innerHTML = `<form class="modal" method="dialog">
            <header><h2>${esc(t('journal'))} · ${esc(j.stock.name)}</h2><button type="button" class="knopf" data-zu>${esc(t('schliessen'))}</button></header>
            <div class="inhalt">
                ${j.fehler ? `<p class="fehler">${esc(j.fehler)}</p>` : ''}
                ${j.eintraege.length ? `<ul class="journal">${zeilen}</ul>` : `<p>${esc(t('j.leer'))}</p>`}
                ${j.mehr ? `<button type="button" class="knopf" id="j-mehr">${esc(t('j.mehr'))}</button>` : ''}
            </div>
            <footer>
                <button type="button" class="knopf" id="j-csv" ${j.eintraege.length ? '' : 'disabled'}>${esc(t('j.export'))}</button>
                <button type="button" class="knopf haupt" id="j-pruefen">${esc(t('pruefen'))}</button>
            </footer></form>`;
        const $ = id => modal.querySelector('#' + id);
        modal.querySelectorAll('[data-zu]').forEach(b => b.addEventListener('click', () => modal.close()));
        $('j-pruefen').addEventListener('click', () => { modal.close(); this._oeffnePruefung(); });
        $('j-mehr')?.addEventListener('click', async () => {
            const r = await this._ladeJournal(j.stock, j.eintraege[j.eintraege.length - 1].zeit);
            j.eintraege.push(...r.eintraege);
            j.mehr = r.mehr;
            this._zeichneJournal();
        });
        $('j-csv').addEventListener('click', () => this._csv());
        modal.querySelectorAll('[data-loeschen]').forEach(b => b.addEventListener('click', async () => {
            if (!confirm(t('j.loeschen_frage'))) return;
            await this._hass.callWS({ type: 'drywatch/journal_loeschen', entry_id: j.stock.entry_id, eintrag: b.dataset.loeschen });
            j.eintraege = j.eintraege.filter(e => e.id !== b.dataset.loeschen);
            this._zeichneJournal();
        }));
    }

    async _csv() {
        const t = this.t;
        const j = this._journal;
        // Alle Einträge holen, nicht nur die angezeigten
        let alle = [...j.eintraege];
        let mehr = j.mehr;
        while (mehr) {
            const r = await this._ladeJournal(j.stock, alle[alle.length - 1].zeit);
            alle.push(...r.eintraege);
            mehr = r.mehr;
        }
        const kopf = ['zeit', 'person', 'stufe', 'max_temp', 'zuluft_t', 'zuluft_rf', 'abluft_t', 'abluft_rf', 'messstellen',
            'waermebild_t', 'waermebild_ort', 'griff', 'geruch', 'sicht', 'luefter', 'druck_mbar', 'geraeusch', 'ansaugung_frei',
            'befunde', 'notiz', 'uebernommen'];
        const zeilen = alle.map(e => {
            const k = e.kontrolle || {};
            const l = k.luefter || {};
            return [e.zeit, e.person, e.stufe, e.max_temp, k.zuluft?.t, k.zuluft?.rf, k.abluft?.t, k.abluft?.rf,
                (k.messstellen || []).filter(m => m.t != null).map(m => `${m.name}${m.tiefe != null ? `@${m.tiefe}m` : ''}=${m.t}`).join(' | '),
                k.waermebild?.t, k.waermebild?.ort, ...['griff', 'geruch', 'sicht'].map(b => (k.sinne?.[b] || []).join(' | ')),
                l.betrieb, l.druck, l.geraeusch, l.ansaugung_frei,
                (e.befunde || []).map(x => { const w = { ...x.werte }; if (w.groesse) w.groesse = t(w.groesse); return `[${x.stufe}] ${t(x.text, w)}`; }).join(' | '),
                e.notiz, Object.entries(e.uebernommen || {}).map(([g, w]) => `${g}=${w}`).join(' | ')].map(csvFeld).join(';');
        });
        const blob = new Blob(['\ufeff' + [kopf.join(';'), ...zeilen].join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `drywatch-journal-${j.stock.name.replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`;
        this.shadowRoot.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    async _setzeHandwert(kern, wert) {
        const stock = this._aktueller();
        const entity = stock?.hand[KERN_ZU_G[kern]];
        if (!entity) return;
        await this._hass.callService('number', 'set_value', { entity_id: entity, value: wert });
    }

    async _loescheHandwert(kern) {
        const stock = this._aktueller();
        const entity = stock?.hand[KERN_ZU_G[kern]];
        if (!entity) return;
        await this._hass.callService('drywatch', 'handwert_loeschen', { entity_id: entity });
    }

    // --- Einstellungen (Modal) ------------------------------------------------------------------------------------------

    _sensorListe(g, alle) {
        const passt = s => {
            const a = s.attributes || {};
            if (alle) return true;
            if (g.startsWith('t_')) return a.device_class === 'temperature';
            if (g.startsWith('rf_')) return a.device_class === 'humidity';
            if (g === 'druck') return ['pressure', 'atmospheric_pressure'].includes(a.device_class) || ['Pa', 'hPa', 'kPa', 'mbar', 'bar'].includes(a.unit_of_measurement);
            return a.device_class === 'volume_flow_rate' || /^(m³|L|ft³)\//.test(a.unit_of_measurement || '');
        };
        const eigene = new Set(Object.values(this._aktueller()?.sensoren || {}));
        return Object.values(this._hass.states)
            .filter(s => s.entity_id.startsWith('sensor.') && !eigene.has(s.entity_id) && passt(s))
            .map(s => ({ id: s.entity_id, name: s.attributes?.friendly_name || s.entity_id, einheit: s.attributes?.unit_of_measurement || '' }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    _oeffneEinstellungen() {
        const stock = this._aktueller();
        if (!stock) return;
        this._entwurf = {
            name: stock.name, hoehe: stock.hoehe, flaeche: stock.flaeche,
            quellen: JSON.parse(JSON.stringify(stock.quellen)), luefter: stock.luefter, alle: {}, wahl: false
        };
        this._zeichneModal();
        this.shadowRoot.getElementById('modal').showModal();
    }

    _zeichneModal(fehler = '') {
        const t = this.t;
        const e = this._entwurf;
        const modal = this.shadowRoot.getElementById('modal');
        const option = (wert, text, gewaehlt) => `<option value="${esc(wert)}"${gewaehlt ? ' selected' : ''}>${esc(text)}</option>`;
        const zeilen = Object.entries(GROESSEN).map(([g, d]) => {
            const q = e.quellen[g] || { quelle: 'hand' };
            const sensoren = this._sensorListe(g, e.alle[g]);
            if (q.entity && !sensoren.some(s => s.id === q.entity)) sensoren.unshift({ id: q.entity, name: q.entity, einheit: '' });
            const sensorWahl = q.quelle === 'sensor' ? `<label class="f">${esc(t('q.sensor'))}
                <select data-sensor="${g}">${option('', t('sensor_waehlen'), !q.entity)}
                ${sensoren.map(s => option(s.id, `${s.name}${s.einheit ? ` (${s.einheit})` : ''}`, s.id === q.entity)).join('')}</select></label>
                <label class="alle" style="grid-column: 1 / -1"><input type="checkbox" data-alle="${g}"${e.alle[g] ? ' checked' : ''}>${esc(t('alle_sensoren'))}</label>` : '<span></span>';
            return `<div class="quelle"><div class="gname">${esc(t('g.' + g))}</div>
                <label class="f">${esc(t('quelle'))}<select data-quelle="${g}">
                    ${d.quellen.map(x => option(x, t('q.' + x), x === q.quelle)).join('')}</select></label>
                ${sensorWahl}</div>`;
        }).join('');
        const l = e.luefter;
        modal.innerHTML = `<form class="modal" method="dialog">
            <header><h2>${esc(t('einstellungen'))}</h2><button type="button" class="knopf" data-zu>${esc(t('schliessen'))}</button></header>
            <div class="inhalt">
                <label class="f">${esc(t('name'))}<input id="m-name" value="${esc(e.name)}" maxlength="60" required></label>
                <div class="raster">
                    <label class="f">${esc(t('hoehe'))}<input id="m-hoehe" type="number" inputmode="decimal" min="0" max="3000" step="10" value="${esc(e.hoehe)}"></label>
                    <label class="f">${esc(t('flaeche'))}<input id="m-flaeche" type="number" inputmode="decimal" min="1" max="2000" step="1" value="${esc(e.flaeche)}"></label>
                </div>
                <h3>${esc(t('quellen'))}</h3>
                ${zeilen}
                <h3>${esc(t('luefter'))}</h3>
                <div>${l ? `<div><strong>${esc(`${l.marke ?? ''} ${l.modell || l.name}`.trim())}</strong></div>
                    <div class="luefter-info">${esc(l.punkte ? luefterZeile({ kw: NaN, rpm: NaN, ...l }, t) : '')}</div>` : esc(t('luefter_keiner'))}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="button" class="knopf" id="m-wahl">${esc(l ? t('luefter_aendern') : t('luefter_waehlen'))}</button>
                    ${l ? `<button type="button" class="knopf" id="m-weg">${esc(t('luefter_entfernen'))}</button>` : ''}
                </div>
                <agff-luefter-wahl id="m-luefter" sprache="${esc(this._hass.locale?.language || 'de')}" ${e.wahl ? '' : 'hidden'}></agff-luefter-wahl>
                ${fehler ? `<p class="fehler">${esc(fehler)}</p>` : ''}
            </div>
            <footer>
                <button type="button" class="knopf links" id="m-neu">${esc(t('weiterer_stock'))}</button>
                <button type="button" class="knopf" data-zu>${esc(t('abbrechen'))}</button>
                <button type="submit" class="knopf haupt" id="m-speichern">${esc(t('speichern'))}</button>
            </footer>
        </form>`;
        const $ = id => modal.querySelector('#' + id);
        const merke = () => {
            e.name = $('m-name').value.trim();
            e.hoehe = parseFloat($('m-hoehe').value);
            e.flaeche = parseFloat($('m-flaeche').value);
        };
        modal.querySelectorAll('[data-zu]').forEach(b => b.addEventListener('click', () => modal.close()));
        modal.querySelectorAll('select[data-quelle]').forEach(s => s.addEventListener('change', () => {
            merke();
            const g = s.dataset.quelle;
            e.quellen[g] = { quelle: s.value, ...(s.value === 'sensor' && e.quellen[g]?.entity ? { entity: e.quellen[g].entity } : {}) };
            this._zeichneModal();
        }));
        modal.querySelectorAll('select[data-sensor]').forEach(s => s.addEventListener('change', () => {
            e.quellen[s.dataset.sensor] = { quelle: 'sensor', entity: s.value };
        }));
        modal.querySelectorAll('input[data-alle]').forEach(c => c.addEventListener('change', () => {
            merke();
            e.alle[c.dataset.alle] = c.checked;
            this._zeichneModal();
        }));
        $('m-wahl').addEventListener('click', () => {
            merke();
            e.wahl = !e.wahl;
            this._zeichneModal();
            if (e.wahl) $('m-luefter').focus();
        });
        $('m-weg')?.addEventListener('click', () => { merke(); e.luefter = null; this._zeichneModal(); });
        $('m-luefter').addEventListener('luefter-gewaehlt', ev => { merke(); e.luefter = ev.detail; e.wahl = false; this._zeichneModal(); });
        $('m-neu').addEventListener('click', () => { modal.close(); navigiere(EINRICHTEN); });
        modal.querySelector('form').addEventListener('submit', ev => { ev.preventDefault(); merke(); this._speichere(); });
    }

    async _speichere() {
        const t = this.t;
        const e = this._entwurf;
        const fehlend = Object.entries(e.quellen).find(([, q]) => q.quelle === 'sensor' && !q.entity);
        if (fehlend) { this._zeichneModal(t('fehler_sensor', { g: t('g.' + fehlend[0]) })); return; }
        const stock = this._aktueller();
        const quellen = Object.fromEntries(Object.entries(e.quellen).map(([g, q]) =>
            [g, q.quelle === 'sensor' ? { quelle: 'sensor', entity: q.entity } : { quelle: q.quelle }]));
        try {
            await this._hass.callWS({
                type: 'drywatch/stock_aendern', entry_id: stock.entry_id, name: e.name || stock.name,
                hoehe: Number.isFinite(e.hoehe) ? e.hoehe : stock.hoehe,
                flaeche: Number.isFinite(e.flaeche) && e.flaeche >= 1 ? e.flaeche : stock.flaeche,
                quellen,
                luefter: e.luefter ? { name: e.luefter.name, marke: e.luefter.marke, kw: Number.isFinite(e.luefter.kw) ? e.luefter.kw : null,
                    pmax: e.luefter.pmax, punkte: e.luefter.punkte, ...(e.luefter.modell ? { modell: e.luefter.modell } : {}) } : null
            });
        } catch (fehler) {
            this._zeichneModal(t('fehler_speichern', { f: fehler?.message || String(fehler) }));
            return;
        }
        this.shadowRoot.getElementById('modal').close();
        // Die Integration lädt den Stock neu; danach Entitäten und Quellen neu holen
        setTimeout(() => this._hole(true), 1500);
    }
}

// --- Übersicht -------------------------------------------------------------------------------------------------------

const UEBERSICHT_STIL = `
:host { display: block; }
* { box-sizing: border-box; }
ha-card { display: block; padding: 12px; container-type: inline-size; }
h2 { margin: 0 0 8px; font-size: 1.1rem; }
.nur-schmal { display: none; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 8px 6px; border-top: 1px solid var(--divider-color, #d6ddd2); vertical-align: top; }
th { font-size: .75rem; color: var(--secondary-text-color); font-weight: 400; border-top: 0; }
td.z { text-align: right; white-space: nowrap; }
tr[data-id] { cursor: pointer; }
.phase { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: .8rem; font-weight: 700; color: #fff;
    background: var(--primary-color, #3d7a2a); white-space: nowrap; }
.phase[data-phase="start"] { background: #1565c0; } .phase[data-phase="haupt"] { background: #b45309; }
.phase[data-phase="end"] { background: #4d7c0f; } .phase[data-phase="lager"] { background: #047857; }
.empf { font-size: .85rem; color: var(--secondary-text-color); }
.hand { display: inline-block; padding: 0 6px; border-radius: 4px; font-size: .75rem; font-weight: 700; color: #fff; background: #c2410c; margin-top: 2px; }
.hand.alt { background: var(--error-color, #c62828); }
.leer { color: var(--secondary-text-color); }
td.kontrolle { font-size: .85rem; white-space: nowrap; }
td.kontrolle.faellig { color: var(--error-color, #c62828); }
.punkt { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 4px; background: #2e7d32; }
.punkt[data-stufe="gelb"] { background: #a16207; } .punkt[data-stufe="orange"] { background: #c2410c; }
.punkt[data-stufe="rot"] { background: #c62828; } .punkt[data-stufe="alarm"] { background: #7f1d1d; }
@container (max-width: 560px) { .weg2 { display: none; } }
@container (max-width: 460px) { .weg { display: none; } .nur-schmal { display: inline; } th, td { padding: 8px 4px; } }
`;

class DrywatchUebersicht extends Basis {
    setConfig(config) {
        this._config = config || {};
        if (this._hass) this._zeichne();
    }

    set hass(hass) {
        const erstes = !this._hass;
        this._hass = hass;
        if (erstes) { this._hole(true); return; }
        this._zeichne();
    }

    _zeichne() {
        if (!this._hass || !this._config) return;
        const t = this.t;
        const hass = this._hass;
        const stoecke = this._stoecke;
        const titel = this._config.titel ?? t('stoecke');
        if (!stoecke) {
            this.shadowRoot.innerHTML = `<style>${UEBERSICHT_STIL}</style><ha-card><p>${esc(t('laedt'))}</p></ha-card>`;
            return;
        }
        const zeilen = stoecke.map(s => {
            this._pruefeEntitaeten(s);
            const st = k => hass.states[s.sensoren[k]];
            const phase = st('phase')?.state;
            const empf = st('empfehlung')?.state;
            const lh = zahl(st('wasserentzug'));
            const druck = zahl(st('druck'));
            const hw = st('handwerte');
            const n = zahl(hw) || 0;
            const alt = (hw?.attributes?.veraltet || []).length;
            const hatPhase = phase && !['unknown', 'unavailable'].includes(phase);
            const lk = st('letzte_kontrolle');
            const lkZeit = lk && !['unknown', 'unavailable'].includes(lk.state) ? lk.state : null;
            const faellig = hass.states[s.sensoren.kontrolle_faellig]?.state === 'on';
            const lkStufe = lk?.attributes?.stufe;
            return `<tr data-id="${esc(s.entry_id)}">
                <td><strong>${esc(s.name)}</strong><br>
                    ${n ? `<span class="hand${alt ? ' alt' : ''}">${esc(t('handwerte_n', { n }))}${alt ? ` · ${esc(t('handwerte_alt', { n: alt }))}` : ''}</span>` : ''}</td>
                <td>${hatPhase ? `<span class="phase" data-phase="${esc(phase)}">${esc(t('phase.' + phase))}</span><br>
                    <span class="empf">${esc(t('empfehlung.' + empf))}</span>` : `<span class="leer">${esc(t('keine_werte'))}</span>`}
                    ${lh === null ? '' : `<span class="nur-schmal"><br>${Math.round(lh)} l/h</span>`}</td>
                <td class="kontrolle${faellig ? ' faellig' : ''}">${lkZeit ? esc(vorZeit(t, lkZeit)) : esc(t('nie'))}
                    ${lkZeit && lkStufe ? `<br><span class="punkt" data-stufe="${esc(lkStufe)}"></span>${esc(t('stufe.' + lkStufe))}` : ''}
                    ${faellig ? `<br><strong>${esc(t('faellig'))}</strong>` : ''}</td>
                <td class="z weg">${lh === null ? '–' : `${Math.round(lh)} l/h`}</td>
                <td class="z weg2">${druck === null ? '–' : `${druck.toFixed(1)} mbar`}</td>
            </tr>`;
        }).join('');
        this.shadowRoot.innerHTML = `<style>${UEBERSICHT_STIL}</style><ha-card>
            ${titel ? `<h2>${esc(titel)}</h2>` : ''}
            ${stoecke.length ? `<table><thead><tr><th></th><th>${esc(t('phase'))}</th><th>${esc(t('letzte_kontrolle'))}</th><th class="z weg">${esc(t('wasser_lh'))}</th>
                <th class="z weg2">${esc(t('g.druck'))}</th></tr></thead><tbody>${zeilen}</tbody></table>` : `<p class="leer">${esc(t('kein_stock'))}</p>`}
        </ha-card>`;
        this.shadowRoot.querySelectorAll('tr[data-id]').forEach(tr => tr.addEventListener('click', () => {
            const s = stoecke.find(x => x.entry_id === tr.dataset.id);
            const ziel = this._config.ziel;
            if (ziel) { navigiere(ziel); return; }
            this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: s.sensoren.empfehlung }, bubbles: true, composed: true }));
        }));
    }

    getCardSize() {
        return 1 + (this._stoecke?.length || 1);
    }
}

if (!customElements.get('drywatch-card')) customElements.define('drywatch-card', DrywatchCard);
if (!customElements.get('drywatch-uebersicht')) customElements.define('drywatch-uebersicht', DrywatchUebersicht);
DrywatchCard.getStubConfig = () => ({});
DrywatchUebersicht.getStubConfig = () => ({});
window.customCards = window.customCards || [];
for (const [type, name, description] of [
    ['drywatch-card', 'DryWatch Heubelüftung', 'Ein oder mehrere Heustöcke: Wasserentzug, Phase, Empfehlung, Handwerte (AGFF)'],
    ['drywatch-uebersicht', 'DryWatch Übersicht', 'Alle Heustöcke in einer Tabelle (AGFF)']
]) {
    if (!window.customCards.some(c => c.type === type)) {
        window.customCards.push({ type, name, description, documentationURL: 'https://github.com/AGFF-ADCF-APF/agff-drywatch-hacs' });
    }
}
