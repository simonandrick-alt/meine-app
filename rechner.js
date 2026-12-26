// ===== Meine App – Werkstatt-Rechner =====
(function () {
  'use strict';
  const SKEY = 'meine-app-rechner';
  const UNITS = {mm: 1, cm: 10, m: 1000};
  const DEG = Math.PI / 180;
  let S = {unit: 'mm', v: {}, prices: {}, open: ''};
  try { Object.assign(S, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) {}
  if (!UNITS[S.unit]) S.unit = 'mm';
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const nf = (x, d = 2) => (isFinite(x) ? x : 0).toLocaleString('de-DE', {maximumFractionDigits: d});
  const nf0 = (x, d = 2) => (isFinite(x) ? x : 0).toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
  const eur = x => x.toLocaleString('de-DE', {style: 'currency', currency: 'EUR'});
  const LD = {mm: 1, cm: 2, m: 3};
  const len = mm => nf(mm / UNITS[S.unit], LD[S.unit]) + ' ' + S.unit;
  const deg = x => nf(x, 2) + '°';
  const area = mm2 => mm2 >= 1e4 ? nf(mm2 / 1e6, 4) + ' m²' : mm2 >= 100 ? nf(mm2 / 100, 2) + ' cm²' : nf(mm2, 2) + ' mm²';

  // ---- Rechnen in Feldern: 2440-2*10, 3x600, (1200+40)/2 ----
  function parse(str) {
    let s = String(str ?? '').trim();
    if (!s) return NaN;
    s = s.replace(/[×xX*·]/g, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-');
    const tok = []; const re = /\s*(\d+(?:[.,]\d*)?|[.,]\d+|[-+*/()])/y; let m;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) { m = re.exec(s); if (!m) return NaN; tok.push(m[1]); if (/^\s*$/.test(s.slice(re.lastIndex))) break; }
    let i = 0;
    const peek = () => tok[i];
    function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const o = tok[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; }
    function term() { let v = fac(); while (peek() === '*' || peek() === '/') { const o = tok[i++]; const r = fac(); v = o === '*' ? v * r : v / r; } return v; }
    function fac() {
      const t = tok[i++];
      if (t === '-') return -fac(); if (t === '+') return fac();
      if (t === '(') { const v = expr(); if (tok[i++] !== ')') return NaN; return v; }
      if (t != null && /^[\d.,]/.test(t)) return parseFloat(t.replace(',', '.'));
      return NaN;
    }
    const v = expr();
    return i === tok.length && isFinite(v) ? v : NaN;
  }
  const isExpr = s => /\d\s*[-+*/×xX÷:·]\s*[\d(.,]|\(/.test(String(s || ''));

  // ---- Rechner-Definitionen ----
  const HOLZ = [['Fichte / Tanne', 470], ['Kiefer', 520], ['Lärche', 590], ['Douglasie', 530], ['Eiche', 690], ['Buche', 720],
    ['Ahorn', 650], ['Nussbaum', 640], ['Kirsche', 560], ['Esche', 680], ['MDF', 750], ['Spanplatte', 650], ['Multiplex Birke', 680], ['OSB', 620]];
  const C = {};
  const def = (id, o) => { C[id] = Object.assign({id}, o); };

  def('vol', {g: 'Holz', icon: 'i-cube', t: 'Volumen & Gewicht', d: 'm³, kg und Preis',
    f: [{k: 'l', l: 'Länge', u: 'len', v: 2000}, {k: 'b', l: 'Breite', u: 'len', v: 200}, {k: 'd', l: 'Stärke', u: 'len', v: 27},
      {k: 'n', l: 'Stück', v: 1}, {k: 'h', l: 'Holzart', sel: HOLZ.map(h => h[0]), v: 'Fichte / Tanne'}, {k: 'p', l: 'Preis (€/m³)', v: '', ph: 'z. B. 1800'}],
    calc(g) {
      const n = g('n', 1) || 1, m3 = g('l') * g('b') * g('d') / 1e9 * n;
      const dens = (HOLZ.find(h => h[0] === g.raw('h')) || HOLZ[0])[1], p = g('p', 0);
      return {big: nf(m3, 4) + ' m³', rows: [['Gewicht ca.', nf(m3 * dens, 1) + ' kg'], ['Fläche (eine Seite)', nf(g('l') * g('b') / 1e6 * n, 3) + ' m²'],
        ['Rohdichte', dens + ' kg/m³'], ...(p ? [['Preis', eur(m3 * p)]] : [])]};
    }});
  def('fla', {g: 'Holz', icon: 'i-area', t: 'Fläche', d: 'm² mit Verschnitt',
    f: [{k: 'l', l: 'Länge', u: 'len', v: 2440}, {k: 'b', l: 'Breite', u: 'len', v: 1220}, {k: 'n', l: 'Stück', v: 1},
      {k: 'v', l: 'Verschnitt (%)', v: 10}, {k: 'p', l: 'Preis (€/m²)', v: '', ph: 'z. B. 35', full: 1}],
    calc(g) {
      const m2 = g('l') * g('b') / 1e6 * (g('n', 1) || 1), mit = m2 * (1 + g('v', 0) / 100), p = g('p', 0);
      return {big: nf(m2, 3) + ' m²', rows: [['Mit Verschnitt', nf(mit, 3) + ' m²'], ...(p ? [['Preis (mit Verschnitt)', eur(mit * p)]] : [])]};
    }});
  def('lfm', {g: 'Holz', icon: 'i-ruler', t: 'Laufende Meter', d: 'lfm, Stangen, Preis',
    f: [{k: 'l', l: 'Länge je Stück', u: 'len', v: 2400}, {k: 'n', l: 'Stück', v: 10}, {k: 'v', l: 'Verschnitt (%)', v: 10},
      {k: 'p', l: 'Preis (€/lfm)', v: '', ph: 'z. B. 4,50'}, {k: 's', l: 'Lieferlänge Stangen', u: 'len', v: '', ph: 'optional', full: 1}],
    calc(g) {
      const n = g('n', 1) || 1, L = g('l'), m = L * n / 1000, mit = m * (1 + g('v', 0) / 100), p = g('p', 0), s = g('s', 0);
      const rows = [['Mit Verschnitt', nf(mit, 2) + ' lfm']];
      if (s > 0 && L > 0) { if (L > s) rows.push(['Stangen', 'Teil länger als Stange']); else { const per = Math.floor(s / L); rows.push(['Stück je Stange', per], ['Stangen nötig', Math.ceil(n / per)], ['Rest je Stange', len(s - per * L)]); } }
      if (p) rows.push(['Preis (mit Verschnitt)', eur(mit * p)]);
      return {big: nf(m, 2) + ' lfm', rows};
    }});
  def('pla', {g: 'Holz', icon: 'i-panel', t: 'Plattenzuschnitt', d: 'Wie viele Platten?',
    f: [{k: 'L', l: 'Platte Länge', u: 'len', v: 2800}, {k: 'B', l: 'Platte Breite', u: 'len', v: 2070},
      {k: 'l', l: 'Teil Länge', u: 'len', v: 600}, {k: 'b', l: 'Teil Breite', u: 'len', v: 400},
      {k: 'n', l: 'Benötigte Teile', v: 20}, {k: 'k', l: 'Schnittfuge', u: 'len', v: 4},
      {k: 'r', l: 'Besäumen je Seite', u: 'len', v: 10}, {k: 'rot', l: 'Teile drehen?', sel: ['Ja (ohne Maserung)', 'Nein (Maserung)'], v: 'Ja (ohne Maserung)'}],
    calc(g) {
      const k = g('k', 0), r = g('r', 0), PL = g('L'), PB = g('B'), L = PL - 2 * r, B = PB - 2 * r, need = g('n', 1) || 1;
      const fit = (a, b) => a > 0 && b > 0 ? [Math.floor((L + k) / (a + k)), Math.floor((B + k) / (b + k))] : [0, 0];
      let pl = g('l'), pb = g('b'), [cx, cy] = fit(pl, pb), rot = false;
      if (g.raw('rot').startsWith('Ja')) { const [x2, y2] = fit(pb, pl); if (x2 * y2 > cx * cy) { cx = x2; cy = y2; [pl, pb] = [pb, pl]; rot = true; } }
      const per = cx * cy;
      if (per < 1) return {err: 'Das Teil ist größer als die nutzbare Platte.'};
      const plates = Math.ceil(need / per), used = need * g('l') * g('b'), total = plates * PL * PB;
      // Skizze
      const W = 320, sc = W / PL, H = PB * sc;
      let rects = '';
      for (let y = 0; y < cy && y < 40; y++) for (let x = 0; x < cx && x < 40; x++) {
        const idx = y * cx + x; rects += `<rect x="${(r + x * (pl + k)) * sc}" y="${(r + y * (pb + k)) * sc}" width="${pl * sc}" height="${pb * sc}" class="${idx < need ? 'pt' : 'pt pe'}"/>`;
      }
      const svg = `<svg viewBox="-2 -2 ${W + 4} ${H + 4}" class="sk"><rect x="0" y="0" width="${W}" height="${H}" class="pl"/>${rects}</svg>`;
      return {big: plates + (plates > 1 ? ' Platten' : ' Platte'), svg, rows: [['Teile je Platte', per + ' (' + cx + ' × ' + cy + ')' + (rot ? ', gedreht' : '')],
        ['Teile möglich', plates * per], ['Ausnutzung', nf(used / total * 100, 1) + ' %'], ['Verschnitt', nf((total - used) / 1e6, 2) + ' m²']],
        note: 'Einfache Rasteraufteilung. Ein Zuschnittprogramm schafft oft etwas mehr.'};
    }});

  def('dre', {g: 'Geometrie', icon: 'i-tri', t: 'Dreieck', d: 'Aus 3 Werten alles',
    f: [{k: 'a', l: 'Seite a', u: 'len', v: ''}, {k: 'A', l: 'Winkel α (°)', v: ''},
      {k: 'b', l: 'Seite b', u: 'len', v: ''}, {k: 'B', l: 'Winkel β (°)', v: ''},
      {k: 'c', l: 'Seite c', u: 'len', v: ''}, {k: 'C', l: 'Winkel γ (°)', v: ''}],
    intro: 'Gib genau <b>3 Werte</b> ein, davon mindestens eine Seite. Winkel α liegt gegenüber Seite a, β gegenüber b, γ gegenüber c. Für ein rechtwinkliges Dreieck setze γ = 90.',
    calc(g) {
      const s = ['a', 'b', 'c'].map(k => g(k, NaN)), w = ['A', 'B', 'C'].map(k => g(k, NaN));
      const sols = solveTri(s, w);
      if (sols.err) return {err: sols.err, hint: true};
      const one = t => {
        const [a, b, c] = t.s, [A, B, Cc] = t.w, U = a + b + c, F = 0.5 * a * b * Math.sin(Cc * DEG);
        const typ = [];
        if ([A, B, Cc].some(x => Math.abs(x - 90) < 1e-7)) typ.push('rechtwinklig'); else if ([A, B, Cc].some(x => x > 90)) typ.push('stumpfwinklig'); else typ.push('spitzwinklig');
        const eq = (x, y) => Math.abs(x - y) < 1e-6 * Math.max(x, y);
        if (eq(a, b) && eq(b, c)) typ.push('gleichseitig'); else if (eq(a, b) || eq(b, c) || eq(a, c)) typ.push('gleichschenklig');
        return {svg: triSvg(t.s, t.w), rows: [['Seite a', len(a)], ['Seite b', len(b)], ['Seite c', len(c)],
          ['Winkel α', deg(A)], ['Winkel β', deg(B)], ['Winkel γ', deg(Cc)],
          ['Umfang', len(U)], ['Fläche', area(F)],
          ['Höhe auf a', len(2 * F / a)], ['Höhe auf b', len(2 * F / b)], ['Höhe auf c', len(2 * F / c)],
          ['Inkreis-Radius', len(2 * F / U)], ['Umkreis-Radius', len(a / (2 * Math.sin(A * DEG)))], ['Art', typ.join(', ')]]};
      };
      if (sols.length === 1) { const o = one(sols[0]); return {big: 'Dreieck berechnet', rows: o.rows, sol: sols[0]}; }
      const o1 = one(sols[0]), o2 = one(sols[1]);
      return {sol: sols[0], big: '2 Lösungen möglich', note: 'Mit zwei Seiten und einem nicht eingeschlossenen Winkel gibt es hier zwei passende Dreiecke.',
        groups: [{t: 'Lösung 1', ...o1}, {t: 'Lösung 2', ...o2}]};
    }});
  def('win', {g: 'Geometrie', icon: 'i-roof', t: 'Neigung & Schräge', d: 'Dach, Rampe, Gefälle',
    f: [{k: 'h', l: 'Höhe', u: 'len', v: 1000}, {k: 'l', l: 'Waagerechte Länge', u: 'len', v: 3000}, {k: 'w', l: 'Winkel (°)', v: '', full: 1}],
    intro: 'Gib <b>2 der 3 Werte</b> ein.',
    calc(g) {
      let h = g('h', NaN), l = g('l', NaN), w = g('w', NaN);
      const has = [h, l, w].filter(isFinite).length;
      if (has < 2) return {err: 'Bitte 2 Werte eingeben.'};
      if (isFinite(h) && isFinite(l)) w = Math.atan2(h, l) / DEG;
      else if (isFinite(w) && isFinite(l)) h = Math.tan(w * DEG) * l;
      else h = h, l = h / Math.tan(w * DEG);
      if (!(w > 0 && w < 90) || !(h > 0) || !(l > 0)) return {err: 'Die Werte ergeben keine gültige Neigung.'};
      const sl = Math.hypot(h, l);
      return {h, l, w, big: deg(w) + ' · ' + nf(h / l * 100, 1) + ' %',
        rows: [['Neigung', deg(w)], ['Steigung', nf(h / l * 100, 2) + ' %'], ['Höhe', len(h)], ['Waagerechte Länge', len(l)], ['Schräge Länge', len(sl)],
          ['Verhältnis', '1 : ' + nf(l / h, 2)]], note: isFinite(g('w', NaN)) && has === 3 ? 'Es wurden Höhe und Länge verwendet, der Winkel wurde neu berechnet.' : ''};
    }});
  def('geh', {g: 'Geometrie', icon: 'i-miter', t: 'Gehrung & Vieleck', d: 'Sägewinkel, Seitenlänge',
    f: [{k: 'n', l: 'Anzahl Ecken', v: 4}, {k: 'e', l: 'oder Eckwinkel (°)', v: '', ph: 'z. B. 135'},
      {k: 's', l: 'Seitenlänge', u: 'len', v: '', ph: 'optional'}, {k: 'd', l: 'Umkreis-Ø', u: 'len', v: '', ph: 'optional'}],
    intro: 'Für Rahmen, Kästen und Vielecke. Gibst du einen Eckwinkel ein (z. B. 135° für eine Ecke über Eck), wird die Anzahl der Ecken ignoriert.',
    calc(g) {
      const n = Math.round(g('n', 0)), eIn = g('e', NaN);
      const eck = isFinite(eIn) ? eIn : (n >= 3 ? 180 * (n - 2) / n : NaN);
      if (!(eck > 0 && eck < 360)) return {err: 'Bitte Anzahl Ecken (ab 3) oder einen Eckwinkel eingeben.'};
      const rows = [['Eckwinkel', deg(eck)], ['Gehrung je Teil', deg(eck / 2)], ['Kappsäge einstellen', deg(Math.abs(90 - eck / 2)) + ' (0° = rechtwinklig)']];
      if (!isFinite(eIn) && n >= 3) {
        const s = g('s', NaN), d = g('d', NaN), k = Math.sin(Math.PI / n);
        if (isFinite(s)) rows.push(['Umkreis-Ø', len(s / k)], ['Inkreis-Ø (Schlüsselweite)', len(s / Math.tan(Math.PI / n))]);
        else if (isFinite(d)) rows.push(['Seitenlänge', len(d * k)], ['Inkreis-Ø (Schlüsselweite)', len(d * Math.cos(Math.PI / n))]);
      }
      return {big: 'Säge: ' + deg(Math.abs(90 - eck / 2)), rows};
    }});
  def('ver', {g: 'Geometrie', icon: 'i-dist', t: 'Gleichmäßig verteilen', d: 'Sprossen, Latten, Bohrungen',
    f: [{k: 'L', l: 'Gesamtlänge', u: 'len', v: 1000}, {k: 't', l: 'Breite je Teil', u: 'len', v: 40},
      {k: 'n', l: 'Anzahl Teile', v: '', ph: 'oder leer lassen'}, {k: 'm', l: 'max. Abstand', u: 'len', v: 120, ph: 'z. B. 120'},
      {k: 'r', l: 'Am Rand', sel: ['Abstand wie zwischen den Teilen', 'Teile bündig am Rand'], v: 'Abstand wie zwischen den Teilen', full: 1}],
    intro: 'Gib die Anzahl Teile ein, oder lass sie leer und gib einen maximalen Abstand an (z. B. 120 mm bei Geländern).',
    calc(g) {
      const L = g('L'), t = g('t', 0), mx = g('m', NaN), edge = g.raw('r').startsWith('Abstand');
      let n = Math.round(g('n', NaN));
      if (!isFinite(n) || n < 1) {
        if (!(mx > 0)) return {err: 'Bitte Anzahl Teile oder einen maximalen Abstand eingeben.'};
        n = edge ? Math.ceil((L - mx) / (t + mx)) : Math.ceil((L + mx) / (t + mx));
        n = Math.max(n, edge ? 1 : 2);
      }
      const gaps = edge ? n + 1 : n - 1;
      if (gaps < 1) return {err: 'Für „bündig am Rand“ werden mindestens 2 Teile gebraucht.'};
      const gap = (L - n * t) / gaps;
      if (gap < 0) return {err: 'Die Teile passen nicht in die Gesamtlänge.'};
      const xs = Array.from({length: n}, (_, i) => (edge ? gap : 0) + i * (t + gap));
      const show = a => a.slice(0, 40).map(x => nf(x / UNITS[S.unit], LD[S.unit])).join(' · ') + (a.length > 40 ? ' …' : '');
      const W = 320, sc = W / L;
      const svg = `<svg viewBox="-2 -2 ${W + 4} 44" class="sk"><rect x="0" y="14" width="${W}" height="12" class="pl"/>${xs.slice(0, 200).map(x => `<rect x="${x * sc}" y="4" width="${Math.max(t * sc, 1.5)}" height="32" class="pt"/>`).join('')}</svg>`;
      return {big: n + ' Teile · Abstand ' + len(gap), svg, rows: [['Anzahl Teile', n], ['Lichter Abstand', len(gap)], ['Achsmaß (Mitte zu Mitte)', len(t + gap)],
        ...(mx > 0 && gap > mx + 1e-9 ? [['Achtung', 'Abstand größer als ' + len(mx)]] : [])],
        list: [['Anriss linke Kante (' + S.unit + ' ab Anfang)', show(xs)], ['Mitte der Teile (' + S.unit + ')', show(xs.map(x => x + t / 2))]]};
    }});

  def('tre', {g: 'Werkstatt', icon: 'i-stairs', t: 'Treppe', d: 'Steigung, Auftritt, Lauflänge',
    f: [{k: 'H', l: 'Geschosshöhe', u: 'len', v: 2750}, {k: 's', l: 'Wunsch-Steigung', u: 'len', v: 180}, {k: 'm', l: 'Schrittmaß', u: 'len', v: 630, full: 1}],
    calc(g) {
      const H = g('H'), s0 = g('s', 180) || 180, M = g('m', 630) || 630;
      if (!(H > 0)) return {err: 'Bitte Geschosshöhe eingeben.'};
      const n = Math.max(2, Math.round(H / s0)), h = H / n, a = M - 2 * h, sm = 2 * h + a;
      const ck = (ok, v) => (ok ? '✓ ' : '✗ ') + v;
      return {big: n + ' Steigungen à ' + len(h), rows: [['Auftritte', (n - 1) + ' à ' + len(a)], ['Lauflänge', len((n - 1) * a)], ['Steigungswinkel', deg(Math.atan(h / a) / DEG)],
        ['Schrittmaß 2h+a (590–650)', ck(sm >= 590 && sm <= 650, nf(sm, 0) + ' mm')], ['Sicherheit a+h ≈ 460', ck(Math.abs(a + h - 460) <= 20, nf(a + h, 0) + ' mm')],
        ['Bequemlichkeit a−h ≈ 120', ck(Math.abs(a - h - 120) <= 20, nf(a - h, 0) + ' mm')], ['Steigung Wohnhaus 140–200', ck(h >= 140 && h <= 200, nf(h, 0) + ' mm')],
        ['Auftritt Wohnhaus 230–370', ck(a >= 230 && a <= 370, nf(a, 0) + ' mm')]], note: 'Prüfe immer die DIN 18065 und die Landesbauordnung.'};
    }});
  def('obf', {g: 'Werkstatt', icon: 'i-brush', t: 'Öl & Lack', d: 'Menge und Gebinde',
    f: [{k: 'F', l: 'Fläche (m²)', v: 2}, {k: 'z', l: 'Seiten', sel: ['einseitig', 'beidseitig'], v: 'beidseitig'},
      {k: 'x', l: 'Anstriche', v: 2}, {k: 'c', l: 'Verbrauch (ml/m²)', v: 80},
      {k: 'g', l: 'Gebinde (Liter)', v: '0,75'}, {k: 'p', l: 'Preis je Gebinde (€)', v: '', ph: 'optional'}],
    intro: 'Den Verbrauch findest du auf der Dose. Öl: etwa 30–60 ml/m², Lack: etwa 80–120 ml/m².',
    calc(g) {
      const F = g('F', 0) * (g.raw('z') === 'beidseitig' ? 2 : 1), l = F * g('x', 1) * g('c', 0) / 1000, gb = g('g', 0), p = g('p', 0);
      const anz = gb > 0 ? Math.ceil(l / gb - 1e-9) : 0;
      return {big: nf(l, 2) + ' Liter', rows: [['Gesamtfläche', nf(F, 2) + ' m²'], ...(gb > 0 ? [['Gebinde', anz + ' × ' + nf(gb, 2) + ' l']] : []), ...(p && anz ? [['Kosten', eur(anz * p)]] : [])]};
    }});
  def('fug', {g: 'Werkstatt', icon: 'i-drop', t: 'Fugenmasse', d: 'Silikon, Acryl – Kartuschen',
    f: [{k: 'b', l: 'Fugenbreite', u: 'len', v: 8}, {k: 't', l: 'Fugentiefe', u: 'len', v: 5},
      {k: 'L', l: 'Fugenlänge gesamt (m)', v: 12}, {k: 'k', l: 'Kartusche (ml)', v: 310},
      {k: 'z', l: 'Zuschlag Verlust (%)', v: 10, full: 1}],
    intro: 'Faustregel: Fuge etwa doppelt so breit wie tief. Dreiecksfugen (z. B. Anschluss an Fliesen) etwa halb so viel Masse.',
    calc(g) {
      const b = g('b'), t = g('t'), L = g('L', 0) * 1000, k = g('k', 310) || 310, z = g('z', 0);
      if (!(b > 0 && t > 0 && L > 0)) return {err: 'Bitte Breite, Tiefe und Länge eingeben.'};
      const ml = b * t * L / 1000 * (1 + z / 100), n = Math.ceil(ml / k - 1e-9), reach = k * 1000 / (b * t) / 1000;
      return {big: n + (n === 1 ? ' Kartusche' : ' Kartuschen'), rows: [['Bedarf', nf(ml, 0) + ' ml'], ['Reichweite je Kartusche', nf(reach, 1) + ' m'], ['Verhältnis Breite : Tiefe', nf(b / t, 1) + ' : 1']]};
    }});
  // ---- Montage ----
  const BRM_B = [625, 750, 875, 1000, 1125, 1250], BRM_H = [2000, 2125];
  const MAUL = [80, 100, 125, 145, 165, 185, 205, 225, 245, 265, 285, 305];
  def('zar', {g: 'Montage', icon: 'i-door', t: 'Türzarge', d: 'Aus der Wandöffnung: Tür, Zarge, Fuge',
    f: [{k: 'B', l: 'Wandöffnung Breite', u: 'len', v: 885}, {k: 'H', l: 'Öffnung Höhe ab Fertigfußboden', u: 'len', v: 2010},
      {k: 'W', l: 'Wanddicke fertig (mit Putz/Fliese)', u: 'len', v: 115}, {k: 'z', l: 'Zarge verstellbar (±mm)', u: 'len', v: 10}],
    intro: 'Maße an drei Stellen nehmen und das kleinste Maß eingeben. Normgrößen nach DIN 18100/18101 (Baurichtmaß).',
    calc(g) {
      const B = g('B'), H = g('H'), W = g('W'), zv = g('z', 0);
      if (!(B > 0 && H > 0 && W > 0)) return {err: 'Bitte Breite, Höhe und Wanddicke eingeben.'};
      const brm = BRM_B.filter(x => x <= B).pop(), brh = BRM_H.filter(x => x <= H).pop();
      if (!brm || !brh) return {err: 'Öffnung kleiner als die kleinste Normtür (625 × 2000). Sondermaß nötig.'};
      const luftB = B - brm, luftH = H - brh;
      const maul = MAUL.find(x => x + zv >= W) || null;
      const fugeS = luftB / 2 + 5, fugeO = luftH + 5;
      const schaumL = (2 * H + B) * W * Math.max(10, (fugeS + fugeO) / 2) / 1e6 * 0.6; // Liter Fugenvolumen, ca. 60 % füllen
      const dosen = Math.max(1, Math.ceil(schaumL / 30));
      const ok = (c, t) => (c ? '✓ ' : '⚠ ') + t;
      const rows = [['Türblatt Außenmaß (gefälzt)', nf(brm - 15) + ' × ' + nf(brh - 15) + ' mm'], ['Türblatt Falzmaß', nf(brm - 41) + ' × ' + nf(brh - 28) + ' mm'],
        ['Zargen-Maulweite (nächste ≥ Wand)', maul ? nf(maul) + ' mm' + (zv ? ' (verstellbar bis ' + nf(maul + zv) + ')' : '') : 'Sonderzarge (über 305 mm)'],
        ['Öffnung Breite', ok(luftB >= 5 && luftB <= 30, nf(luftB) + ' mm über Baurichtmaß')],
        ['Öffnung Höhe', ok(luftH >= 5 && luftH <= 30, nf(luftH) + ' mm über Baurichtmaß')],
        ['Montagefuge ca.', nf(fugeS) + ' mm seitlich, ' + nf(fugeO) + ' mm oben'],
        ['Montageschaum', dosen + ' Dose' + (dosen > 1 ? 'n' : '') + ' (2K-Zargenschaum)'], ['Drückerhöhe', '1050 mm über Fertigfußboden']];
      let note = 'Bestellmaß: Baurichtmaß + Maulweite + Anschlagseite (DIN links/rechts: Bänder links = DIN links, von der Öffnungsseite gesehen).';
      if (luftB > 30) note = 'Öffnung deutlich größer als die Norm: nächste Größe prüfen oder seitlich aufdoppeln. ' + note;
      const sc = 150 / Math.max(B, H) * 1.3, w = B * sc, h = H * sc, bw = brm * sc, bh = brh * sc, x0 = 20, y0 = 10;
      const svg = `<svg viewBox="0 0 ${w + 60} ${h + 30}" class="sk"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" class="pl"/><rect x="${x0 + (w - bw) / 2}" y="${y0 + h - bh}" width="${bw}" height="${bh}" class="pt"/><text x="${x0 + w / 2}" y="${y0 + h - bh / 2}" text-anchor="middle" font-size="11">${brm} × ${brh}</text><text x="${x0 + w / 2}" y="${y0 + h + 16}" text-anchor="middle" font-size="10">Öffnung ${nf(B)} × ${nf(H)}</text></svg>`;
      return {big: 'Normtür ' + brm + ' × ' + brh, svg, rows, note};
    }});
  def('apl', {g: 'Montage', icon: 'i-panel', t: 'Arbeitsplatten-Ausschnitt', d: 'Spüle und Kochfeld anreißen',
    f: [{k: 'L', l: 'Platte Länge', u: 'len', v: 2400}, {k: 'T', l: 'Platte Tiefe', u: 'len', v: 600},
      {k: 'a', l: 'Ausschnitt Breite (Hersteller)', u: 'len', v: 560}, {k: 't', l: 'Ausschnitt Tiefe (Hersteller)', u: 'len', v: 490},
      {k: 'm', l: 'Mitte Ausschnitt ab linkem Plattenende', u: 'len', v: 900}, {k: 'v', l: 'Abstand Vorderkante', u: 'len', v: 50},
      {k: 'r', l: 'Eckradius', u: 'len', v: 0}, {k: 'u', l: 'Unterschrank Breite', u: 'len', v: 600, ph: 'optional'}],
    intro: 'Ausschnittmaße immer aus der Einbauanleitung des Geräts nehmen. Kochfeld: hinten mind. 50 mm Steg zur Wand.',
    calc(g) {
      const L = g('L'), T = g('T'), a = g('a'), t = g('t'), m = g('m'), v = g('v', 50), r0 = g('r', 0), u = g('u', 0);
      if (!(L > 0 && T > 0 && a > 0 && t > 0)) return {err: 'Bitte Platte und Ausschnitt eingeben.'};
      const x1 = m - a / 2, x2 = m + a / 2, sh = T - v - t;
      if (x1 < 0 || x2 > L) return {err: 'Ausschnitt ragt über das Plattenende hinaus.'};
      if (sh < 0) return {err: 'Ausschnitt ist tiefer als die Platte.'};
      const ok = (c, s) => (c ? '✓ ' : '⚠ ') + s;
      const rows = [['Anriss links', len(x1) + ' ab linkem Ende'], ['Anriss rechts', len(x2) + ' ab linkem Ende'],
        ['Anriss vorne', len(v) + ' ab Vorderkante'], ['Anriss hinten', len(v + t) + ' ab Vorderkante'],
        ['Steg hinten', ok(sh >= 50, len(sh))], ['Steg vorne', ok(v >= 40, len(v))],
        ['Abstand links / rechts', ok(Math.min(x1, L - x2) >= 100, len(x1) + ' / ' + len(L - x2))]];
      if (u > 0) rows.push(['Passt in Unterschrank (innen ' + len(u - 38) + ')', ok(a <= u - 38, a <= u - 38 ? 'ja' : 'nein, Ausschnitt breiter als Schrank innen')]);
      if (r0 > 0) rows.push(['Ecken', 'Radius ' + len(r0) + ' – vorbohren mit Ø ' + len(2 * r0)]);
      else rows.push(['Ecken', 'Vorbohren Ø 10 mm innen im Ausschnitt, dann Stichsäge']);
      const sc = 300 / L, H = T * sc, svg = `<svg viewBox="-4 -4 308 ${H + 26}" class="sk"><rect x="0" y="0" width="300" height="${H}" class="pl"/><rect x="${x1 * sc}" y="${sh * sc}" width="${a * sc}" height="${t * sc}" rx="${r0 * sc}" class="pt"/><line x1="${m * sc}" y1="0" x2="${m * sc}" y2="${H}" stroke="currentColor" stroke-dasharray="3 3" opacity=".5"/><text x="150" y="${H + 16}" text-anchor="middle" font-size="10">Vorderkante</text></svg>`;
      return {big: len(x1) + ' bis ' + len(x2), svg, rows, note: 'Schnittkanten im Ausschnitt gegen Feuchtigkeit versiegeln (Lack oder Silikon). Bei Unterbauspülen die Kanten fräsen und abdichten.'};
    }});
  def('soc', {g: 'Montage', icon: 'i-miter', t: 'Sockelleisten', d: 'Länge, Leisten, Gehrungen, Clips',
    f: [{k: 'U', l: 'Wandlängen zusammen (z. B. 4200+3600+4200+3600)', u: 'len', v: 15600, full: 1}, {k: 'tu', l: 'Türöffnungen gesamt abziehen', u: 'len', v: 900},
      {k: 'ie', l: 'Innenecken', v: 4}, {k: 'ae', l: 'Außenecken', v: 0}, {k: 'L', l: 'Leistenlänge', u: 'len', v: 2400}, {k: 'w', l: 'Längste Wand', u: 'len', v: 4200, ph: 'für Stöße'},
      {k: 'c', l: 'Clip-Abstand', u: 'len', v: 400}, {k: 'p', l: 'Preis je Leiste (€)', v: '', ph: 'optional'}],
    calc(g) {
      const U = g('U'), tu = g('tu', 0), ie = g('ie', 0), ae = g('ae', 0), L = g('L', 2400) || 2400, c = g('c', 400) || 400, p = g('p', 0), wl = g('w', 0);
      if (!(U > 0)) return {err: 'Bitte die Wandlängen eingeben.'};
      const netto = U - tu, zug = (ie + ae) * 50, mit = (netto + zug) * 1.05;
      const leisten = Math.ceil(mit / L), stoss = wl > L ? Math.ceil(wl / L) - 1 : 0, clips = Math.ceil(netto / c) + (ie + ae) * 2 + 2;
      const rows = [['Leisten à ' + len(L), leisten + ' Stück'], ['Netto-Länge', len(netto)], ['Mit Zugabe (Ecken + 5 %)', len(mit)],
        ['Gehrungsschnitte 45°', (2 * (ie + ae)) + ' (' + ie + ' Innen-, ' + ae + ' Außenecken)'], ['Stöße an langer Wand', stoss ? stoss + ' × schräg 45° überlappend' : 'keine'],
        ['Clips / Befestigungen', clips], ['Endkappen an Türen', tu > 0 ? 'ca. ' + 2 * Math.max(1, Math.round(tu / 900)) : '–']];
      if (p) rows.push(['Preis', eur(leisten * p)]);
      return {big: leisten + ' Leisten', rows, note: 'Innenecken bei unebenen Wänden besser kappen (Profil ausschneiden) statt auf Gehrung. Die Zugabe rechnet 50 mm je Ecke.'};
    }});
  def('rol', {g: 'Montage', icon: 'i-gap', t: 'Rollladenschienen', d: 'Schienenlage, Einlauf, Panzerbreite',
    f: [{k: 'LB', l: 'Lichte Breite zwischen den Laibungen', u: 'len', v: 1010, full: 1},
      {k: 'b', l: 'Schienenbreite (Profil, quer zum Fenster)', u: 'len', v: 22}, {k: 'w', l: 'Profilgrund / Wand (nicht nutzbar)', u: 'len', v: 2},
      {k: 'k', l: 'Schraubenkopf steht nach innen', u: 'len', v: 3}, {k: 'm', l: 'Luft Schiene – Laibung je Seite', u: 'len', v: 2},
      {k: 's', l: 'Spiel Panzer je Seite', u: 'len', v: 3}, {k: 'h', l: 'Schienenlänge', u: 'len', v: 1300, ph: 'für Bohrungen'},
      {k: 'a', l: 'Bohrabstand max.', u: 'len', v: 500}],
    intro: 'Für Schienen, die seitlich in die Laibung geschraubt werden: Die Schraube geht durch den Schienengrund, ihr Kopf steht in die Schiene hinein und nimmt dem Panzer Einlauftiefe weg.',
    calc(g) {
      const LB = g('LB'), b = g('b'), w = g('w', 0), k = g('k', 0), m = g('m', 0), s = g('s', 0), h = g('h', 0), a = g('a', 500) || 500;
      if (!(LB > 0 && b > 0)) return {err: 'Bitte lichte Breite und Schienenbreite eingeben.'};
      const aussen = LB - 2 * m, innen = aussen - 2 * b, grund = aussen - 2 * w, nutz = b - w - k, panzer = innen + 2 * (nutz - s);
      if (nutz - s <= 0) return {err: 'Keine Einlauftiefe übrig: Schraubenkopf und Spiel sind größer als die Schiene tief ist.'};
      const ok = (c, t) => (c ? '✓ ' : '⚠ ') + t;
      const rows = [['Schienen außen (Kante–Kante)', len(aussen)], ['Schienen innen (Schlitz–Schlitz)', len(innen)], ['Nutgrund bis Nutgrund', len(grund)],
        ['Nutzbare Einlauftiefe je Seite', ok(nutz - s >= 8, len(nutz) + ' (− Spiel ' + len(s) + ' = ' + len(nutz - s) + ' Panzer-Einstand)')],
        ['Panzer-Breite', len(panzer)]];
      if (h > 0) { const n = Math.max(2, Math.ceil((h - 200) / a) + 1), d = (h - 200) / (n - 1); rows.push(['Bohrungen je Schiene', n + ' Stück: 100 von oben/unten, dann alle ' + len(d)]); }
      if (k > 0) rows.push(['Tipp', 'Senkkopfschrauben verwenden oder ansenken, dann wird der Schraubenkopf-Überstand fast 0 und der Panzer läuft tiefer ein.']);
      // Detailskizze (nicht maßstäblich): linke Schiene von oben
      const svg = `<svg viewBox="0 0 320 150" class="sk" font-size="10">
        <rect x="0" y="10" width="40" height="110" fill="#c9b99a"/><text x="20" y="138" text-anchor="middle">Laibung</text>
        <path d="M46 20 H150 V40 H62 V90 H150 V110 H46 Z" fill="#dfe6ea" stroke="currentColor" stroke-width="1.5"/>
        <rect x="46" y="20" width="16" height="90" fill="#b8c2c8" stroke="currentColor" stroke-width="1"/>
        <rect x="62" y="58" width="12" height="14" fill="#e03131"/><line x1="30" y1="65" x2="74" y2="65" stroke="#e03131" stroke-width="3"/>
        <rect x="86" y="61" width="210" height="8" fill="#2f9e1f"/><text x="250" y="56" text-anchor="middle" fill="#2f9e1f" font-weight="700">Panzer</text>
        <line x1="40" y1="128" x2="46" y2="128" stroke="currentColor"/><text x="43" y="148" text-anchor="middle">m</text>
        <line x1="46" y1="8" x2="150" y2="8" stroke="currentColor"/><line x1="46" y1="4" x2="46" y2="12" stroke="currentColor"/><line x1="150" y1="4" x2="150" y2="12" stroke="currentColor"/><text x="98" y="6" text-anchor="middle">b = ${nf(b, 1)}</text>
        <text x="54" y="104" text-anchor="middle" font-size="9">w</text><text x="68" y="84" text-anchor="middle" font-size="9" fill="#e03131">k</text>
        <line x1="74" y1="78" x2="86" y2="78" stroke="#2f9e1f"/><text x="80" y="90" text-anchor="middle" font-size="9" fill="#2f9e1f">s</text>
        <line x1="86" y1="122" x2="150" y2="122" stroke="#2f9e1f"/><text x="118" y="136" text-anchor="middle" fill="#2f9e1f">Einstand ${nf(nutz - s, 1)}</text>
        <text x="235" y="100" text-anchor="middle">Panzer gesamt ${nf(panzer)}</text><text x="235" y="114" text-anchor="middle">Schienen innen ${nf(innen)}</text></svg>`;
      return {big: 'Panzer ' + len(panzer), svg, rows, note: 'Panzerbreite immer mit der Herstellerangabe zum Einstand vergleichen (meist 10–15 mm je Seite). Vorbau-Schienen auf dem Rahmen rechnen anders: sag Bescheid, dann kommt die Variante dazu.'};
    }});
  def('ang', {g: 'Werkstatt', icon: 'i-doc', t: 'Angebot', d: 'Material + Lohn + MwSt',
    f: [{k: 'm', l: 'Material netto (€)', v: '', ph: 'z. B. 450'}, {k: 'z', l: 'Material-Zuschlag (%)', v: 15},
      {k: 'h', l: 'Stunden', v: '', ph: 'z. B. 12'}, {k: 's', l: 'Stundensatz (€)', v: 58},
      {k: 'x', l: 'Sonstiges netto (€)', v: '', ph: 'Anfahrt …'}, {k: 't', l: 'MwSt (%)', v: 19}],
    calc(g) {
      const mat = g('m', 0) * (1 + g('z', 0) / 100), lohn = g('h', 0) * g('s', 0), so = g('x', 0), net = mat + lohn + so, mw = net * g('t', 0) / 100;
      return {big: eur(net + mw) + ' brutto', rows: [['Material inkl. Zuschlag', eur(mat)], ['Lohn', eur(lohn)], ...(so ? [['Sonstiges', eur(so)]] : []),
        ['Netto', eur(net)], ['MwSt ' + nf(g('t', 0), 1) + ' %', eur(mw)], ['Brutto', eur(net + mw)]]};
    }});

  // ---- Dreieck lösen ----
  function solveTri(s, w) {
    const ns = s.filter(isFinite).length, nw = w.filter(isFinite).length;
    if (s.some(x => isFinite(x) && x <= 0) || w.some(x => isFinite(x) && (x <= 0 || x >= 180))) return {err: 'Seiten müssen größer als 0 sein, Winkel zwischen 0 und 180°.'};
    if (ns + nw < 3) return {err: 'Bitte noch ' + (3 - ns - nw) + ' Wert' + (3 - ns - nw > 1 ? 'e' : '') + ' eingeben.'};
    if (ns + nw > 3) return {err: 'Bitte genau 3 Werte eingeben (zu viele Felder ausgefüllt).'};
    if (ns === 0) return {err: 'Mindestens eine Seite wird gebraucht.'};
    const ok = t => t.s.every(x => x > 0 && isFinite(x)) && t.w.every(x => x > 1e-9 && x < 180);
    const sss = S3 => { const [a, b, c] = S3; if (a + b <= c || a + c <= b || b + c <= a) return null;
      const A = Math.acos((b * b + c * c - a * a) / (2 * b * c)) / DEG, B = Math.acos((a * a + c * c - b * b) / (2 * a * c)) / DEG; return {s: S3, w: [A, B, 180 - A - B]}; };
    if (ns === 3) { const t = sss(s); return t ? [t] : {err: 'Mit diesen Seiten gibt es kein Dreieck (zwei Seiten zusammen müssen länger sein als die dritte).'}; }
    if (nw === 2) {
      const W = w.slice(); const mi = W.findIndex(x => !isFinite(x)); W[mi] = 180 - W.reduce((a, x) => a + (isFinite(x) ? x : 0), 0);
      if (W[mi] <= 0) return {err: 'Die Winkel ergeben zusammen schon 180° oder mehr.'};
      const si = s.findIndex(isFinite), k = s[si] / Math.sin(W[si] * DEG);
      return [{s: W.map(x => k * Math.sin(x * DEG)), w: W}];
    }
    // 2 Seiten + 1 Winkel
    const wi = w.findIndex(isFinite), miss = s.findIndex(x => !isFinite(x));
    if (wi === miss) { // eingeschlossener Winkel (SWS)
      const [i, j] = [0, 1, 2].filter(x => x !== miss), S3 = s.slice();
      S3[miss] = Math.sqrt(s[i] ** 2 + s[j] ** 2 - 2 * s[i] * s[j] * Math.cos(w[wi] * DEG));
      const t = sss(S3); return t ? [t] : {err: 'Keine Lösung.'};
    }
    // SSW: Winkel liegt einer bekannten Seite gegenüber
    const j = [0, 1, 2].find(x => x !== wi && x !== miss);
    const sinj = s[j] * Math.sin(w[wi] * DEG) / s[wi];
    if (sinj > 1 + 1e-12) return {err: 'Mit diesen Werten gibt es kein Dreieck (die Seite ist zu kurz).'};
    const wj1 = Math.asin(Math.min(1, sinj)) / DEG, out = [];
    for (const wj of (Math.abs(wj1 - 90) < 1e-9 ? [wj1] : [wj1, 180 - wj1])) {
      const W = [0, 0, 0]; W[wi] = w[wi]; W[j] = wj; W[miss] = 180 - w[wi] - wj;
      if (W[miss] <= 1e-9) continue;
      const S3 = s.slice(); S3[miss] = s[wi] * Math.sin(W[miss] * DEG) / Math.sin(w[wi] * DEG);
      const t = {s: S3, w: W}; if (ok(t)) out.push(t);
    }
    return out.length ? out : {err: 'Mit diesen Werten gibt es kein Dreieck.'};
  }
  // Skizze: A links unten, B rechts unten, C oben; Seite c unten
  function triSvg(s3, w3, names, right) {
    const [a, b, c] = s3, A = w3[0] * DEG;
    let P;
    if (right) P = [[0, 0], [b, 0], [b, a]]; // Neigung: waagerecht b, Höhe a
    else P = [[0, 0], [c, 0], [b * Math.cos(A), b * Math.sin(A)]];
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const W = 320, H = 190, pad = 30, minx = Math.min(...xs), maxx = Math.max(...xs), maxy = Math.max(...ys);
    const sc = Math.min((W - 2 * pad) / (maxx - minx || 1), (H - 2 * pad) / (maxy || 1));
    const ox = (W - (maxx - minx) * sc) / 2 - minx * sc, oy = H - pad;
    const Q = P.map(([x, y]) => [ox + x * sc, oy - y * sc]);
    const cx = (Q[0][0] + Q[1][0] + Q[2][0]) / 3, cy = (Q[0][1] + Q[1][1] + Q[2][1]) / 3;
    const away = (x, y, d) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * d, y + dy / l * d]; };
    const lab = (x, y, t, cls) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${cls}" text-anchor="middle" dominant-baseline="middle">${t}</text>`;
    let out = `<svg viewBox="0 0 ${W} ${H}" class="sk"><polygon points="${Q.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" class="tri"/>`;
    if (right) {
      out += lab(...away((Q[0][0] + Q[1][0]) / 2, Q[0][1], 14), 'Länge', 'sl') + lab(...away(Q[1][0], (Q[1][1] + Q[2][1]) / 2, 22), 'Höhe', 'sl') + lab(...away(Q[0][0], Q[0][1], 16), nf(w3[0], 1) + '°', 'vl');
    } else {
      const vn = ['A', 'B', 'C'], gn = ['α', 'β', 'γ'], sn = ['a', 'b', 'c'];
      Q.forEach((q, i) => { out += lab(...away(q[0], q[1], 16), vn[i], 'vl'); });
      // Seiten: a = BC, b = AC, c = AB
      const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      [[1, 2], [0, 2], [0, 1]].forEach(([p, q], i) => { const m = mid(Q[p], Q[q]); out += lab(...away(m[0], m[1], 13), sn[i], 'sl'); });
      Q.forEach((q, i) => { const [x, y] = [q[0] + (cx - q[0]) * .28, q[1] + (cy - q[1]) * .28]; out += lab(x, y, gn[i], 'al'); });
    }
    return out + '</svg>';
  }

  // ---- Skizzen oben im Rechner ----
  const W0 = 320, H0 = 190;
  const T = (x, y, t, cls = 'dl', anc = 'middle', rot = 0) => `<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" class="${cls}" text-anchor="${anc}" dominant-baseline="middle"${rot ? ` transform="rotate(${rot.toFixed(1)} ${(+x).toFixed(1)} ${(+y).toFixed(1)})"` : ''}>${esc(t)}</text>`;
  const svgW = (inner, h = H0) => `<svg viewBox="0 0 ${W0} ${h}" class="sk fig">${inner}</svg>`;
  // Maßlinie mit Endstrichen und Beschriftung
  function dim(x1, y1, x2, y2, label, off = 14, cls = 'dl') {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L * off, ny = dx / L * off;
    const a = [x1 + nx, y1 + ny], b = [x2 + nx, y2 + ny], tx = -dy / L * 5, ty = dx / L * 5;
    let ang = Math.atan2(dy, dx) / DEG; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    const mx = (a[0] + b[0]) / 2 + nx / off * 10, my = (a[1] + b[1]) / 2 + ny / off * 10;
    return `<line x1="${x1}" y1="${y1}" x2="${a[0]}" y2="${a[1]}" class="ext"/><line x1="${x2}" y1="${y2}" x2="${b[0]}" y2="${b[1]}" class="ext"/>` +
      `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="dim"/>` +
      `<line x1="${a[0] - tx}" y1="${a[1] - ty}" x2="${a[0] + tx}" y2="${a[1] + ty}" class="dim"/><line x1="${b[0] - tx}" y1="${b[1] - ty}" x2="${b[0] + tx}" y2="${b[1] + ty}" class="dim"/>` +
      T(mx, my, label, cls, 'middle', ang);
  }
  const lenOr = (x, name) => isFinite(x) && x > 0 ? len(x) : name;
  // Dreieck mit Beschriftung (bekannte Werte in Gold, unbekannte nur als Buchstabe)
  function triFig(s3, w3, kS, kW) {
    const [a, b, c] = s3, A = w3[0] * DEG;
    const P = [[0, 0], [c, 0], [b * Math.cos(A), b * Math.sin(A)]];
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), pad = 34;
    const minx = Math.min(...xs), maxx = Math.max(...xs), maxy = Math.max(...ys);
    const sc = Math.min((W0 - 2 * pad - 20) / (maxx - minx || 1), (H0 - 2 * pad) / (maxy || 1));
    const ox = (W0 - (maxx - minx) * sc) / 2 - minx * sc, oy = H0 - pad + 4;
    const Q = P.map(([x, y]) => [ox + x * sc, oy - y * sc]);
    const cx = (Q[0][0] + Q[1][0] + Q[2][0]) / 3, cy = (Q[0][1] + Q[1][1] + Q[2][1]) / 3;
    const away = (x, y, d) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * d, y + dy / l * d]; };
    let o = `<polygon points="${Q.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" class="tri"/>`;
    ['A', 'B', 'C'].forEach((n, i) => { o += T(...away(Q[i][0], Q[i][1], 15), n, 'vl'); });
    const sn = ['a', 'b', 'c'], gn = ['α', 'β', 'γ'];
    [[1, 2], [0, 2], [0, 1]].forEach(([p, q], i) => {
      const m = [(Q[p][0] + Q[q][0]) / 2, (Q[p][1] + Q[q][1]) / 2];
      o += T(...away(m[0], m[1], kS[i] ? 22 : 13), kS[i] ? sn[i] + ' = ' + len(s3[i]) : sn[i], kS[i] ? 'dl' : 'ul');
    });
    Q.forEach((q, i) => {
      const f = kW[i] ? .34 : .26, x = q[0] + (cx - q[0]) * f, y = q[1] + (cy - q[1]) * f;
      o += T(x, y, kW[i] ? gn[i] + ' ' + nf(w3[i], 1) + '°' : gn[i], kW[i] ? 'al k' : 'al');
    });
    return svgW(o);
  }
  function brd(x, y, w, h, cls = 'pl') { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${cls}"/>`; }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const FIG = {
    vol(g) { // Brett isometrisch
      const L = g('l', 2000), B = g('b', 200), D = g('d', 27), n = g('n', 1) || 1;
      const sc = 200 / Math.max(L, 1), w = 200, d = clamp(D * sc, 8, 36), bb = clamp(B * sc, 18, 60), ox = 40, oy = 104;
      const dx = bb * .87, dy = bb * .5;
      let o = `<polygon points="${ox},${oy} ${ox + w},${oy} ${ox + w + dx},${oy - dy} ${ox + dx},${oy - dy}" class="pt"/>` +
        `<polygon points="${ox},${oy} ${ox + w},${oy} ${ox + w},${oy + d} ${ox},${oy + d}" class="pl"/>` +
        `<polygon points="${ox + w},${oy} ${ox + w + dx},${oy - dy} ${ox + w + dx},${oy - dy + d} ${ox + w},${oy + d}" class="pl dk"/>`;
      for (let i = 1; i < 5; i++) o += `<path d="M${ox + 10 + i * 40} ${oy - 2}q${dx * .3} ${-dy * .4} ${dx * .7} ${-dy * .9}" class="grain"/>`;
      o += dim(ox, oy + d, ox + w, oy + d, 'Länge ' + len(L), 16);
      o += T(ox + w / 2 + dx / 2, oy - dy - 12, 'Breite ' + len(B), 'dl');
      o += T(ox + w / 2, oy + d + 46, 'Stärke ' + len(D), 'dl');
      if (n > 1) o += T(ox, 26, '× ' + nf(n, 0) + ' Stück', 'ul', 'start');
      return svgW(o);
    },
    fla(g) {
      const L = g('l', 2440), B = g('b', 1220), n = g('n', 1) || 1, sc = Math.min(230 / L, 120 / B), w = L * sc, h = B * sc, ox = (W0 - w) / 2 - 10, oy = 26;
      let o = (n > 1 ? brd(ox + 6, oy - 6, w, h, 'pl') : '') + brd(ox, oy, w, h, 'pt');
      o += dim(ox, oy + h, ox + w, oy + h, 'Länge ' + len(L), 16) + dim(ox + w, oy + h, ox + w, oy, 'Breite ' + len(B), 16);
      if (n > 1) o += T(ox + w / 2, oy + h / 2, '× ' + nf(n, 0), 'vl');
      return svgW(o);
    },
    lfm(g) {
      const L = g('l', 2400), n = g('n', 1) || 1, s = g('s', 0);
      let o = '';
      if (s > 0 && L > 0 && L <= s) {
        const per = Math.floor(s / L), sc = 280 / s, oy = 60;
        o += brd(20, oy, s * sc, 22, 'pl');
        for (let i = 0; i < per; i++) o += brd(20 + i * L * sc, oy, L * sc - 1.5, 22, 'pt');
        o += dim(20, oy, 20 + s * sc, oy, 'Stange ' + len(s), -14) + dim(20, oy + 22, 20 + L * sc, oy + 22, 'Stück ' + len(L), 16);
        o += T(20, 150, per + ' Stück je Stange · Rest ' + len(s - per * L), 'ul', 'start');
      } else {
        const rowsN = Math.min(n, 6);
        for (let i = 0; i < rowsN; i++) o += brd(30, 30 + i * 14, 260, 9, 'pt');
        o += dim(30, 30 + (rowsN - 1) * 14 + 9, 290, 30 + (rowsN - 1) * 14 + 9, 'Länge ' + len(L), 18);
        o += T(30, 18, '× ' + nf(n, 0) + ' Stück', 'ul', 'start');
      }
      return svgW(o);
    },
    pla(g, r) { return r.svg || ''; },
    zar(g, r) { return r.svg || ''; },
    apl(g, r) { return r.svg || ''; },
    rol(g, r) { return r.svg || ''; },
    dre(g, r) {
      const s = ['a', 'b', 'c'].map(k => g(k, NaN)), w = ['A', 'B', 'C'].map(k => g(k, NaN));
      const kS = s.map(x => isFinite(x) && x > 0), kW = w.map(x => isFinite(x) && x > 0);
      if (r && r.sol) return triFig(r.sol.s, r.sol.w, kS, kW);
      return triFig([6, 5, 7], [Math.acos((25 + 49 - 36) / 70) / DEG, Math.acos((36 + 49 - 25) / 84) / DEG, 0], [false, false, false], [false, false, false]).replace(/class="tri"/, 'class="tri sch"')
        .replace('<svg ', '<svg data-sch="1" ');
    },
    win(g, r) {
      let h = g('h', NaN), l = g('l', NaN), wv = g('w', NaN);
      const ok = r && !r.err && r.h > 0; if (ok) { h = r.h; l = r.l; wv = r.w; }
      const H = ok ? h : 1, Lx = ok ? l : 3, sc = Math.min(230 / Lx, 120 / H), w = Lx * sc, hh = H * sc, ox = 40, oy = 150;
      let o = `<polygon points="${ox},${oy} ${ox + w},${oy} ${ox + w},${oy - hh}" class="tri"/>` + `<path d="M${ox + w - 10} ${oy}v-10h10" class="dim"/>`;
      o += dim(ox, oy, ox + w, oy, 'Länge ' + lenOr(ok ? l : NaN, ''), 16) + dim(ox + w, oy, ox + w, oy - hh, 'Höhe ' + lenOr(ok ? h : NaN, ''), 16);
      o += T(ox + 34, oy - 9, ok ? nf(wv, 1) + '°' : 'Winkel', ok ? 'al k' : 'al', 'start');
      if (ok) o += T(ox + w / 2 - 10, oy - hh / 2 - 12, 'Schräge ' + len(Math.hypot(h, l)), 'ul', 'middle', -Math.atan2(hh, w) / DEG);
      return svgW(o);
    },
    geh(g) {
      const nIn = Math.round(g('n', 4)), eIn = g('e', NaN);
      const n = isFinite(eIn) ? 4 : clamp(nIn || 4, 3, 12), eck = isFinite(eIn) ? eIn : 180 * (n - 2) / n;
      let o = '';
      if (isFinite(eIn)) { // zwei Teile, die im Eckwinkel zusammenstoßen
        const cx = 160, cy = 140, a = eIn * DEG, L = 120, wid = 22;
        const p1 = [cx - L, cy], q1 = [cx - L, cy - wid];
        const dir2 = [Math.cos(Math.PI - a), -Math.sin(Math.PI - a)];
        const p2 = [cx + dir2[0] * -L, cy + dir2[1] * -L];
        const half = (Math.PI - a) / 2, mx = cx + Math.sin(half) * 0, inner = [cx - wid / Math.tan((a) / 2) , cy - wid];
        o += `<path d="M${p1} L${cx},${cy} L${p2}" class="frame"/>` + `<line x1="${cx}" y1="${cy}" x2="${inner[0]}" y2="${inner[1]}" class="miter"/>`;
        o += T(cx, cy + 22, 'Eckwinkel ' + nf(eck, 1) + '°', 'dl') + T(cx, 22, 'Säge ' + nf(Math.abs(90 - eck / 2), 2) + '°', 'al k');
        return svgW(o);
      }
      const cx = 160, cy = 98, R = 78, rr = 52, pts = k => Array.from({length: n}, (_, i) => { const t = -Math.PI / 2 + Math.PI / n + i * 2 * Math.PI / n; return [cx + k * Math.cos(t), cy + k * Math.sin(t)]; });
      const out = pts(R), inn = pts(rr);
      o += `<path d="M${out.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L')} Z M${inn.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L')} Z" class="frame" fill-rule="evenodd"/>`;
      out.forEach((p, i) => { o += `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${inn[i][0].toFixed(1)}" y2="${inn[i][1].toFixed(1)}" class="miter"/>`; });
      o += T(cx, cy, n + ' Ecken', 'vl') + T(cx, cy + 16, 'Säge ' + nf(Math.abs(90 - eck / 2), 2) + '°', 'al k');
      return svgW(o);
    },
    ver(g, r) {
      if (r && r.svg) return r.svg;
      return svgW(brd(10, 80, 300, 12, 'pl') + T(160, 120, 'Anzahl oder max. Abstand eingeben', 'ul'));
    },
    tre(g, r) {
      const H = g('H', 2750), s0 = g('s', 180) || 180, M = g('m', 630) || 630;
      if (!(H > 0)) return '';
      const n = Math.max(2, Math.round(H / s0)), h = H / n, a = M - 2 * h, run = (n - 1) * a, sc = Math.min(250 / Math.max(run, 1), 135 / H), ox = 24, oy = 172;
      let d = `M${ox} ${oy}`, x = ox, y = oy;
      for (let i = 0; i < n; i++) { y -= h * sc; d += ` V${y.toFixed(1)}`; if (i < n - 1) { x += a * sc; d += ` H${x.toFixed(1)}`; } }
      let o = `<path d="${d} H${(x + 18).toFixed(1)}" class="stair"/><path d="M${ox} ${oy}H${x + 18}" class="ext"/>`;
      o += dim(x + 18, oy, x + 18, oy - H * sc, 'H ' + len(H), 16);
      o += T(ox, 16, 'Steigung h ' + len(h) + ' · Auftritt a ' + len(a), 'al k', 'start');
      o += dim(ox, oy, x, oy, 'Lauflänge ' + len(run), -0.001 + 14);
      return svgW(o, 205);
    },
    obf(g) {
      const x = clamp(Math.round(g('x', 2)), 1, 6), both = g.raw('z') === 'beidseitig', oy = 90;
      let o = brd(40, oy, 240, 26, 'pl dk');
      for (let i = 0; i < x; i++) { o += brd(40, oy - 5 * (i + 1), 240, 4, 'coat'); if (both) o += brd(40, oy + 26 + 1 + 5 * i, 240, 4, 'coat'); }
      o += T(160, 30, x + ' Anstrich' + (x > 1 ? 'e' : '') + (both ? ', beidseitig' : ''), 'dl') + T(160, 160, nf(g('c', 0), 0) + ' ml je m² und Anstrich', 'ul');
      return svgW(o);
    },
    fug(g) {
      const b = g('b', 8), t = g('t', 5), sc = Math.min(120 / Math.max(b, 1), 70 / Math.max(t, 1), 9), w = b * sc, d = t * sc, ox = 160 - w / 2, oy = 60;
      let o = `<path d="M40 ${oy}H${ox}V${oy + d + 30}H40Z" class="pl dk"/><path d="M${ox + w} ${oy}H280V${oy + d + 30}H${ox + w}Z" class="pl dk"/>`;
      o += `<path d="M${ox} ${oy}H${ox + w}V${oy + d}H${ox}Z" class="coat" style="opacity:.75"/><circle cx="${ox + w / 2}" cy="${oy + d + 6}" r="${Math.min(w / 2, 6)}" class="pl"/>`;
      o += dim(ox, oy, ox + w, oy, 'Breite ' + len(b), -14) + dim(ox + w, oy, ox + w, oy + d, 'Tiefe ' + len(t), 16);
      o += T(160, 150, 'Hinterfüllprofil unter der Fuge', 'ul');
      return svgW(o, 170);
    },
    ang(g) {
      const mat = g('m', 0) * (1 + g('z', 0) / 100), lohn = g('h', 0) * g('s', 0), so = g('x', 0), mw = (mat + lohn + so) * g('t', 0) / 100, tot = mat + lohn + so + mw;
      if (!(tot > 0)) return svgW(brd(20, 70, 280, 22, 'pl') + T(160, 120, 'Material und Stunden eingeben', 'ul'));
      const parts = [['Material', mat, 'p1'], ['Lohn', lohn, 'p2'], ['Sonstiges', so, 'p3'], ['MwSt', mw, 'p4']].filter(p => p[1] > 0);
      let x = 20, o = '';
      parts.forEach(([n, v, c], i) => { const w = v / tot * 280; o += `<rect x="${x}" y="56" width="${Math.max(w - 2, 1)}" height="26" class="${c}"/>`; o += T(x + w / 2, 100 + (i % 2) * 18, w > 24 || true ? n : '', 'ul'); x += w; });
      o += T(20, 34, 'Brutto ' + eur(tot), 'dl', 'start');
      return svgW(o);
    },
  };

  // ---- Werte ----
  const vals = id => (S.v[id] ||= {});
  function initVals(id) {
    const v = vals(id);
    C[id].f.forEach(fd => { if (v[fd.k] === undefined) v[fd.k] = fd.u === 'len' && fd.v !== '' ? nf(fd.v / UNITS[S.unit], 4).replace(/\./g, '') : String(fd.v ?? ''); });
  }
  function getter(id) {
    const v = vals(id);
    const g = (k, d = 0) => { const fd = C[id].f.find(x => x.k === k); let x = parse(v[k]); if (!isFinite(x)) return d; if (fd && fd.u === 'len') x *= UNITS[S.unit]; return x; };
    g.raw = k => v[k] ?? '';
    return g;
  }
  function setUnit(u) {
    if (!UNITS[u] || u === S.unit) return;
    for (const id in C) {
      const v = vals(id);
      C[id].f.forEach(fd => { if (fd.u !== 'len' || v[fd.k] === undefined) return; const x = parse(v[fd.k]); if (isFinite(x)) v[fd.k] = nf(x * UNITS[S.unit] / UNITS[u], 4).replace(/\./g, ''); });
    }
    S.unit = u; save(); render();
  }

  // ---- Anzeige ----
  // Farben der Icon-Kacheln (iOS-Systemfarben)
  const COL = {fug: '#5ac8fa', vol: '#a2845e', fla: '#ff9500', lfm: '#ffcc00', pla: '#34c759', dre: '#007aff', win: '#5856d6', geh: '#af52de', ver: '#30b0c7', tre: '#9c1006', obf: '#ff2d55', ang: '#8e8e93', zar: '#a2845e', apl: '#ff9500', soc: '#5856d6', rol: '#30b0c7'};
  const root = () => document.getElementById('rech');
  const unitSeg = () => `<div class="seg" role="group" aria-label="Einheit">${Object.keys(UNITS).map(u => `<button data-unit="${u}" class="${u === S.unit ? 'on' : ''}">${u}</button>`).join('')}</div>`;
  function render() {
    const el = root(); if (!el) return;
    if (!S.open || !C[S.open]) {
      const groups = {};
      const rec = (S.recent || []).filter(id => C[id]).slice(0, 3);
      if (rec.length) groups['Zuletzt benutzt'] = rec.map(id => C[id]);
      Object.values(C).forEach(c => (groups[c.g] ||= []).push(c));
      el.innerHTML = `<div class="r-top"><span class="r-h">Einheit</span>${unitSeg()}</div>` +
        Object.entries(groups).map(([gname, cs]) => `<h3 class="r-g">${esc(gname)}</h3><div class="rows">${cs.map(c =>
          `<button class="rw" data-open="${c.id}"><span class="tl" style="background:${COL[c.id] || '#8e8e93'}"><svg class="ic"><use href="#${c.icon}"/></svg></span>` +
          `<span class="bd"><span class="tx"><b>${esc(c.t)}</b><small>${esc(c.d)}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></button>`).join('')}</div>`).join('') +
        `<p class="hint" style="margin:-8px 16px 0">In jedes Zahlenfeld kannst du rechnen, z. B. <b>2440-2×10</b> oder <b>3×600+20</b>.</p>`;
      return;
    }
    const c = C[S.open]; initVals(c.id); const v = vals(c.id);
    el.innerHTML = `<div class="r-top"><button class="back" data-back="1"><svg class="ic"><use href="#i-back"/></svg>Rechner</button>${unitSeg()}</div>
      <div class="card"><h2><svg class="ic"><use href="#${c.icon}"/></svg>${esc(c.t)}</h2>
      <div class="fig-box"><div id="r_fig"></div><div class="fig-res" id="r_head"></div></div>
      ${c.intro ? `<p class="hint">${c.intro}</p>` : ''}
      <div class="grid">${c.f.map(fd => {
        const idf = `r_${c.id}_${fd.k}`, lab = esc(fd.l).replace(/([αβγ])|^(Seite )([abc])$/g, (m, g1, p, s) => g1 ? `<span class="gk">${g1}</span>` : `${p}<span class="gk">${s}</span>`) + (fd.u === 'len' ? ` <span class="gk">(${S.unit})</span>` : '');
        if (fd.sel) return `<div class="${fd.full ? 'full' : ''}"><label for="${idf}">${lab}</label><select id="${idf}" data-k="${fd.k}">${fd.sel.map(o => `<option ${o === v[fd.k] ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
        return `<div class="fld ${fd.full ? 'full' : ''}"><label for="${idf}">${lab}</label><input id="${idf}" data-k="${fd.k}" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(v[fd.k])}" placeholder="${esc(fd.ph || '')}"><small class="pv" data-pv="${fd.k}"></small></div>`;
      }).join('')}</div>
      <div id="r_out"></div>
      <div class="r-act"><button class="clear" data-reset="1">Zurücksetzen</button><button class="clear r-share" data-share="1"><svg class="ic"><use href="#i-share"/></svg>Teilen</button></div></div>`;
    update();
  }
  let lastResult = null;
  function update() {
    const c = C[S.open]; if (!c) return; const v = vals(c.id);
    // Vorschau bei Rechenausdrücken
    root().querySelectorAll('[data-pv]').forEach(sm => { const raw = v[sm.dataset.pv]; const x = parse(raw); sm.textContent = isExpr(raw) ? (isFinite(x) ? '= ' + nf(x, 4) : 'Rechnung unvollständig') : ''; });
    let r; try { r = c.calc(getter(c.id)); } catch (e) { r = {err: 'Bitte Eingaben prüfen.'}; }
    lastResult = r;
    const rows = rs => rs.map(([a, b]) => `<div class="row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
    let h;
    if (r.err) h = '';
    else {
      h = r.groups ? `<p class="r-sol">${esc(r.big)}</p>` : `<div class="res">${r.rows ? rows(r.rows) : ''}${(r.list || []).map(([t, x]) => `<div class="r-list"><span>${esc(t)}</span><div>${esc(x)}</div></div>`).join('')}</div>`;
      if (r.groups) h += r.groups.map(gp => `<div class="res"><div class="big">${esc(gp.t)}</div>${gp.svg || ''}${rows(gp.rows)}</div>`).join('');
      if (r.note) h += `<p class="hint">${esc(r.note)}</p>`;
    }
    document.getElementById('r_out').innerHTML = h;
    let fig = ''; try { fig = FIG[c.id] ? FIG[c.id](getter(c.id), r) : ''; } catch (e) { fig = ''; }
    document.getElementById('r_fig').innerHTML = fig;
    const hd = document.getElementById('r_head');
    hd.className = 'fig-res' + (r.err ? ' wait' : '');
    hd.textContent = r.err ? r.err : r.big;
  }
  function shareText() {
    const c = C[S.open], v = vals(c.id), r = lastResult || {};
    const ins = c.f.filter(fd => String(v[fd.k] ?? '').trim() !== '').map(fd => `${fd.l}${fd.u === 'len' ? ' (' + S.unit + ')' : ''}: ${v[fd.k]}`);
    const lines = [c.t, ...ins, '—'];
    if (r.err) lines.push(r.err);
    else { lines.push(r.big); (r.rows || []).forEach(([a, b]) => lines.push(`${a}: ${b}`)); (r.groups || []).forEach(gp => { lines.push('', gp.t); gp.rows.forEach(([a, b]) => lines.push(`${a}: ${b}`)); }); (r.list || []).forEach(([a, b]) => lines.push(`${a}: ${b}`)); }
    return lines.join('\n');
  }
  function toast(t) { const el = document.getElementById('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

  // ---- Rechenzeichen-Leiste über dem aktiven Feld ----
  let bar = null;
  function showBar(inp) {
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'opbar';
      bar.innerHTML = ['+', '−', '×', '÷', '(', ')'].map(o => `<button type="button" data-op="${o}">${o}</button>`).join('');
      bar.addEventListener('pointerdown', e => e.preventDefault());
      bar.addEventListener('mousedown', e => e.preventDefault());
      bar.addEventListener('click', e => {
        const b = e.target.closest('[data-op]'); const inp2 = bar.previousElementSibling; if (!b || !inp2) return;
        const op = {'−': '-', '×': '×', '÷': '÷'}[b.dataset.op] || b.dataset.op;
        let st = inp2.selectionStart ?? inp2.value.length, en = inp2.selectionEnd ?? st; if (st === 0 && en === 0 && inp2.value) st = en = inp2.value.length;
        inp2.setRangeText(op, st, en, 'end'); inp2.focus(); inp2.dispatchEvent(new Event('input', {bubbles: true}));
      });
    }
    inp.after(bar);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = root(); if (!el) return;
    render();
    el.addEventListener('click', e => {
      const t = e.target.closest('[data-open],[data-back],[data-unit],[data-reset],[data-share]'); if (!t) return;
      if (t.dataset.open) { S.open = t.dataset.open; S.recent = [S.open, ...(S.recent || []).filter(x => x !== S.open)].slice(0, 3); save(); render(); scrollTo(0, 0); }
      else if (t.dataset.back) { S.open = ''; save(); render(); scrollTo(0, 0); }
      else if (t.dataset.unit) setUnit(t.dataset.unit);
      else if (t.dataset.reset) { S.v[S.open] = {}; save(); render(); }
      else if (t.dataset.share) {
        const txt = shareText();
        if (navigator.share) navigator.share({text: txt}).catch(() => {});
        else navigator.clipboard?.writeText(txt).then(() => toast('Ergebnis kopiert'), () => toast('Kopieren nicht möglich'));
      }
    });
    el.addEventListener('input', e => {
      const k = e.target.dataset.k; if (!k || !C[S.open]) return;
      vals(S.open)[k] = e.target.value;
      // Holzpreis je Holzart merken
      if (S.open === 'vol' && k === 'p') S.prices[vals('vol').h] = e.target.value;
      save(); update();
    });
    el.addEventListener('change', e => {
      const k = e.target.dataset.k; if (!k || e.target.tagName !== 'SELECT') return;
      vals(S.open)[k] = e.target.value;
      if (S.open === 'vol' && k === 'h') { const p = S.prices[e.target.value] ?? ''; vals('vol').p = p; const pi = document.getElementById('r_vol_p'); if (pi) pi.value = p; }
      save(); update();
    });
    el.addEventListener('focusin', e => { if (e.target.matches('input[data-k]')) showBar(e.target); });
    el.addEventListener('focusout', e => { setTimeout(() => { if (bar && !el.contains(document.activeElement)) bar.remove(); else if (bar && document.activeElement && !document.activeElement.matches('input[data-k]')) bar.remove(); }, 150); });
  });
  window.Rechner = {parse, solveTri, render};
})();
