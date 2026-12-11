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
  return e.progress[jeu] = e.progress[jeu] || { step: 0, done: {}, mods: {}, mblock: {} };
}
function fullCfg(jeu) { const G = GAMES[jeu]; const c = { ...G.base }; G.steps.forEach(s => Object.assign(c, s.props.find(p => p.ok).patch)); return c; }
function expectedCfg(jeu, i) { const G = GAMES[jeu]; const c = { ...G.base }; for (let k = 0; k <= i; k++) Object.assign(c, G.steps[k].props.find(p => p.ok).patch); return c; }
function studentCfg(jeu, i, prop) {
  const G = GAMES[jeu], P = progress(jeu); const c = { ...G.base };
  for (let k = 0; k < i; k++) Object.assign(c, G.steps[k].props.find(p => p.ok).patch);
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
    return editable ? `<input class="pin" type="number" step="any" data-p="${p}" min="${r[0]}" max="${r[1]}" value="${cfg[p]}" title="${esc(r[2] || '')}">`
      : `<span class="val">${cfg[p]}</span>`;
  });
  s = s.replace(/\(\((.*?)\)\)/g, '<span class="val">$1</span>');
  s = s.replace(/\[\[(.*?)\]\]/g, '<span class="rep">$1</span>');
  s = s.replace(/«(.*?)»/g, '<span class="hex op">$1</span>');
  s = s.replace(/&lt;&lt;(.*?)&gt;&gt;/g, '<span class="hex">$1</span>');
  return s;
}
function blocks(list, cfg, editable, params) {
  return list.map(b => {
    if (b.in) {
      return `<div class="cblk c-${b.c}"><div class="chead">${fmt(b.t, cfg, editable, params)}</div>
        <div class="cin">${blocks(b.in, cfg, editable, params)}</div>
        ${b.t2 ? `<div class="chead">${fmt(b.t2, cfg, editable, params)}</div><div class="cin">${blocks(b.in2, cfg, editable, params)}</div>` : ''}
        <div class="cfoot"></div></div>`;
    }
    const hat = b.c === 'event' && /^quand/.test(b.t) ? ' hat' : '';
    return `<div class="blk c-${b.c}${hat}">${fmt(b.t, cfg, editable, params)}</div>`;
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
    <p class="lead">Joue à 3 jeux, choisis-en un, puis construis-le étape par étape en trouvant le bon code !</p>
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
    <p class="lead">1. <b>Joue</b> aux 3 jeux. 2. <b>Choisis</b> celui que ton équipe veut construire. 3. <b>Construis-le</b> étape par étape.</p>
    <div class="grid3">${Object.entries(GAMES).map(([id, G]) => {
      const P = (e.progress || {})[id]; const n = P ? Object.keys(P.done).length : 0;
      return `<div class="card game" style="--c:${G.couleur}">
        <div class="thumb"><img src="assets/${id}.${id === 'carnaval' ? 'png' : 'svg'}" alt=""><span>${G.emoji}</span></div>
        <h3>${G.nom}</h3><p>${G.pitch}</p><p class="small">🎮 ${G.controles}</p>
        <p class="small">🏆 Ton record : <b>${(e.records || {})[id] ?? '—'}</b></p>
        <div class="row"><button class="ghost" onclick="viewPlay('${id}')">▶ Jouer</button>
        <button onclick="viewBuild('${id}')">${n >= 6 ? '🏆 Mon bilan' : n ? `Continuer (${n}/6)` : '🛠 Construire ce jeu'}</button></div>
        ${n ? `<div class="bar"><i style="width:${n / 6 * 100}%"></i></div>` : ''}</div>`;
    }).join('')}</div></main>`;
}

function viewPlay(id) {
  killGames(); const G = GAMES[id], e = me(); e.records = e.records || {};
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main class="center">
    <h2>${G.emoji} ${G.nom}</h2><p class="lead">${G.pitch}<br><span class="small">🎮 ${G.controles} · 30 secondes</span></p>
    <canvas id="cv" width="720" height="540" class="stage big"></canvas>
    <p class="small">Fin de partie : appuie sur <b>ESPACE</b> pour rejouer.</p><div class="row"><button class="ghost" onclick="viewBuild('${id}')">🛠 Construire ce jeu</button></div></main>`;
  makeGame($('#cv'), id, fullCfg(id), { focus: true, record: e.records[id] ?? 0,
    onEnd: s => { if (e.records[id] === undefined || s > e.records[id]) { e.records[id] = s; save(); } envoyer(id, 'partie', s); } });
}

const KITS = { plage: 'Operation_Plage_propre', carnaval: 'Tambouye_du_Carnaval', arcade: 'Chasse_aux_bonnes_notes' };
let ST = {};   // état de l'étape en cours
function viewBuild(id, i) {
  killGames(); const G = GAMES[id], P = progress(id);
  me().jeu = id; save();
  if (i === undefined) i = Math.min(P.step, G.steps.length);
  if (i >= G.steps.length) return viewBilan(id);
  const step = G.steps[i]; const order = seededOrder(DB.current + id + i, 3);
  ST = { id, i, step, order, sel: null, ran: false, ok: false, errors: (P.done[i] && P.done[i].errors) || 0, tried: new Set() };
  const done = !!P.done[i];
  const dots = G.steps.map((s, k) => `<button class="dot ${P.done[k] ? 'ok' : ''} ${k === i ? 'cur' : ''}" ${k <= P.step ? '' : 'disabled'} onclick="viewBuild('${id}',${k})" title="${esc(s.titre)}">${k + 1}</button>`).join('');
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <div class="steps-top" style="--c:${G.couleur}"><div><span class="pill">Séance ${step.seance}</span> <b>${G.emoji} ${G.nom}</b>
      <a class="kit" href="kits/KIT_${KITS[id]}.sb3" download title="Fonds, lutins et sons, sans le code : à ouvrir dans mBlock">📦 Kit de départ mBlock</a></div><div class="dots">${dots}</div></div>
    <h2>Étape ${i + 1} : ${step.titre}</h2>
    <div class="two">
      <section class="card"><h3>🎯 Ce que tu dois obtenir</h3><p class="but">${step.but}</p>
        <canvas id="cvA" width="480" height="360" class="stage"></canvas><p class="small">Lutin à programmer : <b>${step.lutin}</b> · Tu peux tester le modèle (clic, flèches).</p></section>
      <section class="card"><h3>🕹️ Ton jeu</h3><p class="but" id="tonmsg">Choisis un code ci-dessous puis clique sur <b>▶ Exécuter</b>.</p>
        <canvas id="cvB" width="480" height="360" class="stage"></canvas><div id="fb"></div></section>
    </div>
    <section class="card"><h3>🧩 Quel code donne ce résultat ? <span class="small">(un seul est le bon)</span></h3>
      <div class="props">${order.map((k, n) => `<div class="prop" data-k="${k}" onclick="pick(${k})"><div class="plabel">${'ABC'[n]}</div>
        <div class="stack">${blocks(step.props[k].blocks, G.base, false)}</div></div>`).join('')}</div>
      <div class="row"><button id="run" class="big" disabled onclick="run()">▶ Exécuter mon choix</button></div>
    </section>
    <section class="card" id="edit" hidden></section>
  </main>`;
  makeGame($('#cvA'), id, expectedCfg(id, i), {});
  ST.gB = makeGame($('#cvB'), id, studentCfg(id, i, null), {});
  if (done) { pick(step.props.findIndex(p => p.ok)); run(true); }
}
function pick(k) {
  ST.sel = k; document.querySelectorAll('.prop').forEach(d => d.classList.toggle('sel', +d.dataset.k === k));
  $('#run').disabled = false;
}
function run(silent) {
  const { id, i, step } = ST, prop = step.props[ST.sel], P = progress(id);
  ST.gB.cfg = studentCfg(id, i, prop); ST.gB.start(); ST.gB.focus = true;
  const letter = 'ABC'[ST.order.indexOf(ST.sel)];
  if (prop.ok) {
    if (!P.done[i]) { P.done[i] = { errors: ST.errors }; P.step = Math.max(P.step, i + 1); save(); }
    const st = Math.max(1, 3 - P.done[i].errors);
    $('#tonmsg').innerHTML = `Code <b>${letter}</b> exécuté.`;
    $('#fb').innerHTML = `<div class="fb ok">✅ <b>Bravo !</b> Ton jeu fait la même chose que le modèle. ${'⭐'.repeat(st)}${'☆'.repeat(3 - st)}</div>`;
    document.querySelectorAll('.prop').forEach(d => { d.classList.toggle('good', +d.dataset.k === ST.sel); d.onclick = null; });
    $('#run').hidden = true;
    showEdit();
  } else {
    if (!ST.tried.has(ST.sel)) { ST.errors++; ST.tried.add(ST.sel); }
    $('#tonmsg').innerHTML = `Code <b>${letter}</b> exécuté.`;
    $('#fb').innerHTML = `<div class="fb ko">👀 <b>Compare les deux jeux.</b> Qu'est-ce qui est différent ?
      <button class="ghost sm" onclick="this.nextElementSibling.hidden=false;this.remove()">Voir l'explication</button>
      <p hidden>❌ ${prop.pourquoi}<br><b>Essaie un autre code.</b></p></div>`;
    document.querySelector(`.prop[data-k="${ST.sel}"]`).classList.add('bad');
  }
}
function showEdit() {
  const { id, i, step } = ST, G = GAMES[id], P = progress(id), prop = step.props.find(p => p.ok);
  const cfg = studentCfg(id, i, prop);
  const hasP = step.params && Object.keys(step.params).length;
  const last = i === G.steps.length - 1;
  $('#edit').hidden = false;
  $('#edit').innerHTML = `<h3>✏️ Ton code ${hasP ? '— modifie les valeurs blanches et relance' : ''}</h3>
    <div class="two"><div class="stack big">${blocks(prop.blocks, cfg, true, step.params)}</div>
    <div>${hasP ? `<p>Change un nombre dans les cases blanches, puis <b>Relancer</b> pour voir la différence dans « Ton jeu ».</p>
      <ul class="small">${Object.entries(step.params).map(([p, r]) => `<li><b>${r[2]}</b> : entre ${r[0]} et ${r[1]}</li>`).join('')}</ul>
      <div class="row"><button onclick="applyMods()">🔁 Relancer avec mes valeurs</button><button class="ghost" onclick="resetMods()">Valeurs d'origine</button></div>`
      : '<p>Pas de valeur à modifier dans cette étape. Observe bien le rôle de chaque bloc.</p>'}
      <label class="check"><input type="checkbox" ${P.mblock[i] ? 'checked' : ''} onchange="mb(this.checked)"> J'ai retapé ce code dans <b>mBlock</b> et ça marche</label>
      <div class="row"><button class="big" onclick="viewBuild('${id}',${i + 1})">${last ? '🏆 Voir mon jeu terminé' : 'Étape suivante →'}</button></div></div></div>`;
}
function applyMods() {
  const { id, i, step } = ST, P = progress(id);
  document.querySelectorAll('#edit .pin').forEach(inp => {
    const r = step.params[inp.dataset.p]; let v = parseFloat(inp.value);
    if (isNaN(v)) v = GAMES[id].base[inp.dataset.p];
    v = Math.max(r[0], Math.min(r[1], v)); inp.value = v; P.mods[inp.dataset.p] = v;
  });
  if (P.mods.zoneBas !== undefined && P.mods.zoneHaut !== undefined && P.mods.zoneBas >= P.mods.zoneHaut) P.mods.zoneHaut = P.mods.zoneBas + 20;
  save(); ST.gB.cfg = studentCfg(id, i, step.props.find(p => p.ok)); ST.gB.start(); ST.gB.focus = true;
  $('#fb').innerHTML = `<div class="fb info">🔁 Ton jeu tourne avec tes valeurs. Qu'est-ce qui a changé ?</div>`;
}
function resetMods() {
  const { id, step } = ST, P = progress(id);
  Object.keys(step.params).forEach(p => delete P.mods[p]); save(); showEdit(); applyMods();
}
function mb(v) { progress(ST.id).mblock[ST.i] = v; save(); }

function viewBilan(id) {
  killGames(); const G = GAMES[id], P = progress(id), e = me(); e.records = e.records || {};
  const stars = G.steps.map((s, k) => P.done[k] ? Math.max(1, 3 - P.done[k].errors) : 0);
  const tot = stars.reduce((a, b) => a + b, 0);
  if (P.sent !== tot) { P.sent = tot; save(); envoyer(id, 'construction', tot, tot); }
  const cfg = studentCfg(id, G.steps.length, null);
  const mods = Object.entries(P.mods);
  app().innerHTML = header(`<button class="ghost" onclick="viewHome()">← Accueil</button>`) + `<main>
    <h2>🏆 ${G.emoji} ${G.nom} : ton jeu est terminé !</h2>
    <div class="two"><section class="card"><h3>🕹️ Ton jeu (avec tes modifications)</h3>
      <canvas id="cv" width="480" height="360" class="stage"></canvas>
      <p class="small">Fais-le tester par une autre équipe : notez son score et ce qu'elle en pense.</p></section>
    <section class="card"><h3>📋 Mon bilan</h3>
      <p><b>${esc(e.prenom)} ${esc(e.initiale)}.</b> · ${esc(e.classe)} · ${new Date().toLocaleDateString('fr-FR')}</p>
      <table class="tab">${G.steps.map((s, k) => `<tr><td>${k + 1}. ${s.titre}</td><td>${'⭐'.repeat(stars[k])}${'☆'.repeat(3 - stars[k])}</td><td>${P.mblock[k] ? '✅ mBlock' : '—'}</td></tr>`).join('')}</table>
      <p class="score">Total : <b>${tot} / 18 ⭐</b></p>
      <p>${mods.length ? '✏️ Mes modifications : ' + mods.map(([k, v]) => `<code>${k} = ${v}</code>`).join(' ') : 'Aucune valeur modifiée.'}</p>
      <h4>🔄 Test croisé (par l'autre équipe)</h4>
      <div class="test"><label>Score obtenu <input type="number" id="ts" value="${P.test?.score ?? ''}"></label>
        <label>Le jeu marche ? <select id="tm"><option></option><option ${P.test?.marche === 'oui' ? 'selected' : ''}>oui</option><option ${P.test?.marche === 'presque' ? 'selected' : ''}>presque</option><option ${P.test?.marche === 'non' ? 'selected' : ''}>non</option></select></label>
        <label>Difficulté <select id="td"><option></option>${['trop facile', 'bien', 'trop dur'].map(o => `<option ${P.test?.diff === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
        <label class="wide">Un bug ou une idée d'amélioration <input id="tc" maxlength="120" value="${esc(P.test?.com ?? '')}"></label>
        <button onclick="saveTest('${id}')">Enregistrer le test</button></div>
      <p class="small">📸 Montre cet écran au professeur.</p>
      <div class="row"><button class="ghost" onclick="viewBuild('${id}',0)">Revoir les étapes</button></div></section></div></main>`;
  makeGame($('#cv'), id, cfg, { focus: true, record: e.records[id] ?? 0 });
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
    h = `<p class="small">Points = total des étoiles gagnées en construisant les jeux (3 ⭐ par étape réussie du premier coup).</p>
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
