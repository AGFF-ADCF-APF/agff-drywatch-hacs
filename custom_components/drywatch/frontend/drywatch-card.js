/* AGFF DryWatch 0.2.0 · EUPL-1.2 · https://github.com/AGFF-ADCF-APF/agff-drywatch-hacs */
var R={tsAnwelk:60,tsHaupt:80,tsEnd:88,wasserHoch:.2,wasserTief:-.1},_={geschwMin:.07,geschwMax:.13,effGut:50,effWarn:30,wasserMinHaupt:.5,kittlRostTabelle:[{flaeche:40,rostCm:41},{flaeche:50,rostCm:43},{flaeche:60,rostCm:44},{flaeche:70,rostCm:46},{flaeche:80,rostCm:47},{flaeche:90,rostCm:49},{flaeche:100,rostCm:50},{flaeche:110,rostCm:52},{flaeche:120,rostCm:53},{flaeche:130,rostCm:55},{flaeche:140,rostCm:56},{flaeche:150,rostCm:58},{flaeche:160,rostCm:59},{flaeche:170,rostCm:61},{flaeche:180,rostCm:63},{flaeche:190,rostCm:64},{flaeche:200,rostCm:66},{flaeche:210,rostCm:67},{flaeche:220,rostCm:69},{flaeche:230,rostCm:70},{flaeche:240,rostCm:72},{flaeche:250,rostCm:73},{flaeche:260,rostCm:75},{flaeche:270,rostCm:76},{flaeche:280,rostCm:78},{flaeche:290,rostCm:79},{flaeche:300,rostCm:81}]},K=[{id:"start",nr:1,titel:"1. Startphase",farbe:"blue"},{id:"haupt",nr:2,titel:"2. Haupttrocknung",farbe:"amber"},{id:"end",nr:3,titel:"3. Endtrocknung",farbe:"lime"},{id:"lager",nr:4,titel:"4. Lagerung",farbe:"emerald"}];var be=a=>6.1078*Math.exp(17.08*a/(234.2+a)),P=a=>1013.25*Math.pow(1-225e-7*a,5.25),we=(a,e)=>e*100/(287.05*(a+273.15)),E=(a,e,t)=>{let n=be(a)*e/100;return 622*n/(t-n)};function I({t2:a,h2:e,t3:t,h3:n,p:r,luftmenge:i}){let s=we(a,r),l=E(t,n,r)-E(a,e,r),u=l*s,c=u*(i||0)*3.6;return{dx:l,dichte:s,wasserProM3:u,wasserLh:c}}function G(a){let e=[],t=String(a).split(/\r?\n/);for(let n=1;n<t.length;n++){let r=t[n].split(";");if(r.length<10)continue;let i=`${r[0]} ${r[3]}`.trim(),s=r[1]?r[1].trim():"",l=parseFloat(r[5]),u=parseFloat(r[4]),c=[];s&&c.push(`Nr. ${s}`),Number.isFinite(l)&&c.push(`${l.toFixed(1).replace(/\.0$/,"")} kW`),Number.isFinite(u)&&c.push(`${Math.round(u)} rpm`);let h=c.length?`${i} (${c.join(" | ")})`:i,o=[];for(let f=2;f<=8;f++){let g=7+(f-2)*2,b=g+1;r[g]&&r[g].trim()&&o.push({p:f,q:parseFloat(r[g]),kw:parseFloat(r[b])})}e.push({name:h,kw:l,pmax:parseFloat(r[6]),punkte:o,marke:r[0].trim(),modell:(r[3]||"").trim(),nr:s,rpm:Number.isFinite(u)?u:null})}return e}function O(a,e){let t=Math.max(0,parseFloat(e)||0),n=parseFloat(a?.pmax)||0,r=(Array.isArray(a?.punkte)?a.punkte:[]).map(o=>({p:parseFloat(o.p)||0,q:parseFloat(o.q)||0,kw:parseFloat(o.kw)||0})).filter(o=>o.q>=0).sort((o,f)=>o.p-f.p);if(!r.length||n>0&&t>=n)return{luftmenge:0,leistung:0,moeglich:!1};let i=r[0],s=r[r.length-1];for(let o=0;o<r.length-1;o++)if(t>=r[o].p&&t<=r[o+1].p){i=r[o],s=r[o+1];break}t<i.p&&(s=i,i={p:0,q:i.q,kw:i.kw});let l=s.p-i.p,u=Math.abs(l)<1e-6?0:(t-i.p)/l,c=Math.max(0,i.q+(s.q-i.q)*u),h=Math.max(0,i.kw+(s.kw-i.kw)*u);return{luftmenge:c,leistung:h,moeglich:c>0}}function U(a,e){let t=String(e||"").toLowerCase().replace(/m3/g,"m\xB3").replace(/,/g,".").trim();if(!t)return a.slice();let n=[],r=/(\d+(?:\.\d+)?)\s*(kw|m³\/s|m³\/h|rpm|u\/min|mbar)?|(\S+)/g,i;for(;i=r.exec(t);){if(i[3]){let o=i[3];n.push(f=>j(f).includes(o));continue}let s=i[1],l=parseFloat(s),u=i[2],c=(o,f)=>Number.isFinite(o)&&Math.abs(o-l)<=Math.max(f*l,1e-9),h=(o,f)=>o.punkte.some(g=>Math.abs(g.q-f)<=.1*f);u==="kw"?n.push(o=>c(o.kw,.05)):u==="m\xB3/s"?n.push(o=>h(o,l)):u==="m\xB3/h"?n.push(o=>h(o,l/3600)):u==="rpm"||u==="u/min"?n.push(o=>c(o.rpm,.03)):u==="mbar"?n.push(o=>o.pmax>=l):n.push(o=>c(o.kw,.05)||h(o,l)||c(o.rpm,.03)||j(o).includes(s))}return a.filter(s=>n.every(l=>l(s)))}function j(a){return`${a.marke||""} ${a.modell||""} ${a.nr||""} ${a.name||""}`.toLowerCase()}function J(a){let e=new Map;for(let t of a)e.set(t.marke,(e.get(t.marke)||0)+1);return[...e.entries()].map(([t,n])=>({marke:t,anzahl:n})).sort((t,n)=>t.marke.localeCompare(n.marke,"de"))}function ke(a){let e=parseFloat(a);return e>95?55:e>90?65:e>80?75:e>70?82:e>60?86:88}function _e(a){return a<R.tsAnwelk?0:a<R.tsHaupt?1:a<R.tsEnd?2:3}function xe(a,e){return a===0?"dauer_pflicht":a===1?e<_.wasserMinHaupt?"ineffizient":"dauer":a===2?"intervall":"aus"}function ve(a){return a<_.geschwMin?"rot":a<=_.geschwMax?"gruen":"gelb"}function Re(a){return a>_.effGut?"gruen":a>_.effWarn?"gelb":"rot"}function ye(a){return a>R.wasserHoch?"gruen":a<R.wasserTief?"rot":"gelb"}function X(a){let e=a.klima||{},t=Number.isFinite(parseFloat(a.p))&&parseFloat(a.p)>0?parseFloat(a.p):P(parseFloat(a.hoehe)||0),n=Math.max(0,parseFloat(a.flaeche)||0),r=Math.max(0,parseFloat(a.druckMbar)||0),i=parseFloat(a.luftmenge),s=null;if(!(i>=0)&&a.luefter){let f=O(a.luefter,r);i=f.luftmenge,s=f.leistung}i>=0||(i=0);let l=I({t2:e.t2,h2:e.h2,t3:e.t3,h3:e.h3,p:t,luftmenge:i}),u=ke(e.h3),c=_e(u),h=n>0?i/n:null,o=s>0?i*r*100/1e3/s*100:null;return{p:t,xZuluft:E(e.t2,e.h2,t),xAbluft:E(e.t3,e.h3,t),dx:l.dx,dichte:l.dichte,wasserProM3:l.wasserProM3,wasserLh:l.wasserLh,befeuchtung:l.wasserProM3<R.wasserTief,abluftWaermerAlsZuluft:e.t3>e.t2+.5,ts:u,phase:K[c],empfehlung:xe(c,l.wasserProM3),luftmenge:i,leistung:s,geschwindigkeit:h,effizienz:o,ampel:{wasser:ye(l.wasserProM3),geschwindigkeit:h===null?null:ve(h),effizienz:o===null?null:Re(o),druck:a.luefter&&parseFloat(a.luefter.pmax)>0?r>parseFloat(a.luefter.pmax)?"rot":"gruen":null}}}var H={de:{titel:"DryWatch Heubel\xFCftung",untertitel:"Wasserentzug und Betriebsempfehlung",messwerte:"Luftwerte",aussen:"Aussen",zuluft:"Zuluft",abluft:"Abluft",temperatur:"Temperatur \xB0C",feuchte:"rel. Feuchte %",sensor:"Sensor",anlage:"Anlage",hoehe:"H\xF6he m \xFC. M.",flaeche:"Stockfl\xE4che m\xB2",luftmenge:"Luftmenge m\xB3/s",ergebnis:"Ergebnis",wasser_lh:"Wasserentzug",wasser_m3:"je m\xB3 Luft",ts:"TS gesch\xE4tzt",phase:"Phase",empfehlung:"Empfehlung",geschwindigkeit:"Luftgeschwindigkeit",warn_befeuchtung:"Die Abluft tr\xE4gt weniger Wasser als die Zuluft: Das Futter wird wieder befeuchtet. L\xFCftung stoppen oder Luft aufbereiten.",warn_abluft_warm:"Abluft ist w\xE4rmer als die Zuluft: auf Erw\xE4rmung im Stock achten (Temperatur messen).",warn_geschw_rot:"Zu geringe Luftgeschwindigkeit: Durchstr\xF6mung ungen\xFCgend, Trocknung verz\xF6gert.",warn_geschw_gelb:"\xDCber dem Zielbereich: erh\xF6hten Energiebedarf pr\xFCfen.",ts_hinweis:"Grobe Sch\xE4tzung aus der Abluftfeuchte, ersetzt keine Messung.",wissen:"Hintergrundwissen",wissen_suche:"Suchen \u2026",nichts_gefunden:"Nichts gefunden.","empfehlung.dauer_pflicht":"Dauerbetrieb (mind. 24 h nach Einlagerung)","empfehlung.dauer":"Dauerbetrieb","empfehlung.ineffizient":"Ineffizient (< 0.5 g/m\xB3): stoppen oder Luft aufbereiten","empfehlung.intervall":"Intervallbetrieb (z. B. 1 h ein, 3\u20134 h aus)","empfehlung.aus":"L\xFCftung aus, Temperatur kontrollieren","phase.start":"1. Startphase","phase.haupt":"2. Haupttrocknung","phase.end":"3. Endtrocknung","phase.lager":"4. Lagerung",fehlt:"Werte f\xFCr Zuluft und Abluft eingeben.",druck:"Statischer Druck mbar",luefter:"L\xFCfter",luefter_waehlen:"L\xFCfter w\xE4hlen",luefter_aendern:"\xC4ndern",luefter_entfernen:"Entfernen",luefter_keiner:"Kein L\xFCfter gew\xE4hlt",suche_luefter:"Marke, Modell, kW, m\xB3/s \u2026",alle_marken:"Alle Marken",modelle:"Modelle",bei_2mbar:"bei 2 mbar",max:"max.",hand:"Hand",veraltet:"veraltet",vor_min:"vor {n} min",vor_h:"vor {n} h",vor_tage:"vor {n} Tagen",statt_sensor:"Hand statt Sensor",sensor_war:"Sensor {w}",zurueck_sensor:"\u21BA Sensor",uebersteuern:"\u270E von Hand",kennlinie:"aus Kennlinie",keine:"nicht erfasst",band_hand:"Berechnung st\xFCtzt sich auf {n} Handwert(e).",band_veraltet:"{n} davon veraltet: vor Ort messen und neu eingeben.",warn_druck_max:"Druck \xFCber dem Maximaldruck des L\xFCfters: Der L\xFCfter f\xF6rdert kaum noch Luft.",einstellungen:"Einstellungen",name:"Name",speichern:"Speichern",abbrechen:"Abbrechen",schliessen:"Schliessen","q.sensor":"Sensor","q.hand":"von Hand","q.keine":"keine","q.kennlinie":"aus Druck + L\xFCfter",sensor_waehlen:"\u2013 Sensor w\xE4hlen \u2013",alle_sensoren:"alle Sensoren zeigen",kein_stock:"Noch kein Heustock eingerichtet.",stock_einrichten:"Heustock einrichten",weiterer_stock:"Weiteren Heustock einrichten",stoecke:"Heust\xF6cke",stock_unbekannt:"Heustock \xAB{s}\xBB nicht gefunden.",fehler_speichern:"Speichern fehlgeschlagen: {f}",fehler_sensor:"F\xFCr {g} einen Sensor w\xE4hlen.",laedt:"L\xE4dt \u2026",quellen:"Woher kommen die Werte?",quelle:"Quelle",handwerte_n:"{n} Hand",handwerte_alt:"{n} veraltet",keine_werte:"keine Werte","g.t_aussen":"Temperatur aussen","g.rf_aussen":"Feuchte aussen","g.t_zuluft":"Temperatur Zuluft","g.rf_zuluft":"Feuchte Zuluft","g.t_abluft":"Temperatur Abluft","g.rf_abluft":"Feuchte Abluft","g.druck":"Statischer Druck","g.luftmenge":"Luftmenge"},fr:{titel:"DryWatch ventilation du foin",untertitel:"Extraction d\u2019eau et recommandation",messwerte:"Valeurs de l\u2019air",aussen:"Ext\xE9rieur",zuluft:"Air entrant",abluft:"Air sortant",temperatur:"Temp\xE9rature \xB0C",feuchte:"Humidit\xE9 rel. %",sensor:"Capteur",anlage:"Installation",hoehe:"Altitude m",flaeche:"Surface du tas m\xB2",luftmenge:"D\xE9bit d\u2019air m\xB3/s",ergebnis:"R\xE9sultat",wasser_lh:"Extraction d\u2019eau",wasser_m3:"par m\xB3 d\u2019air",ts:"MS estim\xE9e",phase:"Phase",empfehlung:"Recommandation",geschwindigkeit:"Vitesse de l\u2019air",warn_befeuchtung:"L\u2019air sortant contient moins d\u2019eau que l\u2019air entrant : le fourrage se r\xE9humidifie. Arr\xEAter la ventilation ou traiter l\u2019air.",warn_abluft_warm:"L\u2019air sortant est plus chaud que l\u2019air entrant : surveiller l\u2019\xE9chauffement du tas.",warn_geschw_rot:"Vitesse de l\u2019air trop faible : s\xE9chage ralenti.",warn_geschw_gelb:"Au-dessus de la plage cible : v\xE9rifier la consommation d\u2019\xE9nergie.",ts_hinweis:"Estimation grossi\xE8re d\u2019apr\xE8s l\u2019humidit\xE9 de l\u2019air sortant.",wissen:"Connaissances",wissen_suche:"Rechercher \u2026",nichts_gefunden:"Aucun r\xE9sultat.","empfehlung.dauer_pflicht":"Fonctionnement continu (au moins 24 h apr\xE8s l\u2019engrangement)","empfehlung.dauer":"Fonctionnement continu","empfehlung.ineffizient":"Inefficace (< 0.5 g/m\xB3) : arr\xEAter ou traiter l\u2019air","empfehlung.intervall":"Fonctionnement par intervalles (p. ex. 1 h marche, 3\u20134 h arr\xEAt)","empfehlung.aus":"Ventilation arr\xEAt\xE9e, contr\xF4ler la temp\xE9rature","phase.start":"1. Phase de d\xE9marrage","phase.haupt":"2. S\xE9chage principal","phase.end":"3. S\xE9chage final","phase.lager":"4. Stockage",fehlt:"Saisir les valeurs de l\u2019air entrant et sortant.",druck:"Pression statique mbar",luefter:"Ventilateur",luefter_waehlen:"Choisir le ventilateur",luefter_aendern:"Modifier",luefter_entfernen:"Retirer",luefter_keiner:"Aucun ventilateur choisi",suche_luefter:"Marque, mod\xE8le, kW, m\xB3/s \u2026",alle_marken:"Toutes les marques",modelle:"mod\xE8les",bei_2mbar:"\xE0 2 mbar",max:"max.",hand:"Manuel",veraltet:"ancien",vor_min:"il y a {n} min",vor_h:"il y a {n} h",vor_tage:"il y a {n} jours",statt_sensor:"Manuel au lieu du capteur",sensor_war:"Capteur {w}",zurueck_sensor:"\u21BA Capteur",uebersteuern:"\u270E manuel",kennlinie:"selon courbe",keine:"non saisi",band_hand:"Le calcul repose sur {n} valeur(s) saisie(s) \xE0 la main.",band_veraltet:"{n} trop ancienne(s) : mesurer sur place et saisir \xE0 nouveau.",warn_druck_max:"Pression sup\xE9rieure \xE0 la pression maximale du ventilateur : il ne d\xE9bite presque plus d\u2019air.",einstellungen:"R\xE9glages",name:"Nom",speichern:"Enregistrer",abbrechen:"Annuler",schliessen:"Fermer","q.sensor":"Capteur","q.hand":"manuel","q.keine":"aucun","q.kennlinie":"pression + ventilateur",sensor_waehlen:"\u2013 choisir un capteur \u2013",alle_sensoren:"afficher tous les capteurs",kein_stock:"Aucun tas de foin configur\xE9.",stock_einrichten:"Configurer un tas",weiterer_stock:"Configurer un autre tas",stoecke:"Tas de foin",stock_unbekannt:"Tas \xAB{s}\xBB introuvable.",fehler_speichern:"\xC9chec de l\u2019enregistrement : {f}",fehler_sensor:"Choisir un capteur pour {g}.",laedt:"Chargement \u2026",quellen:"D\u2019o\xF9 viennent les valeurs ?",quelle:"Source",handwerte_n:"{n} manuel",handwerte_alt:"{n} ancien(s)",keine_werte:"aucune valeur","g.t_aussen":"Temp\xE9rature ext\xE9rieure","g.rf_aussen":"Humidit\xE9 ext\xE9rieure","g.t_zuluft":"Temp\xE9rature air entrant","g.rf_zuluft":"Humidit\xE9 air entrant","g.t_abluft":"Temp\xE9rature air sortant","g.rf_abluft":"Humidit\xE9 air sortant","g.druck":"Pression statique","g.luftmenge":"D\xE9bit d\u2019air"},it:{titel:"DryWatch ventilazione del fieno",untertitel:"Estrazione d\u2019acqua e raccomandazione",messwerte:"Valori dell\u2019aria",aussen:"Esterno",zuluft:"Aria in entrata",abluft:"Aria in uscita",temperatur:"Temperatura \xB0C",feuchte:"Umidit\xE0 rel. %",sensor:"Sensore",anlage:"Impianto",hoehe:"Altitudine m",flaeche:"Superficie m\xB2",luftmenge:"Portata d\u2019aria m\xB3/s",ergebnis:"Risultato",wasser_lh:"Estrazione d\u2019acqua",wasser_m3:"per m\xB3 d\u2019aria",ts:"SS stimata",phase:"Fase",empfehlung:"Raccomandazione",geschwindigkeit:"Velocit\xE0 dell\u2019aria",warn_befeuchtung:"L\u2019aria in uscita contiene meno acqua di quella in entrata: il foraggio si inumidisce. Fermare la ventilazione o trattare l\u2019aria.",warn_abluft_warm:"L\u2019aria in uscita \xE8 pi\xF9 calda di quella in entrata: controllare il riscaldamento del fieno.",warn_geschw_rot:"Velocit\xE0 dell\u2019aria troppo bassa: essiccazione rallentata.",warn_geschw_gelb:"Sopra l\u2019intervallo ottimale: verificare il consumo di energia.",ts_hinweis:"Stima approssimativa dall\u2019umidit\xE0 dell\u2019aria in uscita.",wissen:"Conoscenze",wissen_suche:"Cerca \u2026",nichts_gefunden:"Nessun risultato.","empfehlung.dauer_pflicht":"Funzionamento continuo (almeno 24 h dopo l\u2019immagazzinamento)","empfehlung.dauer":"Funzionamento continuo","empfehlung.ineffizient":"Inefficiente (< 0.5 g/m\xB3): fermare o trattare l\u2019aria","empfehlung.intervall":"Funzionamento a intervalli (p. es. 1 h acceso, 3\u20134 h spento)","empfehlung.aus":"Ventilazione spenta, controllare la temperatura","phase.start":"1. Fase iniziale","phase.haupt":"2. Essiccazione principale","phase.end":"3. Essiccazione finale","phase.lager":"4. Stoccaggio",fehlt:"Inserire i valori dell\u2019aria in entrata e in uscita.",druck:"Pressione statica mbar",luefter:"Ventilatore",luefter_waehlen:"Scegliere il ventilatore",luefter_aendern:"Modificare",luefter_entfernen:"Rimuovere",luefter_keiner:"Nessun ventilatore scelto",suche_luefter:"Marca, modello, kW, m\xB3/s \u2026",alle_marken:"Tutte le marche",modelle:"modelli",bei_2mbar:"a 2 mbar",max:"max.",hand:"Manuale",veraltet:"vecchio",vor_min:"{n} min fa",vor_h:"{n} h fa",vor_tage:"{n} giorni fa",statt_sensor:"Manuale invece del sensore",sensor_war:"Sensore {w}",zurueck_sensor:"\u21BA Sensore",uebersteuern:"\u270E manuale",kennlinie:"da curva",keine:"non rilevato",band_hand:"Il calcolo si basa su {n} valore/i inserito/i a mano.",band_veraltet:"{n} troppo vecchio/i: misurare sul posto e reinserire.",warn_druck_max:"Pressione oltre la pressione massima del ventilatore: non spinge quasi pi\xF9 aria.",einstellungen:"Impostazioni",name:"Nome",speichern:"Salvare",abbrechen:"Annullare",schliessen:"Chiudere","q.sensor":"Sensore","q.hand":"manuale","q.keine":"nessuno","q.kennlinie":"pressione + ventilatore",sensor_waehlen:"\u2013 scegliere un sensore \u2013",alle_sensoren:"mostrare tutti i sensori",kein_stock:"Nessun fienile configurato.",stock_einrichten:"Configurare un fienile",weiterer_stock:"Configurare un altro fienile",stoecke:"Fienili",stock_unbekannt:"Fienile \xAB{s}\xBB non trovato.",fehler_speichern:"Salvataggio non riuscito: {f}",fehler_sensor:"Scegliere un sensore per {g}.",laedt:"Caricamento \u2026",quellen:"Da dove vengono i valori?",quelle:"Fonte",handwerte_n:"{n} manuale",handwerte_alt:"{n} vecchio/i",keine_werte:"nessun valore","g.t_aussen":"Temperatura esterna","g.rf_aussen":"Umidit\xE0 esterna","g.t_zuluft":"Temperatura aria in entrata","g.rf_zuluft":"Umidit\xE0 aria in entrata","g.t_abluft":"Temperatura aria in uscita","g.rf_abluft":"Umidit\xE0 aria in uscita","g.druck":"Pressione statica","g.luftmenge":"Portata d\u2019aria"},en:{titel:"DryWatch hay drying",untertitel:"Water removal and recommendation",messwerte:"Air values",aussen:"Outside",zuluft:"Supply air",abluft:"Exhaust air",temperatur:"Temperature \xB0C",feuchte:"Rel. humidity %",sensor:"Sensor",anlage:"System",hoehe:"Altitude m",flaeche:"Floor area m\xB2",luftmenge:"Airflow m\xB3/s",ergebnis:"Result",wasser_lh:"Water removal",wasser_m3:"per m\xB3 of air",ts:"DM estimate",phase:"Phase",empfehlung:"Recommendation",geschwindigkeit:"Air speed",warn_befeuchtung:"Exhaust air carries less water than supply air: the hay is being rewetted. Stop the fan or condition the air.",warn_abluft_warm:"Exhaust air is warmer than supply air: watch for heating in the stack.",warn_geschw_rot:"Air speed too low: drying is delayed.",warn_geschw_gelb:"Above target range: check energy use.",ts_hinweis:"Rough estimate from exhaust humidity, not a measurement.",wissen:"Background",wissen_suche:"Search \u2026",nichts_gefunden:"Nothing found.","empfehlung.dauer_pflicht":"Continuous operation (at least 24 h after storing)","empfehlung.dauer":"Continuous operation","empfehlung.ineffizient":"Inefficient (< 0.5 g/m\xB3): stop or condition the air","empfehlung.intervall":"Interval operation (e.g. 1 h on, 3\u20134 h off)","empfehlung.aus":"Fan off, check temperature","phase.start":"1. Start phase","phase.haupt":"2. Main drying","phase.end":"3. Final drying","phase.lager":"4. Storage",fehlt:"Enter supply and exhaust air values.",druck:"Static pressure mbar",luefter:"Fan",luefter_waehlen:"Choose fan",luefter_aendern:"Change",luefter_entfernen:"Remove",luefter_keiner:"No fan chosen",suche_luefter:"Brand, model, kW, m\xB3/s \u2026",alle_marken:"All brands",modelle:"models",bei_2mbar:"at 2 mbar",max:"max.",hand:"Manual",veraltet:"outdated",vor_min:"{n} min ago",vor_h:"{n} h ago",vor_tage:"{n} days ago",statt_sensor:"Manual instead of sensor",sensor_war:"Sensor {w}",zurueck_sensor:"\u21BA Sensor",uebersteuern:"\u270E manual",kennlinie:"from fan curve",keine:"not recorded",band_hand:"The calculation relies on {n} manual value(s).",band_veraltet:"{n} outdated: measure on site and enter again.",warn_druck_max:"Pressure above the fan\u2019s maximum pressure: the fan hardly moves any air.",einstellungen:"Settings",name:"Name",speichern:"Save",abbrechen:"Cancel",schliessen:"Close","q.sensor":"Sensor","q.hand":"manual","q.keine":"none","q.kennlinie":"pressure + fan",sensor_waehlen:"\u2013 choose sensor \u2013",alle_sensoren:"show all sensors",kein_stock:"No hay stack set up yet.",stock_einrichten:"Set up a hay stack",weiterer_stock:"Set up another hay stack",stoecke:"Hay stacks",stock_unbekannt:"Hay stack \u201C{s}\u201D not found.",fehler_speichern:"Saving failed: {f}",fehler_sensor:"Choose a sensor for {g}.",laedt:"Loading \u2026",quellen:"Where do the values come from?",quelle:"Source",handwerte_n:"{n} manual",handwerte_alt:"{n} outdated",keine_werte:"no values","g.t_aussen":"Outside temperature","g.rf_aussen":"Outside humidity","g.t_zuluft":"Supply air temperature","g.rf_zuluft":"Supply air humidity","g.t_abluft":"Exhaust air temperature","g.rf_abluft":"Exhaust air humidity","g.druck":"Static pressure","g.luftmenge":"Airflow"}};function Se(a){let e=String(a||"").toLowerCase().slice(0,2);return H[e]?e:"de"}function S(a){let e=H[Se(a)];return(t,n)=>{let r=e[t]??H.de[t]??t;if(n)for(let[i,s]of Object.entries(n))r=r.replaceAll(`{${i}}`,s);return r}}var C=a=>a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");function Y(a,e){if(/^(https?:|mailto:)/i.test(a))return a;try{return new URL(a,e).href}catch{return"#"}}function z(a,e){let t=C(a);return t=t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,(n,r,i)=>`<img src="${C(Y(i,e))}" alt="${r}" loading="lazy">`),t=t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(n,r,i)=>`<a href="${C(Y(i,e))}" target="_blank" rel="noopener">${r}</a>`),t=t.replace(/`([^`]+)`/g,"<code>$1</code>"),t=t.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),t}var Q=a=>a.trim().replace(/^\||\|$/g,"").split("|").map(e=>e.trim());function ee(a,e="https://apps.graswachstum.ch/drywatch/"){let t=String(a).split(/\r?\n/),n=[],r=!1,i=()=>{r&&(n.push("</ul>"),r=!1)};for(let s=0;s<t.length;s++){let l=t[s],u=l.match(/^(#{1,4})\s+(.*)$/);if(u){i();let c=Math.min(6,u[1].length+2);n.push(`<h${c}>${z(u[2],e)}</h${c}>`)}else if(/^\s*[-*]\s+/.test(l))r||(n.push("<ul>"),r=!0),n.push(`<li>${z(l.replace(/^\s*[-*]\s+/,""),e)}</li>`);else if(/^\s*\|/.test(l)&&/^\s*\|[\s|:-]+\|\s*$/.test(t[s+1]||"")){i();let c=Q(l);s+=1;let h=[];for(;s+1<t.length&&/^\s*\|/.test(t[s+1]);)h.push(Q(t[++s]));n.push('<div class="tabelle"><table><thead><tr>'+c.map(o=>`<th>${z(o,e)}</th>`).join("")+"</tr></thead><tbody>"+h.map(o=>"<tr>"+o.map(f=>`<td>${z(f,e)}</td>`).join("")+"</tr>").join("")+"</tbody></table></div>")}else l.trim()===""?i():(i(),n.push(`<p>${z(l,e)}</p>`))}return i(),n.join(`
`)}var te=`# 1. Trocknungsphasen (Kittl-orientiert)
## Startphase (< 60% TS)
**Ziel:** G\xE4rung und Selbsterw\xE4rmung verhindern.
- Dauerbetrieb der L\xFCftung, mindestens die ersten 24 h nach Einlagerung.
- Bei feuchter oder kalter Zuluft Luftaufbereitung gezielt nutzen.
- Temperatur und Feuchte im Stock engmaschig kontrollieren.
- Bei dichter Lagerung und hoher Feuchte fr\xFChzeitig auf kritische Temperaturanstiege achten.

