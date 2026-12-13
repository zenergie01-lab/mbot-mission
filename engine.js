/* Moteur des 3 jeux : le comportement dépend de l'objet cfg (le "code" choisi). */
const IMG = {};
const IMG_NAMES = ['poisson','aimant','debris1','debris2','debris3','astronaute','etoile1','etoile2','etoile3','ballon1','ballon2','ballon3',
  'astro_content','astro_decu','meteor','comete','panier','panier_decu','fruit1','fruit2','fruit3','caillou','guepe','epuisette','sac','canette','bouteille','tortue','tambour','grosse','chacha',
  'note1','note2','note3','eleve_content','eleve_decu','n20','n18','n16','n4','n2','n6','r1','r2','r3'];
function loadImages() {
  const liste = IMG_NAMES.map(n => [n, 'assets/' + n + '.svg'])
    .concat(Object.entries(FONDS).map(([k, f]) => [k, 'assets/' + f.fichier]));
  return Promise.all(liste.map(([n, src]) => new Promise(res => {
    const im = new Image(); im.onload = () => res(); im.onerror = () => res();
    im.src = src; IMG[n] = im;
  })));
}

/* ---------- sons (Web Audio, aucun fichier) ---------- */
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } return AC; }
function tone(f1, f2, dur, type = 'sine', vol = 0.3) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 20), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
function noise(dur, vol = 0.25, hp = 1000) {
  const a = ac(); if (!a) return;
  const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.sampleRate * dur / 5));
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start();
}
const SON = {
  pop: () => tone(700, 1600, 0.12),
  oups: () => tone(420, 140, 0.35, 'square', 0.15),
  tambour: () => { tone(260, 170, 0.3, 'sine', 0.4); noise(0.2, 0.2, 800); },
  grosse: () => tone(155, 45, 0.45, 'sine', 0.7),
  chacha: () => { noise(0.1, 0.3, 4000); setTimeout(() => noise(0.1, 0.25, 4000), 90); },
  fin: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f, 0.25, 'sine', 0.25), i * 120)),
};

