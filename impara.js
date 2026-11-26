/* impara.js: scheda «Impara», il percorso di 60 lezioni brevi (8 moduli). Prefisso azioni: imp_.
   Le lezioni stanno in lezioni-1.js ... lezioni-4.js: ognuno fa (P.lezioni = P.lezioni || []).push({ n, modulo, id, titolo, idea,
   perche, prova:{testo, strumento}, approfondimento:[paragrafo | {h, p}], fonte, ripasso:{domanda, risposta} }, ...).
   Stato persistente opzionale (si crea alla prima lettura, mai nel DEF di core.js):
   S.impara = {
     cur: 1,                              // numero della lezione mostrata (1-60)
     letta: { n: 'YYYY-MM-DD' },          // giorno in cui hai segnato la lezione come letta
     esito: { n: 'si'|'unpo'|'no'|'non' },// «Com'è andata?» sulla prova del giorno dopo
     utile: { n: true },                  // «Mi è utile»
     rip: { n: { step: 0-3, next: 'YYYY-MM-DD'|null } },   // ripasso veloce: +3, +10, +30 giorni; step 3 = finito
     ora: 'HH:MM' | null,                 // promemoria della lezione (null = spento), letto da avvisi.js
     ultimoRip: 'YYYY-MM-DD' | null,      // un solo ripasso veloce al giorno
     rd: { date, n }, rdVisti: [n, ...]   // «Ripasso del giorno» a fine percorso (scelta stabile per giorno, a rotazione)
   }
   Regola di sblocco: la lezione cur+1 compare solo quando P.ymd() > letta[cur]; i giorni saltati non creano arretrato.
   Esporta P.impara: {state, plan(giorni), setOra(v), tools}. */
