// <agff-luefter-wahl>: Lüfter aus der Liste Bund/FAT wählen. Ohne Suche zuerst alle Marken, nach Klick die Modelle der
// Marke; freie Suche über Marke, Modell, Nummer, kW, m³/s, rpm. Tastatur: ↑/↓, Enter, Esc.
// Ereignis «luefter-gewaehlt» mit detail = { name, marke, modell, nr, kw, rpm, pmax, punkte }.
// Attribut sprache (de|fr|it|en).
import CSV from '../daten/luefterliste.csv';
import { leseLuefterliste, luefterMarken, sucheLuefter } from '../core/index.js';
import { uebersetzer } from './texte.js';

let LISTE;
const liste = () => (LISTE ??= leseLuefterliste(CSV));
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const zahl = (v, n = 1) => (Number.isFinite(v) ? String(+v.toFixed(n)) : '–');

export function luefterZeile(l, t) {
    const q2 = l.punkte.find(pt => pt.p === 2)?.q ?? l.punkte[0]?.q;
    const teile = [
        l.nr && `Nr. ${l.nr}`,
        Number.isFinite(l.kw) && `${zahl(l.kw)} kW`,
        Number.isFinite(l.rpm) && `${Math.round(l.rpm)} rpm`,
        Number.isFinite(q2) && `${zahl(q2)} m³/s ${t('bei_2mbar')}`,
        Number.isFinite(l.pmax) && `${t('max')} ${zahl(l.pmax)} mbar`
    ].filter(Boolean);
    return teile.join(' · ');
}

const STIL = `
:host { display: block; }
* { box-sizing: border-box; }
input { font: inherit; font-size: 16px; width: 100%; min-height: 44px; padding: 8px 10px; border-radius: 8px;
        border: 1px solid var(--dw-rand, #d6ddd2); background: var(--dw-flaeche, #f3f6f1); color: inherit; }
input:focus { outline: 2px solid var(--dw-akzent, #3d7a2a); outline-offset: 1px; }
.liste { list-style: none; margin: 8px 0 0; padding: 0; max-height: 360px; overflow-y: auto; border: 1px solid var(--dw-rand, #d6ddd2);
         border-radius: 8px; }
.liste li { padding: 10px 12px; min-height: 44px; border-top: 1px solid var(--dw-rand, #d6ddd2); cursor: pointer; display: grid; gap: 2px; }
.liste li:first-child { border-top: 0; }
.liste li[aria-selected="true"], .liste li:hover { background: var(--dw-flaeche, #f3f6f1); }
.titel { font-weight: 700; display: flex; justify-content: space-between; gap: 8px; }
.daten { font-size: .8rem; color: var(--dw-text2, #5b665b); overflow-wrap: anywhere; }
.zurueck { color: var(--dw-akzent, #3d7a2a); font-weight: 700; }
.anzahl { color: var(--dw-text2, #5b665b); font-weight: 400; }
.leer { padding: 12px; color: var(--dw-text2, #5b665b); }
`;

export class LuefterWahl extends HTMLElement {
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._marke = null;
        this._index = -1;
    }

    get t() {
        return uebersetzer(this.getAttribute('sprache') || document.documentElement.lang);
    }

    connectedCallback() {
        const t = this.t;
        this.shadowRoot.innerHTML = `<style>${STIL}</style>
            <input type="search" id="suche" placeholder="${esc(t('suche_luefter'))}" aria-label="${esc(t('suche_luefter'))}"
                   role="combobox" aria-controls="liste" aria-expanded="true" autocomplete="off">
            <ul class="liste" id="liste" role="listbox"></ul>`;
        const suche = this.shadowRoot.getElementById('suche');
        suche.addEventListener('input', () => { this._index = -1; this._zeige(); });
        suche.addEventListener('keydown', e => this._taste(e));
        this.shadowRoot.getElementById('liste').addEventListener('click', e => {
            const li = e.target.closest('li[data-i]');
            if (li) this._waehle(+li.dataset.i);
        });
        this._zeige();
    }

    focus() {
        this.shadowRoot.getElementById('suche')?.focus();
    }

    _eintraege() {
        const q = this.shadowRoot.getElementById('suche').value.trim();
        if (q) return sucheLuefter(liste(), q).map(l => ({ art: 'luefter', l }));
        if (this._marke === null) return luefterMarken(liste()).map(m => ({ art: 'marke', ...m }));
        return [{ art: 'zurueck' }, ...liste().filter(l => l.marke === this._marke).map(l => ({ art: 'luefter', l }))];
    }

    _zeige() {
        const t = this.t;
        this._liste = this._eintraege();
        const ul = this.shadowRoot.getElementById('liste');
        if (!this._liste.length) {
            ul.innerHTML = `<li class="leer" aria-disabled="true">${esc(t('nichts_gefunden'))}</li>`;
            return;
        }
        const suche = this.shadowRoot.getElementById('suche').value.trim();
        ul.innerHTML = this._liste.map((e, i) => {
            const sel = `role="option" data-i="${i}" aria-selected="${i === this._index}"`;
            if (e.art === 'zurueck') return `<li ${sel} class="zurueck">‹ ${esc(t('alle_marken'))}</li>`;
            if (e.art === 'marke') {
                return `<li ${sel}><span class="titel">${esc(e.marke)}<span class="anzahl">${e.anzahl} ${esc(t('modelle'))}</span></span></li>`;
            }
            const l = e.l;
            const titel = suche ? `${l.marke} ${l.modell}` : l.modell || l.name;
            return `<li ${sel}><span class="titel">${esc(titel)}</span><span class="daten">${esc(luefterZeile(l, t))}</span></li>`;
        }).join('');
        ul.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }

    _taste(e) {
        const n = this._liste?.length || 0;
        if (e.key === 'ArrowDown' && n) { this._index = (this._index + 1) % n; this._zeige(); e.preventDefault(); }
        else if (e.key === 'ArrowUp' && n) { this._index = (this._index - 1 + n) % n; this._zeige(); e.preventDefault(); }
        else if (e.key === 'Enter' && this._index >= 0) { this._waehle(this._index); e.preventDefault(); }
        else if (e.key === 'Escape') {
            const suche = this.shadowRoot.getElementById('suche');
            if (suche.value) suche.value = ''; else this._marke = null;
            this._index = -1;
            this._zeige();
            e.stopPropagation();
        }
    }

    _waehle(i) {
        const e = this._liste[i];
        if (!e) return;
        if (e.art === 'zurueck') { this._marke = null; this._index = -1; this._zeige(); return; }
        if (e.art === 'marke') { this._marke = e.marke; this._index = -1; this._zeige(); return; }
        const { name, marke, modell, nr, kw, rpm, pmax, punkte } = e.l;
        this.dispatchEvent(new CustomEvent('luefter-gewaehlt', {
            detail: { name, marke, modell, nr, kw, rpm, pmax, punkte }, bubbles: true, composed: true
        }));
    }
}

if (!customElements.get('agff-luefter-wahl')) customElements.define('agff-luefter-wahl', LuefterWahl);
