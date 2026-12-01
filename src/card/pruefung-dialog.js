// «Werte prüfen»: geführte Kontrolle in 8 Schritten. Zeichnet in ein <dialog> der Card (nutzt deren Stil).
// Bewertung mit dem gemeinsamen Kern (src/core/pruefung.js); ein angefangener Ablauf bleibt im Browser, bis er
// gespeichert ist. Speichern über den WebSocket-Befehl drywatch/kontrolle_speichern.
import { bewerte, SINNE, messstellenNamen, vergleich, PRUEFUNG } from '../core/index.js';

const SCHRITTE = ['person', 'zuluft', 'abluft', 'messstellen', 'waermebild', 'sinne', 'luefter', 'abschluss'];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zahl = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(+String(v).replace(',', '.')) ? +String(v).replace(',', '.') : null);
const fmt = (v, n = 1) => (Number.isFinite(v) ? v.toFixed(n) : '–');

function leer(person) {
    return {
        person, zuluft: { t: null, rf: null }, abluft: { t: null, rf: null }, messstellen: [], waermebild: { t: null, ort: '' },
        sinne: { griff: [], geruch: [], sicht: [] }, luefter: { betrieb: null, druck: null, geraeusch: null, ansaugung_frei: null },
        notiz: '', uebernehmen: {}
    };
}

export const PRUEF_STIL = `
.schritte { display: flex; gap: 4px; }
.schritte span { flex: 1; height: 4px; border-radius: 2px; background: var(--divider-color, #d6ddd2); }
.schritte span[data-fertig] { background: var(--primary-color, #3d7a2a); }
.hinweis { font-size: .9rem; color: var(--secondary-text-color); margin: 0; }
.stufe { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: .8rem; font-weight: 700; color: #fff; white-space: nowrap; }
.stufe[data-stufe="gruen"] { background: #2e7d32; } .stufe[data-stufe="gelb"] { background: #a16207; }
.stufe[data-stufe="orange"] { background: #c2410c; } .stufe[data-stufe="rot"] { background: #c62828; }
.stufe[data-stufe="alarm"] { background: #7f1d1d; }
.befunde { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.befunde li { border-left: 4px solid #a16207; padding: 6px 8px; border-radius: 4px; background: var(--secondary-background-color, #f3f6f1); font-size: .9rem; }
.befunde li[data-stufe="orange"] { border-color: #c2410c; } .befunde li[data-stufe="rot"] { border-color: #c62828; }
.befunde li[data-stufe="alarm"] { border-color: #7f1d1d; font-weight: 700; }
.alarm { background: #b91c1c; color: #fff; border-radius: 10px; padding: 12px; display: grid; gap: 6px; }
.alarm strong { font-size: 1.15rem; }
.alarm a { justify-self: start; background: #fff; color: #b91c1c; font-weight: 800; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-size: 1.1rem; }
.vergleich { font-size: .8rem; color: var(--secondary-text-color); }
.vergleich[data-stufe="gelb"] { color: #a16207; font-weight: 700; }
.zeile { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto; gap: 6px; align-items: end; }
.auswahl { display: grid; gap: 4px; }
.auswahl label { display: flex; gap: 10px; align-items: center; min-height: 44px; padding: 4px 8px; border-radius: 8px;
    border: 1px solid var(--divider-color, #d6ddd2); cursor: pointer; }
.auswahl input { width: 22px; height: 22px; min-height: 0; flex: none; }
.auswahl .stufe { margin-left: auto; }
.knoepfe { display: flex; gap: 6px; flex-wrap: wrap; }
.knoepfe button[aria-pressed="true"] { background: var(--primary-color, #3d7a2a); color: var(--text-primary-color, #fff); border-color: transparent; }
textarea { font: inherit; font-size: 16px; width: 100%; min-height: 88px; padding: 8px 10px; border-radius: 8px;
    border: 1px solid var(--divider-color, #d6ddd2); background: var(--secondary-background-color, #f3f6f1); color: var(--primary-text-color); }
@media (max-width: 480px) { .zeile { grid-template-columns: 1fr 1fr; } .zeile .name { grid-column: 1 / -1; } }
`;

