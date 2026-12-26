// Liest die drei Radar-Seiten (HTML) und schreibt schlanke Klartext-Daten in einen PRIVATEN Ordner.
// Aufruf: node scripts/radar-extract.js <zvg.html> <aus.html> <lea.html> <ausgabe-ordner>
// Der Ausgabe-Ordner darf NICHT im Repo liegen.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const [zf, af, lf, out] = process.argv.slice(2);
if (!out || path.resolve(out).startsWith(path.resolve(__dirname, '..'))) { console.error('Ausgabe-Ordner fehlt oder liegt im Repo'); process.exit(1); }
fs.mkdirSync(out, {recursive: true});
const today = new Date().toISOString().slice(0, 10);
const cut = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
const json = (html, id) => { const m = html.match(new RegExp('<script type="application/json" id="' + id + '">([\\s\\S]*?)</script>')); if (!m) throw new Error(id + ' nicht gefunden'); return JSON.parse(m[1]); };
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined && o[k] !== null && o[k] !== '').map(k => [k, o[k]]));
const res = {};

if (zf) { const d = json(fs.readFileSync(zf, 'utf8'), 'zvg-data'), last = d.log && d.log[0] ? d.log[0][0] : '';
  const items = d.items.filter(i => i.d && i.d >= cut).map(i => Object.assign(pick(i, ['id', 'obj', 'adr', 'art', 'vw', 'd', 't', 'ag', 'az', 'km', 'lat', 'lon', 'land', 'wfl', 'flaeche', 'halle', 'aufgehoben', 'bj']), {chg: (i.chg || []).slice(-3), neu: !!last && (i.seen === last || (i.chg || []).some(c => c[0] === last))}));
  res.zvg = {stand: d.stand, items}; }

if (af) { const d = json(fs.readFileSync(af, 'utf8'), 'aus-data'), last = d.log && d.log[0] ? d.log[0][0] : '';
  const items = d.items.map(i => Object.assign(pick(i, ['id', 'titel', 'ag', 'ort', 'km', 'lat', 'lon', 'verfahren', 'frist', 'wert', 'link', 'portal', 'passung', 'grund', 'weg']), {neu: !!last && i.seen === last}));
  res.aus = {stand: d.stand || '', items}; }

if (lf) { const h = fs.readFileSync(lf, 'utf8');
  const grab = (name, open, close) => { const i = h.indexOf(name + '=' + open); if (i < 0) throw new Error(name + ' fehlt'); let dep = 0, j = i + name.length + 1, q = null;
    for (; j < h.length; j++) { const c = h[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '"' || c === '`') q = c; else if (c === open) dep++; else if (c === close && --dep === 0) break; }
    return h.slice(i + name.length + 1, j + 1); };
  const ctx = vm.createContext(Object.create(null));
  const OFFERS = vm.runInContext('(' + grab('OFFERS', '[', ']') + ')', ctx, {timeout: 2000});
  const MK = vm.runInContext('(' + grab('MK', '[', ']') + ')', ctx, {timeout: 2000});
  const BG = {'Pick-up': 500, 'Hochdachkombi': 250, 'Transporter': 400, 'Großer Transporter mit Aufbau': 500, 'Pkw': 300};
  const mk = o => MK.find(x => x.re.test(o.name)) || {k: '', g: '', t: ''};
  const lfak = o => o.rate != null && o.blp ? Math.round(o.rate / o.blp * 1e5) / 1e3 : null;
  const gueltig = o => !['nv', 'abgelaufen', 'info'].includes(o.status) && o.rate != null;
  const schnap = o => { if (!gueltig(o) || o.term !== 36) return false; if (o.deal) return true; const f = lfak(o); if (f != null && f <= (o.priv ? .6 : .55)) return true;
    const k = mk(o).k, p = OFFERS.filter(x => mk(x).k === k && gueltig(x)).map(x => x.rate).sort((a, b) => a - b); return p.length >= 3 && o.rate <= p[Math.floor(p.length / 2)] * .8; };
  const items = OFFERS.map(o => { const m = mk(o), bud = m.k === 'bmw' || o.m === 'bmw' ? 300 : (BG[m.g] ?? 500);
    return Object.assign(pick(o, ['id', 'm', 'name', 'rate', 'priv', 'sz', 'term', 'km', 'ueb', 'zul', 'blp', 'fuel', 'dist', 'link', 'stand', 'status', 'deadline']),
      {modell: m.t, gruppe: m.g, anbieter: String(o.provider || '').split(' via ')[0], lf: lfak(o), schnap: schnap(o), unterBudget: gueltig(o) && o.rate <= bud && (o.sz || 0) <= 2000, note: o.note ? String(o.note).slice(0, 300) : undefined}); });
  const st = (h.match(/Stand (\d\d\.\d\d\.\d{4})/) || [])[1] || today;
  res.lea = {stand: st, items}; }

for (const [k, v] of Object.entries(res)) { fs.writeFileSync(path.join(out, k + '.json'), JSON.stringify(v)); console.log(k, v.stand, v.items.length, 'Einträge'); }