/* ---------- outils ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const SIZES = { epuisette: [70, 110], sac: [44, 50], canette: [30, 50], bouteille: [28, 60], tortue: [70, 50],
  tambour: [80, 70], grosse: [90, 90], chacha: [80, 80], note1: [44, 44], note2: [44, 44], note3: [44, 44],
  eleve_content: [60, 84], eleve_decu: [60, 84], n20: [64, 46], n18: [64, 46], n16: [64, 46], n4: [64, 46], n2: [64, 46], n6: [64, 46],
  r1: [92, 40], r2: [92, 40], r3: [92, 40],
  poisson: [70, 50], aimant: [70, 110], debris1: [44, 50], debris2: [30, 50], debris3: [28, 60], astronaute: [70, 50],
  etoile1: [44, 44], etoile2: [44, 44], etoile3: [44, 44], ballon1: [44, 44], ballon2: [44, 44], ballon3: [44, 44],
  astro_content: [60, 84], astro_decu: [60, 84], meteor: [64, 46], comete: [92, 40], panier: [60, 84], panier_decu: [60, 84],
  fruit1: [44, 44], fruit2: [44, 44], fruit3: [44, 44], caillou: [64, 46], guepe: [92, 40] };
function hit(s, x, y) { const [w, h] = SIZES[s.img]; const k = (s.size || 100) / 100; return Math.abs(x - s.x) < w * k / 2 && Math.abs(y - s.y) < h * k / 2; }
function overlap(a, b) {
  const [wa, ha] = SIZES[a.img], [wb, hb] = SIZES[b.img];
  return Math.abs(a.x - b.x) < (wa + wb) / 2 - 6 && Math.abs(a.y - b.y) < (ha + hb) / 2 - 6;
}
function fenceY(s) { const h = SIZES[s.img][1]; return Math.max(-180 - h / 2 + 15, Math.min(180 + h / 2 - 15, s.y)); }
function fenceX(s) { const w = SIZES[s.img][0]; return Math.max(-240 - w / 2 + 15, Math.min(240 + w / 2 - 15, s.x)); }

class Game {
  constructor(canvas, type, cfg, opts = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.type = type; this.cfg = cfg;
    this.opts = opts; this.mouse = { x: 0, y: 0 }; this.keys = {}; this.running = false;
    this._down = e => this.onDown(e); this._move = e => this.onMove(e);
    this._kd = e => { if (!this.focus) return; if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); if (e.key === ' ' && this.over) { if (!e.repeat) this.start(); return; } this.keys[e.key] = true; this.onKey(e.key); };
    this._ku = e => { this.keys[e.key] = false; };
    canvas.addEventListener('mousedown', this._down); canvas.addEventListener('mousemove', this._move);
    canvas.addEventListener('mouseenter', () => this.focus = true);
    canvas.addEventListener('touchstart', e => { e.preventDefault(); this.onDown(e.touches[0]); }, { passive: false });
    window.addEventListener('keydown', this._kd); window.addEventListener('keyup', this._ku);
    this.focus = !!opts.focus;
  }
  toStage(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 480 - 240, y: 180 - (e.clientY - r.top) / r.height * 360 }; }
  onMove(e) { this.mouse = this.toStage(e); }
  onDown(e) {
    this.focus = true; document.querySelectorAll('canvas').forEach(c => { if (c !== this.cv && c._game) c._game.focus = false; });
    ac(); if (AC && AC.state === 'suspended') AC.resume();
    if (this.over) return;   // en fin de partie, le clic ne relance pas (ESPACE seulement)
    const p = this.toStage(e); this.mouse = p; this.click(p.x, p.y);
  }
  destroy() {
    this.running = false; cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this._kd); window.removeEventListener('keyup', this._ku);
    this.cv.removeEventListener('mousedown', this._down); this.cv.removeEventListener('mousemove', this._move);
  }
  start() {
    this.score = 0; this.over = false; this.bubble = null; this.t = 0; this.frame = 0;
    const c = this.cfg;
    this.temps = c.chrono === 'ok' || c.chrono === 'never' ? c.duree : (c.chrono === 'instant' ? 0 : null);
    this.nextSec = 1;
    this.pk = PACKS[this.type][c.lutins] || Object.values(PACKS[this.type])[0];
    this['init_' + this.type]();
    if (c.chrono === 'instant') this.finish();
    if (!this.running) { this.running = true; this.last = performance.now(); this.acc = 0; this.loop(); }
  }
  loop() {
    if (!this.running) return;
    const now = performance.now(); this.acc += Math.min(now - this.last, 200) * (window.VITESSE || 1); this.last = now;
    while (this.acc >= 1000 / 30) { this.acc -= 1000 / 30; if (!this.over) this.step(); }
    this.draw(); this.raf = requestAnimationFrame(() => this.loop());
  }
  step() {
    this.t += 1 / 30; this.frame++;
    if (this.cfg.chrono === 'ok' && this.t >= this.nextSec) { this.nextSec++; this.temps--; if (this.temps <= 0) { this.temps = 0; this.finish(); return; } }
    if (this.bubble && this.t > this.bubble.until) this.bubble = null;
    this['step_' + this.type]();
  }
  finish(msg) {
    this.over = true; this.overMsg = msg || 'FIN DE LA PARTIE'; SON.fin();
    if (this.opts.onEnd) this.opts.onEnd(this.score);
  }
  add(n) { if (this.temps !== null && this.temps <= 0) return; this.score += n; }
  say(s, txt, d) { this.bubble = { s, txt, until: this.t + d }; }
  onKey() {}

  /* ===================== PLAGE PROPRE ===================== */
  init_plage() {
    this.net = { img: this.pk.filet, x: 0, y: 0 };
    this.dechet = { img: this.pk.dechets[0], x: 60, y: -80 }; this.dTimer = 0;
    this.tortue = { img: this.pk.protege, x: -230, y: rnd(-150, -60) };
    this.cosIdx = 0;
    if (this.cfg.dechet === 'random') this.placeDechet();
    this.netOnce = false;
    const ns = this.cfg.netStart;
    if (ns === 'coin') { this.net.x = 200; this.net.y = 140; }
  }
  placeDechet() { const L = this.pk.dechets, c = this.cfg.costume;
    this.dechet.img = c === 'random' ? L[rndi(0, 2)] : c === 'suivant' ? L[this.cosIdx++ % 3] : L[0]; this.dechet.x = rndi(-200, 200); this.dechet.y = rndi(-150, 40); }
  step_plage() {
    const c = this.cfg;
    if (c.epuisette === 'follow') { this.net.x = this.mouse.x; this.net.y = this.mouse.y; }
    else if (c.epuisette === 'once' && !this.netOnce) { this.net.x = this.mouse.x; this.net.y = this.mouse.y; this.netOnce = true; }
    else if (c.epuisette === 'center') { this.net.x = 0; this.net.y = 0; }
    if (c.dechet === 'random') { this.dTimer += 1 / 30; if (this.dTimer >= Math.max(c.attente, 0)) { this.dTimer = 0; this.placeDechet(); } }
    else if (c.dechet === 'mouse') { this.dechet.x = this.mouse.x; this.dechet.y = this.mouse.y; }
    const T = this.tortue;
    if (c.tortue === 'ok') { T.x += c.vitesseTortue; if (T.x > c.limiteTortue) { T.x = -230; T.y = rnd(-150, -60); } if (T.x < -250) T.x = 230; }
    else if (c.tortue === 'noIf') { T.x += c.vitesseTortue; T.x = fenceX(T); }
    else if (c.tortue === 'up') { T.y += 3; T.y = fenceY(T); }
  }
  click_plage(x, y) {
    const c = this.cfg;
    if (c.dechet && c.dechet !== 'none' && hit(this.dechet, x, y)) {
      if (c.clicDechet === 'ok') { this.add(c.pointsDechet); SON.pop(); this.placeDechet(); }
      else if (c.clicDechet === 'set') { if (!(this.temps !== null && this.temps <= 0)) this.score = 1; SON.pop(); this.placeDechet(); }
      else if (c.clicDechet === 'noMove') { this.add(1); SON.pop(); }
      return;
    }
    if (c.tortue && c.tortue !== 'none' && hit(this.tortue, x, y)) {
      if (c.clicTortue === 'ok') { this.add(c.pointsTortue); SON.oups(); this.say(this.tortue, c.msgProtege, 0.6); }
      else if (c.clicTortue === 'plus') { this.add(2); SON.pop(); }
      else if (c.clicTortue === 'reset') { this.score = 0; SON.oups(); }
    }
  }
  draw_plage() {
    const c = this.cfg;
    this.bg(c.fond);
    const netVisible = (c.epuisette && c.epuisette !== 'none') || (c.netStart && c.netStart !== 'none' && c.netStart !== 'cache');
    if (netVisible) this.spr(this.net, 35, 33);
    if (c.tortue && c.tortue !== 'none') this.spr(this.tortue);
    if (c.dechet && c.dechet !== 'none') this.spr(this.dechet);
  }

  /* ===================== CARNAVAL ===================== */
  init_carnaval() {
    this.inst = [['tambour', 'tambour'], ['grosse', 'grosse'], ['chacha', 'chacha']].map(([img, son], i) =>
      ({ img, son, x: -150 + 150 * i, y: -145, size: 100, until: 0 }));
    this.notes = [1, 2, 3].map(i => ({ img: this.pk.notes[i - 1], lane: i - 1, x: -150 + 150 * (i - 1), y: 170, vis: false, wait: this.attenteNote(true), moved: false }));
    if (this.cfg.son === 'flag') this.inst.forEach((s, i) => setTimeout(() => this.jouer(i), 300 * i));
  }
  attenteNote(debut) {
    const a = this.cfg.attenteNotes;
    if (a === 'random') return debut ? rnd(0.3, 1.5) : rndi(1, 4) * 0.5;
    if (a === 'fixe') return 1;
    return 0;
  }
  jouer(i) {
    const s = this.inst[i], c = this.cfg; SON[s.son]();
    if (c.rebond === 'ok') { s.size = c.tailleRebond; s.until = this.t + 0.1; }
    else if (c.rebond === 'stay') { s.size = 125; s.until = Infinity; }
  }
  step_carnaval() {
    const c = this.cfg;
    this.inst.forEach(s => { if (this.t > s.until && s.until !== Infinity) s.size = 100; });
    if (!c.notes || c.notes === 'none') return;
    for (const n of this.notes) {
      if (c.notes === 'ok') {
        if (!n.vis) { n.wait -= 1 / 30; if (n.wait <= 0) { n.vis = true; n.y = 170; } continue; }
        n.y += c.vitesseNotes; n.y = fenceY(n);
        if (n.y < -125) { n.vis = false; n.wait = this.attenteNote(); }
      } else if (c.notes === 'once') { n.vis = true; if (!n.moved) { n.y = 170 - 4; n.moved = true; } }
      else if (c.notes === 'up') { n.vis = true; n.y = fenceY({ img: n.img, y: n.y + 4 }); }
    }
  }
  click_carnaval(x, y) {
    const c = this.cfg;
    this.inst.forEach((s, i) => {
      if (!hit(s, x, y)) return;
      if (c.son === 'click') this.jouer(i);
      if (c.son !== 'click' || !c.clicNote || c.clicNote === 'none') return;
      if (this.temps !== null && this.temps <= 0) return;
      const n = this.notes[i], y0 = n.vis ? n.y : 999;
      const ok = c.clicNote === 'and' ? (y0 > c.zoneBas && y0 < c.zoneHaut)
        : c.clicNote === 'or' ? (y0 > c.zoneBas || y0 < c.zoneHaut) : (y0 > c.zoneBas && y0 !== 999);
      if (ok) {
        this.add(1); if (c.msgBravo) this.say(s, c.msgBravo, 0.4);
        const cible = c.toucheNote === 'wrongLane' ? this.notes[(i + 1) % 3] : n;
        if (c.toucheNote === 'ok' || c.toucheNote === 'wrongLane') { cible.vis = false; cible.wait = this.attenteNote(); }
      } else if (c.penalite === 'moins') { this.add(-1); SON.oups(); }
      else if (c.penalite === 'plus') { this.add(1); }
    });
  }
  onKey(k) { if (this.type === 'carnaval' && k === ' ' && this.cfg.son === 'space' && !this.over) this.jouer(0); }
  draw_carnaval() {
    this.bg(this.cfg.fond);
    const g = this.ctx, zb = 180 - this.cfg.zoneHaut, zh = this.cfg.zoneHaut - this.cfg.zoneBas;
    g.fillStyle = 'rgba(255,235,59,0.45)'; g.fillRect(0, zb, 480, zh);
    g.strokeStyle = '#ffd700'; g.lineWidth = 3; g.strokeRect(1.5, zb, 477, zh);
    g.fillStyle = '#fff'; g.font = 'bold 12px Arial'; g.textAlign = 'right'; g.fillText('ZONE DORÉE', 470, zb + 15); g.textAlign = 'left';
    this.inst.forEach(s => this.spr(s));
    if (this.cfg.notes && this.cfg.notes !== 'none') this.notes.forEach(n => { if (n.vis) this.spr(n); });
  }

  /* ===================== ARCADE : BONNES NOTES ===================== */
  init_arcade() {
    const d = this.cfg.depart, pos = { bas: [0, -140], haut: [0, 140], gauche: [-140, 0] }[d] || [0, 0];
    this.el = { img: this.pk.joueur[0], x: pos[0], y: pos[1], size: 100, until: 0 };
    const mk = (imgs, v, d) => ({ imgs, img: imgs[0], x: rndi(-210, 210), y: 170, v, wait: d, vis: false });
    this.bonne = mk(this.pk.bonnes, 0, 0);
    this.mauv = mk(this.pk.mauvaises, -5, 1); this.rem = mk(this.pk.remarques, -6, 2);
  }
  enHaut(o, sameX) { o.x = sameX ? 0 : rndi(-210, 210); o.y = 170; o.img = o.imgs[rndi(0, 2)]; }
  youpi() { const c = this.cfg; if (c.visage === 'inverse') { this.el.img = this.pk.joueur[1]; this.el.until = this.t + 0.4; } else { this.el.size = 115; this.el.sizeUntil = this.t + 0.1; } }
  aie() { const c = this.cfg;
    if (c.visage === 'ok') { this.el.img = this.pk.joueur[1]; this.el.until = this.t + 0.4; if (c.msgAie) this.say(this.el, c.msgAie, 0.5); }
    else if (c.visage === 'stay') { this.el.img = this.pk.joueur[1]; this.el.until = Infinity; } }
  step_arcade() {
    const c = this.cfg, E = this.el;
    if (this.t > E.until) E.img = this.pk.joueur[0];
    if (E.sizeUntil && this.t > E.sizeUntil) E.size = 100;
    if (c.deplacement === 'ok') { if (this.keys.ArrowRight) E.x += c.vitesseEleve; if (this.keys.ArrowLeft) E.x -= c.vitesseEleve; }
    else if (c.deplacement === 'inverse') { if (this.keys.ArrowRight) E.x -= 8; if (this.keys.ArrowLeft) E.x += 8; }
    E.x = fenceX(E);
    const B = this.bonne;
    if (c.bonne && c.bonne !== 'none') {
      B.vis = true; B.y += c.vitesseBonne; B.y = fenceY(B);
      if (c.contactBonne === 'ok' && overlap(B, E)) { this.add(c.pointsBonne); SON.pop(); this.youpi(); this.enHaut(B); }
      else if (c.contactBonne === 'noRespawn' && overlap(B, E)) { this.add(c.pointsBonne); if (this.frame % 4 === 0) SON.pop(); }
      else if (c.contactBonne === 'bord' && (B.y - 23 <= -180 + 1 || Math.abs(B.x) + 32 >= 240)) { this.add(1); }
      if (c.bonne !== 'noIf' && B.y < -170) this.enHaut(B, c.bonne === 'sameX');
    }
    if (c.mauvaises && c.mauvaises !== 'none') for (const o of [this.mauv, this.rem]) {
      if (!o.vis) { o.wait -= 1 / 30; if (o.wait <= 0) { o.vis = true; this.enHaut(o); } continue; }
      o.y += o.v; o.y = fenceY(o);
      if (overlap(o, E)) {
        if (c.mauvaises === 'ok') { this.add(o === this.mauv ? c.pointsMauvaise : c.pointsRemarque); SON.oups(); this.aie(); }
        else if (c.mauvaises === 'gain') { this.add(1); SON.pop(); }
        else if (c.mauvaises === 'stop') { SON.oups(); this.finish('ARRÊTER TOUT : le jeu s\'est arrêté !'); return; }
        this.enHaut(o);
      }
      if (o.y < -170) this.enHaut(o);
    }
    if (c.plancher === 'ok' && this.score < c.scoreMin) this.score = c.scoreMin;
    else if (c.plancher === 'inverse' && this.score > 0) this.score = 0;
    else if (c.plancher === 'toujours') this.score = 0;
  }
  click_arcade() {}
  draw_arcade() {
    const c = this.cfg; this.bg(c.fond);
    if (c.mauvaises && c.mauvaises !== 'none') [this.mauv, this.rem].forEach(o => { if (o.vis) this.spr(o); });
    if (c.bonne && c.bonne !== 'none') this.spr(this.bonne);
    this.spr(this.el);
  }

  /* ===================== repère x/y ===================== */
  lutinsVisibles() {
    const c = this.cfg, L = [];
    if (this.type === 'plage') {
      if ((c.epuisette && c.epuisette !== 'none') || (c.netStart && c.netStart !== 'none' && c.netStart !== 'cache')) L.push(['Epuisette', this.net]);
      if (c.dechet && c.dechet !== 'none') L.push(['Dechet', this.dechet]);
      if (c.tortue && c.tortue !== 'none') L.push(['Tortue', this.tortue]);
    } else if (this.type === 'carnaval') {
      this.notes.forEach((n, i) => { if (n.vis) L.push(['Note' + (i + 1), n]); });
    } else {
      L.push(['Eleve', this.el]);
      if (c.bonne && c.bonne !== 'none') L.push(['BonneNote', this.bonne]);
    }
    return L;
  }
  drawRepere() {
    const g = this.ctx;
    g.save(); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.55)'; g.fillStyle = '#fff';
    g.font = 'bold 10px Arial'; g.shadowColor = '#000'; g.shadowBlur = 3;
    for (let x = -180; x <= 180; x += 60) { g.beginPath(); g.moveTo(240 + x, 0); g.lineTo(240 + x, 360); g.setLineDash(x ? [3, 4] : []); g.stroke(); if (x) g.fillText(x, 242 + x, 192); }
    for (let y = -120; y <= 120; y += 60) { g.beginPath(); g.moveTo(0, 180 - y); g.lineTo(480, 180 - y); g.setLineDash(y ? [3, 4] : []); g.stroke(); if (y) g.fillText(y, 244, 176 - y); }
    g.setLineDash([]); g.strokeStyle = '#ffeb3b'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 180); g.lineTo(480, 180); g.moveTo(240, 0); g.lineTo(240, 360); g.stroke();
    g.fillStyle = '#ffeb3b'; g.fillText('x →', 455, 174); g.fillText('↑ y', 246, 352 - 340 + 10); g.fillText('0', 243, 192);
    for (const [nom, s] of this.lutinsVisibles()) {
      g.fillStyle = 'rgba(0,0,0,.65)'; const t = `${nom} x:${Math.round(s.x)} y:${Math.round(s.y)}`;
      const w = g.measureText(t).width + 8, px = Math.min(470 - w, Math.max(4, 240 + s.x - w / 2)), py = Math.min(350, Math.max(14, 180 - s.y + 34));
      g.shadowBlur = 0; g.fillRect(px, py - 11, w, 15); g.fillStyle = '#fff'; g.fillText(t, px + 4, py);
    }
    const m = `souris x:${Math.round(this.mouse.x)} y:${Math.round(this.mouse.y)}`;
    g.shadowBlur = 0; g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(360, 340, 116, 16); g.fillStyle = '#ffeb3b'; g.fillText(m, 364, 352);
    g.restore();
  }

  /* ===================== dessin ===================== */
  click(x, y) { this['click_' + this.type](x, y); }
  bg(n) { const im = IMG[n] || IMG[Object.keys(FONDS)[0]]; this.ctx.drawImage(im, 0, 0, 480, 360); }
  spr(s, cx, cy) {
    const im = IMG[s.img]; if (!im) return; const [w, h] = SIZES[s.img]; const k = (s.size || 100) / 100;
    const ox = cx !== undefined ? cx : w / 2, oy = cy !== undefined ? cy : h / 2;
    this.ctx.drawImage(im, 240 + s.x - ox * k, 180 - s.y - oy * k, w * k, h * k);
  }
  draw() {
    const g = this.ctx; g.save(); g.setTransform(this.cv.width / 480, 0, 0, this.cv.height / 360, 0, 0);
    this['draw_' + this.type]();
    if (window.REPERE) this.drawRepere();
    if (this.bubble) {
      const b = this.bubble;
      g.font = 'bold 14px Arial'; const w = g.measureText(b.txt).width + 16;
      const x = Math.max(4, Math.min(476 - w, 240 + b.s.x + 10)), y = Math.max(4, Math.min(330, 180 - b.s.y - 55));
      g.fillStyle = '#fff'; g.strokeStyle = '#999'; g.lineWidth = 1.5; rr(g, x, y, w, 26, 10); g.fill(); g.stroke();
      g.fillStyle = '#333'; g.fillText(b.txt, x + 8, y + 18);
    }
    // affichage score / temps
    const pills = [['score', this.score]];
    if (this.temps !== null) pills.push(['temps', this.temps]);
    if (this.opts.record !== undefined) pills.push(['record', this.opts.record]);
    pills.forEach(([k, v], i) => {
      g.fillStyle = 'rgba(255,255,255,.92)'; rr(g, 6, 6 + i * 26, 104, 22, 5); g.fill();
      g.fillStyle = '#575e75'; g.font = 'bold 12px Arial'; g.fillText(k, 12, 21 + i * 26);
      g.fillStyle = '#ff8c1a'; rr(g, 58, 9 + i * 26, 48, 16, 4); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(v, 82, 21 + i * 26); g.textAlign = 'left';
    });
    if (this.over) {
      g.fillStyle = 'rgba(10,10,40,.78)'; g.fillRect(0, 0, 480, 360);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 26px Arial'; g.fillText(this.overMsg, 240, 150);
      g.font = 'bold 22px Arial'; g.fillStyle = '#ffd54f'; g.fillText('Score : ' + this.score, 240, 190);
      g.font = '14px Arial'; g.fillStyle = '#ddd'; g.fillText('Appuie sur ESPACE pour rejouer', 240, 225); g.textAlign = 'left';
    }
    g.restore();
  }
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