export class PruefDialog {
    /**
     * @param {HTMLDialogElement} dialog
     * @param {{hass, stock, sensorwerte:object, phase:string|null, vorherige:Array, t:Function, gespeichert:Function}} o
     *   sensorwerte: aktuelle Sensorwerte je Grösse (t_zuluft, rf_zuluft, t_abluft, rf_abluft, druck), nur wo Quelle Sensor
     */
    constructor(dialog, o) {
        Object.assign(this, o);
        this.dialog = dialog;
        this.schritt = 0;
        this.schluessel = `drywatch-pruefung:${o.stock.entry_id}`;
        this.k = this._ladeEntwurf() || leer(o.hass.user?.name || '');
        if (!this.k.messstellen.length) {
            const namen = messstellenNamen(o.vorherige).slice(0, 3);
            this.k.messstellen = (namen.length ? namen : ['']).map(name => ({ name, tiefe: null, t: null }));
        }
    }

    _ladeEntwurf() {
        try {
            const e = JSON.parse(localStorage.getItem(this.schluessel) || 'null');
            return e && typeof e === 'object' && e.sinne ? e : null;
        } catch { return null; }
    }

    _merkeEntwurf() {
        try { localStorage.setItem(this.schluessel, JSON.stringify(this.k)); } catch { /* ohne Speicher weiter */ }
    }

    _vergiss() {
        try { localStorage.removeItem(this.schluessel); } catch { /* egal */ }
    }

    oeffne() {
        this.zeichne();
        this.dialog.showModal();
    }

    /** Kontrolle mit Sensorwerten und Phase, wie sie bewertet und gespeichert wird */
    _kontrolle() {
        const { person, notiz, uebernehmen, ...rest } = this.k;
        return { ...rest, sensoren: this.sensorwerte, phase: this.phase };
    }

    _bewertung() {
        return bewerte(this._kontrolle(), this.vorherige, new Date());
    }

    /** Werte, die als Handwert übernommen werden können: Grösse → {wert, art: 'hand'|'sensor'} */
    _kandidaten() {
        const q = this.stock.quellen;
        const k = this.k;
        const roh = {
            t_zuluft: k.zuluft.t, rf_zuluft: k.zuluft.rf, t_abluft: k.abluft.t, rf_abluft: k.abluft.rf, druck: k.luefter.druck
        };
        const aus = {};
        for (const [g, w] of Object.entries(roh)) {
            const art = q[g]?.quelle;
            if (zahl(w) !== null && (art === 'hand' || art === 'sensor') && this.stock.hand[g]) aus[g] = { wert: zahl(w), art };
        }
        return aus;
    }

    zeichne() {
        const t = this.t;
        const n = SCHRITTE[this.schritt];
        this.dialog.innerHTML = `<form class="modal" method="dialog" novalidate>
            <header><h2>${esc(t('s.' + n))}</h2><button type="button" class="knopf" data-zu>${esc(t('schliessen'))}</button></header>
            <div class="inhalt">
                <div class="schritte" aria-label="${this.schritt + 1}/${SCHRITTE.length}">${SCHRITTE.map((_, i) => `<span${i <= this.schritt ? ' data-fertig' : ''}></span>`).join('')}</div>
                <div id="p-alarm"></div>
                ${t('h.' + n) !== 'h.' + n ? `<p class="hinweis">${esc(t('h.' + n))}</p>` : ''}
                ${this['_' + n]()}
                <div id="p-befunde"></div>
            </div>
            <footer>
                ${this.schritt === 0 ? `<button type="button" class="knopf links" id="p-neu">${esc(t('neu_beginnen'))}</button>` : ''}
                ${this.schritt > 0 ? `<button type="button" class="knopf links" id="p-zurueck">${esc(t('zurueck'))}</button>` : ''}
                ${n === 'abschluss'
                    ? `<button type="submit" class="knopf haupt" id="p-speichern">${esc(t('speichern'))}</button>`
                    : `<button type="submit" class="knopf haupt" id="p-weiter">${esc(t('weiter'))}</button>`}
            </footer>
        </form>`;
        this._verdrahte();
        this._auswertung();
    }

