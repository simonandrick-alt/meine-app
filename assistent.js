// ===== Meine App – Assistent: Zwangsversteigerung, Ausschreibungen, Leasing =====
(function () {
  'use strict';
  const KEY = 'meine-app-assistent';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const P = s => { const p = window.Rechner && window.Rechner.parse; const v = p ? p(s) : parseFloat(String(s || '').replace(/\./g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };
  const eur = x => (isFinite(x) ? x : 0).toLocaleString('de-DE', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0});
  const eur2 = x => (isFinite(x) ? x : 0).toLocaleString('de-DE', {style: 'currency', currency: 'EUR'});
  const nf = (x, d = 1) => (isFinite(x) ? x : 0).toLocaleString('de-DE', {maximumFractionDigits: d});
  const dt = s => s ? new Date(s + (s.length === 10 ? 'T12:00' : '')).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric'}) : '';
  const row = (a, b, cls = '') => `<div class="row ${cls}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`;
  function toast(t) { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

  // ---------- Speicher (nur auf diesem Gerät) ----------
  const DEF = {v: {zvg: {vw: '80000', geb: '45000', rechte: '', grest: '6,5', neben: '1,5', san: '15000'},
    std: {ml: '24,50', lzk: '85', gk: '30', wg: '8'},
    lea: {preis: '48000', sz: '5000', lz: '48', rw: '30', zins: '5,9', kzins: '6,9'}}, merk: [], aus: [], chk: {}};
  let A = JSON.parse(JSON.stringify(DEF));
  try { A = clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  function clean(o) {
    const s = (x, n = 200) => typeof x === 'string' ? x.slice(0, n) : '';
    const id = x => typeof x === 'string' && /^[a-z0-9]{1,24}$/i.test(x) ? x : uid();
    const d = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(x) ? x : '';
    const out = JSON.parse(JSON.stringify(DEF));
    if (o && o.v) for (const g of Object.keys(DEF.v)) for (const k of Object.keys(DEF.v[g])) if (o.v[g] && typeof o.v[g][k] === 'string') out.v[g][k] = s(o.v[g][k], 40);
    out.merk = (Array.isArray(o && o.merk) ? o.merk : []).slice(0, 500).map(m => m ? {id: id(m.id), obj: s(m.obj, 160), ort: s(m.ort, 160), vw: s(m.vw, 30), termin: d(m.termin), notiz: s(m.notiz, 600)} : null).filter(Boolean);
    const ST = ['pruefen', 'kalk', 'ab', 'zuschlag', 'absage'];
    out.aus = (Array.isArray(o && o.aus) ? o.aus : []).slice(0, 1000).map(a => a ? {id: id(a.id), titel: s(a.titel, 200), stelle: s(a.stelle, 160), frist: d(a.frist), summe: s(a.summe, 30), st: ST.includes(a.st) ? a.st : 'pruefen', notiz: s(a.notiz, 600)} : null).filter(Boolean);
    if (o && o.chk && typeof o.chk === 'object') for (const k of Object.keys(o.chk).slice(0, 40)) if (o.chk[k] === true) out.chk[k] = true;
    return out;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(A)); } catch (e) { toast('Speichern nicht möglich'); } };
  const field = (g, k, label, o = {}) => `<div class="${o.full ? 'full' : ''}"><label for="as_${g}_${k}">${label}</label><input id="as_${g}_${k}" data-g="${g}" data-k="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(A.v[g][k])}" placeholder="${esc(o.ph || '')}"></div>`;
  const val = (g, k, d = 0) => { const x = P(A.v[g][k]); return isFinite(x) ? x : d; };

  // ================= Radare (laufen jeden Montag bei Claude, Treffer auf privater Seite) =================
  const RADAR = {
    zvg: ['Versteigerungs-Radar', 'https://claude.ai/artifact/XZ3iyut2WyKVyN2sqoEmep', 'Montag 5:32 Uhr', 'Alle Termine im Umkreis von 100 km auf einer Karte. Neue und geänderte Objekte sind markiert, Hallen und Gewerbe unter Budget kommen als Push.', 'i-gavel'],
    aus: ['Ausschreibungs-Radar', 'https://claude.ai/artifact/8hJhmLifk4vaWQGE7Qi7bb', 'Montag 6:47 Uhr', 'Theken, Einbauten, Innentüren und Trennwände aus allen großen Vergabeportalen. Neue Treffer sind markiert, mit Frist-Countdown und Radar-Karte.', 'i-doc'],
    lea: ['Leasing-Radar', 'https://claude.ai/artifact/PttD12KDwXR9hSW3z5CJvA', 'Montag 6:23 Uhr', 'Ranger, Partner, 1er und Transporter von Herstellern, Portalen und Händlern. Schnapper und Angebote unter Budget kommen als Push, dazu der Preisverlauf.', 'i-car']
  };
  function montag() { const d = new Date(), n = new Date(d); n.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); const l = new Date(n); l.setDate(n.getDate() - 7); return {letzter: l.toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'}), naechster: n.toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit'})}; }
  function radar(k) { const [t, url, zeit, was, ic] = RADAR[k], m = montag();
    return `<div class="card radar-card"><div class="rc-h"><span class="rc-ping" aria-hidden="true"><svg class="ic"><use href="#${ic}"/></svg></span><div><span class="tag">Radar aktiv</span><h2 style="margin:4px 0 0">${t}</h2></div></div>
      <p style="margin:8px 0">${was}</p>
      <div class="res"><div class="row"><span>Sucht automatisch</span><b>jeden ${zeit}</b></div><div class="row"><span>Letzter Lauf</span><b>Mo, ${m.letzter}</b></div><div class="row"><span>Nächster Lauf</span><b>Mo, ${m.naechster}</b></div></div>
      <a class="add rc-btn" href="${url}" target="_blank" rel="noopener noreferrer">Radar öffnen</a>
      <p class="hint" style="margin-bottom:0">Öffnet deine private Radar-Seite in Claude. Nur du kannst sie sehen.</p></div>`; }

  // ================= Zwangsversteigerung =================
  const CHECK = [
    ['gut', 'Gutachten im ZVG-Portal vollständig gelesen (Baujahr, Schäden, Baulasten)'],
    ['aussen', 'Objekt von außen angesehen, Umgebung und Zustand geprüft'],
    ['rechte', 'Grundbuch-Abschnitt geprüft: Welche Rechte bleiben bestehen?'],
    ['miete', 'Bewohner geklärt: leer, Eigentümer oder Mieter (Mietvertrag läuft weiter)'],
    ['fin', 'Finanzierung schriftlich zugesagt, Meistgebot plus Nebenkosten gedeckt'],
    ['sich', 'Sicherheitsleistung rechtzeitig überwiesen (Gerichtskasse, Aktenzeichen), Beleg dabei'],
    ['ausweis', 'Personalausweis mitnehmen, bei Bieten für eine Firma: Vollmacht und Registerauszug'],
    ['limit', 'Eigene Obergrenze festgelegt und aufgeschrieben – im Termin nicht überschreiten']
  ];
  function renderZvg() {
    const el = $('as-zvg'); if (!el) return;
    el.innerHTML = radar('zvg') + `<p class="sec-h">Selbst rechnen</p><div class="card"><h2><svg class="ic"><use href="#i-gavel"/></svg>Bieten kalkulieren</h2>
      <div class="grid">${field('zvg', 'vw', 'Verkehrswert (€)')}${field('zvg', 'geb', 'Mein Gebot (€)')}
        ${field('zvg', 'rechte', 'Bestehende Rechte (€)', {ph: 'laut Gericht'})}${field('zvg', 'san', 'Sanierung (€)')}
        ${field('zvg', 'grest', 'Grunderwerbsteuer (%)')}${field('zvg', 'neben', 'Gericht + Grundbuch (%)')}</div>
      <div id="as_zvg_out"></div>
      <p class="hint">Grunderwerbsteuer in NRW: 6,5 % – vor dem Termin prüfen, ob sich der Satz geändert hat. Gerichts- und Grundbuchkosten sind eine grobe Schätzung. In der Zwangsversteigerung fallen keine Makler- und Notarkosten an.</p></div>
      <p class="sec-h">Vor dem Termin</p>
      <div class="card chk-list">${CHECK.map(([k, t]) => `<label class="ck"><input type="checkbox" data-chk="${k}" ${A.chk[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}
        <button class="lnk" data-as="chkreset" style="margin-top:8px">Checkliste zurücksetzen</button></div>
      <p class="sec-h">Merkliste</p>
      <div class="card">${A.merk.length ? `<ul class="list">${A.merk.slice().sort((a, b) => (a.termin || '9').localeCompare(b.termin || '9')).map(m => `<li><div class="t"><b>${esc(m.obj || 'Objekt')}</b>${m.vw ? ' · ' + esc(m.vw) : ''}<small>${esc([m.ort, m.termin ? 'Termin ' + dt(m.termin) : '', m.notiz].filter(Boolean).join(' · '))}</small></div><button class="del" data-mdel="${m.id}" aria-label="Löschen">×</button></li>`).join('')}</ul>` : '<p class="empty" style="margin:0">Noch nichts gemerkt.</p>'}
        <div class="grid" style="margin-top:14px">
          <div class="full"><label for="as_m_obj">Objekt</label><input id="as_m_obj" type="text" placeholder="z. B. Einfamilienhaus"></div>
          <div class="full"><label for="as_m_ort">Ort</label><input id="as_m_ort" type="text" placeholder="z. B. Netphen"></div>
          <div><label for="as_m_vw">Verkehrswert</label><input id="as_m_vw" type="text" inputmode="decimal" placeholder="€"></div>
          <div><label for="as_m_termin">Termin</label><input id="as_m_termin" type="date"></div>
          <div class="full"><label for="as_m_notiz">Notiz</label><input id="as_m_notiz" type="text" placeholder="Aktenzeichen, Eindruck …"></div>
        </div>
        <button class="clear" data-as="madd"><svg class="ic"><use href="#i-plus"/></svg>Auf die Merkliste</button></div>
      <p class="sec-h">Quellen</p>
      <div class="rows">
        ${link('https://www.zvg-portal.de', 'ZVG-Portal', 'Alle Termine in Deutschland, mit Gutachten und Fotos', '#34c759', 'i-gavel')}
        ${link('https://www.ag-siegen.nrw.de/behoerde/zvg_termine/index.php', 'Amtsgericht Siegen', 'Die nächsten 10 Termine', '#007aff', 'i-info')}
      </div>`;
    calcZvg();
  }
  function link(href, t, d, c, ic) { return `<a class="rw" href="${href}" target="_blank" rel="noopener noreferrer"><span class="tl" style="background:${c}"><svg class="ic"><use href="#${ic}"/></svg></span><span class="bd"><span class="tx"><b>${esc(t)}</b><small>${esc(d)}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></a>`; }
  function calcZvg() {
    const o = $('as_zvg_out'); if (!o) return;
    const vw = val('zvg', 'vw'), geb = val('zvg', 'geb'), re = val('zvg', 'rechte'), san = val('zvg', 'san');
    if (!(vw > 0)) { o.innerHTML = '<div class="res"><div class="row"><span>Bitte den Verkehrswert eintragen.</span></div></div>'; return; }
    const g5 = vw * .5, g7 = vw * .7, sich = vw * .1;
    const basis = geb + re, grest = basis * val('zvg', 'grest') / 100, neben = basis * val('zvg', 'neben') / 100, total = basis + grest + neben + san;
    const pct = geb / vw * 100;
    const ampel = geb < g5 ? ['bad', 'Unter 5/10: Im ersten Termin wird der Zuschlag von Amts wegen versagt.'] : geb < g7 ? ['warn', 'Unter 7/10: Ein Gläubiger kann im ersten Termin die Versagung des Zuschlags beantragen.'] : ['ok', 'Über 7/10: Kein Versagungsgrund wegen der Wertgrenzen.'];
    o.innerHTML = `<div class="fig-res" style="margin:14px 0 4px">${eur(total)}</div><p class="hint" style="text-align:center;margin:0 0 6px">Gesamtkosten inkl. Steuer, Gericht und Sanierung</p>
      <div class="auf-msg ${ampel[0]}" style="border:0"><span class="dot ${ampel[0]}"></span>${esc(ampel[1])} Dein Gebot: ${nf(pct, 0)} % des Verkehrswerts.</div>
      <div class="res">${row('5/10-Grenze (50 %)', eur(g5))}${row('7/10-Grenze (70 %)', eur(g7))}${row('Sicherheitsleistung (10 % vom Verkehrswert)', eur(sich))}
        ${row('Gebot + bestehende Rechte', eur(basis))}${row('Grunderwerbsteuer', eur(grest))}${row('Gericht + Grundbuch (Schätzung)', eur(neben))}${row('Sanierung', eur(san))}
        ${row('Zinsen auf das Gebot ab Zuschlag (4 % p. a.), je Monat', eur2(geb * .04 / 12))}</div>
      <p class="hint">Die Wertgrenzen gelten nur im ersten Termin. Im zweiten Termin kann der Zuschlag auch darunter erteilt werden. Die Sicherheitsleistung muss rechtzeitig vorher bei der Gerichtskasse eingehen, Bargeld ist nicht zulässig.</p>`;
  }

  // ================= Ausschreibungen =================
  const AST = {pruefen: ['Prüfen', '#8e8e93'], kalk: ['Kalkulieren', '#007aff'], ab: ['Abgegeben', '#ff9500'], zuschlag: ['Zuschlag', '#34c759'], absage: ['Absage', '#ff3b30']};
  const days = f => { if (!f) return null; const t = new Date(f.length === 10 ? f + 'T23:59' : f).getTime(); return Math.ceil((t - Date.now()) / 864e5); };
  function renderAus() {
    const el = $('as-aus'); if (!el) return;
    const open = A.aus.filter(a => ['pruefen', 'kalk'].includes(a.st)).sort((a, b) => (a.frist || '9').localeCompare(b.frist || '9'));
    const rest = A.aus.filter(a => !['pruefen', 'kalk'].includes(a.st)).sort((a, b) => (b.frist || '').localeCompare(a.frist || ''));
    const wins = A.aus.filter(a => a.st === 'zuschlag').length, sent = A.aus.filter(a => ['ab', 'zuschlag', 'absage'].includes(a.st)).length;
    const item = a => { const d = days(a.frist), urgent = d !== null && d <= 3 && ['pruefen', 'kalk'].includes(a.st);
      return `<details class="sp aus"><summary class="rw"><span class="tl" style="background:${AST[a.st][1]}"><svg class="ic"><use href="#i-doc"/></svg></span><span class="bd"><span class="tx"><b>${esc(a.titel || 'Ausschreibung')}</b><small>${esc([a.stelle, a.frist ? 'Frist ' + dt(a.frist.slice(0, 10)) + (a.frist.length > 10 ? ', ' + a.frist.slice(11) + ' Uhr' : '') : '', a.summe ? a.summe + ' €' : ''].filter(Boolean).join(' · '))}</small></span>
        ${d !== null && ['pruefen', 'kalk'].includes(a.st) ? `<span class="v ${urgent ? 'urgent' : ''}">${d < 0 ? 'abgelaufen' : d === 0 ? 'heute' : 'noch ' + d + ' T.'}</span>` : `<span class="v">${AST[a.st][0]}</span>`}<svg class="ic chev"><use href="#i-chev"/></svg></span></summary>
        <div class="sp-in"><div class="ios-seg aus-st">${Object.entries(AST).map(([k, [t]]) => `<button data-ast="${a.id}" data-v="${k}" class="${a.st === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${a.notiz ? `<p class="hint">${esc(a.notiz)}</p>` : ''}<button class="clear auf-del" data-adel="${a.id}">Löschen</button></div></details>`; };
    el.innerHTML = radar('aus') + `<p class="sec-h">Meine Angebote</p><div class="stats"><div class="stat"><b>${open.length}</b><span>offen</span></div><div class="stat"><b>${sent ? nf(wins / sent * 100, 0) + ' %' : '–'}</b><span>Zuschlagsquote</span></div></div>
      <p class="sec-h">Fristen</p>
      ${open.length ? `<div class="rows">${open.map(item).join('')}</div>` : '<div class="card"><p class="empty" style="margin:0">Keine offenen Ausschreibungen.</p></div>'}
      <div class="card"><h2><svg class="ic"><use href="#i-plus"/></svg>Ausschreibung eintragen</h2><div class="grid">
        <div class="full"><label for="as_a_titel">Titel / Gewerk</label><input id="as_a_titel" type="text" placeholder="z. B. Tischlerarbeiten Innentüren Grundschule"></div>
        <div class="full"><label for="as_a_stelle">Vergabestelle</label><input id="as_a_stelle" type="text" placeholder="z. B. Stadtverwaltung"></div>
        <div><label for="as_a_frist">Abgabefrist</label><input id="as_a_frist" type="datetime-local"></div>
        <div><label for="as_a_summe">Angebot (€)</label><input id="as_a_summe" type="text" inputmode="decimal" placeholder="optional"></div>
        <div class="full"><label for="as_a_notiz">Notiz</label><input id="as_a_notiz" type="text" placeholder="Vergabenummer, Besichtigung, Bieterfragen bis …"></div></div>
        <button class="add" data-as="aadd">Eintragen</button></div>
      ${rest.length ? `<p class="sec-h">Abgeschlossen</p><div class="rows">${rest.map(item).join('')}</div>` : ''}
      <p class="sec-h">Stundenverrechnungssatz</p>
      <div class="card"><div class="grid">${field('std', 'ml', 'Mittellohn (€/h)')}${field('std', 'lzk', 'Lohnzusatzkosten (%)')}${field('std', 'gk', 'Gemeinkosten (%)')}${field('std', 'wg', 'Wagnis + Gewinn (%)')}</div>
        <div id="as_std_out"></div><p class="hint">Grobe Zuschlagskalkulation: Mittellohn + Lohnzusatzkosten, darauf Gemeinkosten, darauf Wagnis und Gewinn. Für öffentliche Aufträge die Formblätter der Vergabestelle (z. B. Preisermittlung) verwenden.</p></div>
      <p class="sec-h">Ausschreibungen finden</p>
      <div class="rows">
        ${link('https://www.evergabe.nrw.de', 'Vergabemarktplatz NRW', 'Kommunen und Land NRW – Suchwort „Tischler“', '#ff9500', 'i-doc')}
        ${link('https://www.service.bund.de/Content/DE/Ausschreibungen/Suche/Formular.html', 'service.bund.de', 'Ausschreibungen von Bund, Ländern und Kommunen', '#007aff', 'i-doc')}
        ${link('https://www.dtvp.de', 'Deutsches Vergabeportal (DTVP)', 'Viele Städte und Kreise', '#5856d6', 'i-doc')}
        ${link('https://ted.europa.eu', 'TED – EU-Ausschreibungen', 'Große Aufträge ab EU-Schwellenwert', '#30b0c7', 'i-doc')}
      </div>`;
    calcStd();
  }
  function calcStd() {
    const o = $('as_std_out'); if (!o) return;
    const ml = val('std', 'ml'), a = ml * (1 + val('std', 'lzk') / 100), b = a * (1 + val('std', 'gk') / 100), c = b * (1 + val('std', 'wg') / 100);
    o.innerHTML = `<div class="fig-res" style="margin:14px 0 4px">${eur2(c)} / h</div><div class="res">${row('Lohnkosten je Stunde', eur2(a))}${row('Selbstkosten je Stunde', eur2(b))}${row('Verrechnungssatz netto', eur2(c))}${row('Verrechnungssatz brutto (19 %)', eur2(c * 1.19))}</div>`;
  }

  // ================= Leasing =================
  function renderLea() {
    const el = $('as-lea'); if (!el) return;
    el.innerHTML = radar('lea') + `<p class="sec-h">Selbst rechnen</p><div class="card"><h2><svg class="ic"><use href="#i-car"/></svg>Leasingrechner</h2>
      <div class="grid">${field('lea', 'preis', 'Kaufpreis netto (€)')}${field('lea', 'sz', 'Sonderzahlung (€)')}
        ${field('lea', 'lz', 'Laufzeit (Monate)')}${field('lea', 'rw', 'Restwert (% vom Preis)')}
        ${field('lea', 'zins', 'Zinssatz Leasing (% p. a.)')}${field('lea', 'kzins', 'Zinssatz Kredit (% p. a.)')}</div>
      <div id="as_lea_out"></div>
      <p class="hint">Rechnet mit monatlichen Raten am Monatsende und einem festen Restwert am Ende (Restwertleasing). Echte Angebote enthalten oft Gebühren, Versicherung oder Kilometergrenzen – immer mit dem Vertrag vergleichen. Für Gewerbetreibende sind Leasingraten in der Regel Betriebsausgaben; Details klärt der Steuerberater.</p></div>
      <p class="sec-h">Darauf achten</p>
      <div class="card"><ul class="spick" style="margin:0">
        <li><b>Restwert:</b> Wer trägt das Risiko, wenn das Fahrzeug oder die Maschine am Ende weniger wert ist?</li>
        <li><b>Kilometer / Betriebsstunden:</b> Was kostet jeder Kilometer bzw. jede Stunde über der Grenze?</li>
        <li><b>Rückgabe:</b> Wie werden Kratzer, Dellen und Verschleiß bewertet? Gutachten durch wen?</li>
        <li><b>Vorzeitige Kündigung:</b> Was kostet ein Ausstieg vor Laufzeitende?</li>
        <li><b>Wartung und Versicherung:</b> enthalten oder extra? Vollkasko meist Pflicht.</li>
      </ul></div>`;
    calcLea();
  }
  // Rate bei Restwert: Barwert der Raten + Barwert des Restwerts = Preis − Sonderzahlung
  const leaRate = (pv, rw, n, i) => i === 0 ? (pv - rw) / n : (pv - rw * Math.pow(1 + i, -n)) * i / (1 - Math.pow(1 + i, -n));
  function calcLea() {
    const o = $('as_lea_out'); if (!o) return;
    const preis = val('lea', 'preis'), sz = val('lea', 'sz'), n = Math.round(val('lea', 'lz')), rw = preis * val('lea', 'rw') / 100;
    const i = val('lea', 'zins') / 1200, ki = val('lea', 'kzins') / 1200;
    if (!(preis > 0 && n > 0)) { o.innerHTML = '<div class="res"><div class="row"><span>Bitte Kaufpreis und Laufzeit eintragen.</span></div></div>'; return; }
    if (sz >= preis) { o.innerHTML = '<div class="res"><div class="row"><span>Die Sonderzahlung ist höher als der Kaufpreis.</span></div></div>'; return; }
    const rate = leaRate(preis - sz, rw, n, i), sum = sz + rate * n, sumKauf = sum + rw;
    const krate = leaRate(preis - sz, 0, n, ki), kSum = sz + krate * n;
    const faktor = rate / preis * 100;
    o.innerHTML = `<div class="fig-res" style="margin:14px 0 4px">${eur2(rate)} / Monat</div><p class="hint" style="text-align:center;margin:0 0 6px">netto, ${n} Monate</p>
      <div class="res">${row('Leasingfaktor', nf(faktor, 2) + ' %')}${row('Restwert am Ende', eur(rw))}${row('Summe Leasing (Sonderzahlung + Raten)', eur(sum))}${row('… plus Übernahme zum Restwert', eur(sumKauf))}</div>
      <p class="sec-h" style="margin:16px 4px 8px">Vergleich</p>
      <div class="res">${row('Kredit: Rate über ' + n + ' Monate', eur2(krate) + ' / Monat')}${row('Kredit: Summe inkl. Anzahlung', eur(kSum))}${row('Barkauf', eur(preis))}
        ${row('Mehrkosten Leasing + Übernahme ggü. Barkauf', eur(sumKauf - preis), sumKauf - preis > 0 ? '' : 'ok')}</div>
      <p class="hint">Leasingfaktor unter 1 % gilt bei Fahrzeugen meist als gutes Angebot. Ohne Übernahme gehört dir am Ende nichts – dafür bleibt das Restwertrisiko oft beim Leasinggeber.</p>`;
  }

  // ---------- Ereignisse ----------
  function renderAll() { renderZvg(); renderAus(); renderLea(); }
  document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    const root = document.querySelector('main');
    root.addEventListener('input', e => {
      const t = e.target; if (!t.dataset || !t.dataset.g) return;
      A.v[t.dataset.g][t.dataset.k] = t.value; save();
      ({zvg: calcZvg, std: calcStd, lea: calcLea})[t.dataset.g]();
    });
    root.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.chk && t.closest('#as-zvg')) { if (t.checked) A.chk[t.dataset.chk] = true; else delete A.chk[t.dataset.chk]; save(); } });
    root.addEventListener('click', e => {
      if (!e.target.closest('#as-zvg, #as-aus, #as-lea')) return;
      const md = e.target.closest('[data-mdel]'); if (md) { if (confirm('Von der Merkliste löschen?')) { A.merk = A.merk.filter(m => m.id !== md.dataset.mdel); save(); renderZvg(); } return; }
      const ad = e.target.closest('[data-adel]'); if (ad) { if (confirm('Ausschreibung löschen?')) { A.aus = A.aus.filter(a => a.id !== ad.dataset.adel); save(); renderAus(); } return; }
      const as = e.target.closest('[data-ast]'); if (as) { const a = A.aus.find(x => x.id === as.dataset.ast); if (a) { a.st = as.dataset.v; save(); renderAus(); toast('Status: ' + AST[a.st][0]); } return; }
      const b = e.target.closest('[data-as]'); if (!b) return;
      const x = b.dataset.as;
      if (x === 'chkreset') { A.chk = {}; save(); renderZvg(); }
      else if (x === 'madd') {
        const obj = $('as_m_obj').value.trim(); if (!obj) return toast('Bitte ein Objekt eintragen');
        A.merk.push({id: uid(), obj: obj.slice(0, 160), ort: $('as_m_ort').value.trim().slice(0, 160), vw: $('as_m_vw').value.trim().slice(0, 30), termin: $('as_m_termin').value, notiz: $('as_m_notiz').value.trim().slice(0, 600)});
        save(); renderZvg(); toast('Gemerkt');
      } else if (x === 'aadd') {
        const t = $('as_a_titel').value.trim(); if (!t) return toast('Bitte einen Titel eintragen');
        A.aus.push({id: uid(), titel: t.slice(0, 200), stelle: $('as_a_stelle').value.trim().slice(0, 160), frist: $('as_a_frist').value, summe: $('as_a_summe').value.trim().slice(0, 30), st: 'pruefen', notiz: $('as_a_notiz').value.trim().slice(0, 600)});
        save(); renderAus(); toast('Eingetragen');
      }
    });
    setInterval(() => { if (document.querySelector('#as-aus.on')) renderAus(); }, 3600e3);
  });
  window.Assistent = {export: () => A, import: o => { const n = clean(o || {}); const has = (l, id) => l.some(x => x.id === id);
    n.merk.forEach(m => { if (!has(A.merk, m.id)) A.merk.push(m); }); n.aus.forEach(a => { if (!has(A.aus, a.id)) A.aus.push(a); }); save(); renderAll(); return n.merk.length + n.aus.length; }, leaRate};
})();
