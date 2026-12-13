/* ---------- stockage ---------- */
const KEY = 'codeTonJeu_v1';
const DB = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
DB.eleves = DB.eleves || {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
const me = () => DB.eleves[DB.current];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = s => document.querySelector(s);
const app = () => $('#app');
let games = [];
function killGames() { games.forEach(g => g.destroy()); games = []; }
function makeGame(canvas, type, cfg, opts) { const g = new Game(canvas, type, cfg, opts); canvas._game = g; games.push(g); g.start(); return g; }

function progress(jeu) {
  const e = me(); e.progress = e.progress || {};
  if (!e.progress[jeu] || e.progress[jeu].v !== 2) e.progress[jeu] = { v: 2, step: 0, done: {}, mods: {}, choix: {} };
  return e.progress[jeu];
}
function bonPatch(jeu, k) {
  const s = GAMES[jeu].steps[k];
  if (s.libre) { const e = me(), ch = e && e.progress && e.progress[jeu] && e.progress[jeu].choix; return s.props[(ch && ch[k]) ?? 0].patch; }
  return s.props.find(p => p.ok).patch;
}
function fullCfg(jeu) { const G = GAMES[jeu]; const c = { ...G.base }; G.steps.forEach((s, k) => Object.assign(c, bonPatch(jeu, k))); return c; }
function expectedCfg(jeu, i) { const G = GAMES[jeu]; const c = { ...G.base }; for (let k = 0; k <= i; k++) Object.assign(c, bonPatch(jeu, k)); return c; }
function studentCfg(jeu, i, prop) {
  const G = GAMES[jeu], P = progress(jeu); const c = { ...G.base };
  for (let k = 0; k < i; k++) Object.assign(c, bonPatch(jeu, k));
  Object.assign(c, P.mods);
  if (prop) { Object.assign(c, prop.patch); }
  return c;
}
function seededOrder(seed, n) {
  let h = 2166136261; for (const ch of seed) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 1274126177); const j = Math.abs(h) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------- scores en ligne (n8n) ---------- */
const API = 'https://n8n.srv999617.hstgr.cloud/webhook/';
DB.queue = DB.queue || [];
function envoyer(jeu, type, score, etoiles = 0) {
  const e = me(); if (!e) return;
  DB.queue.push({ t: 'ctj2026', classe: e.classe, eleve: `${e.prenom} ${e.initiale}`, jeu, type, score, etoiles });
  save(); flush();
}
let flushing = false;
async function flush() {
  if (flushing || !DB.queue.length) return; flushing = true;
  while (DB.queue.length) {
    const q = DB.queue[0];
    try {
      const r = await fetch(API + 'code-ton-jeu-score?' + new URLSearchParams(q), { mode: 'cors' });
      if (!r.ok && r.status !== 500) break;   // 500 = refusé par la validation : on l'abandonne
      DB.queue.shift(); save();
    } catch (err) { break; }
  }
  flushing = false;
}
setInterval(flush, 30000);

/* ---------- rendu des blocs ---------- */
function fmt(t, cfg, editable, params) {
  let s = esc(t);
  s = s.replace(/\{(\w+)\}/g, (_, p) => {
    const r = (params && params[p]) || [-999, 999];
    if (r[0] === 'texte') return editable ? `<input class="pin txt" type="text" data-p="${p}" maxlength="${r[2]}" value="${esc(cfg[p])}" title="${esc(r[1])}">`
      : `<span class="val">${esc(cfg[p])}</span>`;
    return editable ? `<input class="pin" type="number" step="any" data-p="${p}" min="${r[0]}" max="${r[1]}" value="${cfg[p]}" title="${esc(r[2] || '')}">`
      : `<span class="val">${esc(cfg[p])}</span>`;
  });
  s = s.replace(/\(\((.*?)\)\)/g, '<span class="val">$1</span>');
  s = s.replace(/\[\[(.*?)\]\]/g, '<span class="rep">$1</span>');
  s = s.replace(/«(.*?)»/g, '<span class="hex op">$1</span>');
  s = s.replace(/&lt;&lt;(.*?)&gt;&gt;/g, '<span class="hex">$1</span>');
  return s;
}
function aide(t) { const a = AIDE.find(([re]) => re.test(t)); return a ? ` title="${esc(a[1])}"` : ''; }
function blocks(list, cfg, editable, params, ref) {
  const d = t => ref && !ref.has(t) ? ' diff' : '';
  return list.map(b => {
    if (b.in) {
      return `<div class="cblk c-${b.c}${d(b.t)}"><div class="chead"${aide(b.t)}>${fmt(b.t, cfg, editable, params)}</div>
        <div class="cin">${blocks(b.in, cfg, editable, params, ref)}</div>
        ${b.t2 ? `<div class="chead"${aide(b.t2)}>${fmt(b.t2, cfg, editable, params)}</div><div class="cin">${blocks(b.in2, cfg, editable, params, ref)}</div>` : ''}
        <div class="cfoot"></div></div>`;
    }
    const hat = b.c === 'event' && /^quand/.test(b.t) ? ' hat' : '';
    return `<div class="blk c-${b.c}${hat}${d(b.t)}"${aide(b.t)}>${fmt(b.t, cfg, editable, params)}</div>`;
  }).join('');
}

/* ---------- écrans ---------- */
function header(extra = '') {
  const e = me();
  return `<header><div class="logo">🧩 Code ton jeu</div><div class="who">${extra}
    ${e ? `<button class="ghost" onclick="viewClassement()">🏆 Classement</button><span class="badge">${esc(e.prenom)} ${esc(e.initiale)}. · ${esc(e.classe)}</span>
    <button class="ghost" onclick="logout()">Changer d'élève</button>` : ''}</div></header>`;
}

function viewLogin() {
  killGames();
  const C4 = ['4_PARK', '4_CAUS', '4_LERY', '4_GAMA', '4_DIAZ', '4_BART', '4_EGEE'], C3 = ['3_GOYA', '3_KLEE', '3_EOLE', '3_HALS'];
  app().innerHTML = header() + `<main class="center"><div class="card login">
    <h1>🧩 Code ton jeu</h1>
    <p class="lead">Joue à 3 jeux, choisis-en un, puis découvre son code étape par étape en trouvant le bon code parmi 3 !</p>
    <form id="f">
      <label>Ta classe<select name="classe" required><option value="">— choisis —</option>
        <optgroup label="4e">${C4.map(c => `<option>${c}</option>`).join('')}</optgroup>
        <optgroup label="3e">${C3.map(c => `<option>${c}</option>`).join('')}</optgroup></select></label>
      <label>Ton prénom<input name="prenom" required maxlength="20" autocomplete="off"></label>
      <label>Première lettre de ton nom<input name="initiale" required maxlength="1" pattern="[A-Za-zÀ-ÿ]" class="ini" autocomplete="off"></label>
      <button class="big">C'est parti ▶</button>
      <p class="small">Seuls ta classe, ton prénom et l'initiale de ton nom sont enregistrés, avec tes scores pour le classement de la classe.</p>
    </form></div></main>`;
  const f = $('#f');
  f.onsubmit = ev => {
    ev.preventDefault();
    const classe = f.classe.value;
    const prenom = f.prenom.value.replace(/[^A-Za-zÀ-ÿ' -]/g, '').trim().replace(/^./, c => c.toUpperCase());
    if (!prenom) { alert('Écris ton prénom avec des lettres.'); return; }
    const initiale = f.initiale.value.trim().toUpperCase();
    const k = `${classe}|${prenom.toLowerCase()}|${initiale}`;
    DB.eleves[k] = DB.eleves[k] || { classe, prenom, initiale, progress: {}, records: {} };
    DB.current = k; save(); viewHome();
  };
}
function logout() { DB.current = null; save(); viewLogin(); }

function viewHome() {
  killGames(); const e = me();
  app().innerHTML = header() + `<main><h2>Bonjour ${esc(e.prenom)} 👋</h2>
    <p class="lead">1. <b>Joue</b> aux 3 jeux. 2. <b>Choisis</b> celui que ton équipe préfère. 3. <b>Comprends son code</b> étape par étape : à chaque étape, trouve parmi 3 codes celui qui donne le bon résultat.</p>
    <div class="grid3">${Object.entries(GAMES).map(([id, G]) => {
      const P = (e.progress || {})[id]; const n = P && P.v === 2 ? Object.keys(P.done).length : 0, T = G.steps.length;
      return `<div class="card game" style="--c:${G.couleur}">
        <div class="thumb"><img src="assets/${FONDS[fullCfg(id).fond].fichier}" alt=""><span>${G.emoji}</span></div>
        <h3>${G.nom}</h3><p>${G.pitch}</p><p class="small">🎮 ${G.controles}</p>
        <p class="small">🏆 Ton record : <b>${(e.records || {})[id] ?? '—'}</b></p>
        ${P && P.v === 2 && P.valide ? `<p class="monjeu">⭐ Ton jeu : <b>« ${esc(P.titre)} »</b> <button class="sm" onclick="viewMonJeu('${id}')">▶ Y jouer</button></p>` : ''}
        <div class="row"><button class="ghost" onclick="viewPlay('${id}')">▶ Jouer</button>
        <button onclick="viewBuild('${id}')">${n >= T ? '🏆 Mon bilan' : n ? `Continuer (${n}/${T})` : '🛠 Comprendre ce jeu'}</button></div>
        ${n ? `<div class="bar"><i style="width:${n / T * 100}%"></i></div>` : ''}</div>`;
    }).join('')}</div></main>`;
}

function noticeHTML(lignes) {
  const t = ['🎯', '➕', '➖', '🎮', '⏱️'];
  return `<ol class="notice">${lignes.map((l, i) => `<li><span>${t[i] || '•'}</span>${esc(l)}</li>`).join('')}</ol>`;
}
function viewPlay(id) {
  killGames(); window.VITESSE = 1; window.REPERE = false;
  const G = GAMES[id], e = me(); e.records = e.records || {};
  const cfg = { ...G.base }; G.steps.forEach(s => { if (!s.libre) Object.assign(cfg, s.props.find(p => p.ok).patch); });
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <h2>${G.emoji} ${G.nom}</h2>
    <div class="jouer"><canvas id="cv" width="720" height="540" class="stage big"></canvas>
      <aside class="card"><h3>📜 Notice du jeu</h3>${noticeHTML(noticeAuto(id, cfg))}
        <p class="small">Clique d'abord sur le jeu pour l'activer.</p>
        <div class="row"><button onclick="viewBuild('${id}')">🛠 Comprendre ce jeu</button></div></aside></div></main>`;
  makeGame($('#cv'), id, cfg, { focus: true, record: e.records[id] ?? 0,
    onEnd: s => { if (e.records[id] === undefined || s > e.records[id]) { e.records[id] = s; save(); } envoyer(id, 'partie', s); } });
}

let ST = {};   // état de l'étape en cours
const OPT = { ralenti: false, repere: true };
function appliqueOptions() { window.VITESSE = OPT.ralenti ? 0.3 : 1; window.REPERE = OPT.repere; }
function toggleOpt(k) {
  OPT[k] = !OPT[k]; appliqueOptions();
  const b = document.getElementById('opt-' + k); if (b) { b.classList.toggle('on', OPT[k]); if (k === 'repere') b.textContent = OPT.repere ? '📐 Masquer le repère x/y' : '📐 Afficher le repère x/y'; }
}
function relancerTout() { games.forEach(g => g.start()); }

function viewBuild(id, i) {
  killGames(); const G = GAMES[id], P = progress(id);
  me().jeu = id; save(); appliqueOptions();
  if (i === undefined) i = Math.min(P.step, G.steps.length);
  if (i >= G.steps.length) return viewBilan(id);
  const step = G.steps[i]; const order = step.libre ? [0, 1, 2] : seededOrder(DB.current + id + i, 3);
  ST = { id, i, step, order, sel: null, ran: false, errors: (P.done[i] && P.done[i].errors) || 0, tried: new Set(), compare: false };
  const done = !!P.done[i];
  const dots = G.steps.map((s, k) => `<button class="dot ${P.done[k] ? 'ok' : ''} ${k === i ? 'cur' : ''}" ${k <= P.step ? '' : 'disabled'} onclick="viewBuild('${id}',${k})" title="${esc(s.titre)}">${k + 1}</button>`).join('');
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <div class="steps-top" style="--c:${G.couleur}"><div><span class="pill">Séance ${step.seance}</span> <b>${G.emoji} ${G.nom}</b></div><div class="dots">${dots}</div></div>
    <h2>Étape ${i + 1}/${G.steps.length} : ${step.titre}</h2>
    <div class="two">
      <section class="card"><h3>${step.libre ? '🖼️ Aperçu' : '🎯 Ce que tu dois obtenir'}</h3><p class="but">${step.but}</p>
        <canvas id="cvA" width="480" height="360" class="stage"></canvas><p class="small">Lutin concerné : <b>${step.lutin}</b> · Tu peux tester le modèle (clic, flèches).</p></section>
      <section class="card"><h3>🕹️ Ton jeu</h3><p class="but" id="tonmsg">Choisis un code ci-dessous puis clique sur <b>▶ Exécuter</b>.</p>
        <canvas id="cvB" width="480" height="360" class="stage"></canvas><div id="fb"></div></section>
    </div>
    <div class="tools card">
      <span class="small"><b>Outils pour observer :</b></span>
      <button id="opt-ralenti" class="ghost sm ${OPT.ralenti ? 'on' : ''}" onclick="toggleOpt('ralenti')" title="Tout va 3 fois moins vite">🐢 Ralenti</button>
      <button id="opt-repere" class="ghost sm ${OPT.repere ? 'on' : ''}" onclick="toggleOpt('repere')" title="Axes x et y, et position des lutins">${OPT.repere ? '📐 Masquer le repère x/y' : '📐 Afficher le repère x/y'}</button>
      <button class="ghost sm" onclick="relancerTout()" title="Recommence le modèle et ton jeu en même temps">🔁 Relancer les deux</button>
      ${step.libre ? '' : `<button id="btn-cmp" class="ghost sm" onclick="comparer()" disabled title="Disponible après ton premier essai">🔍 Comparer A, B et C</button>`}
      <span class="small">💡 Survole un bloc pour savoir ce qu'il fait.</span>
    </div>
    <section class="card" id="cmp" hidden></section>
    <section class="card"><h3>🧩 ${step.libre ? (step.props[0].patch.fond ? 'Quel fond veux-tu ?' : 'Quels lutins veux-tu ?') : 'Quel code donne ce résultat ?'} <span class="small">${step.libre ? '(tous les choix sont bons)' : '(un seul est le bon)'}</span></h3>
      ${step.aide ? `<div class="aide">${step.aide}</div>` : ''}
      <div class="props" id="props"></div>
      <div class="row"><button id="run" class="big" disabled onclick="run()">▶ Exécuter mon choix</button></div>
    </section>
    <section class="card" id="edit" hidden></section>
  </main>`;
  renderProps(false);
  const exp = step.libre ? studentCfg(id, i, null) : expectedCfg(id, i);
  ST.gA = makeGame($('#cvA'), id, exp, {});
  ST.gB = makeGame($('#cvB'), id, studentCfg(id, i, null), {});
  if (done) { pick(step.libre ? (P.choix?.[i] ?? 0) : step.props.findIndex(p => p.ok)); run(true); }
}
function renderProps(montrerDiff) {
  const { step, order, id } = ST, G = GAMES[id];
  const bon = step.props.find(p => p.ok);
  const ref = montrerDiff && !step.libre ? texteBlocs(bon.blocks) : null;
  $('#props').innerHTML = order.map((k, n) => {
    const p = step.props[k], cls = ST.sel === k ? (montrerDiff ? (p.ok ? 'good' : 'bad') : 'sel') : (montrerDiff && !p.ok ? 'bad' : (montrerDiff && p.ok ? 'good' : ''));
    const apercu = !step.libre ? '' : p.patch.fond ? `<img class="fondmini" src="assets/${FONDS[p.patch.fond].fichier}" alt="">`
      : `<div class="packmini">${imagesPack(id, p.patch.lutins).map(n => `<img src="assets/${n}.svg" alt="">`).join('')}</div><div class="packnom">${PACKS[id][p.patch.lutins].nom}</div>`;
    const pq = montrerDiff && !p.ok && p.pourquoi ? `<p class="pq">❌ ${p.pourquoi}</p>` : '';
    return `<div class="prop ${cls}" data-k="${k}" ${montrerDiff ? '' : `onclick="pick(${k})"`}><div class="plabel">${'ABC'[n]}</div>
      ${apercu}<div class="stack">${blocks(p.blocks, G.base, false, null, p.ok ? null : ref)}</div>${pq}</div>`;
  }).join('');
}
function imagesPack(jeu, k) {
  const p = PACKS[jeu][k];
  if (jeu === 'plage') return [p.filet, ...p.dechets, p.protege];
  if (jeu === 'carnaval') return p.notes;
  return [p.joueur[0], p.bonnes[0], p.mauvaises[0], p.remarques[0]];
}
function texteBlocs(list, out = new Set()) { list.forEach(b => { out.add(b.t); if (b.t2) out.add(b.t2); if (b.in) texteBlocs(b.in, out); if (b.in2) texteBlocs(b.in2, out); }); return out; }
function pick(k) {
  ST.sel = k; document.querySelectorAll('.prop').forEach(d => d.classList.toggle('sel', +d.dataset.k === k));
  $('#run').disabled = false;
  if (ST.step.libre && ST.gA) { ST.gA.cfg = studentCfg(ST.id, ST.i, ST.step.props[k]); ST.gA.start(); }
}
function run(silent) {
  const { id, i, step } = ST, prop = step.props[ST.sel], P = progress(id);
  ST.gB.cfg = studentCfg(id, i, prop); ST.gB.start(); ST.gB.focus = true; ST.ran = true;
  const cmp = $('#btn-cmp'); if (cmp) cmp.disabled = false;
  const letter = 'ABC'[ST.order.indexOf(ST.sel)];
  if (prop.ok) {
    if (step.libre) { P.choix = P.choix || {}; P.choix[i] = ST.sel; }
    if (!P.done[i]) { P.done[i] = { errors: ST.errors }; P.step = Math.max(P.step, i + 1); }
    save();
    const st = Math.max(1, 3 - P.done[i].errors);
    $('#tonmsg').innerHTML = !step.libre ? `Code <b>${letter}</b> exécuté.` : prop.patch.fond ? `Fond <b>${FONDS[prop.patch.fond].nom}</b> choisi.` : `Lutins <b>${PACKS[id][prop.patch.lutins].nom}</b> choisis.`;
    $('#fb').innerHTML = step.libre ? `<div class="fb ok">✅ <b>${prop.patch.fond ? 'C\'est ton décor !' : 'Ce sont tes lutins !'}</b> Tu pourras changer en revenant à cette étape. À la fin, on vérifiera que tout va bien avec le titre de ton jeu.</div>`
      : `<div class="fb ok">✅ <b>Bravo !</b> Ton jeu fait la même chose que le modèle. ${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}
        <br><span class="small">Regarde les codes A, B, C : les blocs <span class="diffex">entourés en rouge</span> sont ceux qui changent tout.</span></div>`;
    renderProps(true);
    $('#run').hidden = true;
    showEdit();
  } else {
    if (!ST.tried.has(ST.sel)) { ST.errors++; ST.tried.add(ST.sel); }
    $('#tonmsg').innerHTML = `Code <b>${letter}</b> exécuté.`;
    $('#fb').innerHTML = `<div class="fb ko">👀 <b>Compare les deux jeux.</b> Qu'est-ce qui est différent ?
      <div class="indices"><button class="ghost sm" onclick="this.parentNode.nextElementSibling.hidden=false;this.parentNode.remove()">Voir l'explication</button>
      <button class="ghost sm" onclick="comparer()">🔍 Voir les 3 codes en même temps</button></div>
      <p hidden>❌ ${prop.pourquoi}<br><b>Essaie un autre code.</b></p></div>`;
    document.querySelector(`.prop[data-k="${ST.sel}"]`).classList.add('bad');
  }
}
let cmpGames = [];
function comparer() {
  const { id, i, step, order } = ST, box = $('#cmp');
  cmpGames.forEach(g => { g.destroy(); games = games.filter(x => x !== g); }); cmpGames = [];
  if (ST.compare) { ST.compare = false; box.hidden = true; return; }
  ST.compare = true; box.hidden = false;
  box.innerHTML = `<h3>🔍 Les 3 codes en même temps <button class="ghost sm" onclick="comparer()">Fermer</button></h3>
    <p class="small">Chaque petit écran fait tourner un des codes. Lequel ressemble au modèle ?</p>
    <div class="cmp3">${order.map((k, n) => `<div><div class="cmplabel">Code ${'ABC'[n]}</div><canvas id="cmp${n}" width="480" height="360" class="stage"></canvas></div>`).join('')}</div>`;
  order.forEach((k, n) => cmpGames.push(makeGame($('#cmp' + n), id, studentCfg(id, i, step.props[k]), {})));
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function showEdit() {
  const { id, i, step } = ST, G = GAMES[id], prop = step.libre ? step.props[ST.sel] : step.props.find(p => p.ok);
  const cfg = studentCfg(id, i, prop);
  const hasP = step.params && Object.keys(step.params).length;
  const last = i === G.steps.length - 1;
  $('#edit').hidden = false;
  $('#edit').innerHTML = `<h3>✏️ Ton code ${hasP ? '— change les valeurs et les textes jaunes, puis relance' : ''}</h3>
    <div class="two"><div class="stack big">${blocks(prop.blocks, cfg, true, step.params)}</div>
    <div>${hasP ? `<p>Change un nombre ou un texte dans les cases jaunes, puis <b>Relancer</b> pour voir la différence dans « Ton jeu ».</p>
      <ul class="small">${Object.entries(step.params).map(([p, r]) => r[0] === 'texte' ? `<li><b>${r[1]}</b> : texte libre (${r[2]} caractères max)</li>` : `<li><b>${r[2]}</b> : entre ${r[0]} et ${r[1]}</li>`).join('')}</ul>
      <div class="row"><button onclick="applyMods()">🔁 Relancer avec mes valeurs</button><button class="ghost" onclick="resetMods()">Valeurs d'origine</button></div>
      <p class="small">🧪 Défi : essaie une valeur très petite, puis très grande. Qu'est-ce qui change ?</p>`
      : `<p>${step.libre ? 'Tu peux revenir à cette étape plus tard pour changer.' : 'Pas de valeur à modifier ici. Survole chaque bloc pour revoir son rôle.'}</p>`}
      <div class="row"><button class="big" onclick="viewBuild('${id}',${i + 1})">${last ? '🏆 Voir mon jeu terminé' : 'Étape suivante →'}</button></div></div></div>`;
}
function applyMods() {
  const { id, i, step } = ST, P = progress(id);
  document.querySelectorAll('#edit .pin').forEach(inp => {
    const r = step.params[inp.dataset.p];
    if (r[0] === 'texte') { const t = inp.value.replace(/\s+/g, ' ').trim().slice(0, r[2]) || GAMES[id].base[inp.dataset.p]; inp.value = t; P.mods[inp.dataset.p] = t; return; }
    let v = parseFloat(inp.value);
    if (isNaN(v)) v = GAMES[id].base[inp.dataset.p];
    v = Math.max(r[0], Math.min(r[1], v)); inp.value = v; P.mods[inp.dataset.p] = v;
  });
  if (P.mods.zoneBas !== undefined && P.mods.zoneHaut !== undefined && P.mods.zoneBas >= P.mods.zoneHaut) P.mods.zoneHaut = P.mods.zoneBas + 20;
  save(); ST.gB.cfg = studentCfg(id, i, step.props.find(p => p.ok)); ST.gB.start(); ST.gB.focus = true;
  $('#fb').innerHTML = `<div class="fb info">🔁 Ton jeu tourne avec tes valeurs ; le modèle garde les valeurs d'origine. Qu'est-ce qui a changé ?</div>`;
}
function resetMods() {
  const { id, step } = ST, P = progress(id);
  Object.keys(step.params).forEach(p => delete P.mods[p]); save(); showEdit(); applyMods();
}

function viewBilan(id) {
  killGames(); window.VITESSE = 1; window.REPERE = false;
  const G = GAMES[id], P = progress(id), e = me(); e.records = e.records || {};
  const stars = G.steps.map((s, k) => P.done[k] ? Math.max(1, 3 - P.done[k].errors) : 0);
  const tot = stars.reduce((a, b) => a + b, 0), max = G.steps.length * 3;
  if (P.sent !== tot) { P.sent = tot; save(); envoyer(id, 'construction', tot, tot); }
  const cfg = studentCfg(id, G.steps.length, null);
  const mods = Object.entries(P.mods);
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <h2>🏆 ${G.emoji} ${G.nom} : ton jeu est terminé !</h2>
    <div class="two"><section class="card"><h3>🕹️ Ton jeu (avec ton décor et tes modifications)</h3>
      <canvas id="cv" width="480" height="360" class="stage"></canvas>
      <p class="small">Fais-le tester par une autre équipe : notez son score et ce qu'elle en pense. Fin de partie : ESPACE pour rejouer.</p></section>
    <section class="card"><h3>📋 Mon bilan</h3>
      <p><b>${esc(e.prenom)} ${esc(e.initiale)}.</b> · ${esc(e.classe)} · ${new Date().toLocaleDateString('fr-FR')}</p>
      <table class="tab">${G.steps.map((s, k) => `<tr><td>${k + 1}. ${s.titre}</td><td>${'⭐'.repeat(stars[k])}${'☆'.repeat(3 - stars[k])}</td></tr>`).join('')}</table>
      <p class="score">Total : <b>${tot} / ${max} ⭐</b></p>
      <p>🖼️ Décor : <b>${FONDS[cfg.fond]?.nom || '—'}</b> · ${mods.length ? '✏️ Mes modifications : ' + mods.map(([k, v]) => `<code>${k} = ${v}</code>`).join(' ') : 'Aucune valeur modifiée.'}</p>
      <h4>🔄 Test croisé (par l'autre équipe)</h4>
      <div class="test"><label>Score obtenu <input type="number" id="ts" value="${P.test?.score ?? ''}"></label>
        <label>Le jeu marche ? <select id="tm"><option></option><option ${P.test?.marche === 'oui' ? 'selected' : ''}>oui</option><option ${P.test?.marche === 'presque' ? 'selected' : ''}>presque</option><option ${P.test?.marche === 'non' ? 'selected' : ''}>non</option></select></label>
        <label>Difficulté <select id="td"><option></option>${['trop facile', 'bien', 'trop dur'].map(o => `<option ${P.test?.diff === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <label class="wide">Un bug ou une idée d'amélioration <input id="tc" maxlength="120" value="${esc(P.test?.com ?? '')}"></label>
        <button onclick="saveTest('${id}')">Enregistrer le test</button></div>
      <p class="small">📸 Montre cet écran au professeur.</p>
      <div class="row"><button class="ghost" onclick="viewBuild('${id}',0)">Revoir les étapes</button></div></section></div>
    <section class="card perso">
      <h3>🏷️ Dernière étape : donne un titre à ton jeu et écris sa notice</h3>
      <p class="small">La notice est pré-remplie avec les valeurs de TON code. Adapte-la avec tes mots, puis vérifie que tout est cohérent avant de valider.</p>
      <label class="titre">Titre de ton jeu<input id="jtitre" maxlength="40" value="${esc(P.titre || '')}" placeholder="ex. Les gardiens de la plage"></label>
      <div class="lignes">${(P.notice || noticeAuto(id, cfg)).map((l, i) => `<label>${['🎯 But', '➕ Comment gagner', '➖ Comment perdre', '🎮 Maniement', '⏱️ Fin de partie'][i]}
        <input class="nligne" maxlength="140" value="${esc(l)}"></label>`).join('')}</div>
      <div class="row"><button class="ghost" onclick="noticeParDefaut('${id}')">↺ Notice d'après mon code</button>
        <button onclick="verifier('${id}')">🔍 Vérifier la cohérence</button>
        <button class="big" onclick="validerJeu('${id}')">✅ Valider mon jeu</button></div>
      <div id="verif"></div>
    </section></main>`;
  makeGame($('#cv'), id, cfg, { focus: true, record: e.records[id] ?? 0 });
  if (P.titre) verifier(id);
}
const sansAccent = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function lireNotice() { return [...document.querySelectorAll('.nligne')].map(i => i.value.replace(/\s+/g, ' ').trim()); }
function noticeParDefaut(id) {
  const cfg = studentCfg(id, GAMES[id].steps.length, null);
  noticeAuto(id, cfg).forEach((l, i) => { document.querySelectorAll('.nligne')[i].value = l; });
  verifier(id);
}
function analyse(id) {
  const G = GAMES[id], cfg = studentCfg(id, G.steps.length, null);
  const titre = $('#jtitre').value.trim(), notice = lireNotice();
  const fondT = FOND_THEME[cfg.fond], pack = PACKS[id][cfg.lutins], packT = pack.theme;
  const out = [], T = k => THEMES[k].nom;
  // 1. décor et lutins
  if (fondT === 'arcade' || fondT === packT) out.push(['ok', `Ton décor <b>${FONDS[cfg.fond].nom}</b> et tes lutins <b>${pack.nom}</b> vont bien ensemble.`]);
  else out.push(['warn', `Ton décor <b>${FONDS[cfg.fond].nom}</b> évoque ${T(fondT)}, mais tes lutins <b>${pack.nom}</b> évoquent ${T(packT)} : ils ne racontent pas la même histoire.
    <button class="ghost sm" onclick="viewBuild('${id}',0)">Changer le décor</button> <button class="ghost sm" onclick="viewBuild('${id}',1)">Changer les lutins</button> (ou garde ce mélange si c'est voulu !)`]);
  // 2. titre
  const tn = sansAccent(titre);
  const trouves = Object.keys(THEMES).filter(k => THEMES[k].mots.some(m => tn.includes(m)));
  if (titre.length < 3) out.push(['warn', 'Ton jeu n\'a pas encore de titre (3 caractères minimum).']);
  else if (trouves.includes(packT) || trouves.includes(fondT)) out.push(['ok', `Ton titre « ${esc(titre)} » parle de ${T(trouves.includes(packT) ? packT : fondT)}, comme ton jeu.`]);
  else if (trouves.length) out.push(['warn', `Ton titre parle de ${trouves.map(T).join(' et ')}, mais ton jeu montre ${T(packT)}. Change le titre, ou change tes lutins / ton décor.`]);
  else out.push(['info', `Ton titre ne dit pas de quoi parle le jeu. Idée : ajoute un mot comme « ${THEMES[packT].exemples.join(' », « ')} ».`]);
  // 3. notice : lignes remplies et chiffres fidèles au code
  if (notice.some(l => l.length < 5)) out.push(['warn', 'Une ligne de la notice est vide ou trop courte.']);
  const txt = notice.join(' ').replace(/−/g, '-');
  for (const [nom, v] of chiffresCles(id, cfg)) {
    const ok = txt.includes(String(v)) || (v < 0 && new RegExp('(^|[^0-9])' + Math.abs(v) + '([^0-9]|$)').test(txt) && /perd|moins|retir|enl/.test(sansAccent(txt)));
    out.push(ok ? ['ok', `La notice indique bien ${nom} (${v}).`] : ['warn', `La notice ne donne pas ${nom} : dans ton code, c'est <b>${v}</b>.`]);
  }
  return out;
}
function verifier(id) {
  const res = analyse(id), nb = res.filter(r => r[0] === 'warn').length;
  $('#verif').innerHTML = `<ul class="verif">${res.map(([t, m]) => `<li class="${t}">${{ ok: '✅', warn: '⚠️', info: '💡' }[t]} ${m}</li>`).join('')}</ul>
    <p class="${nb ? 'small' : 'fb ok'}">${nb ? `${nb} point(s) à revoir avant de valider.` : '🎉 Tout est cohérent : ton jeu est prêt !'}</p>`;
  return nb;
}
function validerJeu(id) {
  const P = progress(id), nb = verifier(id);
  if (nb && !confirm(`Il reste ${nb} point(s) à revoir. Valider quand même ?`)) return;
  P.titre = $('#jtitre').value.trim() || GAMES[id].nom; P.notice = lireNotice(); P.valide = true; save();
  $('#verif').insertAdjacentHTML('beforeend', `<div class="fb ok">✅ Jeu validé ! <button onclick="viewMonJeu('${id}')">▶ Jouer à « ${esc(P.titre)} »</button></div>`);
}
function viewMonJeu(id) {
  killGames(); window.VITESSE = 1; window.REPERE = false;
  const G = GAMES[id], P = progress(id), cfg = studentCfg(id, G.steps.length, null);
  P.recordPerso = P.recordPerso || 0;
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <h2>⭐ ${esc(P.titre || G.nom)} <span class="small">— le jeu de ${esc(me().prenom)} ${esc(me().initiale)}. (${esc(me().classe)})</span></h2>
    <div class="jouer"><canvas id="cv" width="720" height="540" class="stage big"></canvas>
      <aside class="card"><h3>📜 Notice</h3>${noticeHTML(P.notice || noticeAuto(id, cfg))}
        <p class="small">Clique d'abord sur le jeu pour l'activer.</p>
        <div class="row"><button class="ghost" onclick="viewBilan('${id}')">✏️ Modifier titre et notice</button></div></aside></div></main>`;
  makeGame($('#cv'), id, cfg, { focus: true, record: P.recordPerso, onEnd: sc => { if (sc > P.recordPerso) { P.recordPerso = sc; save(); } } });
}
function saveTest(id) {
  progress(id).test = { score: $('#ts').value, marche: $('#tm').value, diff: $('#td').value, com: $('#tc').value }; save();
  const b = event.target; b.textContent = '✅ Enregistré'; setTimeout(() => b.textContent = 'Enregistrer le test', 1500);
}

async function viewClassement(onglet = 'classes') {
  killGames(); const e = me();
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main><h2>🏆 Classement</h2>
    <div class="tabs">${[['classes', '🏫 Ligue des classes'], ['records', '🎮 Records par jeu'], ['maclasse', '👥 Ma classe']].map(([k, t]) =>
      `<button class="${k === onglet ? '' : 'ghost'}" onclick="viewClassement('${k}')">${t}</button>`).join('')}</div>
    <div class="card" id="cl"><p>Chargement…</p></div></main>`;
  let d;
  try { const r = await fetch(API + 'code-ton-jeu-classement', { mode: 'cors' }); d = await r.json(); }
  catch (err) { $('#cl').innerHTML = '<p>⚠️ Classement injoignable pour le moment. Réessaie plus tard.</p>'; return; }
  const med = i => ['🥇', '🥈', '🥉'][i] || (i + 1);
  let h = '';
  if (onglet === 'classes') {
    h = `<p class="small">Points = total des étoiles gagnées en comprenant les jeux (3 ⭐ par étape réussie du premier coup).</p>
      <table class="tab"><tr><th></th><th>Classe</th><th>⭐ Étoiles</th><th>Joueurs</th><th>⭐ / joueur</th><th>Meilleur score</th></tr>
      ${d.classes.map((c, i) => `<tr class="${e && c.classe === e.classe ? 'moi' : ''}"><td>${med(i)}</td><td><b>${esc(c.classe)}</b></td><td>${c.etoiles}</td><td>${c.joueurs}</td><td>${c.moyenne}</td><td>${c.meilleur ?? '—'}</td></tr>`).join('') || '<tr><td colspan="6">Pas encore de score.</td></tr>'}</table>`;
  } else if (onglet === 'records') {
    h = `<div class="grid3">${Object.entries(GAMES).map(([id, G]) => `<div><h3>${G.emoji} ${G.nom}</h3><table class="tab">
      ${(d.records[id] || []).map((r, i) => `<tr class="${e && r.eleve === e.prenom + ' ' + e.initiale && r.classe === e.classe ? 'moi' : ''}"><td>${med(i)}</td><td>${esc(r.eleve)}.</td><td class="small">${esc(r.classe)}</td><td><b>${r.score}</b></td></tr>`).join('') || '<tr><td>Pas encore de partie.</td></tr>'}
      </table></div>`).join('')}</div><p class="small">Seules les parties du mode « ▶ Jouer » comptent (règles normales).</p>`;
  } else {
    const liste = d.eleves.filter(x => e && x.classe === e.classe);
    h = `<h3>${esc(e ? e.classe : '')}</h3><table class="tab"><tr><th></th><th>Élève</th><th>⭐ Construction</th>${Object.values(GAMES).map(G => `<th>${G.emoji} record</th>`).join('')}</tr>
      ${liste.map((x, i) => `<tr class="${x.eleve === e.prenom + ' ' + e.initiale ? 'moi' : ''}"><td>${med(i)}</td><td>${esc(x.eleve)}.</td><td>${x.total}</td>${Object.keys(GAMES).map(k => `<td>${x.records[k] ?? '—'}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="6">Personne de ta classe n\'a encore de score.</td></tr>'}</table>`;
  }
  $('#cl').innerHTML = h + `<p class="small">Mis à jour : ${new Date(d.maj).toLocaleString('fr-FR')}</p>`;
}

loadImages().then(() => flush());
loadImages().then(() => { me() ? viewHome() : viewLogin(); });