    /** Nur Bewertung neu zeichnen (Alarm, Befunde des Schritts, Vergleich mit Sensor), Eingaben bleiben stehen */
    _auswertung() {
        const t = this.t;
        const n = SCHRITTE[this.schritt];
        const b = this._bewertung();
        const d = this.dialog;
        const alarm = b.befunde.some(x => x.stufe === 'alarm');
        d.querySelector('#p-alarm').innerHTML = alarm ? `<div class="alarm" role="alert"><strong>${esc(t('alarm.titel'))}</strong>
            <span>${esc(t('alarm.text'))}</span><a href="tel:118">${esc(t('alarm.anrufen'))}</a></div>` : '';
        const hier = n === 'abschluss' ? [] : b.befunde.filter(x => x.schritt === n);
        d.querySelector('#p-befunde').innerHTML = hier.length ? `<ul class="befunde">${hier.map(x => this._befund(x)).join('')}</ul>` : '';
        d.querySelectorAll('[data-vergleich]').forEach(span => {
            const [g, art] = span.dataset.vergleich.split(':');
            const s = this.sensorwerte[g];
            const hand = g === 'druck' ? this.k.luefter.druck : this.k[g.split('_')[1]][art];
            const v = vergleich(art, s, hand);
            const n0 = art === 'rf' ? 0 : 1;
            const einheit = art === 't' ? '°C' : art === 'rf' ? '%' : 'mbar';
            span.dataset.stufe = v?.stufe || '';
            span.textContent = Number.isFinite(s)
                ? `${t('f.sensor_jetzt', { w: `${fmt(s, n0)} ${einheit}` })}${v ? ` · Δ ${fmt(v.abweichung, n0)}` : ''}` : '';
        });
    }

    _befund(x) {
        const t = this.t;
        const werte = { ...x.werte };
        if (werte.groesse) werte.groesse = t(werte.groesse);
        return `<li data-stufe="${esc(x.stufe)}"><span class="stufe" data-stufe="${esc(x.stufe)}">${esc(t('stufe.' + x.stufe))}</span> ${esc(t(x.text, werte))}</li>`;
    }

    _zahlfeld(pfad, label, schritt = '0.1', extra = '') {
        const wert = pfad.split('.').reduce((o, k) => o?.[k], this.k);
        return `<label class="f">${esc(label)}<input type="number" inputmode="decimal" step="${schritt}" data-pfad="${pfad}" value="${wert ?? ''}"></label>${extra}`;
    }

    // --- Schritte ------------------------------------------------------------------------------------------------

    _person() {
        return `<label class="f">${esc(this.t('f.person'))}<input id="p-person" value="${esc(this.k.person)}" maxlength="80" autocomplete="name" required></label>`;
    }

    _luft(ort) {
        const t = this.t;
        const feld = art => {
            const g = `${art}_${ort}`;
            const info = `<span class="vergleich" data-vergleich="${g}:${art}"></span>`;
            return `<div>${this._zahlfeld(`${ort}.${art}`, art === 't' ? t('temperatur') : t('feuchte'), art === 't' ? '0.1' : '1')}${info}</div>`;
        };
        return `<div class="raster">${feld('t')}${feld('rf')}</div>`;
    }

    _zuluft() { return this._luft('zuluft'); }

    _abluft() { return this._luft('abluft'); }

    _messstellen() {
        const t = this.t;
        const namen = messstellenNamen(this.vorherige);
        return `<datalist id="p-namen">${namen.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
            ${this.k.messstellen.map((m, i) => `<div class="zeile">
                <label class="f name">${esc(t('f.messstelle'))}<input list="p-namen" data-ms="${i}" data-feld="name" value="${esc(m.name)}" maxlength="60"></label>
                <label class="f">${esc(t('f.tiefe'))}<input type="number" inputmode="decimal" step="0.1" data-ms="${i}" data-feld="tiefe" value="${m.tiefe ?? ''}"></label>
                <label class="f">${esc(t('f.temp'))}<input type="number" inputmode="decimal" step="0.1" data-ms="${i}" data-feld="t" value="${m.t ?? ''}"></label>
                <button type="button" class="knopf" data-ms-weg="${i}" aria-label="${esc(t('f.zeile_weg'))}">✕</button>
            </div>`).join('')}
            <button type="button" class="knopf" id="p-ms-dazu">${esc(t('f.zeile_dazu'))}</button>`;
    }

    _waermebild() {
        const t = this.t;
        return `<div class="raster">${this._zahlfeld('waermebild.t', t('f.temp'))}
            <label class="f">${esc(t('f.ort'))}<input data-text="waermebild.ort" value="${esc(this.k.waermebild.ort)}" maxlength="120"></label></div>`;
    }

