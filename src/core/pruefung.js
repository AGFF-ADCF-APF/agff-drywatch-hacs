// «Werte prüfen»: Bewertung einer Kontrolle vor Ort. Reine Funktionen, genutzt von der HA-Card (und später Grav).
// Grenzwerte freigegeben von Martin am 01.12.2026 (docs/plan-b.md); Temperaturstufen nach dem Wissenstext
// «Heueinlagerung und Gefahren», 40–45 °C ergänzt.

export const STUFEN = ['gruen', 'gelb', 'orange', 'rot', 'alarm'];

export const PRUEFUNG = {
    tolTemp: 1.5, // °C Sensor ↔ Handmessung
    tolRf: 8, // %-Punkte
    tolDruck: 0.5, // mbar
    stockTemp: { gelb: 40, orange: 45, rot: 60, alarmUeber: 70 }, // < 40 grün … 60–70 rot, über 70 Alarm
    anstieg: { gelb: 3, orange: 5, fensterH: 48 }, // °C seit der letzten Kontrolle an derselben Messstelle
    faelligH: { normal: 24, start: 12, orange: 12, rot: 4 }
};

// Sinnesprüfung: Antworten je Bereich mit Bewertung (Texte in texte-pruefung.js unter «sinn.<bereich>.<id>»)
export const SINNE = {
    griff: [
        { id: 'trocken', stufe: 'gruen' },
        { id: 'zaeh', stufe: 'gelb' },
        { id: 'klamm', stufe: 'orange' },
        { id: 'nass', stufe: 'rot' }
    ],
    geruch: [
        { id: 'frisch', stufe: 'gruen' },
        { id: 'suesslich', stufe: 'gelb' },
        { id: 'muffig', stufe: 'orange' },
        { id: 'tabak', stufe: 'rot' },
        { id: 'brand', stufe: 'alarm' }
    ],
    sicht: [
        { id: 'unauffaellig', stufe: 'gruen' },
        { id: 'schimmel', stufe: 'orange' },
        { id: 'dampf', stufe: 'orange' },
        { id: 'absenkung', stufe: 'alarm' }
    ]
};

const rang = s => Math.max(0, STUFEN.indexOf(s));
const zahl = v => (v === null || v === undefined || v === '' ? null : Number.isFinite(+v) ? +v : null);

/** Schlechteste Stufe (gruen < gelb < orange < rot < alarm); ohne Angaben gruen */
export function schlechteste(...stufen) {
    return stufen.flat().filter(Boolean).reduce((a, b) => (rang(b) > rang(a) ? b : a), 'gruen');
}

/** Sensor ↔ Handmessung. art: 't' | 'rf' | 'druck'. null, wenn einer der Werte fehlt */
export function vergleich(art, sensor, hand) {
    const s = zahl(sensor);
    const h = zahl(hand);
    if (s === null || h === null) return null;
    const tol = art === 't' ? PRUEFUNG.tolTemp : art === 'rf' ? PRUEFUNG.tolRf : PRUEFUNG.tolDruck;
    const abweichung = h - s;
    return { abweichung, stufe: Math.abs(abweichung) > tol ? 'gelb' : 'gruen', toleranz: tol };
}

export function stockStufe(t) {
    const z = zahl(t);
    if (z === null) return null;
    const g = PRUEFUNG.stockTemp;
    if (z > g.alarmUeber) return 'alarm';
    if (z >= g.rot) return 'rot';
    if (z >= g.orange) return 'orange';
    if (z >= g.gelb) return 'gelb';
    return 'gruen';
}

/** Anstieg an einer Messstelle gegenüber der letzten Kontrolle (nur innert fensterH) */
export function anstieg(t, vorher, stunden) {
    const z = zahl(t);
    const v = zahl(vorher);
    if (z === null || v === null || !(stunden >= 0) || stunden > PRUEFUNG.anstieg.fensterH) return null;
    const d = z - v;
    const stufe = d > PRUEFUNG.anstieg.orange ? 'orange' : d >= PRUEFUNG.anstieg.gelb ? 'gelb' : 'gruen';
    return { anstieg: d, stufe };
}

export function sinnStufe(bereich, id) {
    return SINNE[bereich]?.find(a => a.id === id)?.stufe ?? null;
}

/** Stunden bis zur nächsten Kontrolle nach Stufe, höchster Stocktemperatur und Phase */
export function faelligNachH({ stufe, maxTemp, phase } = {}) {
    const t = zahl(maxTemp);
    const f = PRUEFUNG.faelligH;
    if (rang(stufe) >= rang('rot') || (t !== null && t > 60)) return f.rot;
    if (rang(stufe) >= rang('orange') || (t !== null && t >= 45)) return f.orange;
    if (phase === 'start') return f.start;
    return f.normal;
}

