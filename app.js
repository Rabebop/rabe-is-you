import { inspect, propertiesFor } from './engine.js';
import { Campaign } from './campaign.js';
import { invitation, levels, MAIN } from './level.js';
import { verdict } from './stuck.js';

const $ = selector => document.querySelector(selector);
// ?room=<id> opens a room directly: a development shortcut.
const campaign = new Campaign(Math.max(0, levels.findIndex(l => l.id === new URLSearchParams(location.search).get('room'))));
const canvas = $('#board'), ctx = canvas.getContext('2d');
const space = $('.board-space'), message = $('#message');
const dialog = $('#info-dialog'), content = $('#dialog-content');
const undoButton = $('#undo'), controls = $('.controls'), dpad = $('.dpad');
const T = 24, SWIPE = 22;
const reduced = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)').matches;
// Some filtering apps (AdGuard with HTTPS filtering) strip <link rel="manifest"> from the HTML: put it back.
if (!document.querySelector('link[rel="manifest"]')) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: './manifest.webmanifest' }));
// Browser bars: Android Chrome can go full screen from a tap; iPhone Safari cannot, so it gets a tip for the Home screen.
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function goFullscreen() {
  const root = document.documentElement;
  if (installed || !touch || document.fullscreenElement || !document.fullscreenEnabled || !root.requestFullscreen) return;
  root.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('portrait')).catch(() => {});
}
const firstHint = touch ? 'Scorri il dito per muovere Rabe. Tocca una parola per leggerla.' : 'Frecce o WASD per muovere Rabe. Z annulla, M apre il menu.';

const colours = ['#242424','#15181f','#421910','#682e4c','#682e4c','#303824','#503f24','#737373','#293141','#82261c','#8e5e9c','#d9396a','#4b5c1c','#90673e','#c3c3c3','#3e7688','#e5533b','#4e5a94','#eb91ca','#5c8339','#c29e46','#ffffff','#5f9dd1','#e49950','#9183d7','#80003b','#a5b13f','#362e22','#080808','#83c8e5','#ede285','#80003b','#80003b','#80003b','#0b0b0e'];
// [active, inactive] palette indexes for every word tile.
const inks = { RABE:[18,11], BOSS:[16,9], DOOR:[20,13], MAIL:[29,22], WALL:[14,7], APE:[30,20], '18:00':[23,6], DIMUTU:[26,12], BOX:[23,13], HOME:[20,13], BED:[29,22], KEY:[30,20], BOTTLE:[19,12], MONKEY:[23,13], DRAIN:[22,17], YOU:[18,11], PUSH:[20,13], STOP:[19,12], SINK:[29,22], WIN:[30,20], DEFEAT:[16,9], IS:[21,7], AND:[21,7] };
const palette = { RABE:colours[21], BOSS:colours[16], DOOR:colours[20], MAIL:colours[22], WALL:colours[7], APE:colours[30], '18:00':colours[23], DIMUTU:colours[26], BOX:colours[13], HOME:colours[20], BED:colours[29], KEY:colours[30], BOTTLE:colours[19], MONKEY:colours[23], DRAIN:colours[17] };
const CHARACTERS = ['RABE', 'BOSS', 'DIMUTU'];
const spriteFor = { '18:00':'clock' };
// Which Rabe? In German a Rabe is a raven, in English rabe is a turnip top. The player picks.
const skins = { rapa:['rabe-rapa', 18], corvo:['rabe-corvo', 21] };
let skin = 'rapa';
const FLOOR = '#0e0e14';
const explain = {
  RABE: 'RABE · sei tu, finché c’è scritto RABE IS YOU.',
  BOSS: 'BOSS · il capo. Obbedisce alla sua regola: STOP blocca, PUSH si lascia spingere.',
  DOOR: 'DOOR · la porta. Con DOOR IS WIN basta toccarla per uscire.',
  WALL: 'WALL · i muri bloccano perché c’è scritto WALL IS STOP.',
  MAIL: 'MAIL · la posta. È SINK: inghiotte ciò che entra e sparisce con lui.',
  APE: 'APE · l’aperitivo. È WIN, ma qui non ce n’è ancora nessuno.',
  DIMUTU: 'DIMUTU · il portinaio. È STOP, e la sua regola non si sposta.',
  BOX: 'BOX · i pacchi per l’ufficio. Senza una regola non fanno niente.',
  MONKEY: 'MONKEY · una scimmia. Per ora non ce ne sono.',
  DRAIN: 'DRAIN · il tombino. È SINK: inghiotte ciò che ci finisce sopra.',
  HOME: 'HOME · il portone di casa.',
  BED: 'BED · il letto. Lontanissimo.',
  KEY: 'KEY · le chiavi di casa. Dentro casa.',
  BOTTLE: 'BOTTLE · i vuoti della serata.',
  '18:00': '18:00 · l’orologio del bar. Che cosa succede alle 18:00? Scrivilo tu.',
  IS: 'IS · unisce un nome a ciò che diventa. Vale in orizzontale e in verticale.',
  AND: 'AND · unisce due nomi o due effetti nella stessa frase.',
  YOU: 'YOU · chi è YOU si muove con i tuoi comandi.',
  STOP: 'STOP · non si passa.',
  PUSH: 'PUSH · si può spingere.',
  SINK: 'SINK · inghiotte ciò che entra e sparisce con lui. Vale anche per le parole.',
  DEFEAT: 'DEFEAT · se lo tocchi sei fuori.',
  WIN: 'WIN · tocca chi è WIN e la stanza è risolta.',
};

const picks = [...document.querySelectorAll('.pick')].map(button => [button.dataset.skin, button.querySelector('canvas').getContext('2d')]);
const images = {}, tints = new Map(), facing = new Map(), hints = levels.map(() => 0);
let timer, interval, held = null, swipe = null;
let motion = null, transition = null, particles = [], winAt = 0;
let dirty = true, previousFrame = -1, ruleFlash = 0, assetsReady = false;
let taught = false, messageTimer, failTimer, stuckShown = false;