    _sinne() {
        const t = this.t;
        return Object.entries(SINNE).map(([bereich, antworten]) => `<h3>${esc(t('sinn.' + bereich))}</h3>
            <div class="auswahl">${antworten.map(a => `<label><input type="checkbox" data-sinn="${bereich}" value="${a.id}"
                ${this.k.sinne[bereich].includes(a.id) ? 'checked' : ''}>${esc(t(`sinn.${bereich}.${a.id}`))}
                <span class="stufe" data-stufe="${a.stufe}">${esc(t('stufe.' + a.stufe))}</span></label>`).join('')}</div>`).join('');
    }

    _luefter() {
        const t = this.t;
        const l = this.k.luefter;
        const knopf = (feld, wert, text) => `<button type="button" class="knopf" data-l="${feld}" data-wert="${wert}" aria-pressed="${l[feld] === wert}">${esc(text)}</button>`;
        return `<div class="f">${esc(t('f.betrieb'))}<div class="knoepfe">
                ${['dauer', 'intervall', 'aus'].map(b => knopf('betrieb', b, t('betrieb.' + b))).join('')}</div></div>
            <div>${this._zahlfeld('luefter.druck', t('f.druck_abgelesen'))}
                <span class="vergleich" data-vergleich="druck:druck"></span></div>
            <div class="f">${esc(t('f.geraeusch'))}<div class="knoepfe">${knopf('geraeusch', true, t('ja'))}${knopf('geraeusch', false, t('nein'))}</div></div>
            <div class="f">${esc(t('f.ansaugung'))}<div class="knoepfe">${knopf('ansaugung_frei', true, t('ja'))}${knopf('ansaugung_frei', false, t('nein'))}</div></div>`;
    }

    _abschluss() {
        const t = this.t;
        const b = this._bewertung();
        const kand = this._kandidaten();
        for (const [g, k] of Object.entries(kand)) {
            if (!(g in this.k.uebernehmen)) this.k.uebernehmen[g] = k.art === 'hand';
        }
        const einheit = g => (g.startsWith('t_') ? '°C' : g.startsWith('rf_') ? '%' : 'mbar');
        return `<div><span class="stufe" data-stufe="${b.stufe}">${esc(t('stufe.' + b.stufe))}</span>
                ${Number.isFinite(b.maxTemp) ? ` · ${esc(t('j.max', { t: fmt(b.maxTemp) }))}` : ''}</div>
            ${b.befunde.length ? `<ul class="befunde">${b.befunde.map(x => this._befund(x)).join('')}</ul>` : `<p>${esc(t('keine_befunde'))}</p>`}
            ${Object.keys(kand).length ? `<h3>${esc(t('f.uebernehmen'))}</h3><div class="auswahl">${Object.entries(kand).map(([g, k]) =>
                `<label><input type="checkbox" data-ueb="${g}" ${this.k.uebernehmen[g] ? 'checked' : ''}>
                ${esc(t(k.art === 'hand' ? 'f.als_hand' : 'f.als_uebersteuert', { g: t('g.' + g), w: `${fmt(k.wert, g.startsWith('rf_') ? 0 : 1)} ${einheit(g)}` }))}</label>`).join('')}</div>` : ''}
            <label class="f">${esc(t('f.notiz'))}<textarea id="p-notiz" maxlength="2000">${esc(this.k.notiz)}</textarea></label>
            ${this.fehler ? `<p class="fehler">${esc(this.fehler)}</p>` : ''}`;
    }

    // --- Ereignisse ----------------------------------------------------------------------------------------------