(function () {
  'use strict';
  const esc = P.esc;
  const TOT = 60;
  const MODULI = {
    1: 'Capire l’ADHD adulto', 2: 'Organizzare e pianificare', 3: 'Partire', 4: 'Distrazioni e attenzione',
    5: 'Pensieri', 6: 'Ansia e preoccupazione', 7: 'Cure e vita quotidiana', 8: 'Mantenere'
  };
  const HHMM = /^([01]?\d|2[0-3]):[0-5]\d$/;

  /* ---------- dati ---------- */
  function lez() {
    return (Array.isArray(P.lezioni) ? P.lezioni : []).filter(function (l) { return l && typeof l.n === 'number'; })
      .slice().sort(function (a, b) { return a.n - b.n; });
  }
  function byN(n) { return lez().find(function (l) { return l.n === n; }) || null; }
  const txt = (v) => (typeof v === 'string' ? v : '');

  function I() {   // stato con valori di base; non salva
    let o = P.S.impara;
    if (!o || typeof o !== 'object') o = P.S.impara = {};
    const cur = Math.round(+o.cur);
    o.cur = cur >= 1 && cur <= TOT ? cur : 1;
    ['letta', 'esito', 'utile', 'rip'].forEach(function (k) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; });
    if (o.ora !== null && !(typeof o.ora === 'string' && HHMM.test(o.ora))) o.ora = null;
    if (!Array.isArray(o.rdVisti)) o.rdVisti = [];
    if (typeof o.ultimoRip !== 'string') o.ultimoRip = null;
    return o;
  }

  /* ---------- stato del percorso (funzioni pure sulla data) ---------- */
  // Dopo la lettura di cur, la lezione successiva compare dal giorno dopo; un solo passo avanti, senza arretrato.
  function curFor(today) {
    const o = I();
    return (o.letta[o.cur] && today > o.letta[o.cur] && o.cur < TOT) ? o.cur + 1 : o.cur;
  }
  function advance() {
    const today = P.ymd(), o = I(), c = curFor(today);
    if (c !== o.cur) { o.cur = c; P.save(); }
  }
  const finished = () => !!I().letta[TOT];

  // Domanda «Com'è andata?»: la lezione precedente, letta prima di oggi, con una prova e senza esito.
  function askEsito(today) {
    const o = I();
    let prev = finished() && o.letta[TOT] < today ? TOT : o.cur - 1;
    if (prev < 1) return null;
    const l = byN(prev);
    if (!l || !o.letta[prev] || o.letta[prev] >= today || o.esito[prev] || !l.prova || !txt(l.prova.testo)) return null;
    return l;
  }
  // Ripasso veloce: al massimo uno al giorno, la prima lezione con la scadenza arrivata.
  function dueRip(today) {
    const o = I();
    if (o.ultimoRip === today) return null;
    const ls = lez();
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i], r = o.rip[l.n];
      if (r && r.step < 3 && r.next && r.next <= today && l.ripasso && txt(l.ripasso.domanda)) return l;
    }
    return null;
  }
  // Ripasso del giorno (dopo la lezione 60): una lezione per giorno, stabile, preferendo utili e prove andate male.
  function pickRd(today) {
    const o = I();
    if (o.rd && o.rd.date === today && byN(o.rd.n)) return byN(o.rd.n);
    let pool = lez().filter(function (l) { return o.letta[l.n]; });
    if (!pool.length) pool = lez();
    if (!pool.length) return null;
    const fav = function (l) { return !!o.utile[l.n] || o.esito[l.n] === 'non' || o.esito[l.n] === 'no'; };
    const nuovo = function (l) { return o.rdVisti.indexOf(l.n) < 0; };
    let cand = pool.filter(function (l) { return fav(l) && nuovo(l); });
    if (!cand.length) cand = pool.filter(nuovo);
    if (!cand.length) {
      o.rdVisti = [];
      cand = pool.filter(fav);
      if (!cand.length) cand = pool;
    }
    const pick = cand[(parseInt(today.replace(/-/g, ''), 10) || 0) % cand.length];
    o.rd = { date: today, n: pick.n };
    o.rdVisti.push(pick.n);
    if (o.rdVisti.length > TOT) o.rdVisti = o.rdVisti.slice(-TOT);
    P.save();
    return pick;
  }

  /* ---------- strumenti collegati alle lezioni ---------- */
  const emo = (node) => () => P.go('aiuto', null, { help: { node: node } });
  const altro = (view) => () => P.go('altro', view);
  const work = () => { P.audioUnlock(); P.startSession({ kind: 'work' }); };
  const TOOLS = {
    oggi: ['Apri Oggi', () => P.go('oggi')],
    inizia: ['Apri Inizia', () => { if (P.inizia && P.inizia.begin) P.inizia.begin({}); else P.go('inizia'); }],
    'timer-work': ['Avvia un blocco', work],
    'timer-measure': ['Misura la tua soglia', () => { P.audioUnlock(); P.startSession({ kind: 'measure', skipReady: true }); }],
    'timer-break': ['Fai una pausa', () => { P.audioUnlock(); P.startSession({ kind: 'break', skipReady: true }); }],
    parcheggio: ['Avvia un blocco col parcheggio', work],
    bloccata: ['Apri Bloccata', () => P.go('aiuto')],
    'emo-uff': ['Apri “uff” in Bloccata', emo('uff')],
    'emo-worry': ['Apri “e se…” in Bloccata', emo('worry')],
    'emo-forget': ['Apri “non dimenticare” in Bloccata', emo('forget')],
    'emo-avoid': ['Apri “sto evitando” in Bloccata', emo('avoid')],
    'emo-buy': ['Apri “dico sì d’impulso” in Bloccata', emo('buy')],
    carte: ['Apri le carte', emo('cards')],
    pensieri: ['Apri il registro dei pensieri', () => { if (P.altro && P.altro.openThought) P.altro.openThought(); else P.go('altro', 'pensieri'); }],
    fatto: ['Apri Fatto!', altro('fatto')],
    checkin: ['Apri il check-in', altro('checkin')],
    posta: ['Apri Posta e carte', altro('posta')],
    cose: ['Apri il posto delle cose', altro('cose')],
    motivazione: ['Apri Motivazione e premi', altro('motivazione')],
    progressi: ['Apri i tuoi progressi', altro('progressi')],
    agenda: ['Aggiungi un appuntamento', () => { if (P.agenda && P.agenda.openNew) P.agenda.openNew({ date: P.ymd() }); else P.go('oggi'); }]
  };

  /* ---------- pezzi di schermata ---------- */
  const btn = (a, label, cls, extra) => '<button class="btn ' + (cls || '') + '" data-a="' + a + '"' + (extra || '') + '>' + esc(label) + '</button>';
  const modName = (l) => MODULI[l.modulo] || '';

  function lessonHtml(l, opt) {
    opt = opt || {};
    const o = I();
    const meta = 'Lezione ' + l.n + ' di ' + TOT + (modName(l) ? ' · ' + modName(l) : '');
    let h = '<div class="imp-top"><span class="small muted">' + esc(meta) + '</span>' + (opt.top || '') + '</div>';
    h += '<h1 class="imp-title">' + esc(txt(l.titolo)) + '</h1>';
    h += '<p class="imp-idea">' + esc(txt(l.idea)) + '</p>';
    if (txt(l.perche)) h += '<div><h3>Perché succede</h3><p>' + esc(l.perche) + '</p></div>';
    const prova = l.prova && txt(l.prova.testo) ? l.prova : null;
    if (prova) {
      const tool = TOOLS[prova.strumento];
      h += '<div class="hint imp-prova"><b>Prova oggi</b><p>' + esc(prova.testo) + '</p>' +
        (tool ? btn('imp_tool', tool[0], 'soft block', ' data-v="' + esc(prova.strumento) + '"') : '') + '</div>';
    }
    const ap = Array.isArray(l.approfondimento) ? l.approfondimento.filter(function (x) { return x && typeof x === 'object' ? (txt(x.h) || txt(x.p)) : txt(x); }) : [];
    if (ap.length) {
      h += '<details class="imp-more"><summary>Per saperne di più</summary>' + ap.map(function (x) {
        if (x && typeof x === 'object') return (txt(x.h) ? '<h4>' + esc(x.h) + '</h4>' : '') + (txt(x.p) ? '<p>' + esc(x.p) + '</p>' : '');
        return '<p>' + esc(x) + '</p>';
      }).join('') + '</details>';
    }
    if (txt(l.fonte)) h += '<p class="small muted imp-fonte">' + esc(/^fonte/i.test(l.fonte) ? l.fonte : 'Fonte: ' + l.fonte) + '</p>';
    h += '<div><button class="chip" data-a="imp_utile" data-id="' + l.n + '" aria-pressed="' + (o.utile[l.n] ? 'true' : 'false') + '">Mi è utile</button></div>';
    return h;
  }

  function esitoHtml(l) {
    return '<div class="hint imp-esito"><b>Com’è andata?</b>' +
      '<p class="small" style="margin:6px 0 10px">La prova della lezione “' + esc(txt(l.titolo)) + '”: ' + esc(txt(l.prova.testo)) + '</p>' +
      '<div class="cluster">' +
      btn('imp_esito', 'Sì', 'soft sm', ' data-id="' + l.n + '" data-v="si"') +
      btn('imp_esito', 'Un po’', 'soft sm', ' data-id="' + l.n + '" data-v="unpo"') +
      btn('imp_esito', 'No', 'soft sm', ' data-id="' + l.n + '" data-v="no"') +
      btn('imp_esito', 'Non l’ho provato', 'soft sm', ' data-id="' + l.n + '" data-v="non"') + '</div></div>';
  }

  let ripOpen = null;   // lezione di cui hai già toccato «Mostra la risposta» (non persistente)
  function ripHtml(l) {
    const shown = ripOpen === l.n;
    return '<div class="group imp-rip"><h3>Ripasso veloce</h3>' +
      '<p class="small muted" style="margin:2px 0 8px">Dalla lezione ' + l.n + ': ' + esc(txt(l.titolo)) + '</p>' +
      '<p class="imp-q">' + esc(l.ripasso.domanda) + '</p>' +
      (shown ? '<p class="imp-a">' + esc(txt(l.ripasso.risposta)) + '</p>' + btn('imp_ripok', 'Ok', 'block', ' data-id="' + l.n + '"')
        : btn('imp_ripshow', 'Mostra la risposta', 'soft block', ' data-id="' + l.n + '"')) + '</div>';
  }

  /* ---------- schermate ---------- */
  P.screens.impara = {
    render() {
      advance();
      const today = P.ymd(), o = I();
      const top = '<button class="btn ghost sm" data-a="imp_lib">Biblioteca</button>';
      if (!lez().length) {
        return '<div class="head"><div><h1>Impara</h1><p class="sub muted">Le lezioni arrivano a breve.</p></div>' + top + '</div>';
      }
      let h = '';
      const ask = askEsito(today);
      if (ask) h += esitoHtml(ask);
      if (finished() && o.letta[TOT] < today) {
        const r = pickRd(today);
        h += '<div class="head"><div><h1>Ripasso del giorno</h1><p class="sub muted">Hai finito il percorso. Ogni giorno una lezione da rivedere.</p></div>' + top + '</div>';
        if (r) {
          h += lessonHtml(r, {});
          if (r.ripasso && txt(r.ripasso.domanda)) {
            h += '<div class="group imp-rip"><h3>Prova a ricordare</h3><p class="imp-q">' + esc(r.ripasso.domanda) + '</p>' +
              (rdOpen === r.n ? '<p class="imp-a">' + esc(txt(r.ripasso.risposta)) + '</p>' : btn('imp_rdshow', 'Mostra la risposta', 'soft block', ' data-id="' + r.n + '"')) + '</div>';
          }
        }
      } else {
        const l = byN(o.cur);
        if (!l) {
          h += '<div class="head"><div><h1>Impara</h1><p class="sub muted">La lezione ' + o.cur + ' non è ancora arrivata.</p></div>' + top + '</div>';
        } else {
          h += lessonHtml(l, { top: top });
          if (o.letta[l.n] === today) {
            h += '<div class="hint imp-next"><b>Letta.</b> A domani per la prossima.</div>';
          } else {
            h += btn('imp_read', 'L’ho letta', 'block', ' data-id="' + l.n + '"');
          }
        }
      }
      const rip = dueRip(today);
      if (rip) h += ripHtml(rip);
      return h;
    },
    after() { if (P.timer && P.timer.parkCheck) P.timer.parkCheck(); }
  };
  let rdOpen = null;

  P.screens['impara/biblioteca'] = {
    render() {
      const o = I();
      let h = '<button class="back" data-a="imp_home">‹ Impara</button>' +
        '<div class="head"><div><h1>Biblioteca</h1><p class="sub muted">Le lezioni che hai letto, per modulo. Le altre arrivano con il tempo.</p></div></div>';
      const ls = lez();
      Object.keys(MODULI).forEach(function (m) {
        const items = ls.filter(function (l) { return String(l.modulo) === m; });
        if (!items.length) return;
        h += '<div class="group"><h3>' + esc(m + '. ' + MODULI[m]) + '</h3><div class="stack" style="margin-top:8px">' + items.map(function (l) {
          return o.letta[l.n]
            ? '<button class="opt" data-a="imp_open" data-id="' + l.n + '"><span>' + l.n + '. ' + esc(txt(l.titolo)) + '</span><span aria-hidden="true">›</span></button>'
            : '<div class="opt imp-lock" aria-disabled="true">' + l.n + '. ' + esc(txt(l.titolo)) + '</div>';
        }).join('') + '</div></div>';
      });
      return h;
    }
  };
  P.screens['impara/lezione'] = {
    render() {
      const n = P.ui.params && +P.ui.params.n;
      const l = byN(n);
      if (!l || !I().letta[n]) return '<button class="back" data-a="imp_lib">‹ Biblioteca</button><p class="muted">Questa lezione non è ancora disponibile.</p>';
      return '<button class="back" data-a="imp_lib">‹ Biblioteca</button>' + lessonHtml(l, {});
    }
  };

  /* ---------- azioni ---------- */
  const A = P.actions;
  A.imp_home = () => P.go('impara');
  A.imp_lib = () => P.go('impara', 'biblioteca');
  A.imp_open = (el) => P.go('impara', 'lezione', { n: +el.dataset.id });
  A.imp_tool = (el) => { const t = TOOLS[el.dataset.v]; if (t) t[1](); };
  A.imp_read = (el) => {
    const n = +el.dataset.id, o = I(), today = P.ymd();
    if (n !== o.cur || o.letta[n]) return;
    o.letta[n] = today;
    o.rip[n] = { step: 0, next: P.addDays(today, 3) };
    P.save();
    P.toast('Segnata come letta.');
    P.render();
  };
  A.imp_utile = (el) => {
    const n = +el.dataset.id, o = I();
    if (o.utile[n]) delete o.utile[n]; else o.utile[n] = true;
    P.save();
    P.render();
  };
  A.imp_esito = (el) => {
    const n = +el.dataset.id, o = I();
    if (['si', 'unpo', 'no', 'non'].indexOf(el.dataset.v) < 0) return;
    o.esito[n] = el.dataset.v;
    P.save();
    P.render();
  };
  A.imp_ripshow = (el) => { ripOpen = +el.dataset.id; P.render(); };
  A.imp_ripok = (el) => {
    const n = +el.dataset.id, o = I(), r = o.rip[n], today = P.ymd();
    if (!r || typeof r !== 'object') return;
    r.step = Math.min(3, (+r.step || 0) + 1);
    r.next = r.step === 1 ? P.addDays(today, 10) : r.step === 2 ? P.addDays(today, 30) : null;
    o.ultimoRip = today;
    ripOpen = null;
    P.save();
    P.toast('Ripasso fatto.');
    P.render();
  };
  A.imp_rdshow = (el) => { rdOpen = +el.dataset.id; P.render(); };

  /* ---------- interfaccia verso altri moduli ---------- */
  // Giorni in cui avvisare (promemoria della lezione): mai quelli in cui la lezione è già letta; il titolo c'è se la lezione è nota.
  function plan(days) {
    const today = P.ymd(), o = I(), out = [];
    if (o.letta[TOT]) return out;
    const cur = curFor(today);
    const readToday = o.letta[cur] === today;
    const next = readToday ? cur + 1 : cur;
    if (next > TOT) return out;
    const l = byN(next);
    for (let i = readToday ? 1 : 0; i < days; i++) {
      out.push({ date: P.addDays(today, i), title: l ? txt(l.titolo) : null });
    }
    return out;
  }
  function setOra(v) {
    const o = I();
    o.ora = (typeof v === 'string' && HHMM.test(v)) ? v : null;
    P.save();
  }
  P.impara = { state: I, plan: plan, setOra: setOra, tools: TOOLS, curFor: curFor, pickRd: pickRd };
})();
