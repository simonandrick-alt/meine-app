// ===== Meine App – Zeichnungsassistent: Korpus, Regal, Tisch mit Werkzeichnung und Zuschnittliste =====
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const P = s => { const p = window.Rechner && window.Rechner.parse; const v = p ? p(s) : parseFloat(String(s ?? '').replace(',', '.')); return isFinite(v) ? v : NaN; };
  const nf = (x, d = 0) => (isFinite(x) ? x : 0).toLocaleString('de-DE', {maximumFractionDigits: d});
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function toast(t) { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

  // ---------- Möbeltypen und Standardwerte ----------
  const TYP = {
    unter: {t: 'Unterschrank', b: 600, h: 870, tf: 560, sockel: 100, boeden: 1, tueren: 1, schub: 0},
    haenge: {t: 'Hängeschrank', b: 600, h: 720, tf: 350, sockel: 0, boeden: 2, tueren: 1, schub: 0},
    hoch: {t: 'Hochschrank', b: 600, h: 2100, tf: 560, sockel: 100, boeden: 5, tueren: 2, schub: 0},
    kommode: {t: 'Kommode', b: 1000, h: 820, tf: 450, sockel: 80, boeden: 0, tueren: 0, schub: 4},
    regal: {t: 'Regal (offen)', b: 800, h: 1800, tf: 320, sockel: 60, boeden: 4, tueren: 0, schub: 0},
    tisch: {t: 'Tisch', b: 1600, h: 750, tf: 900, sockel: 0, boeden: 0, tueren: 0, schub: 0}
  };
  const MAT = ['Spanplatte beschichtet', 'MDF lackiert', 'Multiplex Birke', 'Massivholz Eiche', 'Massivholz Buche'];
  const DEF = typ => { const x = TYP[typ]; return {typ, name: x.t, b: String(x.b), h: String(x.h), tf: String(x.tf), s: typ === 'tisch' ? '30' : '19', sockel: String(x.sockel), boeden: String(x.boeden), tueren: String(x.tueren), schub: String(x.schub), rueck: 'genutet', mat: typ === 'tisch' ? 'Massivholz Eiche' : 'Spanplatte beschichtet', kante: '1', fuge: '2', bein: '70', zarge: '80', kunde: ''}; };

  // ---------- Speicher ----------
  const KEY = 'meine-app-zeichnung';
  let Z = {cur: DEF('unter'), liste: []};
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) Z = clean(o); } catch (e) {}
  function cleanOne(c) {
    if (!c || !TYP[c.typ]) return null; const d = DEF(c.typ), out = {};
    for (const k of Object.keys(d)) out[k] = typeof c[k] === 'string' ? c[k].slice(0, k === 'name' || k === 'kunde' ? 80 : 30) : d[k];
    if (!MAT.includes(out.mat)) out.mat = d.mat; if (!['genutet', 'aufgesetzt', 'ohne'].includes(out.rueck)) out.rueck = 'genutet';
    out.id = typeof c.id === 'string' && /^[a-z0-9]{1,24}$/i.test(c.id) ? c.id : uid(); out.t = typeof c.t === 'number' ? c.t : Date.now();
    return out;
  }
  function clean(o) { return {cur: cleanOne(o.cur) || DEF('unter'), liste: (Array.isArray(o.liste) ? o.liste : []).slice(0, 200).map(cleanOne).filter(Boolean)}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Z)); } catch (e) { toast('Speichern nicht möglich'); } };

  // ---------- Konstruktion: Maße und Teile ----------
  function modell(c) {
    const n = (k, min, max, d) => { const v = P(c[k]); return isFinite(v) ? Math.min(max, Math.max(min, v)) : d; };
    const B = n('b', 150, 4000, 600), H = n('h', 150, 2800, 800), T = n('tf', 100, 1500, 500), s = n('s', 8, 60, 19);
    const m = {c, B, H, T, s, fuge: n('fuge', 0, 6, 2), kante: n('kante', 0, 3, 1), warn: [], teile: [], besch: []};
    const teil = (name, anz, l, b, d, kanten, mat) => { if (anz > 0 && l > 0 && b > 0) m.teile.push({name, anz, l: Math.round(l * 10) / 10, b: Math.round(b * 10) / 10, d, kanten: kanten || '–', mat: mat || c.mat}); };
    if (c.typ === 'tisch') {
      const bein = n('bein', 30, 150, 70), zh = n('zarge', 40, 200, 80), ueb = 80;
      Object.assign(m, {tisch: true, bein, zh, ueb});
      teil('Tischplatte', 1, B, T, s, 'rundum');
      teil('Tischbein', 4, H - s, bein, bein, '–');
      teil('Zarge lang', 2, B - 2 * ueb - 2 * bein, zh, 22, '–');
      teil('Zarge kurz', 2, T - 2 * ueb - 2 * bein, zh, 22, '–');
      m.besch.push(['Zargenverbinder / Eckwinkel', 4], ['Tischplattenbefestiger', 8 + 2 * Math.ceil(B / 600)]);
      if (B > 2000) m.warn.push('Über 2 m Länge: Mittelzarge oder Stahlprofil einplanen.');
      if (B - 2 * ueb - 2 * bein < 200) m.warn.push('Platte sehr kurz für den Beinabstand – Überstand verringern.');
      return m;
    }
    const hs = c.typ === 'haenge' ? 0 : n('sockel', 0, 300, 100), Hk = H - hs;
    const nb = Math.round(n('boeden', 0, 12, 0)), nt = c.typ === 'regal' ? 0 : Math.round(n('tueren', 0, 4, 0)), ns = c.typ === 'regal' ? 0 : Math.round(n('schub', 0, 10, 0));
    const rd = c.rueck === 'ohne' ? 0 : 8, nut = 10, nutT = 8;
    Object.assign(m, {hs, Hk, nb, nt, ns, rd, nut, nutT, korpus: true});
    // Seiten durchgehend, Boden und Deckel dazwischen
    teil('Seite', 2, Hk, T, s, 'vorne');
    teil('Boden', 1, B - 2 * s, T, s, 'vorne');
    teil(c.typ === 'regal' ? 'Oberboden' : 'Deckel', 1, B - 2 * s, T, s, 'vorne');
    const tBoden = T - (rd ? nut + rd : 0) - 20;
    teil('Fachboden', nb, B - 2 * s - 2, tBoden, s, 'vorne');
    if (rd) {
      if (c.rueck === 'genutet') teil('Rückwand HDF (in Nut)', 1, Hk - 2 * s + 2 * nutT - 2, B - 2 * s + 2 * nutT - 2, rd, '–', 'HDF 8 mm');
      else teil('Rückwand (aufgesetzt)', 1, Hk, B, rd, '–', 'HDF 8 mm');
    }
    if (hs > 0) { teil('Sockelblende', 1, B - 2, hs - 5, s, 'oben'); m.besch.push(['Sockelfüße verstellbar', B > 900 ? 6 : 4], ['Sockelblenden-Clips', B > 900 ? 3 : 2]); }
    if (c.typ === 'haenge') m.besch.push(['Schrankaufhänger (Paar)', 1], ['Montageschiene', 1]);
    const f = m.fuge;
    if (ns > 0) { // Schubladen: Fronten aufschlagend, gleich hoch
      const fh = (Hk - (ns + 1) * f) / ns;
      teil('Schubladenfront', ns, B - 2 * f, fh, s, 'rundum');
      const zb = B - 2 * s - 2 * 13, zt = Math.floor((T - (rd ? 30 : 10)) / 50) * 50, zhh = Math.max(60, Math.min(200, fh - 60));
      teil('Schubkasten-Seite', ns * 2, zt, zhh, 16, 'oben', 'Multiplex 16 mm');
      teil('Schubkasten-Vorder/Hinterstück', ns * 2, zb - 2 * 16, zhh, 16, 'oben', 'Multiplex 16 mm');
      teil('Schubkasten-Boden', ns, zb - 2 * 16 + 10, zt - 10, 8, '–', 'HDF 8 mm');
      m.besch.push(['Vollauszug (Paar), NL ' + zt + ' mm', ns], ['Griffe', ns]);
      m.fh = fh;
      if (zt < 250) m.warn.push('Korpus wenig tief: Auszüge unter 250 mm Nennlänge sind selten.');
    }
    if (nt > 0 && ns === 0) {
      const tb = nt === 1 ? B - 2 * f : (B - (nt + 1) * f) / nt, th = Hk - 2 * f;
      teil('Tür', nt, th, tb, s, 'rundum');
      const baender = th <= 900 ? 2 : th <= 1600 ? 3 : th <= 2000 ? 4 : 5;
      m.besch.push(['Topfband 110°, Mittelseite/aufliegend', nt * baender], ['Griffe', nt]);
      m.tb = tb; m.th = th;
      if (tb > 600) m.warn.push('Türen über 600 mm breit verziehen sich leicht – lieber zwei Türen.');
      if (th > 2000) m.warn.push('Türen über 2 m: Geradehalter einplanen.');
    }
    if (nb) m.besch.push(['Bodenträger', nb * 4]);
    const lichte = B - 2 * s;
    const maxSpann = /Massiv|Multiplex/.test(c.mat) ? 900 : 800;
    if (nb && lichte > maxSpann) m.warn.push(`Fachböden ${nf(lichte)} mm frei gespannt – ab ca. ${maxSpann} mm biegen sie sich durch. Mittelwand oder stärkere Böden.`);
    if (c.typ === 'hoch' || (c.typ === 'regal' && H > 1200)) m.warn.push('Hohes Möbel: gegen Kippen an der Wand befestigen.');
    return m;
  }
  function summen(m) {
    let fl = 0, km = 0;
    const plat = {};
    m.teile.forEach(t => { const a = t.l * t.b / 1e6 * t.anz; plat[t.mat + ' ' + t.d + ' mm'] = (plat[t.mat + ' ' + t.d + ' mm'] || 0) + a; fl += a;
      const L = t.kanten === 'rundum' ? 2 * (t.l + t.b) : t.kanten === 'vorne' || t.kanten === 'oben' ? t.l : 0; km += L * t.anz / 1000; });
    return {fl, km, plat};
  }

  // ---------- Zeichnung als Grundelemente (mm auf A4 hoch: 210 × 297) ----------
  function blatt(m) {
    const G = [], L = (x1, y1, x2, y2, w = .35, col = '#16220f', dash = 0) => G.push({t: 'l', x1, y1, x2, y2, w, col, dash}),
      T = (x, y, s, o = {}) => G.push(Object.assign({t: 't', x, y, s: String(s), size: 2.6, anchor: 'start', bold: false}, o)),
      R = (x, y, w, h, wd, col, dash) => { L(x, y, x + w, y, wd, col, dash); L(x + w, y, x + w, y + h, wd, col, dash); L(x + w, y + h, x, y + h, wd, col, dash); L(x, y + h, x, y, wd, col, dash); },
      F = (x, y, w, h, fill) => G.push({t: 'f', x, y, w, h, fill});
    G.length = 0;
    // Rahmen und Schriftfeld
    R(8, 8, 194, 281, .5);
    const SF = 252;
    L(8, SF, 202, SF, .5); L(120, SF, 120, 289, .35); L(120, SF + 12, 202, SF + 12, .25); L(160, SF + 12, 160, 289, .25);
    const c = m.c, tl = TYP[c.typ].t;
    T(12, SF + 9, c.name || tl, {size: 5, bold: true}); T(12, SF + 16, tl + ' · ' + nf(m.B) + ' × ' + nf(m.H) + ' × ' + nf(m.T) + ' mm (B × H × T)', {size: 2.8});
    T(12, SF + 22, 'Material: ' + c.mat + ' ' + nf(m.s) + ' mm' + (m.korpus ? ' · Kante ' + nf(m.kante, 1) + ' mm · Rückwand ' + c.rueck : ''), {size: 2.5});
    if (c.kunde) T(12, SF + 28, 'Kunde / Projekt: ' + c.kunde, {size: 2.5});
    T(12, SF + 34, 'Alle Maße in mm. Tiefe ohne Fronten. Vor dem Zuschnitt am Bau prüfen.', {size: 2.2, col: '#566552'});
    T(124, SF + 8, 'Werkzeichnung', {size: 3.6, bold: true});
    T(124, SF + 19, 'Maßstab', {size: 2.2, col: '#566552'}); T(164, SF + 19, 'Datum', {size: 2.2, col: '#566552'});
    T(164, SF + 25, new Date().toLocaleDateString('de-DE'), {size: 2.8});
    T(124, SF + 33, 'Gezeichnet mit Meine App', {size: 2.2, col: '#566552'});
    // gemeinsamer Maßstab für Vorder-, Seiten- und Draufsicht
    const W = m.B, H = m.H, D = m.T + (m.korpus && (m.nt || m.ns) ? m.s : 0);
    const raw = Math.max(W / 110, H / 120, D / 55, D / 62);
    const ms = [2, 2.5, 5, 7.5, 10, 15, 20, 25, 30, 40, 50].find(x => x >= raw) || 50, k = 1 / ms;
    T(124, SF + 25, '1 : ' + nf(ms, 1) + ' (auf A4)', {size: 2.8});
    const ox = 22, oy = 28 + (120 - H * k), sx = 150, dimH = (x1, x2, y, txt, up) => { const yy = y + (up ? -6 : 6); L(x1, y, x1, yy + (up ? -1.5 : 1.5), .18); L(x2, y, x2, yy + (up ? -1.5 : 1.5), .18); L(x1, yy, x2, yy, .18); L(x1 - 1, yy + 1, x1 + 1, yy - 1, .3); L(x2 - 1, yy + 1, x2 + 1, yy - 1, .3); T((x1 + x2) / 2, yy - 1, txt, {size: 2.4, anchor: 'middle'}); },
      dimV = (y1, y2, x, txt, left) => { const xx = x + (left ? -6 : 6); L(x, y1, xx + (left ? -1.5 : 1.5), y1, .18); L(x, y2, xx + (left ? -1.5 : 1.5), y2, .18); L(xx, y1, xx, y2, .18); L(xx - 1, y1 + 1, xx + 1, y1 - 1, .3); L(xx - 1, y2 + 1, xx + 1, y2 - 1, .3); T(xx + (left ? -1.2 : 1.2), (y1 + y2) / 2 + 1, txt, {size: 2.4, anchor: left ? 'end' : 'start'}); };
    T(ox, 18, 'Vorderansicht', {size: 3, bold: true}); T(sx, 18, 'Schnitt A–A (Seite)', {size: 3, bold: true});
    const X = v => ox + v * k, Y = v => oy + (H - v) * k; // v von unten gemessen
    const SX = v => sx + v * k;
    if (m.tisch) {
      const {bein, zh, ueb, s} = m;
      F(X(0), Y(H), W * k, s * k, '#e9d8b4'); R(X(0), Y(H), W * k, s * k, .45);
      [ueb, W - ueb - bein].forEach(x => R(X(x), Y(H - s), bein * k, (H - s) * k, .45));
      R(X(ueb + bein), Y(H - s), (W - 2 * ueb - 2 * bein) * k, zh * k, .3);
      dimH(X(0), X(W), Y(H), nf(W), true); dimV(Y(H), Y(0), X(W), nf(H), false); dimH(X(ueb), X(ueb + bein), Y(0), nf(bein), false);
      F(SX(0), Y(H), m.T * k, s * k, '#e9d8b4'); R(SX(0), Y(H), m.T * k, s * k, .45);
      [ueb, m.T - ueb - bein].forEach(x => R(SX(x), Y(H - s), bein * k, (H - s) * k, .45));
      dimH(SX(0), SX(m.T), Y(H), nf(m.T), true); dimV(Y(H - s), Y(H - s - zh), SX(m.T), 'Zarge ' + nf(zh), false);
    } else {
      const {s, hs, Hk, nb, nt, ns, fuge: f, rd, nut} = m;
      // Vorderansicht
      if (hs) { R(X(30), Y(hs), (W - 60) * k, hs * k, .3, '#566552'); }
      if (nt || ns) {
        F(X(0), Y(H), W * k, Hk * k, '#f1ead9'); R(X(0), Y(H), W * k, Hk * k, .2, '#9aa596');
        if (ns) { for (let i = 0; i < ns; i++) { const y0 = hs + f + i * (m.fh + f); R(X(f), Y(y0 + m.fh), (W - 2 * f) * k, m.fh * k, .45); L(X(W / 2 - 40), Y(y0 + m.fh - 25), X(W / 2 + 40), Y(y0 + m.fh - 25), .8); } }
        else { for (let i = 0; i < nt; i++) { const x0 = f + i * (m.tb + f); R(X(x0), Y(hs + f + m.th), m.tb * k, m.th * k, .45);
          const left = nt === 1 || i % 2 === 0, hx = left ? x0 : x0 + m.tb, ox2 = left ? x0 + m.tb : x0; // Öffnungsrichtung: Spitze zur Bandseite
          L(X(ox2), Y(hs + f + m.th), X(hx), Y(hs + f + m.th / 2), .2, '#566552', 1); L(X(hx), Y(hs + f + m.th / 2), X(ox2), Y(hs + f), .2, '#566552', 1);
          const gx = left ? x0 + m.tb - 30 : x0 + 30; L(X(gx), Y(hs + f + m.th / 2 + 60), X(gx), Y(hs + f + m.th / 2 - 60), .8); } }
      } else {
        F(X(0), Y(H), W * k, Hk * k, '#f1ead9'); R(X(0), Y(H), W * k, Hk * k, .45); R(X(s), Y(H - s), (W - 2 * s) * k, (Hk - 2 * s) * k, .3);
        for (let i = 1; i <= nb; i++) { const y = hs + s + i * (Hk - 2 * s) / (nb + 1); F(X(s), Y(y + s / 2), (W - 2 * s) * k, s * k, '#d9c9a3'); R(X(s), Y(y + s / 2), (W - 2 * s) * k, s * k, .3); }
      }
      dimH(X(0), X(W), Y(H), nf(W), true); dimV(Y(H), Y(0), X(W), nf(H), false); if (hs) dimV(Y(hs), Y(0), X(0), nf(hs), true);
      L(X(W / 2), Y(H) - 3, X(W / 2), Y(H) - 1, .5); T(X(W / 2) + 1, Y(H) - 3.5, 'A', {size: 2.4, bold: true}); L(X(W / 2), Y(0) + 1, X(W / 2), Y(0) + 3, .5);
      // Schnitt
      const fr = (nt || ns) ? s : 0, TT = m.T;
      F(SX(fr), Y(H), TT * k, s * k, '#d9c9a3'); R(SX(fr), Y(H), TT * k, s * k, .4); // Deckel
      F(SX(fr), Y(hs + s), TT * k, s * k, '#d9c9a3'); R(SX(fr), Y(hs + s), TT * k, s * k, .4); // Boden
      R(SX(fr), Y(H), TT * k, Hk * k, .25, '#9aa596'); // Seite dahinter
      if (rd) { const rx = m.c.rueck === 'genutet' ? TT - nut - rd : TT; F(SX(fr + rx), Y(H - (m.c.rueck === 'genutet' ? s - 8 : 0)), rd * k, (Hk - (m.c.rueck === 'genutet' ? 2 * (s - 8) : 0)) * k, '#b8a77d'); }
      for (let i = 1; i <= nb; i++) { const y = hs + s + i * (Hk - 2 * s) / (nb + 1); const tb = TT - (rd ? nut + rd : 0) - 20; F(SX(fr + 20), Y(y + s / 2), tb * k, s * k, '#d9c9a3'); R(SX(fr + 20), Y(y + s / 2), tb * k, s * k, .3); }
      if (fr) { if (ns) for (let i = 0; i < ns; i++) { const y0 = hs + f + i * (m.fh + f); R(SX(0), Y(y0 + m.fh), s * k, m.fh * k, .4); const zt = Math.floor((TT - (rd ? 30 : 10)) / 50) * 50, zhh = Math.max(60, Math.min(200, m.fh - 60)); R(SX(fr + 5), Y(y0 + 30 + zhh), zt * k, zhh * k, .25, '#566552'); }
        else R(SX(0), Y(hs + f + m.th), s * k, m.th * k, .4); }
      if (hs) R(SX(fr + 50), Y(hs), (TT - 50) * k, hs * k, .25, '#566552');
      dimH(SX(0), SX(fr + TT), Y(H), nf(fr + TT), true); dimH(SX(fr), SX(fr + TT), Y(0), nf(TT), false);
      if (nb) T(SX(fr + TT / 2), Y(hs + s) + 6 + 4, 'Fachboden zurückgesetzt 20', {size: 2.1, anchor: 'middle', col: '#566552'});
    }
    // Draufsicht
    const ty = 168, tY = v => ty + v * k;
    T(ox, ty - 8, 'Draufsicht', {size: 3, bold: true});
    if (m.tisch) { F(X(0), tY(0), W * k, m.T * k, '#e9d8b4'); R(X(0), tY(0), W * k, m.T * k, .45); [[m.ueb, m.ueb], [W - m.ueb - m.bein, m.ueb], [m.ueb, m.T - m.ueb - m.bein], [W - m.ueb - m.bein, m.T - m.ueb - m.bein]].forEach(([x, y]) => R(X(x), tY(y), m.bein * k, m.bein * k, .25, '#566552', 1)); dimV(tY(0), tY(m.T), X(W), nf(m.T), false); }
    else { const fr = (m.nt || m.ns) ? m.s : 0; F(X(0), tY(0), W * k, (m.T) * k, '#f1ead9'); R(X(0), tY(0), W * k, m.T * k, .45); R(X(m.s), tY(0), (W - 2 * m.s) * k, m.T * k, .25); if (fr) { R(X(0), tY(m.T), W * k, fr * k, .45); T(X(W / 2), tY(m.T + fr) + 4, 'Front', {size: 2.2, anchor: 'middle', col: '#566552'}); } dimV(tY(0), tY(m.T), X(W), nf(m.T), false); }
    // Isometrie (Kavalier-Ansicht)
    const ix = 132, iy = 238, ik = Math.min(60 / (m.B + m.T * .5), 62 / (m.H + m.T * .35)), dx = .5 * Math.cos(Math.PI / 6), dy = .5 * Math.sin(Math.PI / 6);
    const I = (x, y, z) => [ix + (x + z * dx) * ik, iy - (y + z * dy) * ik];
    const IL = (a, b, w = .35, col) => { const p = I(...a), q = I(...b); L(p[0], p[1], q[0], q[1], w, col); };
    T(ix, ty - 8, 'Ansicht', {size: 3, bold: true});
    const box = (x, y, z, w, h, d, wd = .35) => { const v = [[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], [x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d]];
      [[0, 1], [1, 2], [2, 3], [3, 0], [3, 7], [2, 6], [7, 6], [1, 5], [5, 6]].forEach(([a, b]) => IL(v[a], v[b], wd)); };
    if (m.tisch) { box(0, m.H - m.s, 0, m.B, m.s, m.T); [[m.ueb, m.ueb], [m.B - m.ueb - m.bein, m.ueb]].forEach(([x, z]) => box(x, 0, z, m.bein, m.H - m.s, m.bein, .25)); }
    else { box(0, m.hs, 0, m.B, m.Hk, m.T); if (m.hs) box(30, 0, 50, m.B - 60, m.hs, 1, .2);
      if (m.ns) for (let i = 1; i < m.ns; i++) { const y = m.hs + i * (m.fh + m.fuge); IL([0, y, 0], [m.B, y, 0], .2); }
      if (m.nt > 1 && !m.ns) for (let i = 1; i < m.nt; i++) { const x = i * (m.tb + m.fuge); IL([x, m.hs, 0], [x, m.H, 0], .2); }
      if (!m.nt && !m.ns) for (let i = 1; i <= m.nb; i++) { const y = m.hs + m.s + i * (m.Hk - 2 * m.s) / (m.nb + 1); IL([m.s, y, 0], [m.B - m.s, y, 0], .25); } }
    return G;
  }
  function svg(G) {
    return `<svg class="zei-svg" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Werkzeichnung"><rect width="210" height="297" fill="#fff"/>${G.map(g =>
      g.t === 'l' ? `<line x1="${g.x1.toFixed(2)}" y1="${g.y1.toFixed(2)}" x2="${g.x2.toFixed(2)}" y2="${g.y2.toFixed(2)}" stroke="${g.col}" stroke-width="${g.w}"${g.dash ? ' stroke-dasharray="1.6 1"' : ''} stroke-linecap="round"/>` :
      g.t === 'f' ? `<rect x="${g.x.toFixed(2)}" y="${g.y.toFixed(2)}" width="${Math.max(0, g.w).toFixed(2)}" height="${Math.max(0, g.h).toFixed(2)}" fill="${g.fill}"/>` :
      `<text x="${g.x.toFixed(2)}" y="${g.y.toFixed(2)}" font-size="${g.size}" font-family="Helvetica,Arial,sans-serif" text-anchor="${g.anchor}" fill="${g.col || '#16220f'}"${g.bold ? ' font-weight="700"' : ''}>${esc(g.s)}</text>`).join('')}</svg>`;
  }

  // ---------- PDF: Blatt 1 Zeichnung, Blatt 2 Zuschnitt ----------
  function pdf(m) {
    const PDF = window.MiniPDF, d = new PDF.Doc(), K = 72 / 25.4;
    blatt(m).forEach(g => {
      if (g.t === 'f') d.rect(g.x * K, g.y * K, g.w * K, g.h * K, g.fill);
      else if (g.t === 'l') { if (!g.dash) d.line(g.x1 * K, g.y1 * K, g.x2 * K, g.y2 * K, g.col, g.w * K * .7); else { const len = Math.hypot(g.x2 - g.x1, g.y2 - g.y1), n = Math.max(1, Math.floor(len / 2.6)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + .6) / n; d.line((g.x1 + (g.x2 - g.x1) * a) * K, (g.y1 + (g.y2 - g.y1) * a) * K, (g.x1 + (g.x2 - g.x1) * b) * K, (g.y1 + (g.y2 - g.y1) * b) * K, g.col, g.w * K * .7); } } }
      else d.text(g.x * K, g.y * K, g.s, {size: g.size * K, bold: g.bold, color: g.col || '#16220f', align: g.anchor === 'middle' ? 'center' : g.anchor === 'end' ? 'right' : 'left'});
    });
    d.add(); const M = 42; let y = 60; const sm = summen(m);
    d.text(M, y, 'Zuschnittliste – ' + (m.c.name || TYP[m.c.typ].t), {size: 16, bold: true}); y += 18;
    d.text(M, y, `${nf(m.B)} × ${nf(m.H)} × ${nf(m.T)} mm · ${m.c.mat} · Fertigmaße inkl. Kante`, {size: 9, color: '#566552'}); y += 22;
    const cols = [[M, 'Teil'], [M + 190, 'Anz.'], [M + 225, 'Länge'], [M + 275, 'Breite'], [M + 325, 'Dicke'], [M + 365, 'Kante'], [M + 415, 'Material']];
    d.rect(M - 4, y - 11, 520, 16, '#e3f5d3'); cols.forEach(([x, t]) => d.text(x, y, t, {size: 9, bold: true})); y += 16;
    m.teile.forEach((t, i) => { if (y > 780) { d.add(); y = 60; } if (i % 2) d.rect(M - 4, y - 11, 520, 15, '#f6faef');
      [t.name, String(t.anz), nf(t.l, 1), nf(t.b, 1), nf(t.d), t.kanten, t.mat].forEach((v, j) => d.text(cols[j][0], y, String(v).slice(0, j === 0 ? 34 : 22), {size: 9})); y += 15; });
    y += 14; d.text(M, y, 'Material', {size: 12, bold: true}); y += 16;
    Object.entries(sm.plat).forEach(([k, a]) => { d.text(M, y, `${k}: ${nf(a, 2)} m²  (ca. ${Math.max(1, Math.ceil(a * 1.15 / 5.8))} Platte(n) 2800 × 2070 mit 15 % Verschnitt)`, {size: 9.5}); y += 14; });
    if (m.korpus) { d.text(M, y, `Kantenband ${nf(m.kante, 1)} mm: ca. ${nf(sm.km * 1.1, 1)} m (inkl. 10 % Zugabe)`, {size: 9.5}); y += 14; }
    y += 10; d.text(M, y, 'Beschläge', {size: 12, bold: true}); y += 16;
    m.besch.forEach(([t, n]) => { d.text(M, y, `${n} ×  ${t}`, {size: 9.5}); y += 14; });
    if (m.warn.length) { y += 10; d.text(M, y, 'Hinweise', {size: 12, bold: true}); y += 16; m.warn.forEach(w => { y = d.para(M, y, '• ' + w, 500, {size: 9.5}) + 2; }); }
    return d.blob();
  }

  // ---------- Ansicht ----------
  const F = (k, label, o = {}) => `<div class="${o.full ? 'full' : ''}"><label for="zei_${k}">${label}</label><input id="zei_${k}" data-zk="${k}" type="text" inputmode="${o.text ? 'text' : 'decimal'}" autocomplete="off" value="${esc(Z.cur[k])}" placeholder="${esc(o.ph || '')}"></div>`;
  const SEL = (k, label, opts) => `<div><label for="zei_${k}">${label}</label><select id="zei_${k}" data-zk="${k}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${Z.cur[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
  function render() {
    const el = $('zei'); if (!el) return; const c = Z.cur, tisch = c.typ === 'tisch';
    el.innerHTML = `<div class="card"><h2><svg class="ic"><use href="#i-ruler"/></svg>Was baust du?</h2>
        <div class="zei-typ">${Object.entries(TYP).map(([k, x]) => `<button class="pick ${c.typ === k ? 'on' : ''}" data-ztyp="${k}">${esc(x.t)}</button>`).join('')}</div>
        <div class="grid">${F('name', 'Bezeichnung', {full: true, text: true, ph: 'z. B. Spülenschrank Küche'})}${F('b', 'Breite (mm)')}${F('h', 'Höhe gesamt (mm)')}${F('tf', tisch ? 'Tiefe (mm)' : 'Korpustiefe (mm)')}${F('s', tisch ? 'Plattenstärke (mm)' : 'Materialstärke (mm)')}
          ${tisch ? F('bein', 'Bein (mm, quadratisch)') + F('zarge', 'Zargenhöhe (mm)') : (c.typ === 'haenge' ? '' : F('sockel', 'Sockelhöhe (mm)')) + F('boeden', 'Fachböden') + (c.typ === 'regal' ? '' : F('tueren', 'Türen') + F('schub', 'Schubladen')) + SEL('rueck', 'Rückwand', [['genutet', 'eingenutet'], ['aufgesetzt', 'aufgesetzt'], ['ohne', 'ohne']]) + F('kante', 'Kante (mm)') + F('fuge', 'Fuge Fronten (mm)')}
          ${SEL('mat', 'Material', MAT.map(x => [x, x]))}${F('kunde', 'Kunde / Projekt', {text: true, ph: 'optional'})}</div>
        ${!tisch && P(c.tueren) > 0 && P(c.schub) > 0 ? '<p class="hint">Türen und Schubladen zusammen: Ich zeichne nur die Schubladen. Für gemischte Fronten zwei Korpusse anlegen.</p>' : ''}</div>
      <div id="zei_out"></div>`;
    update();
  }
  function update() {
    const out = $('zei_out'); if (!out) return; const m = modell(Z.cur), sm = summen(m);
    out.innerHTML = `<div class="card zei-blatt">${svg(blatt(m))}</div>
      ${m.warn.length ? `<div class="card">${m.warn.map(w => `<p class="hint" style="margin:4px 0">⚠️ ${esc(w)}</p>`).join('')}</div>` : ''}
      <p class="sec-h">Zuschnittliste</p>
      <div class="rows zei-liste">${m.teile.map(t => `<div class="rw"><span class="tl zei-anz">${t.anz}×</span><span class="bd"><span class="tx"><b>${esc(t.name)}</b><small>${nf(t.l, 1)} × ${nf(t.b, 1)} × ${nf(t.d)} mm · Kante ${esc(t.kanten)}${t.mat !== Z.cur.mat ? ' · ' + esc(t.mat) : ''}</small></span></span></div>`).join('')}</div>
      <div class="res">${Object.entries(sm.plat).map(([k, a]) => `<div class="row"><span>${esc(k)}</span><b>${nf(a, 2)} m² · ≈ ${Math.max(1, Math.ceil(a * 1.15 / 5.8))} Pl.</b></div>`).join('')}${m.korpus ? `<div class="row"><span>Kantenband</span><b>${nf(sm.km * 1.1, 1)} m</b></div>` : ''}</div>
      ${m.besch.length ? `<p class="sec-h">Beschläge</p><div class="res">${m.besch.map(([t, n]) => `<div class="row"><span>${esc(t)}</span><b>${n} ×</b></div>`).join('')}</div>` : ''}
      <div class="r-act"><button class="add" data-za="pdf"><svg class="ic"><use href="#i-share"/></svg>PDF teilen</button><button class="clear" data-za="save">Entwurf speichern</button></div>
      ${Z.liste.length ? `<p class="sec-h">Gespeicherte Entwürfe</p><div class="rows">${Z.liste.slice().sort((a, b) => b.t - a.t).map(e => `<div class="rw"><span class="bd"><span class="tx"><b>${esc(e.name || TYP[e.typ].t)}</b><small>${esc(TYP[e.typ].t)} · ${esc(e.b)} × ${esc(e.h)} × ${esc(e.tf)}${e.kunde ? ' · ' + esc(e.kunde) : ''}</small></span><button class="clear zei-mini" data-zload="${e.id}">Öffnen</button><button class="clear zei-mini" data-zdel="${e.id}" aria-label="Löschen">✕</button></span></div>`).join('')}</div>` : ''}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = $('zei'); if (!el) return;
    render();
    el.addEventListener('input', e => { const k = e.target.dataset.zk; if (!k) return; Z.cur[k] = e.target.value.slice(0, k === 'name' || k === 'kunde' ? 80 : 30); save(); update(); });
    el.addEventListener('change', e => { if (e.target.tagName === 'SELECT' && e.target.dataset.zk) { Z.cur[e.target.dataset.zk] = e.target.value; save(); update(); } });
    el.addEventListener('click', async e => {
      const ty = e.target.closest('[data-ztyp]'); if (ty) { const keep = {name: Z.cur.name && Z.cur.name !== TYP[Z.cur.typ].t ? Z.cur.name : '', kunde: Z.cur.kunde}; Z.cur = Object.assign(DEF(ty.dataset.ztyp), keep.name ? {name: keep.name} : {}, {kunde: keep.kunde}); save(); render(); return; }
      const ld = e.target.closest('[data-zload]'); if (ld) { const x = Z.liste.find(y => y.id === ld.dataset.zload); if (x) { Z.cur = Object.assign({}, x); save(); render(); scrollTo(0, 0); toast('Entwurf geöffnet'); } return; }
      const dl = e.target.closest('[data-zdel]'); if (dl) { if (confirm('Entwurf löschen?')) { Z.liste = Z.liste.filter(y => y.id !== dl.dataset.zdel); save(); update(); } return; }
      const a = e.target.closest('[data-za]'); if (!a) return;
      if (a.dataset.za === 'save') { const ex = Z.liste.findIndex(y => y.id === Z.cur.id); const cp = Object.assign({}, Z.cur, {t: Date.now()}); if (ex >= 0) Z.liste[ex] = cp; else { cp.id = uid(); Z.cur.id = cp.id; Z.liste.push(cp); } save(); update(); toast('Entwurf gespeichert'); }
      if (a.dataset.za === 'pdf') {
        const m = modell(Z.cur), name = (Z.cur.name || TYP[Z.cur.typ].t).replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 40);
        try { toast('PDF wird erstellt …'); const files = [new File([pdf(m)], `Zeichnung_${name}.pdf`, {type: 'application/pdf'})]; await window.ShareFiles({title: 'Werkzeichnung ' + (Z.cur.name || ''), text: 'Werkzeichnung und Zuschnittliste', files}); }
        catch (err) { if (!(err && (err.name === 'AbortError' || /cancel/i.test(err.message || '')))) toast('Teilen nicht möglich'); }
      }
    });
  });
  window.Zeichnung = {modell, summen, blatt, pdf: c => pdf(modell(c || Z.cur)), export: () => Z, import: o => { const n = clean(o || {}); let c = 0; n.liste.forEach(x => { if (!Z.liste.some(y => y.id === x.id)) { Z.liste.push(x); c++; } }); save(); render(); return c; }};
})();
