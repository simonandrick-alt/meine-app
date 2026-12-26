// ===== Meine App – Geschäftsideen finden und bewerten =====
(function () {
  'use strict';
  const KEY = 'meine-app-ideen';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function toast(t) { const el = $('toast'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }

  // Kriterien: 1 = schlecht, 5 = gut (bei Startkosten und Risiko heißt 5: niedrig)
  const KRIT = [
    ['markt', 'Nachfrage', 'Wie viele Kunden in deiner Gegend wollen das?', 'kaum', 'riesig', 3],
    ['kosten', 'Startkosten', 'Was musst du am Anfang ausgeben?', 'sehr hoch', 'fast nichts', 2],
    ['gewinn', 'Gewinn', 'Was bleibt pro Stunde oder Auftrag hängen?', 'wenig', 'viel', 3],
    ['risiko', 'Risiko', 'Was passiert, wenn es nicht läuft?', 'gefährlich', 'harmlos', 2],
    ['spass', 'Spaß', 'Hast du Lust, das jeden Tag zu machen?', 'keine', 'riesig', 2],
    ['passt', 'Passt zu dir', 'Kannst du das schon, hast du Kontakte?', 'gar nicht', 'perfekt', 2]
  ];
  const ST = {idee: ['Idee', '#8e8e93'], pruefen: ['Prüfe ich', '#ff9500'], test: ['Teste ich', '#007aff'], los: ['Mache ich', '#2f9e1f'], nein: ['Verworfen', '#c7c7cc']};
  // Startideen mit Claudes erster Schätzung (zum Anpassen gedacht)
  const START = [
    ['Einbaumöbel für Dachschrägen und Nischen', 'Maßgefertigte Schränke unter Schrägen, in Nischen und unter Treppen. Lohnt sich in vielen Altbauten und Neubau-Dachgeschossen.', {markt: 4, kosten: 3, gewinn: 4, risiko: 4, spass: 4, passt: 5}, 'Werkstatt mit Formatkreissäge, ggf. CNC einkaufen'],
    ['Barrierefreier Umbau', 'Türen verbreitern, Schwellen weg, Griffe, unterfahrbare Küchen. Die Pflegekasse zahlt bis zu 4.180 € pro Maßnahme, die Nachfrage steigt mit dem Alter der Bevölkerung.', {markt: 5, kosten: 4, gewinn: 3, risiko: 4, spass: 3, passt: 4}, 'Kaum Startkosten, Kontakte zu Pflegeberatung aufbauen'],
    ['Fenster, Türen und Einbruchschutz', 'Nachrüsten von Pilzkopfverriegelung, Sicherheitsbeschlägen, Haustüren. Wird von der KfW gefördert, Polizei-Beratungsstellen empfehlen Fachbetriebe.', {markt: 4, kosten: 4, gewinn: 4, risiko: 4, spass: 3, passt: 4}, 'Lehrgang Einbruchschutz, Aufnahme in Errichterliste'],
    ['Küchenmontage für Möbelhäuser', 'Feste Montageaufträge von Küchenstudios und Möbelhäusern. Schneller Einstieg, planbare Auslastung, aber Preisdruck.', {markt: 4, kosten: 5, gewinn: 2, risiko: 3, spass: 3, passt: 5}, 'Transporter, Werkzeug – fast sofort startklar'],
    ['Hausmeister-Tischlerservice für Hausverwaltungen', 'Rahmenvertrag: kleine Reparaturen an Türen, Fenstern, Briefkästen, Treppen. Viele kleine Aufträge, sehr treue Kunden.', {markt: 4, kosten: 5, gewinn: 3, risiko: 5, spass: 2, passt: 4}, 'Vorstellen bei 5 Hausverwaltungen in der Region'],
    ['Saunen und Wellness-Holzbau', 'Innen- und Außensaunen, Fasssaunen, Ruhebereiche. Hochwertige Kunden, gute Margen.', {markt: 3, kosten: 3, gewinn: 4, risiko: 3, spass: 5, passt: 3}, 'Musteranlage, Elektriker als Partner'],
    ['Gartenhäuser, Carports und Terrassen', 'Saisongeschäft im Frühjahr und Sommer, gut kombinierbar mit Innenausbau im Winter.', {markt: 4, kosten: 4, gewinn: 3, risiko: 3, spass: 4, passt: 4}, 'Statik-Grundlagen, Bauantrag-Regeln NRW kennen'],
    ['Treppen-Renovierung', 'Alte Treppen mit neuen Stufen und Setzstufen überziehen statt neu bauen. Schnell, sauber, gefragt.', {markt: 3, kosten: 4, gewinn: 4, risiko: 4, spass: 3, passt: 3}, 'Musterstücke, ein System-Lieferant'],
    ['CNC-Lohnfertigung für andere Betriebe', 'Mit einer CNC-Maschine Zuschnitte und Teile für Messebauer, Schreinereien und Architekten fertigen.', {markt: 3, kosten: 1, gewinn: 4, risiko: 2, spass: 4, passt: 3}, 'CNC (Leasing ca. 1.500–3.000 €/Monat), Auslastung vorher klären'],
    ['Ladenbau und Praxiseinrichtungen', 'Theken, Regale und Empfänge für Läden, Arztpraxen und Büros. Größere Aufträge, Termine wichtig.', {markt: 3, kosten: 3, gewinn: 4, risiko: 3, spass: 4, passt: 3}, 'Referenzprojekt, Kontakt zu Innenarchitekten'],
    ['Möbel-Reparatur und Upcycling', 'Erbstücke aufarbeiten, alte Möbel umbauen. Nette Kunden, gut für Social Media, aber kleinere Beträge.', {markt: 2, kosten: 5, gewinn: 2, risiko: 5, spass: 5, passt: 4}, 'Instagram-Kanal, Vorher-nachher-Fotos'],
    ['Workshops und Kurse', 'Schneidebrett-, Hocker- oder Weihnachts-Workshops in der Werkstatt, auch für Firmen-Events.', {markt: 3, kosten: 4, gewinn: 3, risiko: 5, spass: 4, passt: 3}, 'Versicherung prüfen, Termine online anbieten']
  ].map(([titel, text, w, start], i) => ({id: 's' + i, titel, text, w, start, st: 'idee', notiz: '', eigen: false}));

  let I = {liste: START.map(x => ({...x, w: {...x.w}})), filter: 'alle'};
  try { const raw = localStorage.getItem(KEY); if (raw) I = clean(JSON.parse(raw)); } catch (e) {}
  function clean(o) {
    const s = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
    const out = {liste: [], filter: ['alle', 'aktiv', 'nein'].includes(o && o.filter) ? o.filter : 'alle'};
    (Array.isArray(o && o.liste) ? o.liste : []).slice(0, 300).forEach(x => {
      if (!x || typeof x.titel !== 'string' || !x.titel.trim()) return;
      const w = {}; KRIT.forEach(([k]) => { const v = Math.round(Number(x.w && x.w[k])); w[k] = v >= 1 && v <= 5 ? v : 3; });
      out.liste.push({id: typeof x.id === 'string' && /^[a-z0-9]{1,24}$/i.test(x.id) ? x.id : uid(), titel: s(x.titel, 120), text: s(x.text, 600), start: s(x.start, 200), w, st: ST[x.st] ? x.st : 'idee', notiz: s(x.notiz, 1000), eigen: !!x.eigen});
    });
    return out;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(I)); } catch (e) { toast('Speichern nicht möglich'); } };

  // Punkte 0–100, gewichtet
  const SUMG = KRIT.reduce((a, k) => a + k[5], 0);
  const punkte = w => Math.round(KRIT.reduce((a, [k, , , , , g]) => a + (w[k] - 1) / 4 * g, 0) / SUMG * 100);
  const farbe = p => p >= 70 ? '#2f9e1f' : p >= 55 ? '#f08c00' : '#e03131';
  const urteil = p => p >= 75 ? 'Stark – gleich genauer prüfen' : p >= 65 ? 'Gut – lohnt einen Test' : p >= 55 ? 'Geht – nur mit klarem Plan' : 'Eher schwach';
  function staerken(w) {
    const n = KRIT.map(([k, t]) => [t, w[k]]);
    const gut = n.filter(x => x[1] >= 4).map(x => x[0]), schwach = n.filter(x => x[1] <= 2).map(x => x[0]);
    return {gut, schwach};
  }

  function render() {
    const el = $('as-ide'); if (!el) return;
    const alle = I.liste.map(x => ({...x, p: punkte(x.w)})).sort((a, b) => (a.st === 'nein') - (b.st === 'nein') || b.p - a.p);
    const sicht = alle.filter(x => I.filter === 'alle' ? x.st !== 'nein' : I.filter === 'aktiv' ? ['pruefen', 'test', 'los'].includes(x.st) : x.st === 'nein');
    const top = alle.find(x => x.st !== 'nein');
    const aktiv = alle.filter(x => ['pruefen', 'test', 'los'].includes(x.st)).length;
    const item = (x, i) => { const {gut, schwach} = staerken(x.w);
      return `<details class="sp ide"><summary class="rw"><span class="tl ide-p" style="background:${farbe(x.p)}">${x.p}</span><span class="bd"><span class="tx"><b>${i < 3 && x.st !== 'nein' ? ['🥇 ', '🥈 ', '🥉 '][i] : ''}${esc(x.titel)}</b><small>${esc(ST[x.st][0])}${gut.length ? ' · stark: ' + esc(gut.slice(0, 2).join(', ')) : ''}</small></span><svg class="ic chev"><use href="#i-chev"/></svg></span></summary>
        <div class="sp-in">${x.text ? `<p class="hint" style="margin-top:0">${esc(x.text)}</p>` : ''}
          <div class="res"><div class="big">${x.p} von 100</div><p style="margin:2px 0 0">${urteil(x.p)}</p>${schwach.length ? `<p class="hint" style="margin:4px 0 0">Schwachstellen: ${esc(schwach.join(', '))}</p>` : ''}</div>
          ${KRIT.map(([k, t, frage, lo, hi]) => `<div class="ide-k"><label for="ide_${x.id}_${k}">${t} <b data-out="${x.id}_${k}">${x.w[k]}</b></label><input type="range" min="1" max="5" step="1" id="ide_${x.id}_${k}" data-ide="${x.id}" data-k="${k}" value="${x.w[k]}" aria-describedby="ide_${x.id}_${k}_h"><small id="ide_${x.id}_${k}_h">${esc(frage)} 1 = ${esc(lo)}, 5 = ${esc(hi)}</small></div>`).join('')}
          ${x.start ? `<p class="hint"><b>Zum Starten:</b> ${esc(x.start)}</p>` : ''}
          <label for="ide_${x.id}_n">Meine Notizen</label><textarea id="ide_${x.id}_n" data-inote="${x.id}" rows="3" placeholder="Wen könnte ich fragen? Was kostet das? Was spricht dagegen?">${esc(x.notiz)}</textarea>
          <div class="ios-seg ide-st">${Object.entries(ST).map(([k, [t]]) => `<button data-ist="${x.id}" data-v="${k}" class="${x.st === k ? 'on' : ''}">${t}</button>`).join('')}</div>
          ${x.eigen ? `<button class="clear auf-del" data-idel="${x.id}">Löschen</button>` : ''}</div></details>`; };
    el.innerHTML = `<div class="stats"><div class="stat"><b>${alle.filter(x => x.st !== 'nein').length}</b><span>Ideen</span></div><div class="stat"><b>${aktiv}</b><span>in Arbeit</span></div><div class="stat"><b>${top ? top.p : '–'}</b><span>beste Note</span></div></div>
      ${top ? `<div class="card ide-top"><span class="tag">Deine beste Idee</span><h2 style="margin:8px 0 4px">${esc(top.titel)}</h2><p style="margin:0">${top.p} von 100 · ${urteil(top.p)}</p></div>` : ''}
      <div class="ios-seg" id="ide-filter">${[['alle', 'Rangliste'], ['aktiv', 'In Arbeit'], ['nein', 'Verworfen']].map(([k, t]) => `<button data-ifilter="${k}" class="${I.filter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="sec-h">${I.filter === 'alle' ? 'Rangliste' : I.filter === 'aktiv' ? 'In Arbeit' : 'Verworfen'}</p>
      ${sicht.length ? `<div class="rows">${sicht.map(item).join('')}</div>` : '<div class="card"><p class="empty" style="margin:0">Hier ist noch nichts.</p></div>'}
      <div class="card"><h2><svg class="ic"><use href="#i-plus"/></svg>Neue Idee schnell bewerten</h2>
        <label for="ide_neu_t">Was ist die Idee?</label><input id="ide_neu_t" type="text" maxlength="120" placeholder="z. B. Möbel aus Altholz verkaufen">
        <label for="ide_neu_x">Kurz beschrieben</label><input id="ide_neu_x" type="text" maxlength="600" placeholder="optional">
        <button class="add" data-iadd="1">Eintragen und bewerten</button>
        <p class="hint">Danach die Idee in der Liste öffnen und die sechs Regler einstellen. Die Note rechnet sofort mit.</p></div>
      <p class="hint">So rechnet die Note: Nachfrage, Gewinn und Passt zu dir zählen am meisten, Startkosten, Risiko und Spaß etwas weniger. Die Startideen hat Claude grob vorbewertet, schieb die Regler nach deinem Gefühl. ${I.liste.some(x => !x.eigen) ? '' : ''}<button class="link-btn" data-ireset="1">Startideen wiederherstellen</button></p>`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    render();
    const root = document.querySelector('main');
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset && t.dataset.ide) {
        const x = I.liste.find(y => y.id === t.dataset.ide); if (!x) return;
        x.w[t.dataset.k] = Math.min(5, Math.max(1, Math.round(Number(t.value)) || 3)); save();
        const out = document.querySelector(`[data-out="${x.id}_${t.dataset.k}"]`); if (out) out.textContent = x.w[t.dataset.k];
        const d = t.closest('details'), p = punkte(x.w);
        d.querySelector('.ide-p').textContent = p; d.querySelector('.ide-p').style.background = farbe(p);
        d.querySelector('.res .big').textContent = p + ' von 100'; d.querySelector('.res p').textContent = urteil(p);
      } else if (t.dataset && t.dataset.inote) {
        const x = I.liste.find(y => y.id === t.dataset.inote); if (x) { x.notiz = t.value.slice(0, 1000); save(); }
      }
    });
    root.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.ide) render(); });
    root.addEventListener('click', e => {
      if (!e.target.closest('#as-ide')) return;
      const f = e.target.closest('[data-ifilter]'); if (f) { I.filter = f.dataset.ifilter; save(); render(); return; }
      const s = e.target.closest('[data-ist]'); if (s) { const x = I.liste.find(y => y.id === s.dataset.ist); if (x) { x.st = s.dataset.v; save(); render(); toast('Status: ' + ST[x.st][0]); } return; }
      const d = e.target.closest('[data-idel]'); if (d) { if (confirm('Idee löschen?')) { I.liste = I.liste.filter(y => y.id !== d.dataset.idel); save(); render(); } return; }
      if (e.target.closest('[data-iadd]')) {
        const t = $('ide_neu_t').value.trim(); if (!t) return toast('Bitte die Idee eintragen');
        const w = {}; KRIT.forEach(([k]) => { w[k] = 3; });
        const id = uid(); I.liste.push({id, titel: t.slice(0, 120), text: $('ide_neu_x').value.trim().slice(0, 600), start: '', w, st: 'idee', notiz: '', eigen: true});
        I.filter = 'alle'; save(); render();
        const det = document.querySelector(`[data-ide="${id}"]`); if (det) { det.closest('details').open = true; det.closest('details').scrollIntoView({block: 'start'}); }
        toast('Jetzt die Regler einstellen'); return;
      }
      if (e.target.closest('[data-ireset]')) {
        const fehlen = START.filter(x => !I.liste.some(y => y.id === x.id));
        if (!fehlen.length) return toast('Alle Startideen sind schon da');
        fehlen.forEach(x => I.liste.push({...x, w: {...x.w}})); save(); render(); toast(fehlen.length + ' Startideen zurück');
      }
    });
  });
  window.Ideen = {export: () => I, import: o => { const n = clean(o || {}); let c = 0; n.liste.forEach(x => { if (!I.liste.some(y => y.id === x.id)) { I.liste.push(x); c++; } }); save(); render(); return c; }, punkte};
})();