/* ---------- messages ---------- */
const baseText = () => `${campaign.level.goal} ${campaign.level.subtitle}`;
function say(text, { alert = false, hold = 0 } = {}) {
  clearTimeout(messageTimer);
  message.textContent = text; message.classList.toggle('alert', alert);
  if (hold) messageTimer = setTimeout(() => say(baseText()), hold);
}

/* ---------- drawing ---------- */
function sprite(name, x, y, frame, color = colours[21], target = ctx, size = T) {
  name = name.toLowerCase(); const source = images[name]; if (!source) return;
  const key = `${name}:${color}`; let tinted = tints.get(key);
  if (!tinted) {
    tinted = document.createElement('canvas'); tinted.width = source.width; tinted.height = source.height;
    const c = tinted.getContext('2d'); c.drawImage(source, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, tinted.width, tinted.height);
    tints.set(key, tinted);
  }
  target.drawImage(tinted, frame * T, 0, T, T, Math.round(x), Math.round(y), size, size);
}
function word(entity, active, frame, now, covering) {
  const x = entity.x * T, y = entity.y * T, color = colours[(inks[entity.word] ?? [21, 7])[active ? 0 : 1]];
  // A word sits straight on the floor; it only gets a backing when it hides something underneath.
  if (covering) { ctx.fillStyle = FLOOR; ctx.fillRect(x, y, T, T); }
  sprite('text-' + (entity.word === '18:00' ? '1800' : entity.word.toLowerCase()), x, y, frame, color);
  if (active && now < ruleFlash && !reduced.matches) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 23, y + 23, 1, 1); }
}
function burst(x, y, color, count = 14) {
  if (reduced.matches) return;
  for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2; particles.push({ x, y, vx: Math.cos(a) * (18 + i % 4 * 7), vy: Math.sin(a) * (18 + i % 3 * 9), color, start: performance.now(), life: 500 + i % 4 * 80 }); }
}
function paint(now, frame) {
  const state = campaign.game.state, { rules, active } = inspect(state);
  ctx.globalAlpha = 1; ctx.fillStyle = colours[28]; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Quiet floor tiles mark where one can walk; everything else stays black.
  for (const [x1, y1, x2, y2] of campaign.level.floor ?? []) {
    ctx.fillStyle = FLOOR; ctx.fillRect(x1 * T, y1 * T, (x2 - x1 + 1) * T, (y2 - y1 + 1) * T);
    ctx.fillStyle = '#191922';
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) {
      const h = (x * 73 + y * 151 + x * y * 31) % 9;           // the same few cells every time
      if (h > 2) continue;
      const px = x * T + 4 + (x * 5 + h * 7) % 14, py = y * T + 5 + (y * 3 + h * 5) % 13;
      ctx.fillRect(px, py, 2, 1); if (h) ctx.fillRect(px + (h === 1 ? 2 : -1), py + 1, 1, 1);
    }
  }
  const decor = campaign.level.decor ?? [], drunk = campaign.level.drunk && !reduced.matches;
  for (const d of decor) if (!d.wall) sprite(d.sprite, d.x * T, d.y * T, frame, colours[7]);
  const wallSet = new Set(state.entities.filter(e => e.type === 'WALL' && !e.word).map(e => `${e.x},${e.y}`));
  const wallFrame = (x, y) => [[1, 0], [0, -1], [-1, 0], [0, 1]].reduce((mask, [dx, dy], i) => mask | (wallSet.has(`${x + dx},${y + dy}`) ? 1 << i : 0), 0) * 3 + frame;
  for (const e of state.entities.filter(e => !e.word)) {
    let x = e.x * T, y = e.y * T;
    const old = motion?.before.get(e.id);
    if (old && !reduced.matches) { const p = Math.min(1, (now - motion.start) / 75); if (p < 1) { const q = Math.round(p * 4) / 4; x = (old.x + (e.x - old.x) * q) * T; y = (old.y + (e.y - old.y) * q) * T; } }
    const character = CHARACTERS.includes(e.type), direction = facing.get(e.id) ?? (e.type === 'BOSS' || e.type === 'DIMUTU' ? 2 : e.type === 'RABE' ? 1 : 0);   // the boss looks into the office, Rabe towards the way out
    const walking = character && old && (old.x !== e.x || old.y !== e.y);
    const f = character ? (walking ? 12 + direction * 12 + (state.moves % 4) * 3 + frame : direction * 3 + frame) : e.type === 'WALL' ? wallFrame(e.x, e.y) : frame;
    sprite(spriteFor[e.type] ?? e.type, x, y, f, palette[e.type]);
    // Seeing double: whoever is YOU has a ghost that drifts beside it.
    if (drunk && propertiesFor(e, rules).has('YOU')) { ctx.globalAlpha = .32; sprite(spriteFor[e.type] ?? e.type, x + Math.round(Math.sin(now / 520) * 4) + 3, y + Math.round(Math.cos(now / 710) * 2), f, palette[e.type]); ctx.globalAlpha = 1; }
    if (propertiesFor(e, rules).has('WIN') && frame === 1) { ctx.fillStyle = '#f5d477'; ctx.fillRect(x + 1, y + 3, 2, 2); ctx.fillRect(x + 21, y + 21, 1, 1); }
  }
  for (const d of decor) if (d.wall) { ctx.fillStyle = colours[28]; ctx.fillRect(d.x * T, d.y * T, T, T); sprite(d.sprite, d.x * T, d.y * T, frame, palette[d.sprite.toUpperCase()] ?? colours[7]); }
  const taken = new Set(state.entities.filter(e => !e.word).map(e => `${e.x},${e.y}`));
  for (const e of state.entities.filter(e => e.word)) word(e, active.has(e.id), frame, now, taken.has(`${e.x},${e.y}`));
  for (const p of particles) { const age = (now - p.start) / 1000; ctx.globalAlpha = Math.max(0, 1 - (now - p.start) / p.life); ctx.fillStyle = p.color; ctx.fillRect(Math.round(p.x + p.vx * age), Math.round(p.y + p.vy * age + age * age * 10), 2, 2); }
  ctx.globalAlpha = 1;
  if (transition) { const age = now - transition.start, alpha = 1 - Math.abs(age - 300) / 300; ctx.fillStyle = `rgba(5,5,5,${Math.max(0, Math.min(1, alpha))})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
}
function fitBoard() {
  // Prefer a whole number of screen pixels per sprite pixel (crisp, even pixels); accept a
  // fractional scale only when the whole-number one would shrink the board by more than 15%.
  const { width, height } = campaign.game.state, dpr = window.devicePixelRatio || 1;
  const fit = Math.min(space.clientWidth / (width * T), space.clientHeight / (height * T)) * dpr, whole = Math.floor(fit);
  const scale = whole >= 1 && whole / fit >= .85 ? whole : fit;
  canvas.style.width = `${Math.max(1, width * T * scale / dpr)}px`; canvas.style.height = `${Math.max(1, height * T * scale / dpr)}px`;
  dirty = true;
}
function synchronize() {
  const { state } = campaign.game, { controlled, time } = inspect(state);
  $('#room-step').textContent = campaign.index < MAIN ? `${campaign.index + 1}/${MAIN}` : 'BONUS';
  $('#room-name').textContent = campaign.level.name.toUpperCase();
  $('#moves').textContent = state.moves;
  $('#clock').textContent = campaign.level.clock ? time : '';
  $('#clock').classList.toggle('open', time === '18:00');
  undoButton.disabled = !campaign.canUndo;
  space.classList.toggle('drunk', Boolean(campaign.level.drunk));
  canvas.setAttribute('aria-label', `${campaign.level.name}. Griglia ${state.width} per ${state.height}. ${state.moves} mosse. ${controlled.length} personaggi controllati.`);
  if (canvas.width !== state.width * T || canvas.height !== state.height * T) { canvas.width = state.width * T; canvas.height = state.height * T; ctx.imageSmoothingEnabled = false; }
  fitBoard();
}
function frameLoop(now) {
  const f = reduced.matches ? 0 : Math.floor(now / 165) % 3;
  if (transition) {
    const elapsed = now - transition.start;
    if (elapsed >= 300 && !transition.swapped) { campaign.advance(); transition.swapped = true; enterRoom(); }
    if (elapsed >= 600) { transition = null; setBusy(false); dirty = true; }
  }
  if (motion && now - motion.start > 90) motion = null;
  particles = particles.filter(p => now - p.start < p.life);
  if (assetsReady && (dirty || f !== previousFrame || (campaign.level.drunk && !reduced.matches && !screenOpen()) || motion || transition || particles.length || now < ruleFlash)) { paint(now, f); dirty = false; previousFrame = f; }
  if (winAt && now >= winAt) { winAt = 0; (campaign.index < MAIN ? showFinale : showNight)(); }
  if (assetsReady && !intro.hidden) paintIntro(now, f);
  if (assetsReady && !finale.hidden) paintFinale(now, f);
  if (assetsReady && !night.hidden) paintNight(now, f);
  requestAnimationFrame(frameLoop);
}

/* ---------- playing ---------- */
function stopRepeat() { clearTimeout(timer); clearInterval(interval); held = null; }
// Repeat an action while a finger or button stays down: first after a pause, then at a steady pace.
function armRepeat(action, delay = 380, pace = 150) { clearTimeout(timer); clearInterval(interval); timer = setTimeout(() => { interval = setInterval(action, pace); }, delay); }
// Capture can fail if the pointer is already gone; the gesture should still count.
function capture(element, id) { try { element.setPointerCapture(id); } catch {} }
function setBusy(value) { space.setAttribute('aria-busy', String(value)); for (const b of document.querySelectorAll('[data-dir],#help,#menu')) b.disabled = value; }
function clearEffects() { motion = null; particles = []; winAt = 0; clearTimeout(failTimer); }
function enterRoom() { clearEffects(); stuckShown = false; say(baseText()); synchronize(); }

// After every move: is the room certainly lost? Then say so, and offer the way back.
function judge(previous) {
  clearTimeout(failTimer);
  const result = verdict(campaign.game.state, campaign.level, previous);
  if (!result) { stuckShown = false; return; }
  if (result.kind === 'stuck' && stuckShown) return;
  stuckShown = result.kind === 'stuck';
  stopRepeat(); swipe = null;
  say(result.text, { alert: true });
  failTimer = setTimeout(() => { if (!dialog.open) showFail(result); }, reduced.matches ? 150 : 700);
}
function move(dir) {
  if (dialog.open || transition || !assetsReady || screenOpen()) return;
  const before = campaign.game.state, old = new Map(before.entities.map(e => [e.id, e])), oldRules = inspect(before).rules.map(r => r.text);
  if (!campaign.move(dir)) return;
  const now = performance.now(), state = campaign.game.state;
  if (!taught) { taught = true; if (message.textContent === firstHint) say(baseText()); }
  motion = { before: old, start: now };
  for (const e of state.entities) { const p = old.get(e.id); if (p && (e.x !== p.x || e.y !== p.y) && !(e.type === 'BOSS' && (dir === 'up' || dir === 'down'))) facing.set(e.id, { right: 0, up: 1, left: 2, down: 3 }[dir]); }   // the boss is only drawn in profile
  for (const e of before.entities) if (!state.entities.some(n => n.id === e.id)) burst((e.x + .5) * T, (e.y + .5) * T, palette[e.type] ?? '#ec8abc');
  for (const e of state.entities) { const p = old.get(e.id); if (p && p.type !== e.type) burst((e.x + .5) * T, (e.y + .5) * T, palette[e.type] ?? '#ffffff', 20); }
  const rules = inspect(state).rules.map(r => r.text), born = rules.filter(r => !oldRules.includes(r)), broken = oldRules.filter(r => !rules.includes(r));
  if (born.length || broken.length) {
    ruleFlash = now + 320;
    if (campaign.level.clock && inspect(before).time !== inspect(state).time && inspect(state).time === '18:00') say(`${born.join(' · ')} — sono le 18:00, è l’ora dell’aperitivo.`, { alert: true, hold: 7000 });
    else say(born.length ? `Nuova regola: ${born.join(' · ')}` : `Regola rotta: ${broken.join(' · ')}`, { alert: true, hold: 6000 });
  }
  const note = campaign.level.note?.(before, state);
  if (note) say(note, { alert: true, hold: 7000 });
  synchronize();
  if (state.won) {
    stopRepeat(); swipe = null;
    const goal = state.entities.find(e => propertiesFor(e, inspect(state).rules).has('WIN'));
    if (goal) burst((goal.x + .5) * T, (goal.y + .5) * T, '#f5d477', 28);
    if (campaign.index < MAIN - 1) {
      if (reduced.matches) { campaign.advance(); enterRoom(); }
      else { say(campaign.level.done, { alert: true }); transition = { start: now, swapped: false }; setBusy(true); }
    } else { say(campaign.index === MAIN - 1 ? 'APE IS WIN!' : 'BED IS WIN!', { alert: true }); winAt = now + (reduced.matches ? 100 : 700); }
    return;
  }
  judge(before);
}
function undo() {
  transition = null; setBusy(false);
  if (!campaign.undo()) { stopRepeat(); return; }
  clearEffects();
  stuckShown = verdict(campaign.game.state, campaign.level)?.kind === 'stuck';
  say('Mossa annullata.', { hold: 2500 }); synchronize();
}
function resetRoom() { if (dialog.open) dialog.close(); transition = null; setBusy(false); campaign.restartRoom(); hints[campaign.index] = 0; enterRoom(); }
function restartAll() { if (dialog.open) dialog.close(); stopRepeat(); transition = null; setBusy(false); campaign.restartAll(); hints.fill(0); startedAt = performance.now(); enterRoom(); }

/* ---------- dialogs ---------- */
function showDialog(title, html) { stopRepeat(); swipe = null; $('#dialog-title').textContent = title; content.innerHTML = html; content.scrollTop = 0; if (!dialog.open) dialog.showModal(); }
function showFail(result) {
  showDialog(result.kind === 'dead' ? 'OPS!' : 'VICOLO CIECO', `<p class="big">${result.text}</p><p class="muted">Capita anche ai migliori. Si torna indietro.</p><button class="btn primary" id="fail-undo">ANNULLA LA MOSSA</button><button class="btn" id="fail-restart">RICOMINCIA LA STANZA</button>`);
  $('#fail-undo').addEventListener('click', () => { dialog.close(); undo(); });
  $('#fail-restart').addEventListener('click', resetRoom);
}
/* ---------- title and ending screens ---------- */
const intro = $('#intro'), finale = $('#finale'), night = $('#night');
const introArt = $('#intro-art'), finaleArt = $('#finale-art'), nightArt = $('#night-art');
const introCtx = introArt.getContext('2d'), finaleCtx = finaleArt.getContext('2d'), nightCtx = nightArt.getContext('2d');
let introStart = 0, startedAt = performance.now(), confetti = [], bonusAt = 0;
const screenOpen = () => !intro.hidden || !finale.hidden || !night.hidden;
// Scene canvases use a whole number of screen pixels per sprite pixel, like the board.
function fitArt(art, share = .6) {
  const dpr = window.devicePixelRatio || 1, room = Math.min(innerWidth - 32, 420);
  const scale = Math.max(1, Math.round(Math.floor(room * dpr / art.width) * share));
  art.style.width = `${art.width * scale / dpr}px`; art.style.height = `${art.height * scale / dpr}px`;
}
function tile(target, name, x, y, frame, active) {
  sprite('text-' + name.toLowerCase(), x, y, frame, colours[(inks[name] ?? [21, 7])[active ? 0 : 1]], target);
}
// The title writes itself the way the game is played: Rabe walks in and pushes YOU against
// RABE IS — the rule lights up.
function paintIntro(now, frame) {
  const c = introCtx, t = reduced.matches ? 1e9 : now - introStart, y = 6, steps = [1150, 1400];
  for (const [name, pc] of picks) {
    pc.clearRect(0, 0, T, T);
    const pose = name === skin && !reduced.matches ? 12 + 3 * 12 + (Math.floor(now / 220) % 4) * 3 : 9;   // the chosen one walks on the spot
    sprite(skins[name][0], 0, 0, pose + frame, colours[skins[name][1]], pc);
  }
  c.fillStyle = colours[28]; c.fillRect(0, 0, introArt.width, introArt.height);
  const taken = steps.filter(s => t >= s).length, since = taken ? t - steps[taken - 1] : 1e9;
  const slide = since < 75 ? 1 - Math.round(since / 75 * 4) / 4 : 0, lit = t >= steps[1] + 90;
  const shift = (2 - taken + slide) * T;
  if (t >= 300) tile(c, 'RABE', 12, y, frame, lit);
  if (t >= 550) tile(c, 'IS', 36, y, frame, lit);
  if (t >= 800) {
    tile(c, 'YOU', 60 + shift, y, frame, lit);
    const pose = since < 110 ? 12 + 2 * 12 + (taken % 4) * 3 : 2 * 3;   // walking left, then standing by the words
    sprite(spriteFor.RABE, 84 + shift, y, pose + frame, palette.RABE, c);
  }
  if (t >= steps[1] + 900) revealMenu();   // let the finished title sit for a moment
}
function paintFinale(now, frame) {
  const c = finaleCtx, w = finaleArt.width, h = finaleArt.height;
  c.fillStyle = colours[28]; c.fillRect(0, 0, w, h);
  for (const p of confetti) {
    const age = reduced.matches ? 0 : (now - p.start) / 1000;
    c.fillStyle = p.color; c.fillRect(Math.round(p.x + Math.sin(age * 2 + p.phase) * 3), Math.round((p.y + age * p.speed) % (h + 4) - 4), 2, 2);
  }
  sprite('ape', w / 2 - 24, 2, frame, palette.APE, c, 48);
  c.fillStyle = colours[28]; c.fillRect(w / 2 - 38, 54, 76, 28);   // keep the confetti out of the letters
  ['APE', 'IS', 'WIN'].forEach((name, i) => tile(c, name, w / 2 - 36 + i * T, 56, frame, true));
}
// The splash shows the title as large as the screen allows; the menu keeps it a size smaller.
function fitIntro(menu) {
  const dpr = window.devicePixelRatio || 1, full = Math.max(1, Math.floor(Math.min(innerWidth - 32, 420) * dpr / introArt.width));
  const scale = menu ? Math.max(1, Math.round(full * .75)) : full;
  introArt.style.width = `${introArt.width * scale / dpr}px`; introArt.style.height = `${introArt.height * scale / dpr}px`;
}
// From splash to menu: the menu takes its place in the layout, and the title glides from where
// it was to where it now belongs.
function revealMenu() {
  if (intro.classList.contains('ready')) return;
  const first = introArt.getBoundingClientRect();
  intro.classList.add('ready'); fitIntro(true);
  if (reduced.matches) return;
  const last = introArt.getBoundingClientRect();
  introArt.style.transition = 'none';
  introArt.style.transform = `translateY(${first.top + first.height / 2 - last.top - last.height / 2}px) scale(${first.width / last.width})`;
  requestAnimationFrame(() => requestAnimationFrame(() => { introArt.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; introArt.style.transform = ''; }));
}
function skipSplash() { introStart = performance.now() - 10000; revealMenu(); }
function showIntro() {
  taught = false; intro.classList.remove('ready', 'leaving'); introArt.style.transition = 'none'; introArt.style.transform = '';
  intro.hidden = false; intro.scrollTop = 0; introStart = performance.now(); fitIntro(false);
}
function startGame() {
  if (intro.hidden || intro.classList.contains('leaving')) return;
  intro.classList.add('leaving'); goFullscreen();
  setTimeout(() => {
    intro.hidden = true; intro.classList.remove('leaving');
    // Back from the title screen: the time spent there does not count.
    if (pausedAt) { const away = performance.now() - pausedAt; startedAt += away; bonusAt += away; pausedAt = 0; $('#start').textContent = 'GIOCA'; }
    else { startedAt = performance.now(); say(firstHint); }
    fitBoard();
  }, reduced.matches ? 0 : 260);
}
function showFinale() {
  const total = campaign.previous.slice(0, MAIN - 1).reduce((sum, game) => sum + game.state.moves, 0) + campaign.game.state.moves;
  const seconds = Math.max(1, Math.round((performance.now() - startedAt) / 1000)), time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  // Until a real appointment is set in level.js, the ticket speaks for the group.
  const when = [invitation.date, invitation.time].filter(Boolean).join(' · ');
  if (when) { $('#finale-when').textContent = when.toUpperCase(); $('#finale-when-note').hidden = true; }
  if (invitation.place) { $('#finale-where').textContent = invitation.place.toUpperCase(); $('#finale-where-note').hidden = true; }
  const map = $('#finale-map'); map.hidden = !invitation.mapUrl; if (invitation.mapUrl) map.href = invitation.mapUrl;
  $('#finale-score').textContent = `${total} MOSSE · ${time}`;
  const story = storyOf();
  $('#finale-story').textContent = story.short; $('#finale-story').hidden = !story.short;
  const link = location.origin + location.pathname;
  shareText = `RABE IS YOU 🍹\nUscito dall’ufficio e arrivato all’ape in ${total} mosse e ${time}.${story.long ? '\n' + story.long : ''}`;
  finaleMessage = shareText;
  const shades = [colours[18], colours[30], colours[29], colours[26], colours[21], colours[23]], now = performance.now();
  confetti = Array.from({ length: 30 }, (_, i) => ({ x: (i * 37) % finaleArt.width, y: (i * 53) % finaleArt.height, speed: 12 + (i * 7) % 20, phase: i, color: shades[i % shades.length], start: now }));
  finale.hidden = false; finale.scrollTop = 0; fitArt(finaleArt);
}
// How were the rooms solved? The interesting part of a result is the route, not the stopwatch.
function storyOf() {
  const short = [], long = [];
  const room = id => campaign.previous.find(game => game.levelId === id)?.state;
  const office = room('office'), lobby = room('lobby'), bar = campaign.game.state;
  if (office) {
    const has = id => office.entities.some(e => e.id === id), names = { 'boss-rule-0': 'BOSS', 'boss-rule-1': 'IS', 'boss-rule-2': 'STOP', push: 'PUSH' };
    const thrown = Object.keys(names).filter(id => !has(id)).map(id => names[id]);
    if (inspect(office).rules.some(r => r.text === 'BOSS IS WIN')) { short.push('BOSS IS WIN'); long.push('In ufficio ho scritto BOSS IS WIN e ho vinto toccando il capo.'); }
    else if (!has('boss-body')) { short.push('CAPO NELLA POSTA'); long.push('Il capo l’ho spedito nella posta.'); }
    else if (thrown.length) { short.push(`${thrown.join(' E ')} NELLA POSTA`); long.push(`Per uscire ho buttato ${thrown.join(' e ')} nella posta.`); }
  }
  if (lobby) {
    const rules = inspect(lobby).rules.map(r => r.text);
    if (rules.includes('DIMUTU IS BOX')) { short.push('DIMUTU IS BOX'); long.push('Il portinaio l’ho trasformato in un pacco.'); }
    else if (rules.includes('BOX IS YOU')) { short.push('BOX IS YOU'); long.push('Dalla portineria sono uscito come pacco.'); }
    else if (rules.includes('BOX IS RABE')) { short.push('BOX IS RABE'); long.push('In portineria i pacchi sono diventati me.'); }
  }
  const rules = inspect(bar).rules.map(r => r.text);
  if (rules.includes('18:00 IS APE')) { short.push('18:00 IS APE'); long.push('Alle 18:00 l’orologio è diventato uno spritz.'); }
  else if (rules.includes('18:00 IS WIN')) { short.push('18:00 IS WIN'); long.push('Al bar ho fatto vincere l’orologio.'); }
  return { short: short.join(' · '), long: long.join(' ') };
}
const whatsapp = text => 'https://wa.me/?text=' + encodeURIComponent(`${text}\nProva a fare di meglio: ${location.origin + location.pathname}`);
let shareText = '', finaleMessage = '', nightMessage = '';
// Buttons, not links: ad blockers hide every <a href="https://wa.me/?text=…"> as a "social share" widget.
// window.open returns null with 'noopener', so the opener is cut by hand; a blocked pop-up falls back to this tab.
function openWhatsApp(text) { const url = whatsapp(text), tab = window.open(url, '_blank'); if (tab) tab.opener = null; else location.href = url; }
$('#sfida').addEventListener('click', () => openWhatsApp(finaleMessage));
$('#night-sfida').addEventListener('click', () => openWhatsApp(nightMessage));
function backToTitle() { finale.hidden = night.hidden = true; pausedAt = 0; $('#start').textContent = 'GIOCA'; restartAll(); showIntro(); }
// From the in-game MENU: the title screen over the game in progress; GIOCA becomes CONTINUA and resumes it.
let pausedAt = 0;
function toTitle() { if (dialog.open) dialog.close(); stopRepeat(); swipe = null; pausedAt = performance.now(); $('#start').textContent = 'CONTINUA'; showIntro(); skipSplash(); }
// The bonus room starts from the bar: going back from it would undo the evening.
function startBonus() {
  finale.hidden = true; campaign.advance(); campaign.previous = []; bonusAt = performance.now(); enterRoom();
}
function showNight() {
  const seconds = Math.max(1, Math.round((performance.now() - bonusAt) / 1000)), time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('#night-score').textContent = `${campaign.game.state.moves} MOSSE · ${time}`;
  nightMessage = (`${shareText}\nPoi il rientro, in ${campaign.game.state.moves} mosse: chiavi nel tombino, su per la grondaia da scimmia, a letto dal vicino.`);
  night.hidden = false; night.scrollTop = 0; fitArt(nightArt);
}
function paintNight(now, frame) {
  const c = nightCtx, w = nightArt.width, h = nightArt.height;
  c.fillStyle = colours[28]; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) if ((Math.floor(now / 700) + i) % 5) { c.fillStyle = colours[i % 3 ? 14 : 30]; c.fillRect((i * 41) % w, (i * 13) % 46, 1, 1); }   // stars
  sprite('bed', w / 2 - 24, 4, frame, palette.BED, c, 48);
  sprite('monkey', w / 2 - 50, 26, frame, palette.MONKEY, c);
  c.fillStyle = colours[21]; const z = Math.floor(now / 500) % 3;
  for (let i = 0; i <= z; i++) c.fillRect(w / 2 + 22 + i * 5, 14 - i * 5, 3, 1);   // z z z
  ['BED', 'IS', 'WIN'].forEach((name, i) => tile(c, name, w / 2 - 36 + i * T, 56, frame, true));
}
function showCredits() {
  showDialog('CREDITI', `<p class="big">Un gioco di Rabebop.</p>
<p>Idea e regole sono un omaggio a <b>Baba Is You</b> di Hempuli (Arvi Teikari).</p>
<p>Tessere, personaggi e oggetti sono disegni originali del gioco. La palette dei colori viene dal <a href="https://github.com/miaklwalker/BabaIsYou" target="_blank" rel="noopener">remake di miaklwalker</a> (<a href="./assets/BABA-REMAKE-LICENSE.txt" target="_blank">licenza</a>).</p>
<p>Font Jersey 25, The Soft Type Project Authors, licenza <a href="https://openfontlicense.org" target="_blank" rel="noopener">OFL</a>.</p>
<p>Codice MIT, disegni e testi CC BY 4.0 (<a href="./LICENSE.txt" target="_blank">licenza</a>).</p>
<button class="btn" id="credits-back">INDIETRO</button>`);
  $('#credits-back').addEventListener('click', showHelp);
}
function hint() {
  const list = campaign.level.hints, i = Math.min(hints[campaign.index]++, list.length - 1);
  showDialog(`INDIZIO ${i + 1} / ${list.length}`, `<p class="big">${list[i]}</p>${i < list.length - 1 ? '<button class="btn" id="next-hint">UN ALTRO INDIZIO</button>' : ''}<button class="btn primary" id="hint-ok">HO CAPITO</button>`);
  $('#next-hint')?.addEventListener('click', hint);
  $('#hint-ok').addEventListener('click', () => dialog.close());
}
function setSkin(name, save = true) {
  if (!skins[name]) return;
  skin = name; spriteFor.RABE = skins[name][0]; palette.RABE = colours[skins[name][1]]; dirty = true;
  for (const button of document.querySelectorAll('.pick')) { const on = button.dataset.skin === name; button.setAttribute('aria-checked', String(on)); button.tabIndex = on ? 0 : -1; }
  if (save) { try { localStorage.setItem('rabe-skin', name); } catch {} }
}
function readPreference() { try { return localStorage.getItem('rabe-dpad') === '1'; } catch { return false; } }
function showDpad(on, save = true) { dpad.hidden = !on; controls.classList.toggle('with-dpad', on); if (save) { try { localStorage.setItem('rabe-dpad', on ? '1' : '0'); } catch {} } requestAnimationFrame(fitBoard); }
function openMenu() {
  const rules = inspect(campaign.game.state).rules.map(r => `<li>${r.text}</li>`).join('') || '<li>Nessuna regola attiva</li>';
  showDialog('MENU', `<p class="menu-label">REGOLE ATTIVE</p><ul class="rule-list">${rules}</ul><button class="btn" id="menu-hint">UN INDIZIO</button><button class="btn" id="reset-room">RICOMINCIA LA STANZA</button>${campaign.index ? '<button class="btn" id="reset-all">RIPARTI DALL’UFFICIO</button>' : ''}<button class="btn" id="toggle-dpad" aria-pressed="${!dpad.hidden}">FRECCE SULLO SCHERMO: ${dpad.hidden ? 'NO' : 'SÌ'}</button><button class="btn" id="toggle-skin">PERSONAGGIO: ${skin.toUpperCase()}</button><button class="btn" id="menu-help">COME SI GIOCA</button><button class="btn" id="to-title">MENU PRINCIPALE</button>`);
  $('#to-title').addEventListener('click', toTitle);
  $('#toggle-skin').addEventListener('click', e => { const all = Object.keys(skins); setSkin(all[(all.indexOf(skin) + 1) % all.length]); e.currentTarget.textContent = `PERSONAGGIO: ${skin.toUpperCase()}`; });
  $('#menu-hint').addEventListener('click', hint);
  $('#reset-room').addEventListener('click', resetRoom);
  $('#reset-all')?.addEventListener('click', restartAll);
  const toggle = $('#toggle-dpad');
  toggle.addEventListener('click', () => { showDpad(dpad.hidden); toggle.textContent = `FRECCE SULLO SCHERMO: ${dpad.hidden ? 'NO' : 'SÌ'}`; toggle.setAttribute('aria-pressed', String(!dpad.hidden)); });
  $('#menu-help').addEventListener('click', showHelp);
}
function showHelp() {
  const w = (cls, text) => `<span class="w ${cls}">${text}</span>`;
  showDialog('COME SI GIOCA', `<img class="help-title" src="./assets/title.png" alt="RABE IS YOU" width="160" height="48">
<ol>
<li>${touch ? '<b>Scorri il dito</b> in qualunque punto per muovere Rabe, cioè te. Tieni il dito fermo per continuare a camminare.' : 'Muovi Rabe, cioè te, con le <b>frecce</b> o WASD.'}</li>
<li>Le parole sul campo sono <b>regole</b>. Tre tessere in fila, per esempio ${w('noun', 'WALL')} ${w('is', 'IS')} ${w('stop', 'STOP')}, e la regola vale: i muri bloccano.</li>
<li>Le parole <b>si spingono</b>. Togli una tessera dalla fila e la regola smette di valere. Mettine un’altra e ne nasce una nuova.</li>
<li>Gli effetti: ${w('you', 'YOU')} sei tu · ${w('win', 'WIN')} toccalo e hai vinto · ${w('stop', 'STOP')} non si passa · ${w('push', 'PUSH')} si spinge · ${w('sink', 'SINK')} inghiotte ciò che entra.</li>
<li>Hai sbagliato? <b>ANNULLA</b> torna indietro di una mossa. Tenendolo premuto riavvolgi.</li>
</ol>
<p>Tre stanze: scappi dall’ufficio, superi il portinaio, fai aprire il bar. Tocca una parola per sapere che cosa fa.</p>
<p class="muted">Bloccato in una stanza? Gli indizi sono nel MENU, durante il gioco.</p>
<button class="btn primary" id="help-ok">GIOCA</button>
<p class="muted">Tastiera: frecce o WASD · Z annulla · M menu.</p>
<p class="muted">Un omaggio a Baba Is You di Hempuli. <button class="link" id="credits">Crediti</button></p>`);
  $('#credits').addEventListener('click', showCredits);
  $('#help-ok').addEventListener('click', () => dialog.close());
}

/* ---------- input ---------- */
for (const button of document.querySelectorAll('[data-dir]')) {
  button.addEventListener('pointerdown', e => { if (held !== null || e.button > 0) return; e.preventDefault(); held = e.pointerId; capture(button, e.pointerId); move(button.dataset.dir); if (held === null || transition || dialog.open) return; armRepeat(() => move(button.dataset.dir), 280, 140); });
  button.addEventListener('click', e => { if (e.detail === 0) move(button.dataset.dir); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, stopRepeat);
}
// Holding Annulla keeps rewinding, like holding an arrow keeps walking.
undoButton.addEventListener('pointerdown', e => { if (held !== null || e.button > 0 || undoButton.disabled) return; e.preventDefault(); held = e.pointerId; capture(undoButton, e.pointerId); undo(); if (held !== null) armRepeat(undo, 420, 110); });
undoButton.addEventListener('click', e => { if (e.detail === 0) { stopRepeat(); undo(); } });
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) undoButton.addEventListener(name, stopRepeat);
$('#menu').addEventListener('click', openMenu);
$('#help').addEventListener('click', showHelp);
$('#close-dialog').addEventListener('click', () => dialog.close());
document.addEventListener('keydown', e => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (screenOpen()) {
    const side = { ArrowLeft: -1, ArrowUp: -1, a: -1, w: -1, ArrowRight: 1, ArrowDown: 1, d: 1, s: 1 }[e.key.length > 1 ? e.key : e.key.toLowerCase()];
    if (!intro.hidden && intro.classList.contains('ready') && side) {
      // Left and right pick the character; the radio focus follows the choice.
      e.preventDefault(); const all = Object.keys(skins), next = all[(all.indexOf(skin) + side + all.length) % all.length];
      setSkin(next); if (document.activeElement?.classList.contains('pick')) document.querySelector(`.pick[data-skin="${next}"]`).focus();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (document.activeElement?.matches('button, a') && !document.activeElement.classList.contains('pick')) return;   // let the focused button act
      e.preventDefault(); (!finale.hidden || !night.hidden ? backToTitle : intro.classList.contains('ready') ? startGame : skipSplash)();
    }
    return;
  }
  const keys = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left', w: 'up', d: 'right', s: 'down', a: 'left' };
  const key = e.key.toLowerCase(), dir = keys[e.key] ?? keys[key];
  if (dir) { e.preventDefault(); move(dir); }
  else if (key === 'z') { e.preventDefault(); undo(); }
  else if ((key === 'r' || key === 'm') && !e.repeat) openMenu();
});

function readTile(cx, cy) {
  const r = canvas.getBoundingClientRect(), state = campaign.game.state;
  if (cx < r.left || cy < r.top || cx >= r.right || cy >= r.bottom) return;
  const x = Math.floor((cx - r.left) / r.width * state.width), y = Math.floor((cy - r.top) / r.height * state.height);
  const cell = state.entities.filter(e => e.x === x && e.y === y), tile = cell.find(e => e.word) ?? cell[0];
  const name = tile ? tile.word ?? tile.type : (campaign.level.decor ?? []).find(d => d.x === x && d.y === y && d.wall)?.sprite.toUpperCase();
  if (name) say(campaign.level.explain?.[name] ?? explain[name] ?? name, { hold: 8000 });
}
// Swipe anywhere on the board area: one swipe is one step. Changing direction mid-gesture
// takes a new step; resting the finger after a swipe keeps walking that way.
const keepWalking = () => { if (swipe?.dir) move(swipe.dir); else stopRepeat(); };
space.addEventListener('pointerdown', e => {
  // A new primary pointer means every earlier finger is up: drop a gesture whose release was missed.
  if (swipe && e.isPrimary && e.pointerId !== swipe.id) { swipe = null; stopRepeat(); }
  if (swipe || e.button > 0 || dialog.open || screenOpen()) return;
  swipe = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, restX: e.clientX, restY: e.clientY, dir: null };
  capture(space, e.pointerId);
});
space.addEventListener('pointermove', e => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE) {
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    swipe.x = e.clientX; swipe.y = e.clientY;
    if (dir !== swipe.dir) { swipe.dir = dir; swipe.restX = e.clientX; swipe.restY = e.clientY; move(dir); if (swipe) armRepeat(keepWalking); return; }
  }
  // The finger is still travelling: wait until it rests before repeating.
  if (swipe.dir && Math.hypot(e.clientX - swipe.restX, e.clientY - swipe.restY) > 6) { swipe.restX = e.clientX; swipe.restY = e.clientY; armRepeat(keepWalking); }
});
function endSwipe(e) {
  if (!swipe || e.pointerId !== swipe.id) return;
  const tap = e.type === 'pointerup' && !swipe.dir && Math.hypot(e.clientX - swipe.startX, e.clientY - swipe.startY) < 10;
  swipe = null; stopRepeat();
  if (tap) readTile(e.clientX, e.clientY);
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) space.addEventListener(name, endSwipe);
for (const type of ['blur', 'pagehide']) window.addEventListener(type, () => { swipe = null; stopRepeat(); });
document.addEventListener('visibilitychange', () => { swipe = null; stopRepeat(); });
new ResizeObserver(fitBoard).observe(space); window.visualViewport?.addEventListener('resize', fitBoard);

/* ---------- start ---------- */
$('#start').addEventListener('click', startGame);
$('#home-tip').hidden = !(iOS && touch && !installed && !document.fullscreenEnabled);
$('#intro-help').addEventListener('click', showHelp);
$('#again').addEventListener('click', backToTitle);
$('#bonus').addEventListener('click', startBonus);
$('#night-again').addEventListener('click', backToTitle);
intro.addEventListener('pointerdown', () => { if (!intro.classList.contains('ready')) skipSplash(); });
if (!touch) { $('#howto-move').textContent = 'FRECCE'; $('#howto-move-rest').textContent = 'o WASD: Rabe si muove. Rabe sei tu.'; }
if (campaign.index) intro.hidden = true;        // ?room=bar is a development shortcut
introCtx.imageSmoothingEnabled = finaleCtx.imageSmoothingEnabled = nightCtx.imageSmoothingEnabled = false;
fitIntro(false); addEventListener('resize', () => { fitIntro(intro.classList.contains('ready')); fitArt(finaleArt); fitArt(nightArt); });
showDpad(readPreference(), false);
say('Caricamento…'); synchronize();
{ let saved = null; try { saved = localStorage.getItem('rabe-skin'); } catch {} setSkin('rapa', false); setSkin(new URLSearchParams(location.search).get('rabe') ?? saved, false); }
for (const button of document.querySelectorAll('.pick')) button.addEventListener('click', () => setSkin(button.dataset.skin));
const names = ['rabe-corvo', 'rabe-rapa', 'boss', 'dimutu', 'ape', 'door', 'mail', 'wall', 'clock', 'box', 'bed', 'key', 'bottle', 'monkey', 'drain', 'pipe', ...['rabe', 'boss', 'dimutu', 'box', 'bed', 'key', 'bottle', 'monkey', 'drain', 'ape', 'door', 'mail', 'wall', 'is', 'and', 'you', 'push', 'stop', 'sink', 'defeat', 'win', '1800'].map(w => 'text-' + w)];
Promise.all(names.map(name => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => { images[name] = image; resolve(); }; image.onerror = () => reject(new Error(name)); image.src = `./assets/${name}.png`; })))
  .then(() => { assetsReady = true; say(firstHint); dirty = true; introStart = performance.now(); })
  .catch(() => say('Uno sprite non è stato caricato. Ricarica la pagina.', { alert: true }));
requestAnimationFrame(frameLoop);