/**
 * Bewertet eine Kontrolle.
 * @param {object} k   { zuluft:{t,rf}, abluft:{t,rf}, sensoren:{t_zuluft,rf_zuluft,t_abluft,rf_abluft,druck},
 *                       messstellen:[{name,tiefe,t}], waermebild:{t,ort}, sinne:{griff:[],geruch:[],sicht:[]},
 *                       luefter:{betrieb,druck,geraeusch,ansaugung_frei}, phase }
 * @param {Array}  vorherige  frühere Kontrollen (neueste zuerst) mit zeit (ISO) und messstellen
 * @param {Date}   jetzt
 * @returns {{stufe:string, befunde:Array<{schritt,stufe,text,werte}>, maxTemp:number|null}}
 *          text = Schlüssel in texte-pruefung.js, werte = Platzhalter
 */
export function bewerte(k, vorherige = [], jetzt = new Date()) {
    const befunde = [];
    const neu = (schritt, stufe, text, werte = {}) => befunde.push({ schritt, stufe, text, werte });
    const sensoren = k.sensoren || {};

    // 2./3. Luft: Handmessung ↔ Sensor
    for (const ort of ['zuluft', 'abluft']) {
        for (const art of ['t', 'rf']) {
            const v = vergleich(art, sensoren[`${art}_${ort}`], k[ort]?.[art]);
            if (v && v.stufe !== 'gruen') {
                neu(ort, v.stufe, 'b.sensor_abweichung', {
                    groesse: `g.${art}_${ort}`, abweichung: v.abweichung.toFixed(art === 't' ? 1 : 0),
                    einheit: art === 't' ? '°C' : '%', toleranz: v.toleranz
                });
            }
        }
    }

    // 4. Messstellen
    const messstellen = (k.messstellen || []).filter(m => zahl(m.t) !== null);
    let maxTemp = null;
    for (const m of messstellen) {
        const t = zahl(m.t);
        maxTemp = maxTemp === null ? t : Math.max(maxTemp, t);
        const s = stockStufe(t);
        if (s !== 'gruen') neu('messstellen', s, `b.temp_${s}`, { name: m.name || '?', t: t.toFixed(1) });
        const frueher = vorigeMessung(vorherige, m.name, jetzt);
        if (frueher) {
            const a = anstieg(t, frueher.t, frueher.stunden);
            if (a && a.stufe !== 'gruen') {
                neu('messstellen', a.stufe, 'b.anstieg', { name: m.name, anstieg: a.anstieg.toFixed(1), stunden: Math.round(frueher.stunden) });
            }
        }
    }
    // 5. Wärmebild
    const wb = zahl(k.waermebild?.t);
    if (wb !== null) {
        maxTemp = maxTemp === null ? wb : Math.max(maxTemp, wb);
        const s = stockStufe(wb);
        if (s !== 'gruen') neu('waermebild', s, `b.temp_${s}`, { name: k.waermebild.ort || '', t: wb.toFixed(1) });
    }
    // 6. Sinne
    for (const [bereich, ids] of Object.entries(k.sinne || {})) {
        for (const id of ids || []) {
            const s = sinnStufe(bereich, id);
            if (s && s !== 'gruen') neu('sinne', s, `b.sinn.${bereich}.${id}`);
        }
    }
    // 7. Lüfter
    const l = k.luefter || {};
    const vd = vergleich('druck', sensoren.druck, l.druck);
    if (vd && vd.stufe !== 'gruen') {
        neu('luefter', 'gelb', 'b.sensor_abweichung', { groesse: 'g.druck', abweichung: vd.abweichung.toFixed(1), einheit: 'mbar', toleranz: vd.toleranz });
    }
    if (l.geraeusch === true) neu('luefter', 'gelb', 'b.geraeusch');
    if (l.ansaugung_frei === false) neu('luefter', 'orange', 'b.ansaugung');
    if (l.betrieb === 'aus' && k.phase === 'start') neu('luefter', 'orange', 'b.aus_startphase');

    const reihenfolge = (a, b) => rang(b.stufe) - rang(a.stufe);
    befunde.sort(reihenfolge);
    return { stufe: schlechteste(befunde.map(b => b.stufe)), befunde, maxTemp };
}

/** Letzte Messung an derselben Messstelle (Name ohne Gross/Klein, Leerzeichen) aus früheren Kontrollen */
export function vorigeMessung(vorherige, name, jetzt = new Date()) {
    const n = String(name || '').trim().toLowerCase();
    if (!n) return null;
    for (const k of vorherige || []) {
        const m = (k.kontrolle?.messstellen || k.messstellen || []).find(x => String(x.name || '').trim().toLowerCase() === n && zahl(x.t) !== null);
        if (m) return { t: zahl(m.t), stunden: (jetzt - new Date(k.zeit)) / 3.6e6 };
    }
    return null;
}

/** Namen früherer Messstellen, häufigste zuerst (Vorschläge im Ablauf) */
export function messstellenNamen(vorherige) {
    const n = new Map();
    for (const k of vorherige || []) {
        for (const m of k.kontrolle?.messstellen || k.messstellen || []) {
            const name = String(m.name || '').trim();
            if (name) n.set(name, (n.get(name) || 0) + 1);
        }
    }
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}