## Haupttrocknung (60-80% TS)
**Ziel:** Wasserabfuhr an der Futteroberfl\xE4che maximieren.
- Weiterhin hoher Volumenstrom, m\xF6glichst kontinuierlicher Betrieb.
- Bei sinkendem Wasserentzug Betriebspunkt (Luftmenge, Druck, Aufbereitung) nachstellen.
- Intervallbetrieb erst pr\xFCfen, wenn TS klar fortgeschritten ist.
- Heustock m\xF6glichst schonend behandeln; obere Schichten nur bei Bedarf lockern.

## Endtrocknung (80-88% TS)
**Ziel:** Restwasser aus tieferen Pflanzenteilen l\xF6sen.
- Intervallbetrieb ist h\xE4ufig energetisch g\xFCnstiger (z.B. 1 h EIN, 3-4 h AUS).
- TS-Verlauf dokumentieren und Intervalle anpassen.
- Dauerbetrieb ist in dieser Phase oft energetisch ung\xFCnstig.
- Im Lernspiel Heureka ausprobieren: [L\xFCfter Tag und Nacht \u2013 was bringt es, was kostet der Strom?](https://app.graswachstum.ch/heureka/?szenario=heudauer)

## Lagerung (> 88% TS)
**Ziel:** Stabilit\xE4t halten, Nachw\xE4rme fr\xFCh erkennen.
- L\xFCftung in der Regel aus.
- In den ersten Wochen t\xE4glich Temperatur kontrollieren.
- Nur bei Erw\xE4rmungstendenz kurz nachl\xFCften.

## Ziel Trocknungsdauer
- Zielwert: m\xF6glichst vollst\xE4ndige Trocknung innerhalb von **80 h (Lose)** bzw. **60 h (Ballen)**.
- Die Anlage sollte als Faustregel etwa **1/3 bis 1/2 der Erntefl\xE4che** zeitgerecht bew\xE4ltigen k\xF6nnen.
- Im Lernspiel Heureka ausprobieren: [Vor dem Gewitter feucht eingef\xFChrt \u2013 schafft die Kaltbel\xFCftung die 80 h?](https://app.graswachstum.ch/heureka/?szenario=heugewitter)

## Risikoentwicklung (Einlagerung)
- Auch bei scheinbar trockenem Futter kann Restatmung W\xE4rme und Feuchte erzeugen.
- Kritische Temperaturentwicklung fr\xFCh erkennen und Luftf\xFChrung/Betrieb anpassen.

![Wassermenge pro 1000 kg Heu](Heutrocknung_Wassermenge_pro_1000kg_Heu.png)
![Prozesse Selbsterhitzung](Prozesse_Selbsterhitzung_Heu_Philipsen_1965.png)
`;var ne=`# 2. Richtwerte Statischer Druck (futterabh\xE4ngig)
## Schichtzuschlag je Meter Futterh\xF6he
- Dauerwiese: **ca. 160 Pa/m**
- Gr\xE4ser-/Kr\xE4uterreich: **ca. 120 Pa/m**
- Kleereich: **ca. 240 Pa/m**

## Typische Systemzuschl\xE4ge
- Dachabsaugung: **+120 Pa**
- W\xE4rmetauscher: **+70 Pa**
- Entfeuchter: **+120 Pa**

## H\xF6henkorrektur
- Ab etwa 1000 m \xFC.M.: als Daumenregel **+10%** Druckbedarf.

## Schnellcheck
1. Druckbedarf aus Schicht + Anlagenzuschl\xE4gen bilden.
2. Gegen reale Ventilatorkennlinie pr\xFCfen (nicht nur Nennpunkt).
3. Reserve f\xFCr Betriebsverschiebung einplanen (Verschmutzung, Setzung, Kanalverluste).

- Im Lernspiel Heureka ausprobieren: [Wenn der L\xFCfter \xABnicht mag\xBB \u2013 nasses, kleereiches Futter hoch in einer kleinen Box](https://app.graswachstum.ch/heureka/?szenario=lueftermagnicht)
`;var re=`# 3. Normwerte, Luftmengen und Dimensionierung
## Richtwert Luftgeschwindigkeit im Heustock
- Zielbereich im Cockpit: **0.07 bis 0.13 m/s**.
- Unterhalb: ungen\xFCgende Durchstr\xF6mung, Trocknung verz\xF6gert.
- Oberhalb: h\xF6herer Energiebedarf, oft wenig Zusatznutzen.

## Luftmenge aus Fl\xE4che und Soll-Geschwindigkeit
- Formel: **Volumenstrom = Fl\xE4che \xD7 Geschwindigkeit**
- Beispiel: 180 m\xB2 \xD7 0.10 m/s = 18.0 m\xB3/s

## Praxis-Hinweise zur Luftmenge
- Fr\xFChe Phase: eher oberes Ende des Zielbereichs fahren.
- Endphase: Intervall plus bedarfsgerechte Luftmenge ist oft wirtschaftlicher.
- Bei niedrigem Wasserentzug zuerst Betriebspunkt pr\xFCfen, nicht nur l\xE4nger laufen lassen.

## Einordnung zu Richtwerten
- Richtwerte sind Planungs- und Betriebsorientierung.
- Entscheidend bleibt der gemessene Wasserentzug, die TS-Entwicklung und der Energieeinsatz.

## Dimensionierungstabelle (n. Kittl/Galler 2020)
Grundlage: 2\u20133 Chargen je Schnitt, Luftgeschwindigkeit Sammelkanal 4 m/s, Druckkanal 10 m/s.

- Im Lernspiel Heureka ausprobieren: [Box zu klein f\xFCr die Parzelle \u2013 reicht die Luft bei 2,6 m Stockh\xF6he?](https://app.graswachstum.ch/heureka/?szenario=zuhoch)

| M\xE4hfl\xE4che [ha] | Boxenfl\xE4che [m\xB2] | Rosth\xF6he [cm] | Abdeckbreite [cm] | Ventilator halbe Sh [m\xB3/h] | Ventilator volle Sh [m\xB3/h] | Sammelkanal [m\xB2] | Druckkanal [m\xB2] | L\xFCfter [kW] | Entfeuchter [kW] |
|---|---|---|---|---|---|---|---|---|---|
| 6\u20138 | 40 | 41 | 49 | 15.840 | 10.080 | 1,10 | 0,44 | 5 | 7 |
| 7\u201310 | 50 | 43 | 51 | 19.800 | 12.600 | 1,38 | 0,55 | 6 | 9 |
| 8\u201312 | 60 | 44 | 53 | 23.760 | 15.120 | 1,65 | 0,66 | 7 | 10 |
| 10\u201314 | 70 | 46 | 54 | 27.720 | 17.640 | 1,93 | 0,77 | 8 | 12 |
| 11\u201316 | 80 | 47 | 56 | 31.680 | 20.160 | 2,20 | 0,88 | 9 | 14 |
| 12\u201318 | 90 | 49 | 58 | 35.640 | 22.680 | 2,48 | 0,99 | 10 | 16 |
| 14\u201320 | 100 | 50 | 59 | 39.600 | 25.200 | 2,75 | 1,10 | 12 | 17 |
| 15\u201322 | 110 | 52 | 61 | 43.560 | 27.720 | 3,03 | 1,21 | 13 | 19 |
| 16\u201324 | 120 | 53 | 63 | 47.520 | 30.240 | 3,30 | 1,32 | 14 | 21 |
| 18\u201327 | 130 | 55 | 64 | 51.480 | 32.760 | 3,58 | 1,43 | 15 | 23 |
| 19\u201329 | 140 | 56 | 66 | 55.440 | 35.280 | 3,85 | 1,54 | 16 | 24 |
| 20\u201331 | 150 | 58 | 67 | 59.400 | 37.800 | 4,13 | 1,65 | 17 | 26 |
| 22\u201333 | 160 | 59 | 69 | 63.360 | 40.320 | 4,40 | 1,76 | 19 | 28 |
| 23\u201335 | 170 | 61 | 71 | 67.320 | 42.840 | 4,68 | 1,87 | 20 | 30 |
| 24\u201337 | 180 | 63 | 72 | 71.280 | 45.360 | 4,95 | 1,98 | 21 | 31 |
| 26\u201339 | 190 | 64 | 74 | 75.240 | 47.880 | 5,23 | 2,09 | 22 | 33 |
| 27\u201341 | 200 | 66 | 76 | 79.200 | 50.400 | 5,50 | 2,20 | 23 | 35 |
| 28\u201343 | 210 | 67 | 77 | 83.160 | 52.920 | 5,78 | 2,31 | 24 | 36 |
| 30\u201345 | 220 | 69 | 79 | 87.120 | 55.440 | 6,05 | 2,42 | 25 | 38 |
| 31\u201347 | 230 | 70 | 80 | 91.080 | 57.960 | 6,33 | 2,53 | 27 | 40 |
| 32\u201349 | 240 | 72 | 82 | 95.040 | 60.480 | 6,60 | 2,64 | 28 | 42 |
| 34\u201351 | 250 | 73 | 84 | 99.000 | 63.000 | 6,88 | 2,75 | 29 | 43 |
| 35\u201353 | 260 | 75 | 85 | 102.960 | 65.520 | 7,15 | 2,86 | 30 | 45 |
| 36\u201355 | 270 | 76 | 87 | 106.920 | 68.040 | 7,43 | 2,97 | 31 | 47 |
| 38\u201357 | 280 | 78 | 88 | 110.880 | 70.560 | 7,70 | 3,08 | 32 | 49 |
| 39\u201359 | 290 | 79 | 90 | 114.840 | 73.080 | 7,98 | 3,19 | 34 | 50 |
| 40\u201361 | 300 | 81 | 92 | 118.800 | 75.600 | 8,25 | 3,30 | 35 | 52 |
`;var ae=`# 4. Heueinlagerung und Gefahren
Selbst scheinbar trockenes Futter kann nach Einlagerung noch Atmung zeigen. Das erzeugt W\xE4rme und Feuchte.

- Im Lernspiel Heureka ausprobieren: [Heu am Morgen mit Tau eingefahren \u2013 fast trocken ist nicht trocken](https://app.graswachstum.ch/heureka/?szenario=heutau)

## Temperaturbereiche zur Orientierung
- < 40 \xB0C: meist unkritisch.
- 45\u201360 \xB0C: Risiko steigt, Kontrollen intensivieren.
- 60\u201370 \xB0C: sehr engmaschig kontrollieren, keine hektische Umlagerung.
- > 70 \xB0C: Feuerwehr bzw. Fachstellen einbeziehen.

## Organisatorische Ma\xDFnahmen
- Messstellen festlegen und protokollieren.
- Besonders in den ersten Tagen t\xE4glich kontrollieren.
- Im Lernspiel Heureka ausprobieren: [Nest \xFCbersehen \u2013 nur in der Mitte gemessen](https://app.graswachstum.ch/heureka/?szenario=nest)
- Bei kritischer Entwicklung: Luftf\xFChrung und Aufbereitung sofort nachstellen.

![Prozesse Selbsterhitzung](Prozesse_Selbsterhitzung_Heu_Philipsen_1965.png)
`;var se=`# Luftaufbereitung \u2013 Heizung & Entfeuchter

## Heizung

Durch Erw\xE4rmen der Zuluft sinkt die relative Luftfeuchtigkeit \u2013 die Trocknungskapazit\xE4t steigt.

Richtwerte Heizleistungsbedarf:

- 20'000 m\xB3/h: +1\xB0C = 7 kW | +5\xB0C = 35 kW | +10\xB0C = 70 kW
- 35'000 m\xB3/h: +1\xB0C = 12 kW | +5\xB0C = 61 kW | +10\xB0C = 122 kW
- 50'000 m\xB3/h: +1\xB0C = 17.5 kW | +5\xB0C = 87.5 kW | +10\xB0C = 175 kW

**Hinweise:**

- Unter +5\xB0C Temperaturerh\xF6hung ist Heizung oft ineffizient.
- +10\xB0C bei 35'000 m\xB3/h (\u2248 10 m\xB3/s) ben\xF6tigt ca. 122 kW.
- Kosten stark abh\xE4ngig vom Energietr\xE4ger (\xD6l, Gas, W\xE4rmepumpe).

## Entfeuchter

Ein Entfeuchter entzieht der Luft direkt Wasser \u2013 unabh\xE4ngig von der Aussentemperatur.

**Hinweise:**

- Luftgeschwindigkeit durch Entfeuchter: 2\u20134 m/s einhalten.
- Bei h\xF6herer Gesamtluftemenge: Bypass nutzen.
- Leistungsbedarf ca. 1\u20132 kW pro Liter Wasserentzug/h.
- Kombination Heizung + Entfeuchter m\xF6glich (additive Wirkung).
`;var ie=`# Berechnungsgrundlagen \u2013 Wasserentzug & Psychrometrie

## Verwendete Formeln

### S\xE4ttigungsdampfdruck (Magnus-Formel)

\`p_sat(T) = 6.1078 \xB7 exp(17.08 \xB7 T / (234.2 + T))\` (hPa)

Gibt den maximal m\xF6glichen Dampfdruck bei Temperatur T an.

### Absolute Feuchte x (Mischungsverh\xE4ltnis)

\`x = 622 \xB7 \u03C6 \xB7 p_sat(T) / (p \u2212 \u03C6 \xB7 p_sat(T))\` (g/kg Trockenluft)

- \u03C6 = relative Luftfeuchtigkeit (0\u20131)
- p = Luftdruck am Standort (hPa)

### Luftdruck nach H\xF6he

\`p(h) = 1013.25 \xB7 (1 \u2212 2.25 \xB7 10\u207B\u2075 \xB7 h)\u2075\xB7\xB2\u2075\` (hPa)

Die eingestellte H\xF6he (m \xFC.M.) beeinflusst direkt den Luftdruck und damit alle Feuchtewerte.

### Luftdichte \u03C1

\`\u03C1 = p \xB7 100 / (287.05 \xB7 (T + 273.15))\` (kg/m\xB3)

### Wasserentzug

\`\u0394x = x_Abluft \u2212 x_Zuluft\` (g/kg)

\`Wasserentzug = \u0394x \xB7 \u03C1 \xB7 V\u0307 \xB7 3.6\` (L/h)

- V\u0307 = Luftmenge (m\xB3/s)
- 3.6 = Umrechnungsfaktor (g/s \u2192 L/h)

## Warum k\xF6nnen Ergebnisse abweichen?

Verschiedene Rechner oder KI-Werkzeuge (z.B. Gemini, ChatGPT) k\xF6nnen andere Werte liefern, weil:

- **Andere Einheit**: \`x\` in g/kg Trockenluft \u2260 absolute Feuchte in g/m\xB3
- **Anderer Luftdruck**: Manche Rechner verwenden fix 1013 hPa (Meeresh\xF6he), dieser Rechner berechnet p nach Standorth\xF6he.
- **Andere Formel**: Es gibt verschiedene N\xE4herungsformeln f\xFCr p_sat (Magnus, Tetens, Buck, ASHRAE). Abweichungen bis ~2%.
- **Abluft vs. Zuluft**: Welche Temperatur f\xFCr \u03C1 verwendet wird, beeinflusst das Ergebnis leicht.

## Beispiel

Standort 600 m \xFC.M. (p \u2248 942 hPa), Zuluft 20 \xB0C / 60 % rF, Abluft 15 \xB0C / 90 % rF:

- x_Zuluft \u2248 8.7 g/kg
- x_Abluft \u2248 9.5 g/kg
- \u0394x \u2248 0.8 g/kg

Bei 10 m\xB3/s und \u03C1 \u2248 1.16 kg/m\xB3: **Wasserentzug \u2248 33 L/h**
`;var le=`# 99. AGFF-Merkbl\xE4tter und Literatur
## Relevante Unterlagen
- [Heutrocknung von A-Z (Kittl + Galler, 2020)](knowledge/files/Heutrocknung_von_A-Z_Kittl+Galler_2020.pdf)
- [ABC der Heubel\xFCftung (Baumgartner, 1982)](knowledge/files/Baumgartner_1982_ABC-der-Heubelueftung.pdf)
- [Heul\xFCfterliste Bund FAT (PDF)](knowledge/files/607_Heuluefterliste_Bund_FAT.pdf)
- [Heul\xFCfterliste Bund FAT (CSV)](knowledge/files/607_Heuluefterliste_Bund_FAT.csv)
- [Richtlinien f\xFCr Heubel\xFCftungsanlagen (Agroscope Transfer 38, 2014)](knowledge/files/agroscope_transfer_38_2014_richtlinien_fuer_heubelueftungsanlagen.pdf)

## Bezug / Bestellung
- [AGFF Kontakt](https://www.agff.ch/kontakt)
- **K5 Heubel\xFCftung \u2013 Checkliste f\xFCr eine Anlage:** bitte explizit \xFCber den AGFF-Shop beziehen/bestellen ([zum Shop](https://www.agff.ch/online-shop/informationsblaetter.html)).
`;var oe=[te,ne,re,ae,se,ie,le].map(a=>{let e=(a.match(/^#\s+(.*)$/m)||[,""])[1].replace(/^\d+\.\s*/,""),t=a.replace(/^#\s+.*$/m,"").trim();return{titel:e,text:t}});var ue=`
:host {
    --dw-text: var(--primary-text-color, #1f2a1f);
    --dw-text2: var(--secondary-text-color, #5b665b);
    --dw-grund: var(--card-background-color, #ffffff);
    --dw-flaeche: var(--secondary-background-color, #f3f6f1);
    --dw-rand: var(--divider-color, #d6ddd2);
    --dw-akzent: var(--primary-color, #3d7a2a);
    --dw-gruen: #2e7d32; --dw-gelb: #b7791f; --dw-rot: #c62828;
    --dw-blau: #1565c0; --dw-amber: #b45309; --dw-lime: #4d7c0f; --dw-emerald: #047857;
    --dw-hand: #c2410c; --dw-hand-grund: #fff4ec;
    display: block;
    color: var(--dw-text);
    font: 16px/1.45 var(--paper-font-body1_-_font-family, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
    container-type: inline-size;
}
@media (prefers-color-scheme: dark) {
    :host(:not([hell])) {
        --dw-text: var(--primary-text-color, #e6ece4);
        --dw-text2: var(--secondary-text-color, #a9b5a6);
        --dw-grund: var(--card-background-color, #1c211b);
        --dw-flaeche: var(--secondary-background-color, #262d25);
        --dw-rand: var(--divider-color, #3a4438);
        --dw-akzent: var(--primary-color, #7cc160);
        --dw-gruen: #66bb6a; --dw-gelb: #f6c453; --dw-rot: #ef6b6b;
        --dw-blau: #64b5f6; --dw-amber: #f59e0b; --dw-lime: #a3d24a; --dw-emerald: #34d399;
        --dw-hand: #ea580c; --dw-hand-grund: #3a2416;
    }
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.dw { display: grid; gap: 12px; }
header h2 { margin: 0; font-size: 1.25rem; }
header p { margin: 2px 0 0; color: var(--dw-text2); font-size: .9rem; }
h3 { margin: 0 0 8px; font-size: 1rem; }
.karte { background: var(--dw-grund); border: 1px solid var(--dw-rand); border-radius: 12px; padding: 12px; min-width: 0; }

.ergebnis .gross { display: flex; align-items: baseline; gap: 6px; }
.ergebnis .wert { font-size: 2.6rem; font-weight: 800; line-height: 1; color: var(--dw-blau); font-variant-numeric: tabular-nums; }
.ergebnis .wert[data-ampel="rot"] { color: var(--dw-rot); }
.ergebnis .wert[data-ampel="gelb"] { color: var(--dw-gelb); }
.ergebnis .einheit { font-weight: 700; color: var(--dw-text2); }
.klein { color: var(--dw-text2); font-size: .9rem; margin-top: 2px; }
.phase { display: inline-block; margin-top: 10px; padding: 2px 10px; border-radius: 999px; font-weight: 700; font-size: .9rem;
         color: #fff; background: var(--dw-akzent); }
.phase[data-phase="start"] { background: var(--dw-blau); }
.phase[data-phase="haupt"] { background: var(--dw-amber); }
.phase[data-phase="end"] { background: var(--dw-lime); }
.phase[data-phase="lager"] { background: var(--dw-emerald); }
.empfehlung { margin-top: 6px; font-weight: 700; font-size: 1.05rem; }
.kennzahlen { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 12px 0 0; }
.kennzahlen div { background: var(--dw-flaeche); border-radius: 8px; padding: 8px; }
.kennzahlen dt { font-size: .8rem; color: var(--dw-text2); }
.kennzahlen dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
.ampel { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; background: var(--dw-rand); }
.ampel[data-ampel="gruen"] { background: var(--dw-gruen); }
.ampel[data-ampel="gelb"] { background: var(--dw-gelb); }
.ampel[data-ampel="rot"] { background: var(--dw-rot); }
.warnungen { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
.warnungen:empty { display: none; }
.warnungen li { border-left: 4px solid var(--dw-gelb); background: var(--dw-flaeche); padding: 6px 8px; border-radius: 4px; font-size: .9rem; }
.warnungen li[data-ampel="rot"] { border-color: var(--dw-rot); }
.hinweis { margin: 8px 0 0; font-size: .8rem; color: var(--dw-text2); }

.klima { display: grid; gap: 10px; }
fieldset { border: 1px solid var(--dw-rand); border-radius: 10px; margin: 0; padding: 6px 10px 10px; display: grid;
           grid-template-columns: 1fr 1fr; gap: 8px; min-width: 0; }
legend { font-weight: 700; padding: 0 4px; }
.raster { display: grid; gap: 8px; grid-template-columns: 1fr 1fr; }
.feld { display: grid; gap: 2px; min-width: 0; }
.lbl { font-size: .8rem; color: var(--dw-text2); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
/* Herkunft der Werte: Sensor blau, Hand orange, veraltet rot, aus Kennlinie gr\xFCn; Handwerte sind eine Fehlerquelle
   und sollen auffallen */
.tag { font-size: .7rem; font-weight: 700; border: 1px solid currentColor; border-radius: 4px; padding: 0 4px; }
.feld[data-art="sensor"] .tag { color: var(--dw-blau); }
.feld[data-art="hand"] .tag, .feld[data-art="uebersteuert"] .tag { color: #fff; background: var(--dw-hand); border-color: var(--dw-hand); }
.feld.veraltet .tag { background: var(--dw-rot); border-color: var(--dw-rot); }
.feld[data-art="kennlinie"] .tag { color: var(--dw-emerald); }
.feld[data-art="keine"] .tag { color: var(--dw-text2); }
.feld[data-art="sensor"] input, .feld[data-art="kennlinie"] input { border-style: dashed; background: transparent; }
.feld[data-art="hand"] input, .feld[data-art="uebersteuert"] input { border: 2px solid var(--dw-hand); background: var(--dw-hand-grund); }
.feld.veraltet input { border-color: var(--dw-rot); }
.aktion { display: flex; gap: 6px; align-items: center; justify-content: space-between; font-size: .75rem; color: var(--dw-text2); }
.aktion .sensorwert { text-decoration: line-through; }
.knopf { font: inherit; font-size: .85rem; min-height: 36px; padding: 4px 10px; border-radius: 8px; cursor: pointer;
         border: 1px solid var(--dw-rand); background: var(--dw-flaeche); color: var(--dw-text); }
.knopf:focus-visible { outline: 2px solid var(--dw-akzent); outline-offset: 1px; }
.klein-knopf { font-size: .75rem; min-height: 32px; padding: 2px 8px; }
.band { margin: 10px 0 0; padding: 6px 8px; border-radius: 6px; font-size: .9rem; font-weight: 700;
        color: #fff; background: var(--dw-hand); }
.band[data-veraltet="ja"] { background: var(--dw-rot); }
.luefter { margin-top: 10px; display: grid; gap: 6px; }
.luefter-zeile { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
#luefterName { font-weight: 700; flex: 1 1 160px; min-width: 0; overflow-wrap: anywhere; }
input { font: inherit; font-size: 16px; width: 100%; min-height: 44px; padding: 8px 10px; border-radius: 8px;
        border: 1px solid var(--dw-rand); background: var(--dw-flaeche); color: var(--dw-text); font-variant-numeric: tabular-nums; }
input:focus { outline: 2px solid var(--dw-akzent); outline-offset: 1px; }

.wissen details { border-top: 1px solid var(--dw-rand); }
.wissen summary { cursor: pointer; padding: 12px 0; font-weight: 700; min-height: 44px; }
.md { font-size: .95rem; overflow-wrap: anywhere; }
.md h3, .md h4, .md h5 { margin: 12px 0 4px; font-size: 1rem; }
.md ul { padding-left: 20px; margin: 4px 0; }
.md img { max-width: 100%; height: auto; border-radius: 6px; }
.md a { color: var(--dw-akzent); }
.md code { background: var(--dw-flaeche); padding: 1px 4px; border-radius: 4px; font-size: .85em; overflow-wrap: anywhere; }
.tabelle { overflow-x: auto; -webkit-overflow-scrolling: touch; margin: 6px 0; }
.tabelle table { border-collapse: collapse; font-size: .8rem; white-space: nowrap; }
.tabelle th, .tabelle td { border: 1px solid var(--dw-rand); padding: 4px 6px; text-align: right; }
.tabelle th { background: var(--dw-flaeche); text-align: left; }
input[type="search"] { margin-bottom: 4px; }

@container (min-width: 600px) {
    .klima { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .raster { grid-template-columns: repeat(4, 1fr); }
}
`;var he=`Hersteller;Modell_Nr;Typ;Handelsname;Nenndrehzahl_rpm;Motor_Nennleistung_kW;Max_Druck_mbar;Vol_2mbar;Pwr_2mbar;Vol_3mbar;Pwr_3mbar;Vol_4mbar;Pwr_4mbar;Vol_5mbar;Pwr_5mbar;Vol_6mbar;Pwr_6mbar;Vol_7mbar;Pwr_7mbar;Vol_8mbar;Pwr_8mbar
Lanker/Aebi;1067T;RD;BL 19;680;5.5;6.7;12.8;6.1;11.5;6.4;10.2;6.5;8.6;6.5;6.6;6;;;;
Lanker/Aebi;1067;RD;BL 19;755;7.5;8.3;14.6;8;13.7;8.6;12.5;8.8;11.3;9;9.8;8.9;8.1;8.5;5.6;7.2
Lanker/Aebi;923U;RD;BL 20;640;7.5;6.9;16.8;8.1;15.2;8.8;13.8;8.9;11.9;9;9.5;8.5;;;;
Lanker/Aebi;1067H;RD;BL 19;807;9.2;9.5;15.9;9.7;15;10.2;13.9;10.7;12.8;10.8;11.7;11;10.3;10.8;8.7;10.3
Lanker/Aebi;1067J;RD;BL 19;854;11;10.6;17;11.3;16.2;11.9;15.3;12.5;14.2;12.7;13.2;12.9;12;13;10.7;12.8
Lanker/Aebi;923T;RD;BL 20;686;9.2;8;18.4;9.8;17;10.5;15.8;10.8;14.1;11;12.3;11;9.9;10.3;;
Lanker/Aebi;923;RD;BL 20;720;11;8.8;19.6;11.3;18.3;11.9;16.8;12.5;15.6;12.7;14;12.8;12.1;12.6;9.5;11.5
Lanker/Aebi;980T;RD;BL 21;561;9.2;7;20.7;9.9;18.9;10.4;16.8;10.6;14.5;10.8;11.6;10.4;6.3;7.6;;
Lanker/Aebi;980;RD;BL 21;596;11;7.9;22.5;11.7;20.8;12.3;19;13.1;16.9;12.9;14.5;12.9;11.5;12.1;;
Lanker/Aebi;923H;RD;BL 20;806;15;11;22.6;15.6;21.3;16.1;20.2;16.9;18.8;17.6;17.9;17.8;16.4;17.9;14.9;17.9
Lanker/Aebi;980H;RD;BL 21;661;15;9.7;25.6;15.6;24.1;16.3;22.6;16.9;20.9;17.2;18.9;17.5;16.9;17.7;14.6;17.3
Lanker/Aebi;981;RD;BL 21;710;18.5;11.4;28;18;26.6;18.6;25.2;19.5;23.6;20.3;22.2;20.3;20.5;20.8;18.7;20.9
Barth/Ventomat;1633;RE;R-1;1420;3;10.4;4.2;2.6;4;2.8;3.7;3;3.5;3.2;3.2;3.4;2.9;3.5;2.6;3.6
Barth/Ventomat;1773;RE;BV-1;1460;5.5;13.4;4.6;4.8;4.4;5;4.3;5.1;4.1;5.2;3.9;5.3;3.7;5.3;3.5;5.4
Barth/Ventomat;529;RE;SE;960;3;9.5;5.3;3.6;5.1;3.8;4.8;3.9;4.4;4;4;4;3.5;4;3;3.9
Barth/Ventomat;1081;RE;SE-2;960;3;9.6;5.5;3.3;5.2;3.5;4.9;3.6;4.5;3.8;4.1;3.9;3.6;3.9;3;3.8
Barth/Ventomat;285;RE;SE;970;4;9.6;5.8;4.3;5.6;4.4;5.2;4.5;4.8;4.5;4.4;4.6;3.9;4.5;3.3;4.3
Barth/Ventomat;1082;RE;SE-2;960;4;10.1;6.3;4.3;6;4.5;5.7;4.6;5.4;4.7;4.9;4.6;4.5;4.7;4;4.7
Barth/Ventomat;530;RE;SE-2;960;5.5;10;7.6;6;7.2;6.2;6.5;6.1;6;6.1;5.4;6.1;4.8;6;4.1;5.8
Barth/Ventomat;1084T;RD;R-2K;770;4;6.3;9.2;4.6;8.4;4.7;7.3;4.8;6;4.7;4.1;4.2;4.7;3.5;4.6;
Barth/Ventomat;1515T;RD;R-3L;725;4;7.1;9.1;3.8;8.2;4.3;7.3;4.7;6.2;5;4.8;5;1.8;3.7;4;
Barth/Ventomat;1083;RE;SE-3;960;5.5;10.1;9.1;5;8.5;5.5;7.9;5.9;7.3;6.2;6.5;6.3;5.9;6.5;5.2;6.6
Barth/Ventomat;1515K;RD;R-3L;783;5.5;8.3;10.1;4.5;9.3;5.2;8.4;5.7;7.5;6.1;6.5;6.3;5.2;6.3;2.8;5.3
Barth/Ventomat;1849;RE;SE-3G;965;7.5;13.1;9.2;5.8;8.9;6.3;8.5;6.7;8.1;7.1;7.6;7.4;7.2;7.7;6.7;8
Barth/Ventomat;1772;RE;SE-3;985;7.5;12.2;9.8;5.6;9.3;6;8.8;6.4;8.3;6.8;7.7;7.1;7;7.3;6.3;7.4
Barth/Ventomat;1084;RD;R-2K;855;5.5;7.7;10.6;6.1;9.8;6.4;9;6.4;8;6.6;6.9;6.5;5.4;6.1;;
Barth/Ventomat;1069T;RD;R-3K;730;5.5;7.4;12.2;5.8;11;6.2;9.7;6.2;8.3;6.3;6.5;6.1;3.7;5.2;;
Barth/Ventomat;1161;RE;SE-4;950;7.5;12.3;11;6.4;10.5;7.1;9.9;7.7;9.3;8.1;8.6;8.4;7.8;8.5;7.2;8.7
Barth/Ventomat;1516U;RD;R-3L;876;7.5;10.4;11.6;5.9;11;6.6;10.2;7.3;9.5;7.7;8.7;8.2;7.9;8.6;6.9;8.8
Barth/Ventomat;1085;RD;R-2K;964;7.5;9.9;12.3;8.3;11.7;8.7;11.1;9.1;10.3;9.1;9.4;9.2;8.5;9.2;7.4;9.1
Barth/Ventomat;1516T;RD;R-3L;948;9.5;12.2;12.7;7.2;12.1;8;11.6;8.7;10.8;9.4;10.1;9.9;9.4;10.4;8.7;10.8
Barth/Ventomat;1517;RE;SE-4;960;11;14.1;12.8;9.5;12.4;10.3;11.9;10.9;11.4;11.6;10.9;12.1;10.4;12.5;9.9;12.8
Barth/Ventomat;1516K;RD;R-3L;980;11;13;13.2;7.8;12.7;8.6;12.1;9.4;11.5;10.2;10.8;10.7;10.1;11.3;9.4;11.7
Barth/Ventomat;1069;RD;R-3K;824;7.5;9.4;14.3;8;13.3;8.5;12.3;8.9;11;8.9;9.8;9.1;8.5;9.1;6.7;8.6
Barth/Ventomat;1085H;RD;R-2K;1043;10;11.6;13.5;10.3;12.9;10.9;12.4;11.2;11.8;11.7;11;11.5;10.2;11.7;9.3;11.7
Barth/Ventomat;1086U;RD;R-4K;770;7.5;8;16.4;7.7;15;8.3;13.4;8.7;11.8;9;10.3;9.1;8.4;8.8;;
Barth/Ventomat;928T;RD;R-3K;906;10;11.5;16.4;10;15.4;10.8;14.4;11.3;13.5;11.7;12.2;11.8;11.1;11.9;10;11.9
Barth/Ventomat;1320T;RD;R-5K;655;7.5;7;18.9;8.6;17;9;14.9;9;12.3;9;9.2;8.4;1.4;6.4;;
Barth/Ventomat;928;RD;R-3K;934;11;12.2;17.1;10.9;16.1;11.8;15.1;12.2;14.2;12.7;13;12.9;11.9;13;10.9;13.1
Barth/Ventomat;1086T;RD;R-4K;850;10;9.7;18.7;10.1;17.4;10.8;16.1;11.4;14.6;11.8;13.1;12.1;11.8;12.2;10.3;12
Barth/Ventomat;1336T;RD;R-6;676;9.2;7.4;19.6;9.7;18.1;10.2;16.3;10.5;14.4;10.7;12;10.5;8.6;9.7;;
Barth/Ventomat;1086;RD;R-4K;875;11;10.3;19.4;10.9;18.2;11.7;16.9;12.3;15.5;12.7;14.1;13.1;12.7;13.3;11.3;13.3
Barth/Ventomat;1320K;RD;R-5K;705;10;8.1;20.8;10.5;19.2;11;17.4;11.3;15.2;11.3;12.8;11.1;9.7;10.4;3.9;8.5
Barth/Ventomat;1320;RD;R-5K;727;11;8.6;21.7;11.5;20.1;12;18.3;12.4;16.4;12.4;14.1;12.3;11.6;11.9;7.3;10.6
Barth/Ventomat;1336;RD;R-6;730;11;8.7;21.8;12;20.3;12.6;18.8;13.1;17.1;13.3;15.1;13.5;13;13.2;10;12.5
Barth/Ventomat;1846T;RD;R-6K;650;11;8.1;22.3;10.3;20.8;11.3;19;12.1;17.1;12.7;14.8;13.2;11.8;13.1;6.7;11.5
Barth/Ventomat;1086H;RD;R-4K;12.6;15;12.6;22;14.5;20.9;15.3;19.8;16.1;18.6;16.8;17.3;17.2;16.1;17.7;14.8;18
Barth/Ventomat;1337;RD;R-6;806;15;10.7;25;16.1;23.7;16.6;22.5;17.3;21;17.8;19.5;18.1;17.8;18.3;15.9;18.3
Barth/Ventomat;1320H;RD;R-5K;824;15;11.1;25.3;16.5;24;17;22.6;17.5;21;18.1;19.4;18;17.4;18.1;15.3;17.9
Barth/Ventomat;1846;RD;R-6K;730;15;10.2;25.8;14.1;24.4;15.2;23;16.2;21.4;17.1;19.7;17.9;17.8;18.4;15.6;18.7
Barth/Ventomat;1337H;RD;R-6;859;18.5;12.2;27;19.4;25.8;19.9;24.5;20.6;23.3;21.2;21.8;21.7;20.5;21.9;18.9;22.2
Barth/Ventomat;1847;RD;R-6K;779;18.5;11.6;28;16.8;26.8;18;25.5;19.2;24.1;20.2;22.7;21.2;21.1;22;19.3;22.6
Barth/Ventomat;1848;RD;R-6K;821;22;12.8;29.8;19.3;28.7;20.6;27.5;21.7;26.2;22.8;24.9;23.8;23.4;24.7;21.8;25.5
Lanker;782T;RD;LX 22;760;5.5;6.6;11.1;5.5;10.2;5.9;9;6.1;7.9;6.3;6.6;6.2;;;;
Lanker;782;RD;LX 23;850;7.5;8.3;12.7;7.4;12;7.9;11.2;8.3;10.1;8.5;9.1;8.7;8;8.7;4.3;7.2
Lanker;740U;RD;LX 33;670;7.5;7.5;14.2;7.7;12.9;8;11.6;8.3;10.2;8.4;8.5;8.2;6;7.3;;
Lanker;782H;RD;LX 24;880;9.2;8.8;13.3;8.1;12.6;8.7;11.8;9.1;10.7;9.3;9.8;9.6;8.8;9.7;7.7;9.6
Lanker;782J;RD;LX 25;930;11;9.9;14.2;9.4;13.6;10;12.8;10.6;12;11;11.1;11.2;10.2;11.4;9.1;11.4
Lanker;740T;RD;LX 34;710;9.2;8.5;15.3;9;14.2;9.5;12.9;9.8;11.7;10;10.3;10;8.6;9.6;5.9;8.4
Lanker;740;RD;LX 35;760;11;9.7;16.6;10.9;15.6;11.5;14.5;11.8;13.3;12.1;12.2;12.3;10.8;12.2;9.2;11.7
Lanker;740H;RD;LX 36;850;15;12.1;18.9;14.9;18.1;15.6;17.3;16.1;16.2;16.5;15.2;16.8;14.2;17.1;13;17.1
Stabag;1530T;RE;RE 14;1040;4;9.2;5.5;3.9;5.1;3.9;4.8;4;4.4;4.1;4;4.2;3.6;4.2;2.9;4
Stabag;1530;RE;RE 15;1094;4;10.2;5.9;4.5;5.4;4.5;5.1;4.7;4.8;4.8;4.5;4.8;4;4.8;3.6;4.8
Stabag;1638 K;RD;Polyvent;1436;4;9.6;5.8;3.9;5.5;4.1;5.2;4.3;4.8;4.5;4.3;4.6;4;4.7;3.5;4.6
Stabag;1530H;RE;RE 16;1200;5.5;12.3;6.6;5.9;6.2;6;5.8;6;5.6;6.2;5.3;6.3;5;6.3;4.6;6.4
Stabag;1531U;RE;RE 23;874;4;7.9;6.8;4.5;6.4;4.7;6;4.7;5.5;4.8;4.9;4.8;4.2;4.6;;
Stabag;1037T;RD;ST 105;1232;4;8.3;6.7;4.2;6.4;4.4;6;4.5;5.6;4.7;5;4.8;4.5;4.8;3.3;4.5
Stabag;1531T;RE;RE 24;936;5.5;9;7.4;5.5;7;5.7;6.6;5.9;6.3;5.8;5.8;5.9;5.2;5.9;4.5;5.7
Stabag;1037;RD;ST 106;1314;5.5;9.5;7.3;5;6.9;5.3;6.6;5.5;6.2;5.6;5.8;5.8;5.3;5.9;4.7;5.9
Stabag;1532U;RE;RE 34;854;5.5;9.6;7.7;5.5;7.3;5.8;6.9;5.6;6.4;5.7;5.9;5.9;5.4;5.9;4.7;5.8
Stabag;1531K;RE;RE 25;972;5.5;9.7;7.7;6.1;7.3;6.4;7;6.5;6.7;6.5;6.2;6.5;5.7;6.6;5.1;6.5
Stabag;1070K;RD;ST 114;862;4;6.3;8.9;4.5;8.1;4.6;7.1;4.7;5.9;4.7;3.7;4;;;;
Stabag;1532T;RE;RE 35;884;5.5;10.3;8;6.1;7.7;6.4;7.2;6.2;6.8;6.3;6.3;6.4;5.8;6.6;5.3;6.6
Stabag;1037H;RD;ST 107;1460;7.5;11.7;8.2;6.8;7.9;7;7.6;7.3;7.3;7.6;7;7.7;6.6;7.9;6.2;8
Stabag;1573;RE;Step 315;810;5.5;10.3;9.6;5.8;9.1;6.2;8.4;6.4;7.6;6.5;6.9;6.7;6.1;6.6;5.3;6.5
Stabag;1038T;RD;ST 115;936;5.5;7.6;10;5.9;9.4;6.1;8.7;6.2;7.8;6.3;6.9;6.2;5.4;5.9;;
Stabag;1038K;RD;ST 116;980;7.5;8.3;10.5;6.7;10;6.9;9.3;7.1;8.6;7.2;7.7;7.2;6.7;7.1;4.9;6.3
Stabag;1039T;RD;ST 124;810;5.5;6.9;11.7;6.3;10.7;6.6;9.9;6.6;8.8;6.7;7.2;6.3;;;;
Stabag;1038H;RD;ST 117;1036;7.5;9.3;11.2;7.8;10.7;8.1;10.1;8.3;9.5;8.5;8.8;8.5;7.9;8.5;6.9;8.3
Stabag;1038J;RD;ST 118;1100;9.2;10.5;11.9;9.3;11.6;9.6;11.1;9.8;10.5;10;9.9;10.2;9.1;10.2;8.3;10.2
Stabag;1039K;RD;ST 125;880;7.5;8.1;13;8;12.2;8.3;11.2;8.6;10.5;8.5;9.4;8.5;8;8.2;4.7;6.5
Stabag;1040T;RD;ST 134;740;7.5;7;13.8;7.7;12.9;7.9;11.7;7.9;10.6;8.1;9;7.9;5.7;6.4;;
Stabag;1039H;RD;ST 126;936;9.2;9.1;14;9.5;13.2;9.9;12.4;10.2;11.7;10.2;10.8;10.3;9.7;10.2;8.3;9.8
Stabag;1040K;RD;ST 135;780;9.2;7.8;14.7;8.9;13.9;9.2;12.9;9.3;11.8;9.4;10.5;9.4;8.6;8.9;;
Stabag;1039J;RD;ST 127;980;11;10;14.9;10.8;14.1;11.2;13.3;11.6;12.4;11.9;11.9;11.7;10.9;11.8;9.8;11.6
Stabag;1040H;RD;ST 136;800;9.2;8.2;15.2;9.5;14.4;9.9;13.5;10;12.3;10.1;11.2;10.2;9.7;10;6.8;8.5
Stabag;1533U;RD;ST 233;780;9.2;8.5;16.3;10;15.2;10.5;14.3;10.8;13.3;11;11.8;11;10;10.6;7.4;9.6
Stabag;1040J;RD;ST 137;835;10;8.9;16;10.8;15.2;11.1;14.4;11.4;13.3;11.4;12.3;11.6;11;11.6;9.3;10.9
Stabag;1533T;RD;ST 234;800;10;8.9;16.8;10.8;15.8;11.3;14.9;11.5;13.9;11.9;12.6;11.9;11;11.7;8.8;10.8
Stabag;1040L;RD;ST 138;860;11;9.5;16.6;11.8;15.8;12.1;15.1;12.4;14.1;12.5;13;12.6;11.9;12.7;10.6;12.4
Stabag;1533;RD;ST 235;819;11;9.3;17.3;11.5;16.4;12.1;15.4;12.3;14.5;12.7;13.3;12.8;11.8;12.7;9.9;12
Stabag;1238U;RD;ST 143;650;9.2;7.5;18.8;10.3;17.5;10.7;15.8;10.7;13.9;10.7;11.9;10.5;8.8;9.6;;
Stabag;1533H;RD;ST 236;831;11;9.6;17.5;12;16.8;12.6;15.8;12.8;14.8;13.2;13.7;13.3;12.3;13.3;10.6;12.8
Stabag;1238T;RD;ST 144;670;10;8;19.5;11.2;18.3;11.7;16.7;11.6;14.9;11.7;13;11.6;10.7;11.1;;
Stabag;1238;RD;ST 145;695;11;8.6;20.5;12.4;19.3;12.9;17.8;12.9;16.1;13.1;14.4;13;12.5;12.9;9.5;11.8
Stabag;1077K;RD;ST 154;567;11;7.1;23;12.4;21;13;19.2;13.1;17;13.2;14.2;12.8;7.7;9.7;;
Stabag;1041K;RD;ST 146;742;15;9.9;22.7;15.1;21.4;15.7;20.2;16.2;18.9;16.2;17.3;16.4;15.6;16.5;13.6;16
Stabag;1235K;RD;ST 155;625;15;8.6;26.5;15.7;24.7;16.1;22.5;16.6;20.9;16.7;18.8;16.8;16.5;16.5;12.4;14.9
Stabag;1079;RD;ST 156;660;18.4;9.5;28.3;17.9;26.8;18.7;24.9;19.2;22.7;19.5;20.6;19.7;19.5;19.5;17.2;19.1
Sumag;926T;RE;107/05;1070;3;9.8;4.6;3.1;4.4;3.3;4.1;3.5;3.7;3.6;3.4;3.6;3;3.6;2.5;3.5
Sumag;927T;RE;208/05;870;3;8;5.3;3.1;4.9;3.3;4.5;3.5;4;3.4;3.5;3.5;2.9;3.4;1.6;2.7
Sumag;926;RE;107/05;1180;4;11.9;5.2;4.1;5;4.3;4.7;4.5;4.4;4.7;4.1;4.8;3.8;4.8;3.5;4.8
Sumag;927;RE;208/05;960;4;9.8;6;4;5.7;4.2;5.3;4.5;4.9;4.7;4.5;4.6;4;4.7;3.5;4.6
Sumag;919T;RE;309/05;790;4;8;6.9;3.8;6.4;4.1;6;4.3;5.3;4.4;4.7;4.4;3.8;4.3;2.3;3.6
Sumag;927H;RE;208/05;1080;5.5;12.4;6.9;5.4;6.6;5.8;6.3;6;6;6.3;5.7;6.6;5.3;6.6;4.9;6.6
Sumag;917T;RD;107;960;4;7.7;8.1;4.5;7.5;4.7;6.8;5;6.1;5;5.3;5;4.2;4.7;;
Sumag;919;RE;309/05;890;5.5;10.2;7.9;5.3;7.6;5.6;7.2;5.9;6.8;6.1;6.2;6.2;5.6;6.3;5;6.3
Sumag;919H;RE;309/05;980;7.5;12.4;8.9;6.9;8.6;7.2;8.2;7.6;7.8;8;7.5;8.2;6.9;8.3;6.4;8.4
Sumag;917;RD;107;1070;5.5;9.6;9.3;6;8.8;6.4;8.2;6.6;7.5;6.9;7;6.9;6.2;6.9;5.4;6.8
Sumag;918U;RD;208;870;5.5;7.7;10.5;5.6;9.8;6;8.8;6.3;7.9;6.3;6.8;6.3;5.5;6.1;;
Sumag;917H;RD;107;1180;7.5;11.6;10.4;7.9;10;8.3;9.5;8.7;9;9;8.3;9.3;7.8;9.3;7.2;9.2
Sumag;918T;RD;208;960;7.5;9.4;11.9;7.3;11.2;7.7;10.5;8.2;9.6;8.5;8.8;8.4;7.9;8.4;6.7;8.3
Sumag;920U;RD;309;790;7.5;8.3;13.6;7.3;12.8;7.9;11.6;8.4;10.7;8.4;9.3;8.4;8;8.3;5.9;7.6
Sumag;918;RD;208;1025;9.2;10.8;12.9;8.7;12.3;9.2;11.6;9.7;10.8;10.1;10.1;10.1;9.3;10.3;8.4;10.3
Sumag;918H;RD;208;1050;10;11.3;13.3;9.3;12.6;9.8;12;10.3;11.3;10.8;10.5;11.1;9.8;11;8.9;11.1
Sumag;918J;RD;208;11;11.9;13.7;10;13.1;10.6;12.5;11.1;11.8;11.6;11.1;12;10.4;11.9;9.6;12;
Sumag;819;RD;410;660;7.5;6.9;15.6;7.3;14.1;8;12.6;8.1;10.9;8.4;8.8;8.3;;;;
Sumag;920T;RD;309;840;9.2;9.4;14.7;8.5;13.9;9.3;13;9.8;12;10.1;11.1;10.2;9.7;10.1;8.4;10
Sumag;920;RD;309;860;10;9.8;15.2;9.1;14.4;9.8;13.5;10.4;12.4;10.9;11.6;10.9;10.3;10.9;9;10.8
Sumag;920H;RD;309;890;11;10.5;15.8;10;15;10.7;14.2;11.4;13.1;11.9;12.5;11.9;11.3;12.1;10.1;12.1
Sumag;921U;RD;410;710;9.2;8.1;17.1;9.2;16;9.9;14.7;10.5;13.5;10.7;11.9;10.7;10.2;10.6;6.6;9.1
Sumag;921T;RD;410;730;10;8.6;17.6;9.9;16.6;10.7;15.4;11.3;14;11.7;12.8;11.7;11.2;11.6;8.9;11.1
Sumag;920J;RD;309;980;15;12.8;17.7;13.1;17;13.8;16.3;14.6;15.5;15.3;14.5;15.9;13.9;15.9;13;16.2
Sumag;921;RD;410;760;11;9.3;18.5;11.1;17.5;11.8;16.4;12.5;15.1;13.1;14.2;13;12.5;13.1;10.9;13
Sumag;921H;RD;410;830;15;11.1;20.7;14.3;19.7;15;18.8;15.8;17.7;16.4;16.4;17.1;15.7;17;14.1;17.2
Sumag;922;RD;511;680;15;9.6;23.9;14.5;22.5;15.3;21;16;19.4;16.7;18.1;16.8;16;16.9;14.2;17
Sumag;922H;RD;511;730;18.5;11.1;26.1;17.7;24.7;18.5;23.4;19.4;22.1;20.3;20.4;20.9;19.3;20.8;17.3;20.9
Wild;1074;RE;WL 30;960;3;10.3;5.7;3.6;5.4;3.9;5;4;4.6;4.1;4.2;4.1;3.7;4.1;3.1;4
Wild;990T;RE;WL 40;776;3;8;6.4;3.4;5.8;3.7;5.1;3.7;4.5;3.8;3.8;3.8;2.9;3.4;;
Wild;990K;RE;WL 40;828;4;9.1;6.9;4.1;6.4;4.4;5.8;4.5;5.2;4.6;4.6;4.7;4;4.6;3;4.1
Wild;971T;RE;WL 50;680;4;8.3;7.6;4.2;7;4.5;6.4;4.6;5.6;4.6;4.7;4.5;3.4;4.1;1.7;3
Wild;990H;RE;WL 40;920;5.5;11.2;7.9;5.5;7.5;5.8;7;6;6.4;6.2;5.9;6.3;5.4;6.4;4.8;6.4
Wild;971K;RE;WL 50;750;5.5;10.1;8.6;5.5;8;5.8;7.5;6.1;6.9;6.2;6.2;6.2;5.4;6.1;4.4;5.8
Wild;1071T;RE;WL 40;1055;9.2;14.1;8.5;8;8.3;8.3;8;8.6;7.7;8.8;7.4;9;7.1;9.2;6.8;9.4
Wild;1073T;RD;WL 60;886;5.5;8.4;10;5.8;9.2;6;8.4;6.3;7.6;6.2;6.5;6.1;5.3;5.8;3.7;4.9
Wild;971H;RE;WL 50;825;7.5;12.2;9.7;7.1;9.2;7.5;8.7;7.9;8.2;8.1;7.7;8.2;7;8.2;6.3;8.2
Wild;1071;RE;WL 40;1160;11;17;9.4;10.4;9.2;10.8;9;11.1;8.8;11.5;8.5;11.7;8.2;12;7.9;12.1
Wild;991T;RD;WL 80;750;5.5;7.8;11.5;5.8;10.5;6.2;9.4;6.4;8.1;6.3;6.6;6;4.6;5.2;;
Wild;1073K;RD;WL 60;994;7.5;10.6;11.6;7.9;10.9;8.3;10.1;8.6;9.4;8.9;8.8;8.8;7.8;8.7;6.9;8.6
Wild;1071H;RE;WL 40;1300;15;21.4;10.7;14.4;10.5;14.9;10.3;15.3;10.1;15.7;9.9;16;9.7;16.3;9.4;16.6
Wild;1072T;RE;WL 50;932;11;15.2;10.9;10.4;10.6;10.8;10.3;11.1;9.9;11.3;9.5;11.5;9.1;11.6;8.6;11.6
Wild;972T;RD;WL 100;610;5.5;6.9;13.5;6.1;12.1;6.5;10.5;6.6;8.6;6.4;6;5.6;;;;
Wild;1073H;RD;WL 60;1042;9.2;11.7;12.3;9;11.6;9.5;10.9;9.8;10.2;10.1;9.5;10.3;8.8;10.1;7.9;10
Wild;991K;RD;WL 80;825;7.5;9.4;13.1;7.5;12.1;8;11.2;8.3;10.1;8.5;9;8.4;7.7;8.1;6;7.5
Wild;1072;RE;WL 50;1055;15;19.4;12.5;14.9;12.2;15.3;12;15.7;11.7;16.1;11.3;16.3;11;16.6;10.6;16.8
Wild;972;RD;WL 100;660;7.5;8;15.1;7.6;13.8;8;12.3;8.2;10.8;8.3;8.9;8;6.5;7.1;3.2;4.7
Wild;991H;RD;WL 80;892;9.2;11;14.5;9.3;13.6;9.9;12.7;10.3;11.8;10.6;10.8;10.7;9.7;10.6;8.5;10.3
Wild;1072H;RE;WL 50;1120;18.5;21.9;13.3;17.7;13.1;18.2;12.8;18.5;12.6;19;12.3;19.3;12;19.6;11.6;19.9
Wild;991J;RD;WL 80;940;11;12.2;15.5;10.7;14.6;11.3;13.7;11.9;12.9;12.3;12;12.5;11;12.5;10;12.3
Wild;972H;RD;WL 100;725;9.2;9.7;17;9.7;15.9;10.4;14.7;10.8;13.3;10.9;12;11.1;10.3;10.9;8.2;10
Wild;1220;RD;WL 100;780;11;10.8;18.7;12.3;17.6;13.1;16.4;13.7;15.3;14.2;14.3;14.3;12.9;14.2;11.4;13.9
Wild;1222;RD;WL 120;618;11;8.7;20.9;11.3;19.1;11.8;17.6;12.5;15.9;12.6;13.8;12.5;11.3;11.9;8;10.3
Wild;992K;RD;WL 100;845;15;13.3;20.5;14.7;19.5;15.5;18.5;16.3;17.5;16.8;16.6;17.3;15.3;17.2;14.1;17.3
Wild;1221;RD;WL 100;888;18.5;13.9;21.9;17;20.9;17.7;19.9;18.5;19;19.2;18;19.7;17;20;16.1;20.1
Wild;1075K;RD;WL 120;695;15;10.5;23.5;14.3;22.2;15.2;20.7;15.9;19.3;16.6;17.9;16.9;16;16.7;14;16.4
Wild;1223;RD;WL 120;740;18.5;12.3;25.7;17.2;24.1;17.9;22.8;18.6;21.6;19.4;20.2;20;18.7;20;16.9;19.8
Wild;1076K;RD;WL 120;793;22;13.7;27.6;20.4;26.3;21.2;25.1;22.1;23.9;22.9;22.7;23.6;21.4;24.2;20;24.1
Wild;1076H;RD;WL 120;888;30;17.2;31.5;28.2;30.4;29.3;29.2;29.9;28.1;31;27;32;26;32.7;24.9;33.5
Zumstein;1606T;RE;RLZ 41 E;1365;3;10.3;3.8;2.8;3.6;3;3.4;3.2;3.2;3.3;3;3.4;2.7;3.5;2.4;3.4
Zumstein;1606;RE;RLZ 41 E;1365;4;12.5;4.3;3.7;4.1;3.9;3.9;4.1;3.7;4.3;3.5;4.4;3.3;4.5;3.1;4.6
Zumstein;1607T;RE;RLZ 58 E;995;3;7.5;5.1;2.8;4.7;3;4.3;3.2;3.8;3.3;3.2;3.3;2.3;3.1;;
Zumstein;1606H;RE;RLZ 41 E;1518;5.5;15.5;4.8;5;4.7;5.2;4.5;5.4;4.3;5.6;4.2;5.8;4;6;3.8;6.1
Zumstein;1616T;RD;RLZ 76;977;3;6.7;6;3;5.4;3.3;4.8;3.4;4.1;3.5;3.1;3.4;;;;
Zumstein;1067K;RE;RLZ 58 E;934;4;9;5.8;3.6;5.4;3.9;5;4.1;4.6;4.3;4.2;4.4;3.7;4.5;3;4.3
Zumstein;1608T;RE;RLZ 62 E;805;4;8.5;6.6;3.8;6.1;4.1;5.6;4.3;5.1;4.6;4.5;4.7;3.8;4.6;2.6;4
Zumstein;1616K;RD;RLZ 76;1075;4;8.1;6.8;3.9;6.3;4.2;5.7;4.4;5.2;4.6;4.5;4.7;3.8;4.6;2.3;3.9
Zumstein;1607H;RE;RLZ 58 E;1039;5.5;11.2;6.6;4.8;6.3;5.1;5.9;5.4;5.6;5.7;5.2;5.9;4.9;6.1;4.4;6.2
Zumstein;1608K;RE;RLZ 62 E;895;5.5;10.5;7.5;5.1;7.1;5.5;6.7;5.7;6.2;5.9;5.8;6.2;5.3;6.4;4.7;6.4
Zumstein;1616H;RD;RLZ 76;1195;5.5;10.1;7.8;5.2;7.3;5.5;6.8;5.8;6.4;6.1;5.8;6.3;5.3;6.4;4.6;6.4
Zumstein;1609T;RE;RLZ 68 E;753;5.5;8.9;8.7;5;8.1;5.3;7.5;5.6;6.9;5.9;6.2;6.1;5.5;6.2;4.6;6.1
Zumstein;1120T;RD;RLZ 110-1;770;4;6.2;9.4;4.3;8.6;4.5;7.5;4.8;6.2;4.8;2.7;3.4;;;;
Zumstein;1608H;RE;RLZ 62 E;992;7.5;12.9;8.5;6.7;8.1;7.1;7.7;7.4;7.4;7.8;7;8;6.6;8.4;6.1;8.6
Zumstein;1609K;RE;RLZ 68 E;835;7.5;10.9;9.9;6.6;9.3;7;8.8;7.4;8.3;7.7;7.8;8;7.2;8.2;6.5;8.4
Zumstein;1120K;RD;RLZ 110-1;850;5.5;7.5;10.7;5.5;10;5.9;9.2;6.2;8.2;6.5;6.9;6.5;5.1;6;;
Zumstein;1119T;RD;RLZ 110;870;5.5;7.9;11;5.6;10.3;6;9.5;6.3;8.6;6.6;7.5;6.7;6;6.5;;
Zumstein;1610T;RE;RLZ 73 E;704;7.5;9.7;10.9;6.7;10.2;7.2;9.6;7.6;8.9;8;8.2;8.2;7.3;8.3;6.4;8.3
Zumstein;1609H;RE;RLZ 68 E;949;11;14.1;11.5;9.3;11;9.9;10.6;10.3;10.1;10.8;9.6;11.2;9.2;11.5;8.7;11.9
Zumstein;1119;RD;RLZ 110;940;7.5;9.2;12.1;6.9;11.5;7.5;10.7;7.7;10;8.1;9.2;8.4;8.2;8.4;6.7;8.2
Zumstein;1610K;RE;RLZ 73 E;800;11;12.6;12.7;9.5;12.1;10.1;11.6;10.6;11;11.1;10.4;11.5;9.8;11.8;9.1;12
Zumstein;1119H;RD;RLZ 110;1025;9;11;13.4;8.7;12.8;9.3;12.2;9.8;11.6;10.1;10.9;10.5;10.1;10.8;9.2;10.9
Zumstein;1121T;RD;RLZ 115;790;7.5;8.4;14.2;7.7;13.3;8.3;12.4;8.7;11.2;8.9;10.1;9.2;8.6;9;6.3;8
Zumstein;1190S;RD;RLZ 115-1;780;7.5;7.9;14.6;7.6;13.5;8.2;12.5;8.6;11.4;9;10;9.1;8.3;8.8;;
Zumstein;1190U;RD;RLZ 115-1;800;9;8.3;15.1;8.1;14;8.8;13.1;9.2;12;9.6;10.7;9.8;9.2;9.6;6.7;8.6
Zumstein;1610H;RE;RLZ 73 E;887;15;15.4;14.3;12.7;13.8;13.4;13.3;14;12.8;14.5;12.3;15;11.8;15.5;11.2;15.9
Zumstein;1121;RD;RLZ 115;835;9;9.4;15.2;8.9;14.4;9.5;13.5;10.1;12.4;10.3;11.5;10.7;10.3;10.8;8.9;10.5
Zumstein;1122S;RD;RLZ 130-1;672;7.5;7.1;16.3;7.7;15;8.2;13.7;8.7;12.3;9.3;10.3;9.1;7.4;8.3;;
Zumstein;1190T;RD;RLZ 115-1;835;10;9.1;15.9;9.1;14.9;9.8;14;10.4;13;10.7;11.9;11.1;10.5;11.1;8.9;10.8
Zumstein;1121H;RD;RLZ 115;870;10;10.2;15.9;9.9;15.2;10.6;14.4;11.3;13.5;11.6;12.4;11.9;11.4;12.2;10.2;12.1
Zumstein;1122U;RD;RLZ 130-1;705;9;7.8;17.3;8.7;16.2;9.3;14.9;9.9;13.5;10.4;11.9;10.7;9.9;10.4;;
Zumstein;1121J;RD;RLZ 115;900;11;11;16.6;10.9;15.9;11.6;15.1;12.3;14.3;12.8;13.2;13;12.3;13.4;11.3;13.5
Zumstein;1190;RD;RLZ 115-1;885;11;10.2;17.1;10.7;16.2;11.4;15.3;12.1;14.3;12.5;13.4;13;12.3;13.3;10.9;13.2
Zumstein;1122T;RD;RLZ 130-1;725;10;8.3;17.9;9.3;16.8;10.1;15.5;10.6;14.3;11.2;12.9;11.6;11;11.5;8.5;10.7
Zumstein;1122K;RD;RLZ 130-1;748;11;8.8;18.6;10.1;17.6;11;16.3;11.4;15.2;12.1;13.9;12.7;12.2;12.7;10.2;12.3
Zumstein;1124T;RD;RLZ 140;611;11;7.8;21.9;10.8;20.4;11.5;18.7;12.2;17;12.8;14.8;13;11.9;12.6;;
Zumstein;1123K;RD;RLZ 130;814;15;10.6;20.9;12.8;19.9;13.7;19;14.5;17.9;15;16.8;15.7;15.7;16.3;14.5;16.7
Zumstein;1124;RD;RLZ 140;675;15;9.6;24.7;14.1;23.6;15.1;22;15.7;20.4;16.6;18.9;17.2;17.1;17.5;14.8;17.4
Zumstein;1124H;RD;RLZ 140;730;18.5;11.2;27.2;17.6;26.1;18.5;24.8;19.4;23.3;20.2;21.9;21.1;20.5;21.7;18.8;22.1
Zumstein;1189;RD;RLZ 140-1;735;18.5;11.1;28.2;17.4;26.8;18.2;25.4;19.2;24;19.8;22.6;20.7;21.2;21.6;19.5;22
GDSTIME;0;RD;GDB1232-A;3000;0.012;2.8;0.010;0.012;;;;;;;;;;;;
`;var Ce,M=()=>Ce??(Ce=G(he)),x=a=>String(a??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),F=(a,e=1)=>Number.isFinite(a)?String(+a.toFixed(e)):"\u2013";function A(a,e){let t=a.punkte.find(r=>r.p===2)?.q??a.punkte[0]?.q;return[a.nr&&`Nr. ${a.nr}`,Number.isFinite(a.kw)&&`${F(a.kw)} kW`,Number.isFinite(a.rpm)&&`${Math.round(a.rpm)} rpm`,Number.isFinite(t)&&`${F(t)} m\xB3/s ${e("bei_2mbar")}`,Number.isFinite(a.pmax)&&`${e("max")} ${F(a.pmax)} mbar`].filter(Boolean).join(" \xB7 ")}var Me=`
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
`,q=class extends HTMLElement{constructor(){super(),this.attachShadow({mode:"open"}),this._marke=null,this._index=-1}get t(){return S(this.getAttribute("sprache")||document.documentElement.lang)}connectedCallback(){let e=this.t;this.shadowRoot.innerHTML=`<style>${Me}</style>
            <input type="search" id="suche" placeholder="${x(e("suche_luefter"))}" aria-label="${x(e("suche_luefter"))}"
                   role="combobox" aria-controls="liste" aria-expanded="true" autocomplete="off">
            <ul class="liste" id="liste" role="listbox"></ul>`;let t=this.shadowRoot.getElementById("suche");t.addEventListener("input",()=>{this._index=-1,this._zeige()}),t.addEventListener("keydown",n=>this._taste(n)),this.shadowRoot.getElementById("liste").addEventListener("click",n=>{let r=n.target.closest("li[data-i]");r&&this._waehle(+r.dataset.i)}),this._zeige()}focus(){this.shadowRoot.getElementById("suche")?.focus()}_eintraege(){let e=this.shadowRoot.getElementById("suche").value.trim();return e?U(M(),e).map(t=>({art:"luefter",l:t})):this._marke===null?J(M()).map(t=>({art:"marke",...t})):[{art:"zurueck"},...M().filter(t=>t.marke===this._marke).map(t=>({art:"luefter",l:t}))]}_zeige(){let e=this.t;this._liste=this._eintraege();let t=this.shadowRoot.getElementById("liste");if(!this._liste.length){t.innerHTML=`<li class="leer" aria-disabled="true">${x(e("nichts_gefunden"))}</li>`;return}let n=this.shadowRoot.getElementById("suche").value.trim();t.innerHTML=this._liste.map((r,i)=>{let s=`role="option" data-i="${i}" aria-selected="${i===this._index}"`;if(r.art==="zurueck")return`<li ${s} class="zurueck">\u2039 ${x(e("alle_marken"))}</li>`;if(r.art==="marke")return`<li ${s}><span class="titel">${x(r.marke)}<span class="anzahl">${r.anzahl} ${x(e("modelle"))}</span></span></li>`;let l=r.l,u=n?`${l.marke} ${l.modell}`:l.modell||l.name;return`<li ${s}><span class="titel">${x(u)}</span><span class="daten">${x(A(l,e))}</span></li>`}).join(""),t.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest"})}_taste(e){let t=this._liste?.length||0;if(e.key==="ArrowDown"&&t)this._index=(this._index+1)%t,this._zeige(),e.preventDefault();else if(e.key==="ArrowUp"&&t)this._index=(this._index-1+t)%t,this._zeige(),e.preventDefault();else if(e.key==="Enter"&&this._index>=0)this._waehle(this._index),e.preventDefault();else if(e.key==="Escape"){let n=this.shadowRoot.getElementById("suche");n.value?n.value="":this._marke=null,this._index=-1,this._zeige(),e.stopPropagation()}}_waehle(e){let t=this._liste[e];if(!t)return;if(t.art==="zurueck"){this._marke=null,this._index=-1,this._zeige();return}if(t.art==="marke"){this._marke=t.marke,this._index=-1,this._zeige();return}let{name:n,marke:r,modell:i,nr:s,kw:l,rpm:u,pmax:c,punkte:h}=t.l;this.dispatchEvent(new CustomEvent("luefter-gewaehlt",{detail:{name:n,marke:r,modell:i,nr:s,kw:l,rpm:u,pmax:c,punkte:h},bubbles:!0,composed:!0}))}};customElements.get("agff-luefter-wahl")||customElements.define("agff-luefter-wahl",q);var Fe=[{id:"1",ort:"aussen"},{id:"2",ort:"zuluft"},{id:"3",ort:"abluft"}],de={t1:18,h1:70,t2:20,h2:60,t3:16,h3:88,hoehe:600,flaeche:100,luftmenge:11,druckMbar:null},ce=["t2","h2","t3","h3"],L=(a,e)=>Number.isFinite(a)?a.toFixed(e):"\u2013",p=a=>String(a??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),D=a=>a==null||a===""?null:Number.isFinite(+a)?+a:null,B=class extends HTMLElement{static get observedAttributes(){return["sprache","datei-basis","hoehe","flaeche","luftmenge"]}constructor(){super(),this.attachShadow({mode:"open"}),this._werte={...de},this._quellen=null,this._luefter=null,this._bearbeite=new Set,this._gebaut=!1}get ha(){return this.getAttribute("modus")==="ha"}connectedCallback(){if(!this.ha){this._ladeGespeichert();for(let e of["hoehe","flaeche","luftmenge"]){let t=parseFloat(this.getAttribute(e));Number.isFinite(t)&&this._gespeichert?.[e]===void 0&&(this._werte[e]=t)}}this._baue()}attributeChangedCallback(){this._gebaut&&this._baue()}set werte(e){for(let[t,n]of Object.entries(e||{}))this._werte[t]=D(n);this._aktualisiere()}set quellen(e){this._quellen=e||null,this._aktualisiere()}set luefter(e){this._luefter=e||null,this._aktualisiere()}get luefter(){return this._luefter}setze({werte:e,quellen:t,luefter:n}){for(let[r,i]of Object.entries(e||{}))this._werte[r]=D(i);this._quellen=t||null,this._luefter=n||null,this._aktualisiere()}_aktualisiere(){this._gebaut&&(this._fuelleEingaben(),this._rechne())}get t(){return S(this.getAttribute("sprache")||document.documentElement.lang)}_ladeGespeichert(){let e=this.getAttribute("speicher");if(this._gespeichert=null,!!e)try{let t=JSON.parse(localStorage.getItem(e)||"null");if(t&&typeof t=="object"){this._gespeichert=t;for(let[n,r]of Object.entries(t))n in de&&(r===null||Number.isFinite(r))&&(this._werte[n]=r);t.luefter&&Array.isArray(t.luefter.punkte)&&(this._luefter=t.luefter)}}catch{}}_speichere(){let e=this.getAttribute("speicher");if(!(!e||this.ha))try{localStorage.setItem(e,JSON.stringify({...this._werte,luefter:this._luefter}))}catch{}}_feld(e,t,n){return`<label class="feld" data-feld="${e}">
            <span class="lbl">${p(t)}<span class="tag" hidden></span></span>
            <input type="number" inputmode="decimal" step="${n}" data-k="${e}">
            <span class="aktion" hidden><span class="sensorwert"></span><button type="button" class="knopf klein-knopf"></button></span>
        </label>`}_baue(){let e=this.t,t=this.hasAttribute("ohne-wissen");this.shadowRoot.innerHTML=`<style>${ue}</style>
        <div class="dw">
            ${this.ha?"":`<header><h2>${p(e("titel"))}</h2><p>${p(e("untertitel"))}</p></header>`}

            <section class="karte ergebnis" aria-live="polite">
                <div class="gross"><span class="wert" id="wasserLh">\u2013</span><span class="einheit">l/h</span></div>
                <div class="klein">${p(e("wasser_lh"))} \xB7 <span id="wasserM3">\u2013</span> g/m\xB3 ${p(e("wasser_m3"))}</div>
                <div class="phase" id="phase"></div>
                <div class="empfehlung" id="empfehlung"></div>
                <dl class="kennzahlen">
                    <div><dt>${p(e("ts"))}</dt><dd><span id="ts">\u2013</span> %</dd></div>
                    <div><dt>${p(e("geschwindigkeit"))}</dt><dd><span class="ampel" id="ampelV"></span><span id="v">\u2013</span> m/s</dd></div>
                </dl>
                <p class="band" id="band" hidden></p>
                <ul class="warnungen" id="warnungen"></ul>
                <p class="hinweis">${p(e("ts_hinweis"))}</p>
            </section>

            <section class="karte">
                <h3>${p(e("messwerte"))}</h3>
                <div class="klima">
                    ${Fe.map(r=>`<fieldset data-ort="${r.id}"><legend>${p(e(r.ort))}</legend>
                        ${this._feld("t"+r.id,e("temperatur"),"0.1")}
                        ${this._feld("h"+r.id,e("feuchte"),"1")}
                    </fieldset>`).join("")}
                </div>
            </section>

            <section class="karte">
                <h3>${p(e("anlage"))}</h3>
                <div class="raster">
                    ${this._feld("hoehe",e("hoehe"),"10")}
                    ${this._feld("flaeche",e("flaeche"),"1")}
                    ${this._feld("druckMbar",e("druck"),"0.1")}
                    ${this._feld("luftmenge",e("luftmenge"),"0.1")}
                </div>
                <div class="luefter">
                    <div class="lbl">${p(e("luefter"))}</div>
                    <div class="luefter-zeile"><span id="luefterName"></span>
                        ${this.ha?"":`<button type="button" class="knopf" id="luefterWahl"></button>
                        <button type="button" class="knopf" id="luefterWeg" hidden>${p(e("luefter_entfernen"))}</button>`}
                    </div>
                    ${this.ha?"":'<agff-luefter-wahl id="wahl" hidden></agff-luefter-wahl>'}
                </div>
            </section>

            ${t?"":`<section class="karte wissen">
                <h3>${p(e("wissen"))}</h3>
                <input type="search" id="suche" placeholder="${p(e("wissen_suche"))}" aria-label="${p(e("wissen_suche"))}">
                <div id="artikel"></div>
            </section>`}
        </div>`;let n=r=>this.shadowRoot.getElementById(r);if(this.shadowRoot.querySelectorAll("input[data-k]").forEach(r=>{let i=r.dataset.k;this.ha?(r.addEventListener("change",()=>this._handEingabe(i,r.value)),r.addEventListener("blur",()=>{this._bearbeite.has(i)&&this._quellen?.[i]?.art==="sensor"&&(this._bearbeite.delete(i),this._fuelleEingaben())})):r.addEventListener("input",()=>{this._werte[i]=D(r.value),this._rechne(),this._speichere()})}),this.shadowRoot.querySelectorAll(".feld .knopf").forEach(r=>{r.addEventListener("click",i=>{i.preventDefault();let s=r.closest(".feld").dataset.feld,l=this._quellen?.[s]?.art;if(l==="uebersteuert")this._melde("drywatch-handwert-loeschen",{k:s});else if(l==="sensor"){this._bearbeite.add(s),this._fuelleEingaben();let u=this.shadowRoot.querySelector(`input[data-k="${s}"]`);u.focus(),u.select()}})}),!this.ha){let r=n("wahl");n("luefterWahl").addEventListener("click",()=>{r.hidden=!r.hidden,r.hidden||r.focus()}),n("luefterWeg").addEventListener("click",()=>{this._luefter=null,this._speichere(),this._aktualisiere()}),r.addEventListener("luefter-gewaehlt",i=>{this._luefter=i.detail,r.hidden=!0,this._speichere(),this._aktualisiere()}),r.setAttribute("sprache",this.getAttribute("sprache")||"")}t||(this._zeigeWissen(""),n("suche").addEventListener("input",r=>this._zeigeWissen(r.target.value))),this._gebaut=!0,this._fuelleEingaben(),this._rechne()}_melde(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t,bubbles:!0,composed:!0}))}_handEingabe(e,t){let n=D(t);this._bearbeite.delete(e),n===null?this._melde("drywatch-handwert-loeschen",{k:e}):this._melde("drywatch-handwert",{k:e,wert:n})}_ausKennlinie(){return!this.ha&&this._luefter&&Number.isFinite(this._werte.druckMbar)}_alter(e){let t=this.t;return Number.isFinite(e)?e<1?t("vor_min",{n:Math.max(1,Math.round(e*60))}):e<48?t("vor_h",{n:Math.round(e)}):t("vor_tage",{n:Math.round(e/24)}):""}_fuelleEingaben(){let e=this.t,t=this._quellen;this.shadowRoot.querySelectorAll("input[data-k]").forEach(i=>{let s=i.dataset.k,l=i.closest(".feld"),u=l.querySelector(".tag"),c=l.querySelector(".aktion"),h=c.querySelector(".knopf"),o=t?.[s]?.art??(this.ha&&(s==="hoehe"||s==="flaeche")?"anlage":"hand");s==="luftmenge"&&this._ausKennlinie()&&(o="kennlinie");let f=t?.[s]||{},g=this._bearbeite.has(s);l.hidden=o==="keine"&&s!=="luftmenge",l.dataset.art=this.ha||o==="kennlinie"?o:"",l.classList.toggle("veraltet",!!f.veraltet);let b=this._werte[s];s==="luftmenge"&&o==="kennlinie"&&!this.ha&&(b=this._letztes?.luftmenge??null);let m=this.ha?o==="hand"||o==="uebersteuert"||g:o!=="kennlinie";(!m||this.shadowRoot.activeElement!==i)&&(i.value=b??""),i.readOnly=!m,i.placeholder=o==="keine"?e("keine"):"";let w="",v="",k="";this.ha&&t?o==="sensor"?(w=e("sensor"),v=g?"":e("uebersteuern")):o==="hand"?w=[e("hand"),f.veraltet?e("veraltet"):"",this._alter(f.alter_h)].filter(Boolean).join(" \xB7 "):o==="uebersteuert"?(w=[e("statt_sensor"),this._alter(f.alter_h)].filter(Boolean).join(" \xB7 "),v=e("zurueck_sensor"),Number.isFinite(f.sensor_wert)&&(k=e("sensor_war",{w:L(f.sensor_wert,s.startsWith("h")?0:1)}))):o==="kennlinie"?w=e("kennlinie"):o==="keine"&&s==="luftmenge"&&(w=e("keine")):o==="kennlinie"&&(w=e("kennlinie")),u.textContent=w,u.hidden=!w,h.textContent=v,c.querySelector(".sensorwert").textContent=k,c.hidden=!v&&!k,h.hidden=!v}),this.shadowRoot.querySelectorAll("fieldset[data-ort]").forEach(i=>{i.hidden=[...i.querySelectorAll(".feld")].every(s=>s.hidden)});let n=this.shadowRoot.getElementById("luefterName");n&&(n.textContent=this._luefter?`${this._luefter.marke??""} ${this._luefter.modell||this._luefter.name}`.trim():e("luefter_keiner"),n.title=this._luefter?.name||"");let r=this.shadowRoot.getElementById("luefterWahl");r&&(r.textContent=this._luefter?e("luefter_aendern"):e("luefter_waehlen"),this.shadowRoot.getElementById("luefterWeg").hidden=!this._luefter)}_zeigeWissen(e){let t=this.shadowRoot.getElementById("artikel"),n=this.getAttribute("datei-basis")||void 0,r=e.trim().toLowerCase(),i=oe.filter(s=>!r||(s.titel+" "+s.text).toLowerCase().includes(r));t.innerHTML=i.length?i.map(s=>`<details${r?" open":""}><summary>${p(s.titel)}</summary>
                <div class="md">${ee(s.text,n)}</div></details>`).join(""):`<p class="hinweis">${p(this.t("nichts_gefunden"))}</p>`}_band(){let e=this._quellen;if(!this.ha||!e)return null;let t=[...ce,"luftmenge"];e.luftmenge?.art==="kennlinie"&&t.push("druckMbar");let n=t.filter(r=>["hand","uebersteuert"].includes(e[r]?.art)&&Number.isFinite(this._werte[r]));return{n:n.length,veraltet:n.filter(r=>e[r]?.veraltet).length}}_rechne(){let e=this._werte,t=this.t,n=o=>this.shadowRoot.getElementById(o),r=this._band();if(n("band").hidden=!r?.n,r?.n&&(n("band").textContent=[t("band_hand",{n:r.n}),r.veraltet?t("band_veraltet",{n:r.veraltet}):""].filter(Boolean).join(" "),n("band").dataset.veraltet=r.veraltet?"ja":""),!ce.every(o=>Number.isFinite(e[o]))){for(let o of["wasserLh","wasserM3","ts","v"])n(o).textContent="\u2013";n("phase").textContent="",n("phase").hidden=!0,n("empfehlung").textContent=t("fehlt"),n("warnungen").innerHTML="",this._letztes=null,this.ha||this._fuelleEingaben();return}let i={t1:e.t1,h1:e.h1,t2:e.t2,h2:e.h2,t3:e.t3,h3:e.h3},s=this._ausKennlinie(),l=s||Number.isFinite(e.luftmenge),u=X({klima:i,hoehe:e.hoehe,flaeche:e.flaeche,luftmenge:s?void 0:e.luftmenge,luefter:s||this._luefter&&Number.isFinite(e.druckMbar)?this._luefter:void 0,druckMbar:e.druckMbar});this._letztes=u,n("wasserLh").textContent=l?L(u.wasserLh,0):"\u2013",n("wasserLh").dataset.ampel=u.ampel.wasser,n("wasserM3").textContent=L(u.wasserProM3,2),n("ts").textContent=L(u.ts,0),n("v").textContent=l?L(u.geschwindigkeit,2):"\u2013",n("ampelV").dataset.ampel=l&&u.ampel.geschwindigkeit||"";let c=n("phase");c.hidden=!1,c.textContent=t("phase."+u.phase.id),c.dataset.phase=u.phase.id,n("empfehlung").textContent=t("empfehlung."+u.empfehlung);let h=[];u.befeuchtung&&h.push(["rot",t("warn_befeuchtung")]),u.abluftWaermerAlsZuluft&&h.push(["gelb",t("warn_abluft_warm")]),l&&u.ampel.geschwindigkeit==="rot"&&h.push(["rot",t("warn_geschw_rot")]),l&&u.ampel.geschwindigkeit==="gelb"&&h.push(["gelb",t("warn_geschw_gelb")]),u.ampel.druck==="rot"&&h.push(["rot",t("warn_druck_max")]),n("warnungen").innerHTML=h.map(([o,f])=>`<li data-ampel="${o}">${p(f)}</li>`).join(""),s&&this._fuelleEingaben(),this._melde("drywatch-ergebnis",u)}};customElements.get("agff-drywatch")||customElements.define("agff-drywatch",B);var N={t_aussen:{kern:"t1",quellen:["sensor","hand","keine"]},rf_aussen:{kern:"h1",quellen:["sensor","hand","keine"]},t_zuluft:{kern:"t2",quellen:["sensor","hand"]},rf_zuluft:{kern:"h2",quellen:["sensor","hand"]},t_abluft:{kern:"t3",quellen:["sensor","hand"]},rf_abluft:{kern:"h3",quellen:["sensor","hand"]},druck:{kern:"druckMbar",quellen:["sensor","hand","keine"]},luftmenge:{kern:"luftmenge",quellen:["sensor","hand","kennlinie","keine"]}},fe=Object.fromEntries(Object.entries(N).map(([a,e])=>[e.kern,a])),me="/config/integrations/integration/drywatch",d=a=>String(a??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"),y=a=>a&&!["unknown","unavailable",""].includes(a.state)&&Number.isFinite(+a.state)?+a.state:null;function qe(a,e){return e==="\xB0F"?(a-32)*5/9:e==="K"?a-273.15:a}function pe(a,e,t){let n=a.states[t],r=y(n);return r===null?null:e.startsWith("t_")?qe(r,n.attributes?.unit_of_measurement):r}function V(a){history.pushState(null,"",a),window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:!1}}))}var $=class extends HTMLElement{constructor(){super(),this.attachShadow({mode:"open"}),this._stoecke=null,this._admin=!1,this._holtSeit=0}get t(){return S(this._hass?.locale?.language||this._hass?.language||"de")}async _hole(e=!1){if(!this._hass)return;let t=Date.now();if(!(!e&&t-this._holtSeit<5e3)){this._holtSeit=t;try{let n=await this._hass.callWS({type:"drywatch/stoecke"});this._stoecke=n.stoecke,this._admin=n.admin}catch(n){this._stoecke=[],this._fehler=n?.message||String(n)}this._zeichne()}}_pruefeEntitaeten(e){if(!e.geladen)return;[...Object.values(e.hand),...Object.values(e.sensoren)].some(n=>!this._hass.states[n])&&this._hole()}getCardSize(){return 8}},Z=`
:host { display: block; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
ha-card { padding: 12px; }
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
@media (max-width: 480px) { .quelle { grid-template-columns: 1fr; } .raster { grid-template-columns: 1fr; } }
`,T=class extends ${setConfig(e){if(!e||typeof e!="object")throw new Error("drywatch-card: Konfiguration fehlt");if(e.entities)throw new Error("drywatch-card: \xABentities\xBB gibt es nicht mehr. Sensoren w\xE4hlt man jetzt im Heustock (\u2699 in der Card). Statt entities: \xABstock: <Name>\xBB.");this._config=e,this._auswahl=null,this._gebaut=!1,this._hass&&this._zeichne()}set hass(e){let t=!this._hass;if(this._hass=e,t||this._stoecke===null){this._hole(!0);return}this._aktualisiere()}_sichtbare(){let e=this._stoecke||[],t=this._config;return t.ansicht==="tabs"||!t.stock&&e.length>1?e:t.stock?e.filter(n=>n.entry_id===t.stock||n.name.toLowerCase()===String(t.stock).toLowerCase()):e.slice(0,1)}_aktueller(){let e=this._sichtbare();return e.find(t=>t.entry_id===this._auswahl)||e[0]||null}_zeichne(){if(!this._config||!this._hass)return;let e=this.t,t=this._sichtbare(),n=this._aktueller();if(this._stoecke===null){this.shadowRoot.innerHTML=`<style>${Z}</style><ha-card><p>${d(e("laedt"))}</p></ha-card>`,this._gebaut=!1;return}if(!n){let l=this._config.stock&&this._stoecke.length?e("stock_unbekannt",{s:this._config.stock}):e("kein_stock");this.shadowRoot.innerHTML=`<style>${Z}</style><ha-card><div class="leer"><p>${d(l)}</p>
                ${this._admin?`<button class="knopf haupt" id="einrichten">${d(e("stock_einrichten"))}</button>`:""}</div></ha-card>`,this.shadowRoot.getElementById("einrichten")?.addEventListener("click",()=>V(me)),this._gebaut=!1;return}this._auswahl=n.entry_id;let r=t.length>1?`<div class="reiter" role="tablist">${t.map(l=>`<button role="tab" data-id="${d(l.entry_id)}"
                aria-selected="${l.entry_id===n.entry_id}">${d(l.name)}</button>`).join("")}</div>`:`<div class="name">${d(n.name)}</div>`;this.shadowRoot.innerHTML=`<style>${Z}</style><ha-card>
            <div class="kopf">${r}
                ${this._admin?`<button class="zahnrad" id="zahnrad" title="${d(e("einstellungen"))}" aria-label="${d(e("einstellungen"))}">\u2699</button>`:""}
            </div>
            <agff-drywatch modus="ha" sprache="${d(this._hass.locale?.language||this._hass.language||"de")}"
                ${this._config.wissen===!1?"ohne-wissen":""}
                ${this._config.datei_basis?`datei-basis="${d(this._config.datei_basis)}"`:""}></agff-drywatch>
            <dialog id="modal"></dialog>
        </ha-card>`;let i=l=>this.shadowRoot.getElementById(l);this.shadowRoot.querySelectorAll(".reiter button").forEach(l=>l.addEventListener("click",()=>{this._auswahl=l.dataset.id,this._zeichne()})),i("zahnrad")?.addEventListener("click",()=>this._oeffneEinstellungen());let s=this.shadowRoot.querySelector("agff-drywatch");s.addEventListener("drywatch-handwert",l=>this._setzeHandwert(l.detail.k,l.detail.wert)),s.addEventListener("drywatch-handwert-loeschen",l=>this._loescheHandwert(l.detail.k)),this._panel=s,this._zuletzt=null,this._gebaut=!0,this._aktualisiere()}_aktualisiere(){if(!this._gebaut){this._zeichne();return}let e=this._aktueller();if(!e)return;this._pruefeEntitaeten(e);let t=this._hass,n=t.states[e.sensoren.handwerte],r=n?.attributes?.quellen||{},i=new Set(n?.attributes?.veraltet||[]),s={hoehe:e.hoehe,flaeche:e.flaeche},l={},u=Date.now();for(let[o,f]of Object.entries(N)){let g=e.quellen[o]?.quelle||"keine",b=r[o]||g,m=t.states[e.hand[o]],w=m?.attributes?.gesetzt?Date.parse(m.attributes.gesetzt):NaN,v=Number.isFinite(w)?Math.floor((u-w)/6e4)/60:null,k=null;b==="hand"||b==="uebersteuert"?k=y(m):b==="sensor"?k=o==="druck"||o==="luftmenge"?y(t.states[e.sensoren[o]]):pe(t,o,e.quellen[o].entity):b==="kennlinie"&&(k=y(t.states[e.sensoren.luftmenge])),s[f.kern]=k,l[f.kern]={art:b,alter_h:v,veraltet:i.has(o),sensor_wert:b==="uebersteuert"?pe(t,o,e.quellen[o].entity):null}}let c={werte:s,quellen:l,luefter:e.luefter},h=JSON.stringify(c);h!==this._zuletzt&&(this._zuletzt=h,this._panel.setze(c))}async _setzeHandwert(e,t){let r=this._aktueller()?.hand[fe[e]];r&&await this._hass.callService("number","set_value",{entity_id:r,value:t})}async _loescheHandwert(e){let n=this._aktueller()?.hand[fe[e]];n&&await this._hass.callService("drywatch","handwert_loeschen",{entity_id:n})}_sensorListe(e,t){let n=i=>{let s=i.attributes||{};return t?!0:e.startsWith("t_")?s.device_class==="temperature":e.startsWith("rf_")?s.device_class==="humidity":e==="druck"?["pressure","atmospheric_pressure"].includes(s.device_class)||["Pa","hPa","kPa","mbar","bar"].includes(s.unit_of_measurement):s.device_class==="volume_flow_rate"||/^(m³|L|ft³)\//.test(s.unit_of_measurement||"")},r=new Set(Object.values(this._aktueller()?.sensoren||{}));return Object.values(this._hass.states).filter(i=>i.entity_id.startsWith("sensor.")&&!r.has(i.entity_id)&&n(i)).map(i=>({id:i.entity_id,name:i.attributes?.friendly_name||i.entity_id,einheit:i.attributes?.unit_of_measurement||""})).sort((i,s)=>i.name.localeCompare(s.name))}_oeffneEinstellungen(){let e=this._aktueller();e&&(this._entwurf={name:e.name,hoehe:e.hoehe,flaeche:e.flaeche,quellen:JSON.parse(JSON.stringify(e.quellen)),luefter:e.luefter,alle:{},wahl:!1},this._zeichneModal(),this.shadowRoot.getElementById("modal").showModal())}_zeichneModal(e=""){let t=this.t,n=this._entwurf,r=this.shadowRoot.getElementById("modal"),i=(h,o,f)=>`<option value="${d(h)}"${f?" selected":""}>${d(o)}</option>`,s=Object.entries(N).map(([h,o])=>{let f=n.quellen[h]||{quelle:"hand"},g=this._sensorListe(h,n.alle[h]);f.entity&&!g.some(m=>m.id===f.entity)&&g.unshift({id:f.entity,name:f.entity,einheit:""});let b=f.quelle==="sensor"?`<label class="f">${d(t("q.sensor"))}
                <select data-sensor="${h}">${i("",t("sensor_waehlen"),!f.entity)}
                ${g.map(m=>i(m.id,`${m.name}${m.einheit?` (${m.einheit})`:""}`,m.id===f.entity)).join("")}</select></label>
                <label class="alle" style="grid-column: 1 / -1"><input type="checkbox" data-alle="${h}"${n.alle[h]?" checked":""}>${d(t("alle_sensoren"))}</label>`:"<span></span>";return`<div class="quelle"><div class="gname">${d(t("g."+h))}</div>
                <label class="f">${d(t("quelle"))}<select data-quelle="${h}">
                    ${o.quellen.map(m=>i(m,t("q."+m),m===f.quelle)).join("")}</select></label>
                ${b}</div>`}).join(""),l=n.luefter;r.innerHTML=`<form class="modal" method="dialog">
            <header><h2>${d(t("einstellungen"))}</h2><button type="button" class="knopf" data-zu>${d(t("schliessen"))}</button></header>
            <div class="inhalt">
                <label class="f">${d(t("name"))}<input id="m-name" value="${d(n.name)}" maxlength="60" required></label>
                <div class="raster">
                    <label class="f">${d(t("hoehe"))}<input id="m-hoehe" type="number" inputmode="decimal" min="0" max="3000" step="10" value="${d(n.hoehe)}"></label>
                    <label class="f">${d(t("flaeche"))}<input id="m-flaeche" type="number" inputmode="decimal" min="1" max="2000" step="1" value="${d(n.flaeche)}"></label>
                </div>
                <h3>${d(t("quellen"))}</h3>
                ${s}
                <h3>${d(t("luefter"))}</h3>
                <div>${l?`<div><strong>${d(`${l.marke??""} ${l.modell||l.name}`.trim())}</strong></div>
                    <div class="luefter-info">${d(l.punkte?A({kw:NaN,rpm:NaN,...l},t):"")}</div>`:d(t("luefter_keiner"))}</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                    <button type="button" class="knopf" id="m-wahl">${d(t(l?"luefter_aendern":"luefter_waehlen"))}</button>
                    ${l?`<button type="button" class="knopf" id="m-weg">${d(t("luefter_entfernen"))}</button>`:""}
                </div>
                <agff-luefter-wahl id="m-luefter" sprache="${d(this._hass.locale?.language||"de")}" ${n.wahl?"":"hidden"}></agff-luefter-wahl>
                ${e?`<p class="fehler">${d(e)}</p>`:""}
            </div>
            <footer>
                <button type="button" class="knopf links" id="m-neu">${d(t("weiterer_stock"))}</button>
                <button type="button" class="knopf" data-zu>${d(t("abbrechen"))}</button>
                <button type="submit" class="knopf haupt" id="m-speichern">${d(t("speichern"))}</button>
            </footer>
        </form>`;let u=h=>r.querySelector("#"+h),c=()=>{n.name=u("m-name").value.trim(),n.hoehe=parseFloat(u("m-hoehe").value),n.flaeche=parseFloat(u("m-flaeche").value)};r.querySelectorAll("[data-zu]").forEach(h=>h.addEventListener("click",()=>r.close())),r.querySelectorAll("select[data-quelle]").forEach(h=>h.addEventListener("change",()=>{c();let o=h.dataset.quelle;n.quellen[o]={quelle:h.value,...h.value==="sensor"&&n.quellen[o]?.entity?{entity:n.quellen[o].entity}:{}},this._zeichneModal()})),r.querySelectorAll("select[data-sensor]").forEach(h=>h.addEventListener("change",()=>{n.quellen[h.dataset.sensor]={quelle:"sensor",entity:h.value}})),r.querySelectorAll("input[data-alle]").forEach(h=>h.addEventListener("change",()=>{c(),n.alle[h.dataset.alle]=h.checked,this._zeichneModal()})),u("m-wahl").addEventListener("click",()=>{c(),n.wahl=!n.wahl,this._zeichneModal(),n.wahl&&u("m-luefter").focus()}),u("m-weg")?.addEventListener("click",()=>{c(),n.luefter=null,this._zeichneModal()}),u("m-luefter").addEventListener("luefter-gewaehlt",h=>{c(),n.luefter=h.detail,n.wahl=!1,this._zeichneModal()}),u("m-neu").addEventListener("click",()=>{r.close(),V(me)}),r.querySelector("form").addEventListener("submit",h=>{h.preventDefault(),c(),this._speichere()})}async _speichere(){let e=this.t,t=this._entwurf,n=Object.entries(t.quellen).find(([,s])=>s.quelle==="sensor"&&!s.entity);if(n){this._zeichneModal(e("fehler_sensor",{g:e("g."+n[0])}));return}let r=this._aktueller(),i=Object.fromEntries(Object.entries(t.quellen).map(([s,l])=>[s,l.quelle==="sensor"?{quelle:"sensor",entity:l.entity}:{quelle:l.quelle}]));try{await this._hass.callWS({type:"drywatch/stock_aendern",entry_id:r.entry_id,name:t.name||r.name,hoehe:Number.isFinite(t.hoehe)?t.hoehe:r.hoehe,flaeche:Number.isFinite(t.flaeche)&&t.flaeche>=1?t.flaeche:r.flaeche,quellen:i,luefter:t.luefter?{name:t.luefter.name,marke:t.luefter.marke,kw:Number.isFinite(t.luefter.kw)?t.luefter.kw:null,pmax:t.luefter.pmax,punkte:t.luefter.punkte,...t.luefter.modell?{modell:t.luefter.modell}:{}}:null})}catch(s){this._zeichneModal(e("fehler_speichern",{f:s?.message||String(s)}));return}this.shadowRoot.getElementById("modal").close(),setTimeout(()=>this._hole(!0),1500)}},ge=`
:host { display: block; }
* { box-sizing: border-box; }
ha-card { padding: 12px; }
h2 { margin: 0 0 8px; font-size: 1.1rem; }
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
@media (max-width: 420px) { .weg { display: none; } }
`,W=class extends ${setConfig(e){this._config=e||{},this._hass&&this._zeichne()}set hass(e){let t=!this._hass;if(this._hass=e,t){this._hole(!0);return}this._zeichne()}_zeichne(){if(!this._hass||!this._config)return;let e=this.t,t=this._hass,n=this._stoecke,r=this._config.titel??e("stoecke");if(!n){this.shadowRoot.innerHTML=`<style>${ge}</style><ha-card><p>${d(e("laedt"))}</p></ha-card>`;return}let i=n.map(s=>{this._pruefeEntitaeten(s);let l=w=>t.states[s.sensoren[w]],u=l("phase")?.state,c=l("empfehlung")?.state,h=y(l("wasserentzug")),o=y(l("druck")),f=l("handwerte"),g=y(f)||0,b=(f?.attributes?.veraltet||[]).length,m=u&&!["unknown","unavailable"].includes(u);return`<tr data-id="${d(s.entry_id)}">
                <td><strong>${d(s.name)}</strong><br>
                    ${g?`<span class="hand${b?" alt":""}">${d(e("handwerte_n",{n:g}))}${b?` \xB7 ${d(e("handwerte_alt",{n:b}))}`:""}</span>`:""}</td>
                <td>${m?`<span class="phase" data-phase="${d(u)}">${d(e("phase."+u))}</span><br>
                    <span class="empf">${d(e("empfehlung."+c))}</span>`:`<span class="leer">${d(e("keine_werte"))}</span>`}</td>
                <td class="z">${h===null?"\u2013":`${Math.round(h)} l/h`}</td>
                <td class="z weg">${o===null?"\u2013":`${o.toFixed(1)} mbar`}</td>
            </tr>`}).join("");this.shadowRoot.innerHTML=`<style>${ge}</style><ha-card>
            ${r?`<h2>${d(r)}</h2>`:""}
            ${n.length?`<table><thead><tr><th></th><th>${d(e("phase"))}</th><th class="z">${d(e("wasser_lh"))}</th>
                <th class="z weg">${d(e("g.druck"))}</th></tr></thead><tbody>${i}</tbody></table>`:`<p class="leer">${d(e("kein_stock"))}</p>`}
        </ha-card>`,this.shadowRoot.querySelectorAll("tr[data-id]").forEach(s=>s.addEventListener("click",()=>{let l=n.find(c=>c.entry_id===s.dataset.id),u=this._config.ziel;if(u){V(u);return}this.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:l.sensoren.empfehlung},bubbles:!0,composed:!0}))}))}getCardSize(){return 1+(this._stoecke?.length||1)}};customElements.get("drywatch-card")||customElements.define("drywatch-card",T);customElements.get("drywatch-uebersicht")||customElements.define("drywatch-uebersicht",W);T.getStubConfig=()=>({});W.getStubConfig=()=>({});window.customCards=window.customCards||[];for(let[a,e,t]of[["drywatch-card","DryWatch Heubel\xFCftung","Ein oder mehrere Heust\xF6cke: Wasserentzug, Phase, Empfehlung, Handwerte (AGFF)"],["drywatch-uebersicht","DryWatch \xDCbersicht","Alle Heust\xF6cke in einer Tabelle (AGFF)"]])window.customCards.some(n=>n.type===a)||window.customCards.push({type:a,name:e,description:t,documentationURL:"https://github.com/AGFF-ADCF-APF/agff-drywatch-hacs"});
