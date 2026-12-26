// ===== Meine App – Radare: Versteigerung, Vergabe, Leasing =====
// Die Treffer liegen verschlüsselt im Repo (radar/*.json). Nur der private Schlüssel
// auf diesem Gerät kann sie öffnen. Er verlässt das Gerät nie.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const eur = x => typeof x === 'number' && isFinite(x) ? x.toLocaleString('de-DE', {style: 'currency', currency: 'EUR', maximumFractionDigits: x < 1000 ? 2 : 0}) : 'keine Info';
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const days = iso => iso ? Math.round((new Date(iso.slice(0, 10) + 'T00:00') - today()) / 864e5) : null;
  const dt = iso => iso ? new Date(iso.slice(0, 10) + 'T12:00').toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: 'numeric'}) : 'keine Info';
  const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '';
  function toast(t) { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2400); }
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  const SEITE = {zvg: 'https://claude.ai/artifact/XZ3iyut2WyKVyN2sqoEmep', aus: 'https://claude.ai/artifact/8hJhmLifk4vaWQGE7Qi7bb', lea: 'https://claude.ai/artifact/PttD12KDwXR9hSW3z5CJvA'};
  const NAME = {zvg: 'Versteigerungs-Radar', aus: 'Ausschreibungs-Radar', lea: 'Leasing-Radar'};
  const LAUF = {zvg: 'Mo 5:32', aus: 'Mo 6:47', lea: 'Mo 6:23'};
  const IC = {zvg: 'i-gavel', aus: 'i-doc', lea: 'i-car'};
  const FILTER = {zvg: [['alle', 'Alle'], ['neu', 'Neu'], ['gew', 'Gewerbe/Halle'], ['bald', '30 Tage']], aus: [['alle', 'Offen'], ['neu', 'Neu'], ['hoch', 'Hohe Passung'], ['bald', 'Frist 14 T.']], lea: [['alle', 'Gültig'], ['neu', 'Neu'], ['schnap', 'Schnapper'], ['fav', 'Favoriten']]};

  // ---------- Schlüssel (IndexedDB, nicht exportierbar) ----------
  const DB = 'meine-app-radar';
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('k');
      r.onerror = () => rej(r.error);
      r.onsuccess = () => { const tx = r.result.transaction('k', mode); const st = tx.objectStore('k'); const q = fn(st); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); };
    });
  }
  const getKey = () => idb('readonly', s => s.get('key')).catch(() => null);
  async function makeKey() {
    const kp = await crypto.subtle.generateKey({name: 'RSA-OAEP', modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, false, ['decrypt']);
    // öffentlichen Teil trotzdem exportieren: der ist zum Weitergeben gedacht
    const pubKp = kp; const spki = await crypto.subtle.exportKey('spki', pubKp.publicKey);
    const fp = b64(await crypto.subtle.digest('SHA-256', spki)).replace(/[^a-z0-9]/gi, '').slice(0, 10);
    const rec = {priv: kp.privateKey, pub: b64(spki), fp, t: Date.now()};
    await idb('readwrite', s => s.put(rec, 'key'));
    return rec;
  }
  async function decrypt(file, key) {
    const ek = await crypto.subtle.decrypt({name: 'RSA-OAEP'}, key.priv, unb64(file.ek));
    const aes = await crypto.subtle.importKey('raw', ek, {name: 'AES-GCM'}, false, ['decrypt']);
    const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(file.iv)}, aes, unb64(file.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  // ---------- Zustand ----------
  const LKEY = 'meine-app-radar';
  let L = {seen: {zvg: [], aus: [], lea: []}, filter: {zvg: 'alle', aus: 'alle', lea: 'alle'}, last: {}};
  try { const o = JSON.parse(localStorage.getItem(LKEY) || '{}'); if (o && o.seen) for (const k of ['zvg', 'aus', 'lea']) { if (Array.isArray(o.seen[k])) L.seen[k] = o.seen[k].filter(x => typeof x === 'string').slice(0, 3000); if (o.filter && FILTER[k].some(f => f[0] === o.filter[k])) L.filter[k] = o.filter[k]; if (o.last && typeof o.last[k] === 'number') L.last[k] = o.last[k]; } } catch (e) {}
  const saveL = () => { try { localStorage.setItem(LKEY, JSON.stringify(L)); } catch (e) {} };
  const DATA = {}, STATUS = {}, NEU = {zvg: new Set(), aus: new Set(), lea: new Set()};
  let KEY = null;

  async function laden(k, still) {
    STATUS[k] = 'lädt'; render(k);
    try {
      const r = await fetch('radar/' + k + '.json', {cache: 'no-cache'});
      if (r.status === 404) { STATUS[k] = 'leer'; render(k); return; }
      if (!r.ok) throw new Error('http ' + r.status);
      const f = await r.json();
      if (!KEY) { STATUS[k] = 'kein-key'; render(k); return; }
      if (f.fp && f.fp !== KEY.fp) { STATUS[k] = 'falscher-key'; DATA[k] = null; render(k); return; }
      const d = await decrypt(f, KEY);
      const items = Array.isArray(d.items) ? d.items : [];
      // Neu = seit dem letzten Öffnen hier noch nicht gesehen (beim allerersten Laden: was der Radar selbst als neu markiert)
      const known = new Set(L.seen[k]), first = !L.seen[k].length;
      NEU[k] = new Set(items.filter(i => i && typeof i.id === 'string' && (first ? i.neu : !known.has(i.id))).map(i => i.id));
      L.seen[k] = [...new Set([...L.seen[k], ...items.map(i => i.id)])].slice(-3000); L.last[k] = Date.now(); saveL();
      DATA[k] = d; STATUS[k] = 'ok'; render(k); document.dispatchEvent(new Event('radar:update'));
      if (!still && NEU[k].size) toast(NAME[k] + ': ' + NEU[k].size + ' neu');
    } catch (e) { STATUS[k] = navigator.onLine === false ? 'offline' : 'fehler'; render(k); }
  }

  // ---------- Ansicht ----------
  const ZART = {G: ['Gewerbe/Halle', '#e8590c'], W: ['Wohnen', '#1c7ed6'], L: ['Grundstück', '#2f9e1f'], U: ['unbekannt', '#868e96']};
  function filterItems(k, d) {
    const f = L.filter[k], it = (d.items || []).filter(Boolean);
    if (k === 'zvg') { const off = it.filter(i => !i.aufgehoben && days(i.d) !== null && days(i.d) >= 0).sort((a, b) => (a.d || '').localeCompare(b.d || ''));
      return f === 'neu' ? off.filter(i => NEU.zvg.has(i.id)) : f === 'gew' ? off.filter(i => i.art === 'G' || i.halle) : f === 'bald' ? off.filter(i => days(i.d) <= 30) : off; }
    if (k === 'aus') { const off = it.filter(i => !i.weg && (days(i.frist) === null || days(i.frist) >= 0)).sort((a, b) => (a.passung === 'hoch' ? 0 : 1) - (b.passung === 'hoch' ? 0 : 1) || (a.frist || '9').localeCompare(b.frist || '9'));
      return f === 'neu' ? off.filter(i => NEU.aus.has(i.id)) : f === 'hoch' ? off.filter(i => i.passung === 'hoch') : f === 'bald' ? off.filter(i => { const x = days(i.frist); return x !== null && x <= 14; }) : off; }
    const ok = it.filter(i => !['nv', 'abgelaufen'].includes(i.status)).sort((a, b) => (b.schnap - a.schnap) || ((a.rate ?? 1e9) - (b.rate ?? 1e9)));
    return f === 'neu' ? ok.filter(i => NEU.lea.has(i.id)) : f === 'schnap' ? ok.filter(i => i.schnap) : f === 'fav' ? ok.filter(i => ['ranger', 'partner', 'bmw'].includes(i.m)) : ok;
  }
  const neuTag = (k, i) => NEU[k].has(i.id) ? '<span class="kick k-neu">neu</span>' : '';
  function rowZvg(i) { const a = ZART[i.art] || ZART.U, x = days(i.d);
    return `<details class="sp rad-it"><summary class="rw"><span class="tl rad-d" style="background:${a[1]}"><b>${x}</b><small>Tage</small></span><span class="bd"><span class="tx"><b>${neuTag('zvg', i)}${esc(i.obj || 'Objekt')}</b><small>${esc([eur(i.vw), dt(i.d) + (i.t ? ', ' + i.t : ''), typeof i.km === 'number' ? i.km + ' km' : ''].join(' · '))}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></summary>
      <div class="sp-in"><div class="kv2"><span>Art</span><b>${esc(a[0])}</b><span>Adresse</span><span>${esc(i.adr || 'keine Info')}</span><span>Verkehrswert</span><b>${eur(i.vw)}</b>${i.vw ? `<span>5/10 · 7/10</span><span>${eur(i.vw * .5)} · ${eur(i.vw * .7)}</span>` : ''}<span>Termin</span><span>${dt(i.d)}${i.t ? ', ' + esc(i.t) + ' Uhr' : ''}</span><span>Gericht</span><span>${esc(i.ag || '')} · ${esc(i.az || '')}</span>${i.wfl && i.wfl !== 'keine Info' ? `<span>Wohnfläche</span><span>${esc(i.wfl)}</span>` : ''}${i.flaeche && i.flaeche !== 'keine Info' ? `<span>Grundstück</span><span>${esc(i.flaeche)}</span>` : ''}${i.halle ? `<span>Halle</span><span>${esc(i.halle)} m²</span>` : ''}</div>
      ${(i.chg || []).length ? `<p class="hint">${i.chg.slice(-3).map(c => esc(dt(c[0]) + ': ' + c[1])).join('<br>')}</p>` : ''}
      ${i.vw ? `<button class="clear" data-radcalc="${esc(i.id)}">Im Bieten-Rechner durchrechnen</button>` : ''}</div></details>`; }
  function rowAus(i) { const x = days(i.frist), c = x === null ? '#868e96' : x <= 7 ? '#e03131' : x <= 14 ? '#f08c00' : '#2f9e1f', u = okUrl(i.link);
    return `<details class="sp rad-it"><summary class="rw"><span class="tl rad-d" style="background:${c}"><b>${x === null ? '?' : x}</b><small>Tage</small></span><span class="bd"><span class="tx"><b>${neuTag('aus', i)}${i.passung === 'hoch' ? '<span class="kick k-hoch">hoch</span>' : ''}${esc(i.titel)}</b><small>${esc([i.ag, i.ort, typeof i.km === 'number' ? i.km + ' km' : ''].filter(Boolean).join(' · '))}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></summary>
      <div class="sp-in">${i.grund ? `<p class="hint" style="margin-top:0"><b>Warum passend:</b> ${esc(i.grund)}</p>` : ''}<div class="kv2"><span>Frist</span><b>${dt(i.frist)}${i.frist && i.frist.length > 10 ? ', ' + esc(i.frist.slice(11, 16)) + ' Uhr' : ''}</b><span>Verfahren</span><span>${esc(i.verfahren || 'keine Info')}</span><span>Wert</span><span>${esc(i.wert || 'keine Info')}</span></div>
      ${u ? `<a class="add rad-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Zur Bekanntmachung</a>` : ''}<button class="clear" data-radaus="${esc(i.id)}">In meine Angebote übernehmen</button></div></details>`; }
  function rowLea(i) { const u = okUrl(i.link), c = i.schnap ? '#e8590c' : i.unterBudget ? '#2f9e1f' : '#1c7ed6';
    return `<details class="sp rad-it"><summary class="rw"><span class="tl rad-d rad-eur" style="background:${c}"><b>${i.rate != null ? Math.round(i.rate) : '?'}</b><small>€/Mon.</small></span><span class="bd"><span class="tx"><b>${neuTag('lea', i)}${i.schnap ? '<span class="kick k-frist">Schnapper</span>' : ''}${esc(i.name)}</b><small>${esc([i.term ? i.term + ' Mon.' : '', i.km ? (i.km / 1000) + 'tkm' : '', i.priv ? 'brutto privat' : 'netto', i.anbieter].filter(Boolean).join(' · '))}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></summary>
      <div class="sp-in"><div class="kv2"><span>Rate</span><b>${i.rate != null ? eur(i.rate) + (i.priv ? ' brutto' : ' netto') : 'auf Anfrage'}</b><span>Sonderzahlung</span><span>${eur(i.sz)}</span><span>Einmalkosten</span><span>${eur((i.ueb || 0) + (i.zul || 0))}</span>${i.lf != null ? `<span>Leasingfaktor</span><span>${i.lf.toLocaleString('de-DE', {maximumFractionDigits: 2})}</span>` : ''}<span>Antrieb</span><span>${esc(i.fuel || 'keine Info')}</span><span>Anbieter</span><span>${esc(i.anbieter || 'keine Info')}${typeof i.dist === 'number' ? ' (' + i.dist + ' km)' : ''}</span><span>Frist</span><span>${esc(i.deadline || 'keine Info')}</span><span>Stand</span><span>${esc(i.stand || '')} · ${esc(i.status === 'aktiv' ? 'live geprüft' : 'prüfen')}</span></div>
      ${i.note ? `<p class="hint">${esc(i.note)}</p>` : ''}${u ? `<a class="add rad-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Zum Angebot</a>` : ''}</div></details>`; }

  function karte(k, items) {
    const pts = items.filter(i => typeof i.lat === 'number' && typeof i.lon === 'number'); if (!pts.length) return '';
    const R = 120, S = 130, km = R / 120, c0 = [50.875, 8.024];
    const pos = i => { const dy = (i.lat - c0[0]) * 111.2, dx = (i.lon - c0[1]) * 111.2 * Math.cos(c0[0] * Math.PI / 180); let x = dx * km, y = -dy * km; const r = Math.hypot(x, y); if (r > R) { x *= R / r; y *= R / r; } return [S + x, S + y]; };
    const col = i => k === 'zvg' ? (ZART[i.art] || ZART.U)[1] : i.passung === 'hoch' ? '#2f9e1f' : '#f08c00';
    let g = `<circle cx="${S}" cy="${S}" r="${R + 6}" fill="#13301f" stroke="var(--tusche)" stroke-width="3"/>`;
    [25, 50, 100].forEach(r => { g += `<circle cx="${S}" cy="${S}" r="${r * km}" fill="none" stroke="#8fe36a" stroke-opacity="${r === 100 ? .6 : .25}" ${r === 100 ? '' : 'stroke-dasharray="3 4"'}/><text x="${S + 3}" y="${S - r * km - 3}" fill="#b6f29a" font-size="9">${r} km</text>`; });
    g += `<g class="rad-sweep"><path d="M${S} ${S}L${S + R} ${S}A${R} ${R} 0 0 0 ${S + R * Math.cos(-.6)} ${S + R * Math.sin(-.6)}Z" fill="rgba(143,227,106,.28)"/></g><circle cx="${S}" cy="${S}" r="4" fill="#fab005"/>`;
    pts.forEach(i => { const [x, y] = pos(i); g += `<g data-radgo="${esc(i.id)}" class="rad-pt">${NEU[k].has(i.id) ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#ff6b6b" stroke-width="2"/>` : ''}<circle cx="${x}" cy="${y}" r="5" fill="${col(i)}" stroke="#0b1a10" stroke-width="1.2"/></g>`; });
    return `<svg class="rad-map" viewBox="0 0 260 260" role="img" aria-label="Radar-Karte">${g}</svg>`;
  }

  function render(k) {
    const el = $('rad-' + k); if (!el) return;
    const st = STATUS[k], d = DATA[k], last = L.last[k] ? new Date(L.last[k]).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '–';
    const kopf = `<div class="rc-h"><span class="rc-ping" aria-hidden="true"><svg class="ic"><use href="#${IC[k]}"/></svg></span><div style="flex:1"><span class="tag">${st === 'ok' ? 'Radar aktiv' : st === 'lädt' ? 'Lädt …' : 'Radar'}</span><h2 style="margin:4px 0 0">${NAME[k]}</h2></div><button class="refresh rad-ref" data-radref="${k}" aria-label="Aktualisieren"${st === 'lädt' ? ' disabled' : ''}><svg class="ic"><use href="#i-refresh"/></svg></button></div>`;
    let body = '';
    if (!KEY && st !== 'lädt') body = `<p>Die Radar-Treffer kommen verschlüsselt in die App. Dafür braucht dein iPhone einmal einen eigenen Schlüssel.</p><button class="add" data-radsetup="1">Radar einrichten</button>`;
    else if (st === 'falscher-key') body = `<p>Die Daten sind für einen anderen Schlüssel verschlüsselt. Schick Claude deinen aktuellen Code (Einstellungen → Radar-Schlüssel), dann klappt es beim nächsten Lauf.</p>`;
    else if (st === 'leer') body = `<p>Noch keine Treffer in der App. Sobald Claude deinen Code hat, kommen sie mit dem nächsten Lauf (${LAUF[k]}). Bis dahin: <a href="${SEITE[k]}" target="_blank" rel="noopener noreferrer">Radar-Seite öffnen</a>.</p>`;
    else if (st === 'fehler' || st === 'offline') body = `<p>${st === 'offline' ? 'Kein Internet.' : 'Laden hat nicht geklappt.'} Tippe oben auf Aktualisieren.</p>`;
    else if (st === 'ok' && d) {
      const it = filterItems(k, d), all = filterItems(k, Object.assign({}, d, {items: d.items}));
      const neu = (d.items || []).filter(i => NEU[k].has(i.id)).length;
      const hot = k === 'zvg' ? (d.items || []).filter(i => (i.art === 'G' || i.halle) && !i.aufgehoben && days(i.d) >= 0).length : k === 'aus' ? (d.items || []).filter(i => i.passung === 'hoch' && !i.weg && (days(i.frist) ?? 0) >= 0).length : (d.items || []).filter(i => i.schnap).length;
      body = `<div class="stats rad-stats"><div class="stat"><b>${L.filter[k] === 'alle' ? it.length : all.length}</b><span>${k === 'lea' ? 'gültig' : 'offen'}</span></div><div class="stat"><b style="color:#e03131">${neu}</b><span>neu</span></div><div class="stat"><b>${hot}</b><span>${k === 'zvg' ? 'Gewerbe' : k === 'aus' ? 'hoch' : 'Schnapper'}</span></div></div>
        <p class="hint" style="margin:6px 0">Stand der Suche: ${esc(d.stand || '–')} · geladen ${last}</p>
        ${k !== 'lea' ? karte(k, all) : ''}
        <div class="ios-seg rad-f">${FILTER[k].map(([v, t]) => `<button data-radf="${k}" data-v="${v}" class="${L.filter[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      el.innerHTML = `<div class="card radar-card">${kopf}${body}</div>${it.length ? `<div class="rows">${it.slice(0, 60).map(k === 'zvg' ? rowZvg : k === 'aus' ? rowAus : rowLea).join('')}</div>${it.length > 60 ? `<p class="hint">… und ${it.length - 60} weitere auf der Radar-Seite.</p>` : ''}` : '<div class="card"><p class="empty" style="margin:0">Nichts in diesem Filter.</p></div>'}<p class="hint"><a href="${SEITE[k]}" target="_blank" rel="noopener noreferrer">Große Radar-Seite mit allen Details öffnen</a> · Neue Suche: ${LAUF[k]}</p>`;
      return;
    } else body = '<p class="hint">Lädt …</p>';
    el.innerHTML = `<div class="card radar-card">${kopf}${body}</div>`;
  }
  const renderAll = () => ['zvg', 'aus', 'lea'].forEach(render);

  // ---------- Einrichten / Code anzeigen ----------
  function codeText(k) { return 'RADAR-SCHLUESSEL ' + k.fp + '\n' + k.pub; }
  async function zeigeCode() {
    if (!KEY) return;
    const t = codeText(KEY);
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share) { try { await window.Capacitor.Plugins.Share.share({title: 'Radar-Schlüssel', text: t}); return; } catch (e) {} }
    if (navigator.share) { try { await navigator.share({title: 'Radar-Schlüssel', text: t}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(t); toast('Code kopiert – jetzt Claude schicken'); } catch (e) { prompt('Diesen Code an Claude schicken:', t); }
  }
  function renderSet() {
    const el = $('set-radar'); if (!el) return;
    el.innerHTML = KEY ? `<p>Dein Gerät hat einen Radar-Schlüssel (Kennung <b>${esc(KEY.fp)}</b>). Nur dieses Gerät kann die Treffer öffnen.</p><button class="clear" data-radcode="1">Code an Claude schicken</button><button class="clear" data-radneu="1">Neuen Schlüssel erzeugen</button><p class="hint">Der Code ist der öffentliche Teil und darf weitergegeben werden. Der geheime Teil bleibt auf dem iPhone und ist nicht in der Sicherung. Bei einem neuen iPhone einfach neu einrichten.</p>`
      : `<p>Noch kein Radar-Schlüssel auf diesem Gerät.</p><button class="add" data-radsetup="1">Radar einrichten</button>`;
  }

  document.addEventListener('DOMContentLoaded', async () => {
    KEY = await getKey();
    renderAll(); renderSet();
    // assistent.js zeichnet seine Bereiche manchmal neu: dann den leeren Radar-Kasten wieder füllen
    new MutationObserver(() => ['zvg', 'aus', 'lea'].forEach(k => { const el = $('rad-' + k); if (el && !el.firstChild) render(k); })).observe(document.querySelector('main'), {childList: true, subtree: true});
    ['zvg', 'aus', 'lea'].forEach(k => laden(k, true));
    document.querySelector('main').addEventListener('click', async e => {
      const r = e.target.closest('[data-radref]'); if (r) { laden(r.dataset.radref); return; }
      const f = e.target.closest('[data-radf]'); if (f) { L.filter[f.dataset.radf] = f.dataset.v; saveL(); render(f.dataset.radf); return; }
      const go = e.target.closest('[data-radgo]'); if (go) { const sec = go.closest('section'); const k = sec && sec.id.replace('as-', ''); L.filter[k] = 'alle'; render(k); const d = [...document.querySelectorAll('#rad-' + k + ' details')].find(x => x.querySelector('[data-radcalc="' + go.dataset.radgo + '"]') || x.innerHTML.includes('data-radaus="' + go.dataset.radgo + '"')); if (d) { d.open = true; d.scrollIntoView({block: 'center', behavior: 'smooth'}); } return; }
      if (e.target.closest('[data-radsetup]')) {
        const b = e.target.closest('[data-radsetup]'); b.disabled = true; b.textContent = 'Erzeuge Schlüssel …';
        try { KEY = await makeKey(); renderSet(); renderAll(); toast('Schlüssel fertig'); await zeigeCode(); ['zvg', 'aus', 'lea'].forEach(k => laden(k, true)); } catch (err) { toast('Das hat nicht geklappt'); b.disabled = false; b.textContent = 'Radar einrichten'; }
        return;
      }
      if (e.target.closest('[data-radcode]')) { zeigeCode(); return; }
      if (e.target.closest('[data-radneu]')) { if (!confirm('Neuen Schlüssel erzeugen? Danach musst du Claude den neuen Code schicken, bis dahin sind die Radare leer.')) return; KEY = await makeKey(); L.seen = {zvg: [], aus: [], lea: []}; saveL(); renderSet(); await zeigeCode(); ['zvg', 'aus', 'lea'].forEach(k => laden(k, true)); return; }
      const c = e.target.closest('[data-radcalc]'); if (c && DATA.zvg) { const i = DATA.zvg.items.find(x => x.id === c.dataset.radcalc); const inp = $('as_zvg_vw'); if (i && inp) { inp.value = String(i.vw); inp.dispatchEvent(new Event('input', {bubbles: true})); inp.closest('.card').scrollIntoView({behavior: 'smooth', block: 'start'}); toast('Verkehrswert übernommen'); } return; }
      const a = e.target.closest('[data-radaus]'); if (a && DATA.aus) { const i = DATA.aus.items.find(x => x.id === a.dataset.radaus); if (i) { const set = (id, v) => { const x = $(id); if (x) x.value = v || ''; }; set('as_a_titel', i.titel); set('as_a_stelle', i.ag); set('as_a_frist', i.frist && i.frist.length > 10 ? i.frist.slice(0, 16) : i.frist ? i.frist + 'T12:00' : ''); set('as_a_notiz', okUrl(i.link)); const t = $('as_a_titel'); if (t) { t.closest('.card').scrollIntoView({behavior: 'smooth', block: 'center'}); toast('Eingetragen – jetzt auf „Eintragen“ tippen'); } } }
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ['zvg', 'aus', 'lea'].forEach(k => { if (!L.last[k] || Date.now() - L.last[k] > 30 * 60e3) laden(k, true); }); });
  });
  window.Radar = {reload: () => ['zvg', 'aus', 'lea'].forEach(k => laden(k, true)), data: () => ({DATA, NEU})};
})();
