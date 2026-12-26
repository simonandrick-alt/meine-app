// ===== Meine App – Startseite „Heute“: das Wichtigste auf einen Blick =====
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const days = iso => iso ? Math.round((new Date(iso.slice(0, 10) + 'T00:00') - today()) / 864e5) : null;
  const wann = d => d === null ? '' : d < 0 ? 'vorbei' : d === 0 ? 'heute' : d === 1 ? 'morgen' : 'in ' + d + ' Tagen';
  const eur = x => typeof x === 'number' && isFinite(x) ? x.toLocaleString('de-DE', {style: 'currency', currency: 'EUR', maximumFractionDigits: 0}) : '';

  // Baustellen-Daten nur lesen (ohne Fotos)
  function bsLesen() {
    return new Promise(res => {
      if (!window.indexedDB) return res({aufmass: [], abnahme: []});
      const r = indexedDB.open('meine-app-baustelle', 2);
      r.onupgradeneeded = () => { const d = r.result; ['aufmass', 'fotos', 'abnahme'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, {keyPath: 'id'}); }); };
      r.onerror = () => res({aufmass: [], abnahme: []});
      r.onsuccess = () => { const db = r.result, out = {aufmass: [], abnahme: []}; let n = 0;
        try { const tx = db.transaction(['aufmass', 'abnahme'], 'readonly');
          ['aufmass', 'abnahme'].forEach(s => { const q = tx.objectStore(s).getAll(); q.onsuccess = () => { out[s] = q.result || []; if (++n === 2) { db.close(); res(out); } }; q.onerror = () => { if (++n === 2) res(out); }; });
        } catch (e) { res(out); } };
    });
  }

  async function render() {
    const el = $('heute'); if (!el) return;
    const jetzt = new Date();
    const bs = await bsLesen();
    const A = window.Assistent ? window.Assistent.export() : {merk: [], aus: []};
    const R = window.Radar && window.Radar.data ? window.Radar.data() : {DATA: {}, NEU: {}};
    const I = window.Ideen ? window.Ideen.export() : {liste: []};

    // ---- Was steht an? (14 Tage) ----
    const T = [];
    (A.aus || []).filter(a => ['pruefen', 'kalk'].includes(a.st) && a.frist).forEach(a => T.push({d: days(a.frist), k: 'Frist', c: 'k-frist', t: a.titel || 'Ausschreibung', s: a.stelle || 'Meine Angebote', go: ['assist', 'aus']}));
    (A.merk || []).filter(m => m.termin).forEach(m => T.push({d: days(m.termin), k: 'ZVG', c: 'k-zvg', t: m.obj, s: 'Merkliste' + (m.vw ? ' · ' + m.vw + ' €' : ''), go: ['assist', 'zvg']}));
    const ra = R.DATA.aus; if (ra) ra.items.filter(i => i.passung === 'hoch' && !i.weg && i.frist).forEach(i => T.push({d: days(i.frist), k: 'Vergabe', c: 'k-frist', t: i.titel, s: 'Radar · ' + (i.ag || ''), go: ['assist', 'aus']}));
    const rz = R.DATA.zvg; if (rz) rz.items.filter(i => (i.art === 'G' || i.halle) && !i.aufgehoben).forEach(i => T.push({d: days(i.d), k: 'ZVG', c: 'k-zvg', t: i.obj, s: 'Radar · ' + eur(i.vw) + (i.t ? ' · ' + i.t + ' Uhr' : ''), go: ['assist', 'zvg']}));
    const bald = T.filter(x => x.d !== null && x.d >= 0 && x.d <= 14).sort((a, b) => a.d - b.d);

    // ---- Baustelle ----
    const offAbn = bs.abnahme.filter(r => !(r.erg && r.sigK));
    const letzteAuf = bs.aufmass.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 2);

    // ---- Radar-Neuigkeiten ----
    const neu = ['zvg', 'aus', 'lea'].map(k => [k, R.NEU && R.NEU[k] ? R.NEU[k].size : 0]);
    const NAME = {zvg: ['Versteigerungen', 'i-gavel', '#d6336c'], aus: ['Ausschreibungen', 'i-doc', '#f08c00'], lea: ['Leasing', 'i-car', '#1c7ed6']};
    const schnap = R.DATA.lea ? R.DATA.lea.items.filter(i => i.schnap).length : 0;

    // ---- Beste Idee ----
    const top = (I.liste || []).filter(x => x.st !== 'nein').map(x => ({...x, p: window.Ideen.punkte(x.w)})).sort((a, b) => b.p - a.p)[0];
    const aktiv = (I.liste || []).filter(x => ['pruefen', 'test', 'los'].includes(x.st));

    const tag = jetzt.toLocaleDateString('de-DE', {weekday: 'long', day: 'numeric', month: 'long'});
    el.innerHTML = `<p class="heute-tag">${esc(tag)}</p>
      <div class="heute-quick">
        <button data-hgo="site,auf,new"><span style="background:#2f9e1f"><svg class="ic"><use href="#i-ruler"/></svg></span>Aufmaß<br>starten</button>
        <button data-hgo="site,abn,new"><span style="background:#1c7ed6"><svg class="ic"><use href="#i-sign"/></svg></span>Abnahme<br>starten</button>
        <button data-hgo="work,zei"><span style="background:#7048e8"><svg class="ic"><use href="#i-brush"/></svg></span>Zeichnung<br>machen</button>
        <button data-hgo="work,rech"><span style="background:#f08c00"><svg class="ic"><use href="#i-tri"/></svg></span>Schnell<br>rechnen</button>
      </div>
      <p class="sec-h">Steht an · 14 Tage</p>
      ${bald.length ? `<div class="rows">${bald.slice(0, 8).map(x => `<button class="rw" data-hgo="${x.go.join(',')}"><span class="tl heute-d ${x.d <= 2 ? 'hot' : ''}"><b>${x.d}</b><small>${x.d === 1 ? 'Tag' : 'Tage'}</small></span><span class="bd"><span class="tx"><b><span class="kick ${x.c}">${esc(x.k)}</span>${esc(x.t)}</b><small>${esc(wann(x.d))} · ${esc(x.s)}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></button>`).join('')}</div>${bald.length > 8 ? `<p class="hint" style="margin:-6px 16px 10px">… und ${bald.length - 8} weitere</p>` : ''}`
        : '<div class="card"><p class="empty" style="margin:0">In den nächsten 14 Tagen steht nichts an. Fristen und Termine aus Assistent und Radar landen automatisch hier.</p></div>'}
      <p class="sec-h">Baustelle</p>
      <div class="rows">
        <button class="rw" data-hgo="site,abn"><span class="tl" style="background:${offAbn.length ? '#f08c00' : '#2f9e1f'}"><svg class="ic"><use href="#i-sign"/></svg></span><span class="bd"><span class="tx"><b>${offAbn.length ? offAbn.length + ' Abnahme' + (offAbn.length > 1 ? 'n' : '') + ' offen' : 'Keine offenen Abnahmen'}</b><small>${offAbn.length ? esc(offAbn.slice(0, 2).map(r => r.titel || r.kunde || 'ohne Titel').join(', ')) : 'Nichts zu tun'}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></button>
        ${letzteAuf.map(r => `<button class="rw" data-hgo="site,auf"><span class="tl" style="background:#5ac8fa"><svg class="ic"><use href="#i-ruler"/></svg></span><span class="bd"><span class="tx"><b>${esc(r.titel || 'Aufmaß ohne Titel')}</b><small>Zuletzt bearbeitet ${esc(new Date(r.updated || Date.now()).toLocaleDateString('de-DE'))}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></button>`).join('')}
      </div>
      <p class="sec-h">Radar</p>
      <div class="heute-radar">${neu.map(([k, n]) => `<button data-hgo="assist,${k}"><span class="ic-b" style="background:${NAME[k][2]}"><svg class="ic"><use href="#${NAME[k][1]}"/></svg></span><b>${n}</b><small>neu · ${NAME[k][0]}</small></button>`).join('')}</div>
      ${schnap ? `<p class="hint" style="margin:-4px 16px 12px">Leasing: ${schnap} Schnapper im Radar.</p>` : ''}
      <p class="sec-h">Ideen</p>
      ${top ? `<button class="card heute-idee" data-hgo="assist,ide"><span class="tag">Deine beste Idee · ${top.p} von 100</span><b>${esc(top.titel)}</b><small>${aktiv.length ? aktiv.length + ' Idee' + (aktiv.length > 1 ? 'n' : '') + ' in Arbeit: ' + esc(aktiv.slice(0, 2).map(x => x.titel).join(', ')) : 'Noch keine Idee in Arbeit – schieb die Regler und leg los.'}</small></button>` : ''}
      <p class="hint" style="text-align:center;margin-top:18px">Tipp: Zieh die Seite nach unten, um alles neu zu laden.</p>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const el = $('heute'); if (!el) return;
    setTimeout(render, 50);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-hgo]'); if (!b || !window.Nav) return;
      const [t, sub, act] = b.dataset.hgo.split(',');
      window.Nav.go(t, sub);
      if (act === 'new') setTimeout(() => { const n = document.querySelector('#' + sub + ' [data-a=new], #' + sub + ' [data-b=new]'); if (n) n.click(); }, 60);
    });
    document.addEventListener('radar:update', render);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  });
  window.Heute = {render};
})();
