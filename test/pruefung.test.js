import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    schlechteste, vergleich, stockStufe, anstieg, sinnStufe, faelligNachH, bewerte, vorigeMessung, messstellenNamen
} from '../src/core/index.js';

const vektoren = JSON.parse(readFileSync(new URL('./vektoren.json', import.meta.url), 'utf8'));

test('Stufen der Stocktemperatur', () => {
    assert.deepEqual([39.9, 40, 44.9, 45, 59.9, 60, 70, 70.1].map(stockStufe),
        ['gruen', 'gelb', 'gelb', 'orange', 'orange', 'rot', 'rot', 'alarm']);
    assert.equal(stockStufe(null), null);
});

test('Sensor ↔ Handmessung', () => {
    assert.equal(vergleich('t', 20, 21.5).stufe, 'gruen');
    assert.equal(vergleich('t', 20, 21.6).stufe, 'gelb');
    assert.equal(vergleich('rf', 80, 72).stufe, 'gruen');
    assert.equal(vergleich('rf', 80, 71).stufe, 'gelb');
    assert.equal(vergleich('druck', 3, 3.6).stufe, 'gelb');
    assert.equal(vergleich('t', null, 20), null);
});

test('Anstieg und Sinne', () => {
    assert.equal(anstieg(42, 40, 12).stufe, 'gruen');
    assert.equal(anstieg(43, 40, 12).stufe, 'gelb');
    assert.equal(anstieg(45.5, 40, 12).stufe, 'orange');
    assert.equal(anstieg(50, 40, 49), null); // zu alt
    assert.equal(sinnStufe('geruch', 'brand'), 'alarm');
    assert.equal(sinnStufe('sicht', 'absenkung'), 'alarm');
    assert.equal(sinnStufe('griff', 'trocken'), 'gruen');
    assert.equal(schlechteste('gelb', 'alarm', 'orange'), 'alarm');
    assert.equal(schlechteste(), 'gruen');
});

test('Kontrolle fällig (gleiche Vektoren prüft der Python-Port)', () => {
    for (const v of vektoren.faellig) assert.equal(faelligNachH(v.ein), v.h, JSON.stringify(v.ein));
});

test('Bewertung einer ganzen Kontrolle', () => {
    const jetzt = new Date('2026-12-02T08:00:00Z');
    const vorher = [{ zeit: '2026-12-01T20:00:00Z', kontrolle: { messstellen: [{ name: 'Mitte', t: 38 }, { name: 'Rand', t: 30 }] } }];
    const r = bewerte({
        zuluft: { t: 22, rf: 50 }, abluft: { t: 18, rf: 70 },
        sensoren: { t_zuluft: 21.8, rf_zuluft: 52, t_abluft: 18.2, rf_abluft: 85, druck: 3 },
        messstellen: [{ name: 'mitte ', t: 46 }, { name: 'Rand', t: 31 }],
        sinne: { griff: ['zaeh'], geruch: ['frisch'], sicht: ['unauffaellig'] },
        luefter: { betrieb: 'aus', druck: 3.2, geraeusch: false, ansaugung_frei: true },
        phase: 'start'
    }, vorher, jetzt);
    assert.equal(r.stufe, 'orange');
    assert.equal(r.maxTemp, 46);
    const texte = r.befunde.map(b => b.text);
    assert.ok(texte.includes('b.temp_orange'));
    assert.ok(texte.includes('b.anstieg')); // 38 → 46 in 12 h
    assert.ok(texte.includes('b.sensor_abweichung')); // Abluft rF 85 ↔ 70
    assert.ok(texte.includes('b.sinn.griff.zaeh'));
    assert.ok(texte.includes('b.aus_startphase'));
    assert.equal(r.befunde[0].stufe, 'orange'); // schlechteste zuerst
    assert.equal(bewerte({ sinne: { geruch: ['brand'] } }).stufe, 'alarm');
    assert.equal(bewerte({}).stufe, 'gruen');
    assert.equal(vorigeMessung(vorher, 'RAND', jetzt).t, 30);
    assert.deepEqual(messstellenNamen([...vorher, ...vorher.slice(0, 1)]).slice(0, 2).sort(), ['Mitte', 'Rand']);
});