    _verdrahte() {
        const d = this.dialog;
        const $ = id => d.querySelector('#' + id);
        const neuZeichnen = () => { this._merkeEntwurf(); this.zeichne(); };
        d.querySelectorAll('[data-zu]').forEach(b => b.addEventListener('click', () => { this._merkeEntwurf(); d.close(); }));
        $('p-person')?.addEventListener('input', e => { this.k.person = e.target.value; this._merkeEntwurf(); });
        $('p-notiz')?.addEventListener('input', e => { this.k.notiz = e.target.value; this._merkeEntwurf(); });
        const nachEingabe = () => { this._merkeEntwurf(); this._auswertung(); };
        d.querySelectorAll('input[data-pfad]').forEach(inp => inp.addEventListener('input', () => {
            const [a, b] = inp.dataset.pfad.split('.');
            this.k[a][b] = zahl(inp.value);
            nachEingabe();
        }));
        d.querySelectorAll('input[data-text]').forEach(inp => inp.addEventListener('input', () => {
            const [a, b] = inp.dataset.text.split('.');
            this.k[a][b] = inp.value;
            this._merkeEntwurf();
        }));
        d.querySelectorAll('input[data-ms]').forEach(inp => inp.addEventListener('input', () => {
            const m = this.k.messstellen[+inp.dataset.ms];
            m[inp.dataset.feld] = inp.dataset.feld === 'name' ? inp.value.trim() : zahl(inp.value);
            nachEingabe();
        }));
        d.querySelectorAll('[data-ms-weg]').forEach(b => b.addEventListener('click', () => {
            this.k.messstellen.splice(+b.dataset.msWeg, 1);
            neuZeichnen();
        }));
        $('p-ms-dazu')?.addEventListener('click', () => {
            this.k.messstellen.push({ name: '', tiefe: null, t: null });
            neuZeichnen();
            d.querySelector(`input[data-ms="${this.k.messstellen.length - 1}"][data-feld="name"]`)?.focus();
        });
        d.querySelectorAll('input[data-sinn]').forEach(c => c.addEventListener('change', () => {
            const liste = this.k.sinne[c.dataset.sinn];
            const i = liste.indexOf(c.value);
            if (c.checked && i < 0) liste.push(c.value);
            if (!c.checked && i >= 0) liste.splice(i, 1);
            nachEingabe();
        }));
        d.querySelectorAll('button[data-l]').forEach(b => b.addEventListener('click', () => {
            const feld = b.dataset.l;
            const wert = b.dataset.wert === 'true' ? true : b.dataset.wert === 'false' ? false : b.dataset.wert;
            this.k.luefter[feld] = this.k.luefter[feld] === wert ? null : wert;
            d.querySelectorAll(`button[data-l="${feld}"]`).forEach(x => x.setAttribute('aria-pressed', String(x === b && this.k.luefter[feld] !== null)));
            nachEingabe();
        }));
        d.querySelectorAll('input[data-ueb]').forEach(c => c.addEventListener('change', () => {
            this.k.uebernehmen[c.dataset.ueb] = c.checked;
            this._merkeEntwurf();
        }));
        $('p-neu')?.addEventListener('click', () => {
            this._vergiss();
            const person = this.k.person;
            this.k = leer(person);
            this.k.messstellen = (messstellenNamen(this.vorherige).slice(0, 3).concat(this.vorherige.length ? [] : ['']))
                .map(name => ({ name, tiefe: null, t: null }));
            this.zeichne();
        });
        $('p-zurueck')?.addEventListener('click', () => { this.schritt--; this.zeichne(); });
        d.querySelector('form').addEventListener('submit', e => {
            e.preventDefault();
            if (SCHRITTE[this.schritt] === 'person' && !this.k.person.trim()) { $('p-person')?.focus(); return; }
            if (SCHRITTE[this.schritt] === 'abschluss') { this._speichere(); return; }
            this.schritt++;
            this._merkeEntwurf();
            this.zeichne();
            d.querySelector('.inhalt')?.scrollTo(0, 0);
        });
    }

    async _speichere() {
        const t = this.t;
        const b = this._bewertung();
        const kand = this._kandidaten();
        const uebernehmen = Object.fromEntries(Object.entries(kand).filter(([g]) => this.k.uebernehmen[g]).map(([g, k]) => [g, k.wert]));
        const kontrolle = this._kontrolle();
        kontrolle.messstellen = kontrolle.messstellen.filter(m => m.name || zahl(m.t) !== null);
        try {
            const eintrag = await this.hass.callWS({
                type: 'drywatch/kontrolle_speichern', entry_id: this.stock.entry_id, person: this.k.person.trim(),
                kontrolle, stufe: b.stufe, befunde: b.befunde, max_temp: b.maxTemp, notiz: this.k.notiz, uebernehmen
            });
            this._vergiss();
            this.dialog.close();
            this.gespeichert?.(eintrag);
        } catch (fehler) {
            this.fehler = t('fehler_speichern', { f: fehler?.message || String(fehler) });
            this.zeichne();
        }
    }
}

export { SCHRITTE, PRUEFUNG };
