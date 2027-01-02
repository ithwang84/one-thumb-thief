// 한 손 도둑 — 그림·조작·소리 (규칙은 logic.js, 그림은 tools/bake.js 로 찍은 것)
import * as L from './logic.js';
import M from './meta.js';
import { LEVELS } from './levels.js';
import { STAGES } from './stages.js';
import { GEAR, BONE, SKINS } from './shop.js';
const $ = id => document.getElementById(id), SN = Math.sin(54 * Math.PI / 180), CS = Math.cos(54 * Math.PI / 180), PI = Math.PI;
const canvas = $('c'), g = canvas.getContext('2d'), AUTO = /[?&]auto\b/.test(location.search);
const layer = () => { const c = document.createElement('canvas'), x = c.getContext('2d'); return { c, x }; };
const B = layer(), LT = layer(), TMP = layer();       // 배경 / 불빛 / 가림
const img = {}, packs = {};
let bgs = {};
let LV = LEVELS[0], G = L.create(LV), mode = 'title', shown = null, inShop = false, view = null, sprk = [], floats = [], marks = [], endT = 0, shake = 0, alarmMix = 0, time = 0, seen = {};
let save = { sound: true, lv: {}, gear: {}, bones: 0, skins: [''], skin: '' };
try { const o = JSON.parse(localStorage.getItem('thief-v1') || '{}'); save = { ...save, ...o }; if (o.best) { save.lv = { museum: { best: o.best, stars: o.stars }, ...save.lv }; delete save.best; delete save.stars; } } catch {}
save.money ??= Object.values(save.lv).reduce((s, l) => s + (l.best || 0), 0);   // 가게가 생기기 전에 훔친 최고 기록만큼은 지갑에
const sid = lv => lv.sid || lv.id;                     // 기록 이름: 단계는 s1, s2 …
const rec = id => save.lv[id] || { best: 0, stars: [0, 0, 0] };
const store = () => { try { localStorage.setItem('thief-v1', JSON.stringify(save)); } catch {} };
const won = n => n.toLocaleString('ko-KR') + '원';

// ───────── 화면 크기 ─────────
function resize() {
  const w = $('app').clientWidth, h = $('app').clientHeight, dpr = Math.min(2.5, devicePixelRatio || 1);
  const top = $('hud').offsetTop + $('hud').offsetHeight + 4, s = Math.min(w / 8.3, (h - top - 128) / (16 * SN - M.Y0));   // 넓은 장소도 같은 크기로 보이고 화면이 따라감
  const k = s * dpr;
  view = { w, h, dpr, s, k, top, ox: 0, oy: 0 };
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  for (const l of [B, LT, TMP]) { l.c.width = Math.ceil(L.W * k); l.c.height = Math.ceil((L.H * SN - M.Y0) * k); }
  look(1);
}
function look(f) {                                     // 도둑을 따라가는 화면 (지도가 화면보다 클 때만)
  const { w, h, s, top, dpr } = view, p = G.p, mw = L.W * s, mh = (L.H * SN - M.Y0) * s, low = h - 128, c = (v, a, b) => Math.max(a, Math.min(v, b));
  const ox = L.W <= 9 ? (w - mw) / 2 : c(w / 2 - p.x * s, w - mw + s * .35, -s * .35), oy = (mh <= low - top + 2 ? top : c((top + low) / 2 - (p.z * SN - M.Y0) * s, low - mh, top)) - M.Y0 * s;
  view.ox += (ox * dpr - view.ox) * f; view.oy += (oy * dpr - view.oy) * f;
}
const X = x => view.ox + x * view.k, Y = (z, y = 0) => view.oy + (z * SN - y * CS) * view.k;
const bx = x => x * view.k, by = (z, y = 0) => (z * SN - y * CS - M.Y0) * view.k;
const OX = () => Math.round(view.ox), OY = () => Math.round(view.oy + M.Y0 * view.k);

// ───────── 불빛 ─────────
function conePath(c, e) {
  const F = L.T.fov, sight = L.T.sight, d = e.dir, sn = Math.sin(d), cs = Math.cos(d);
  const tx = e.x + sn * .55 + cs * .28, tz = e.z + cs * .55 - sn * .28;         // 손전등 끝
  c.beginPath(); c.moveTo(bx(tx), by(tz, .42));
  for (let i = 0; i <= 56; i++) {
    const a = d - F + 2 * F * i / 56, r = L.ray(e.x, e.z, a, sight), px = e.x + Math.sin(a) * r, pz = e.z + Math.cos(a) * r;
    const up = r < sight && Math.cos(a) < 0 && L.wall(Math.floor(px), Math.floor(pz)) && !L.wall(Math.floor(px), Math.floor(pz + .06));   // 벽에 비친 빛
    c.lineTo(bx(px), by(pz, up ? .85 : 0));
  }
  c.closePath(); return [bx(e.x), by(e.z, .2)];
}
const lamps = () => G.guards.filter(e => e.type !== 'goose' && !e.asleep && e.state !== 'eat');
function camPath(c, m) {
  const F = L.T.camFov; c.beginPath(); c.moveTo(bx(m.x), by(m.z, .95));
  for (let i = 0; i <= 40; i++) { const a = m.dir - F + 2 * F * i / 40, r = L.ray(m.x, m.z, a, L.T.camSight); c.lineTo(bx(m.x + Math.sin(a) * r), by(m.z + Math.cos(a) * r)); }
  c.closePath(); return [bx(m.x), by(m.z)];
}
function drawCam(m) {
  const k = view.k; g.save(); g.translate(X(m.x), Y(m.z, 1.05)); g.lineWidth = .05 * k; g.strokeStyle = '#2b1a1f';
  g.fillStyle = '#8d97a8'; g.beginPath(); g.arc(0, 0, .17 * k, 0, 7); g.fill(); g.stroke(); g.rotate(Math.atan2(Math.cos(m.dir) * SN, Math.sin(m.dir)));
  g.fillStyle = '#eef2f6'; g.beginPath(); g.roundRect(-.14 * k, -.13 * k, .46 * k, .26 * k, .07 * k); g.fill(); g.stroke();
  g.fillStyle = '#2b1a1f'; g.beginPath(); g.arc(.33 * k, 0, .1 * k, 0, 7); g.fill(); g.fillStyle = m.spot > .05 || Math.sin(time * 6) > 0 ? '#ff4a3a' : '#7a2a24'; g.beginPath(); g.arc(-.03 * k, 0, .05 * k, 0, 7); g.fill(); g.restore();
  if (m.spot > .04) meter(X(m.x), Y(m.z, 1.45), m.spot);
}
function meter(x, y, v) { const k = view.k, d = view.dpr, w = .9 * k; g.fillStyle = '#3a2420'; g.beginPath(); g.roundRect(x - w / 2 - 2 * d, y, w + 4 * d, .19 * k, .1 * k); g.fill(); g.fillStyle = v > .6 ? '#ff5b45' : '#ffd36b'; g.beginPath(); g.roundRect(x - w / 2, y + 2 * d, w * Math.min(1, v), Math.max(1, .19 * k - 4 * d), .08 * k); g.fill(); }
function drawLaser(l) {
  const k = view.k, x0 = X(l.x0 + .04), x1 = X(l.x1 - .04), ph = L.laserAt(l, G.clock), soon = !l.lit && ph > l.off - .5;
  for (const h of [.16, .44, .72]) {
    const y = Y(l.z, h);
    if (l.lit) { g.strokeStyle = 'rgba(255,60,50,.35)'; g.lineWidth = .16 * k; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.strokeStyle = '#ffd9d0'; g.lineWidth = .045 * k; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    else if (soon && Math.sin(time * 40) > 0) { g.strokeStyle = 'rgba(255,90,70,.55)'; g.lineWidth = .03 * k; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    for (const x of [x0, x1]) { g.fillStyle = l.lit || soon ? '#ff4a3a' : '#5c2a2a'; g.strokeStyle = '#2b1a1f'; g.lineWidth = .03 * k; g.beginPath(); g.arc(x, y, .065 * k, 0, 7); g.fill(); g.stroke(); }
  }
}
function drawBack() {
  const { x } = B, w = B.c.width, h = B.c.height, k = view.k, R = L.T.sight * k;
  for (const c of [x, LT.x]) { c.save(); c.beginPath(); c.rect(-OX() - 2, -OY() - 2, canvas.width + 4, canvas.height + 4); c.clip(); }   // 보이는 곳만 그리기
  x.globalAlpha = 1; x.drawImage(bgs.night, 0, 0, w, h);
  const am = alarmMix * (.72 + .28 * Math.sin(time * 5));
  if (am > .01) { x.globalAlpha = am; x.drawImage(bgs.alarm, 0, 0, w, h); x.globalAlpha = 1; }
  const l = LT.x; l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h);
  for (const e of lamps()) {
    const [cx, cy] = conePath(l, e), q = l.createRadialGradient(cx, cy, 0, cx, cy, R);
    q.addColorStop(0, '#fff'); q.addColorStop(.6, '#ffffffd0'); q.addColorStop(1, '#ffffff70'); l.fillStyle = q; l.fill();
  }
  l.globalCompositeOperation = 'source-in'; l.drawImage(bgs.lit, 0, 0, w, h); x.drawImage(LT.c, 0, 0);
  for (const c of G.cams) {
    const [cx, cy] = camPath(x, c), q = x.createRadialGradient(cx, cy, 0, cx, cy, L.T.camSight * k), a = c.spot > .05 ? '255,80,60' : '90,210,255';
    q.addColorStop(0, `rgba(${a},.55)`); q.addColorStop(1, `rgba(${a},.2)`); x.globalAlpha = c.rest ? .35 : 1; x.fillStyle = q; x.fill(); x.globalAlpha = 1;
  }
  for (const e of lamps()) {
    const [cx, cy] = conePath(x, e), hot = e.state === 'chase', q = x.createRadialGradient(cx, cy, 0, cx, cy, R), c = hot ? '255,70,40' : e.state === 'look' ? '255,150,40' : '255,214,90';
    q.addColorStop(0, `rgba(${c},.5)`); q.addColorStop(1, `rgba(${c},${hot ? .3 : .16})`); x.fillStyle = q; x.fill();
    const p = G.p, d = L.dist(e, p), a = L.angle(e, p);                             // 불빛 속 도둑 그림자
    if (d < L.T.sight && d > .5 && Math.abs(L.turn(a, e.dir)) < L.T.fov && L.ray(e.x, e.z, a, d) >= d) {
      const len = Math.min(1.7, L.ray(p.x, p.z, a, 1.7)), sx = Math.sin(a), sz = Math.cos(a);
      x.fillStyle = 'rgba(30,14,40,.38)'; x.beginPath(); x.moveTo(bx(p.x + sz * .2), by(p.z - sx * .2)); x.lineTo(bx(p.x + sx * len + sz * .34), by(p.z + sz * len - sx * .34)); x.lineTo(bx(p.x + sx * len - sz * .34), by(p.z + sz * len + sx * .34)); x.lineTo(bx(p.x - sz * .2), by(p.z + sx * .2)); x.fill();
    }
  }
  x.drawImage(bgs.topsNight, 0, 0, w, h);
  if (am > .01) { x.globalAlpha = am; x.drawImage(bgs.topsAlarm, 0, 0, w, h); x.globalAlpha = 1; }
  x.restore(); LT.x.restore();
}

// ───────── 캐릭터·물건 ─────────
const TALL = { cat: 1.66, king: 1.66 };                 // 귀·왕관만큼 그림이 위로 긴 옷
function actor(im, v, o, moving, squash = 1, top = 1.5) {
  const d = ((Math.round(o.dir / (PI / 4)) % 8) + 8) % 8, f = moving ? 1 + Math.floor(o.step / (2 * PI) * 6) % 6 : 0, c = M.cell, z = 1.9 * view.k;
  const x = X(o.x), y = Y(o.z);
  g.fillStyle = 'rgba(20,10,30,.32)'; g.beginPath(); g.ellipse(x, y, .3 * view.k, .19 * view.k, 0, 0, 7); g.fill();
  g.drawImage(im, (d % 2 * 7 + f) * c, (v * 4 + (d >> 1)) * c, c, c, x - z / 2, y - top * view.k * squash, z, z * squash);
}
const sack = kg => kg < 1 ? 0 : kg <= 3 ? 1 : kg <= 8 ? 2 : 3;
function item(it, x, z, y, rot = 0) {
  const q = M.items, i = q.ids.indexOf(it.id), r = view.k / M.PX, c = q.cols;
  g.save(); g.translate(X(x), Y(z, y)); if (rot) { g.translate(0, -.25 * view.k); g.rotate(rot); g.translate(0, .25 * view.k); }
  g.drawImage(img.items, i % c * q.w, Math.floor(i / c) * q.h, q.w, q.h, -q.ax * r, -q.ay * r, q.w * r, q.h * r); g.restore();
}
function star(x, y, r, c) {
  if (r < .5) return; g.save(); g.translate(x, y); g.scale(r, r); g.beginPath(); g.moveTo(0, -1);
  g.bezierCurveTo(.12, -.25, .25, -.12, 1, 0); g.bezierCurveTo(.25, .12, .12, .25, 0, 1); g.bezierCurveTo(-.12, .25, -.25, .12, -1, 0); g.bezierCurveTo(-.25, -.12, -.12, -.25, 0, -1);
  g.lineWidth = .34; g.lineJoin = 'round'; g.strokeStyle = '#5a3410'; g.stroke(); g.fillStyle = c; g.fill(); g.restore();
}
const SP = [[.3, -.32, .2], [-.33, .06, .13]], SPB = [[.52, -.42, .33], [-.55, -.2, .22], [.6, .22, .16], [-.32, -.62, .15]];
function sparkle(it) {
  const big = it.big || it.shine, tall = it.id === 'knight' || it.id === 'coffin' ? .75 : .28, x = X(it.x), y = Y(it.z, it.y + tall), k = view.k;
  const q = g.createRadialGradient(x, y, 0, x, y, (big ? .95 : .5) * k); q.addColorStop(0, 'rgba(255,226,122,.42)'); q.addColorStop(1, 'rgba(255,226,122,0)');
  g.fillStyle = q; g.beginPath(); g.arc(x, y, (big ? .95 : .5) * k, 0, 7); g.fill();
  (big ? SPB : SP).forEach(([a, b, r], n) => star(x + a * k, y + b * k, r * k * (.55 + .45 * Math.sin(time * 2.4 + it.i * 1.7 + n * 2.1)), n % 2 ? '#ffd84f' : '#fff6c9'));
}
function label(t, x, y, size, c, line = '#3a2420') {
  g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * .24; g.strokeStyle = line; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y);
}

function draw() {
  const { k, dpr } = view, p = G.p;
  drawBack();
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.fillStyle = G.alarm ? '#22101a' : '#1a1426'; g.fillRect(0, 0, canvas.width, canvas.height);
  if (shake > 0) g.translate(Math.sin(time * 70) * shake * 9 * dpr, Math.cos(time * 57) * shake * 6 * dpr);
  g.drawImage(B.c, OX(), OY());
  const ex = L.EXIT.x, goal = mode === 'play' ? L.goalOf(G) : null, ready = LV.mission ? G.done : p.value;
  label('출구', X(ex), Y(L.H - .5) + .13 * k, .36 * k, ready ? '#fff' : '#d6f5ea', '#12463a');
  if (ready && mode === 'play') { const b = Math.sin(time * 5) * .1; label('▼', X(ex), Y(L.H - 1.25 + b), .4 * k, '#7ff0c8', '#12463a'); }
  // 발소리
  const n = L.noiseOf(G);
  if (n && mode === 'play') { g.save(); g.strokeStyle = 'rgba(127,240,200,.8)'; g.lineWidth = 2 * dpr; g.setLineDash([6 * dpr, 6 * dpr]); g.beginPath(); g.ellipse(X(p.x), Y(p.z), n * k, n * k * SN, 0, 0, 7); g.stroke(); g.restore(); }
  if (mode === 'play') for (const e of G.guards) {                    // 귀 밝은 친구들의 귀 범위
    const r = e.type === 'goose' ? L.T.gooseEar : e.asleep ? L.T.sleepEar : 0; if (!r) continue;
    g.strokeStyle = 'rgba(255,211,107,.6)'; g.fillStyle = 'rgba(255,211,107,.1)'; g.lineWidth = 2 * dpr; g.beginPath(); g.ellipse(X(e.x), Y(e.z), r * k, r * k * SN, 0, 0, 7); g.fill(); g.stroke();
  }
  // 앞뒤 순서대로
  const list = [{ k: p.z, a: 1, f: () => actor(img['thief-' + save.skin] || img.thief, sack(p.kg), p, p.moving && G.mode === 'play', p.moving || G.mode !== 'play' ? 1 : .86, img['thief-' + save.skin] && TALL[save.skin]) }];
  for (const e of G.guards) list.push({ k: e.z, a: 1, f: () => { const go = e.moving && G.mode === 'play', hot = e.state === 'chase', eat = e.state === 'eat' && !go;
    if (e.type === 'goose') actor(img.goose, e.honk > 2.4 ? 1 : 0, e, go, e.honk > 2.4 ? 1 + .06 * Math.sin(time * 40) : 1);
    else if (e.type === 'sleep') actor(img.clerk, e.asleep ? 0 : hot ? 2 : 1, e, go, e.asleep ? 1 + .02 * Math.sin(time * 2.4) : 1); else actor(img.guard, hot ? 1 : 0, e, go, eat ? .92 + .05 * Math.sin(time * 14) : 1); } });
  if (G.bone && G.bone.t >= 1) list.push({ k: G.bone.z + .05, f: () => item({ id: 'bone' }, G.bone.x, G.bone.z, 0) });
  for (const l of G.lasers) list.push({ k: l.z, f: () => drawLaser(l) });
  for (const it of G.loot) if (!it.taken) list.push({ k: it.floor ? it.z + .05 : it.k || it.z + .05, f: () => item(it, it.x, it.z, it.y) });
  if (LV.door) list.push({ k: LV.door.z + (G.open ? .62 : 1), f: () => item({ id: G.open ? 'dooropen' : 'door' }, LV.door.x + .5, LV.door.z + .9, 0) });
  if (G.key && !G.key.taken) list.push({ k: G.key.z + .4, f: () => item({ id: 'key' }, G.key.x, G.key.z, G.key.y) });
  const act = [p, ...G.guards].map(o => ({ x0: bx(o.x) - k, x1: bx(o.x) + k, y0: by(o.z) - 1.55 * k, y1: by(o.z) + .45 * k, z: o.z })), r = k / M.PX;
  for (const o of M.occ[LV.id]) {
    const x = o.x * r, y = o.y * r, w = o.w * r, h = o.h * r;
    if (!act.some(a => a.z < o.k && a.x0 < x + w && a.x1 > x && a.y0 < y + h && a.y1 > y)) continue;
    list.push({ k: o.k, f: () => {
      const t = TMP.x, x0 = Math.floor(x) - 1, y0 = Math.floor(y) - 1, w0 = Math.ceil(w) + 3, h0 = Math.ceil(h) + 3;
      t.save(); t.beginPath(); t.rect(x0, y0, w0, h0); t.clip(); t.clearRect(x0, y0, w0, h0); t.drawImage(bgs.mask, 0, o.sy, o.w, o.h, x, y, w, h);
      t.globalCompositeOperation = 'source-in'; t.drawImage(B.c, 0, 0); t.restore();
      const cx = Math.max(0, x0), cy = Math.max(0, y0), cw = Math.min(TMP.c.width - cx, w0), ch = Math.min(TMP.c.height - cy, h0);
      g.drawImage(TMP.c, cx, cy, cw, ch, OX() + cx, OY() + cy, cw, ch);
    } });
  }
  list.sort((a, b) => a.k - b.k).forEach(o => o.f());
  for (const it of G.loot) if (!it.taken) sparkle(it);
  if (G.key && !G.key.taken) sparkle({ id: 'key', i: 3, x: G.key.x, z: G.key.z, y: G.key.y, big: true });
  if (goal && !goal.exit && seen.t1) label('▼', X(goal.x), Y(goal.z, goal.y + 1.15 + Math.sin(time * 5) * .1), .46 * k, '#7ff0c8', '#12463a');
  if (G.fly) { const f = G.fly, t = f.t; item(G.loot[f.i], f.x0 + (f.x1 - f.x0) * t, f.z0 + (f.z1 - f.z0) * t, .5 + Math.sin(t * PI) * 1.1 - .5 * t, t * 7); }
  if (G.bone && G.bone.t < 1) { const f = G.bone, t = f.t; item({ id: 'bone' }, f.x0 + (f.x - f.x0) * t, f.z0 + (f.z - f.z0) * t, .5 + Math.sin(t * PI) * 1.1 - .5 * t, t * 9); }
  G.cams.forEach(drawCam);
  for (const e of G.guards) if (e.asleep) for (let i = 0; i < 3; i++) { const t = (time * .5 + i / 3) % 1; g.globalAlpha = Math.sin(t * PI); label('z', X(e.x + .35 + t * .35), Y(e.z, 1.7 + t * .9), (.26 + t * .2) * k, '#fff3dc'); g.globalAlpha = 1; }
  // 경비 머리 위 표시
  for (const e of G.guards) {
    const x = X(e.x), y = Y(e.z) - 1.62 * k;
    if (e.state === 'eat') { if (!e.moving) label('냠냠', x, y + Math.sin(time * 12) * .05 * k, .36 * k, '#fff3dc'); }
    else if (e.state === 'chase') label('!', x, y, .66 * k, '#ff5b45', '#fff3dc');
    else if (e.spot > .04 || e.state === 'look' || e.state === 'run') {
      label('?', x, y, .56 * k, '#ffd36b');
      if (e.spot > .04) meter(x, y + .05 * k, e.spot);
    }
  }
  for (const m of marks) { g.globalAlpha = 1 - m.t; g.strokeStyle = m.c; g.lineWidth = 4 * dpr; g.beginPath(); g.ellipse(X(m.x), Y(m.z), m.r * m.t * k, m.r * m.t * k * SN, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  for (const f of floats) { g.globalAlpha = Math.min(1, 2.4 - f.t * 2); label(f.s, Math.max(1.3 * k, Math.min(canvas.width - 1.3 * k, X(f.x))), Y(f.z, 1.5 + f.t * .8), .42 * k, f.c); g.globalAlpha = 1; }
  if (mode === 'play') edges(goal);
  if (stick.id !== null && mode === 'play') {
    g.fillStyle = 'rgba(255,243,220,.14)'; g.strokeStyle = 'rgba(255,243,220,.4)'; g.lineWidth = 3 * dpr; g.beginPath(); g.arc(stick.ox * dpr, stick.oy * dpr, 50 * dpr, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,243,220,.85)'; g.beginPath(); g.arc(stick.x * dpr, stick.y * dpr, 22 * dpr, 0, 7); g.fill();
  }
}

// 화면 밖: 다가오는 경비(발자국)와 할 일(초록 화살표)
function edges(goal) {
  const { k, dpr, top } = view, x0 = 30 * dpr, x1 = canvas.width - x0, y0 = top * dpr + x0, y1 = canvas.height - 128 * dpr - 20 * dpr;
  const out = (x, z, f) => { const px = X(x), py = Y(z, .5), m = .35 * k; if (px > m && px < canvas.width - m && py > top * dpr && py < canvas.height - 128 * dpr + m) return; f(Math.max(x0, Math.min(x1, px)), Math.max(y0, Math.min(y1, py)), Math.atan2(py - Math.max(y0, Math.min(y1, py)), px - Math.max(x0, Math.min(x1, px)))); };
  const disc = (x, y, r, c, a) => { g.fillStyle = c; g.strokeStyle = '#2b1a1f'; g.lineWidth = 2.5 * dpr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5); g.lineTo(x + Math.cos(a + .5) * r * 1.02, y + Math.sin(a + .5) * r * 1.02); g.lineTo(x + Math.cos(a - .5) * r * 1.02, y + Math.sin(a - .5) * r * 1.02); g.closePath(); g.fill(); };
  for (const e of G.guards) {
    const d = L.dist(e, G.p); if (d > 7.5 || e.asleep || e.state === 'eat') continue;
    out(e.x, e.z, (x, y, a) => {
      const hot = e.state === 'chase', r = (d < 5 ? 17 : 14) * dpr * (hot ? 1.1 + .1 * Math.sin(time * 14) : 1); disc(x, y, r, hot ? '#ff5b45' : e.type === 'goose' ? '#fff3dc' : '#ffd36b', a);
      g.fillStyle = '#3a2420'; g.beginPath(); g.ellipse(x, y + r * .28, r * .36, r * .3, 0, 0, 7); g.fill(); for (const q of [-.42, 0, .42]) { g.beginPath(); g.arc(x + q * r, y - r * (q ? .2 : .36), r * .17, 0, 7); g.fill(); }
    });
  }
  if (goal) out(goal.x, goal.z, (x, y, a) => { const r = 15 * dpr * (1 + .08 * Math.sin(time * 5)); disc(x, y, r, '#7ff0c8', a); star(x, y, r * .62, '#fff'); });
}

// ───────── 조작 ─────────
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, keys = new Set();
const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener('pointerdown', e => { if (stick.id !== null || mode !== 'play') return; stick.id = e.pointerId;[stick.ox, stick.oy] = at(e); stick.x = stick.ox; stick.y = stick.oy; try { canvas.setPointerCapture(e.pointerId); } catch {} });
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== stick.id) return;[stick.x, stick.y] = at(e);
  const d = Math.hypot(stick.x - stick.ox, stick.y - stick.oy); if (d > 50) { stick.ox += (stick.x - stick.ox) * (1 - 50 / d); stick.oy += (stick.y - stick.oy) * (1 - 50 / d); }
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, e => { if (e.pointerId === stick.id) stick.id = null; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (/^Arrow|^Space/.test(e.code) && mode === 'play') e.preventDefault(); if (!e.repeat && e.code === 'Space' && mode === 'play') L.throwItem(G); if (!e.repeat && e.code === 'KeyB') throwBone(); if (e.code === 'Escape' && mode === 'play') pause(); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code));
const drop = () => { keys.clear(); stick.id = null; };
addEventListener('blur', drop);
document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (mode === 'play') pause(); siren(false); } });
function input() {
  if (stick.id !== null) return { x: (stick.x - stick.ox) / 32, z: (stick.y - stick.oy) / 32 };
  const on = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
  return { x: on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), z: on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW') };
}
const throwBone = () => { if (mode === 'play' && L.throwBone(G)) { save.bones--; store(); hud(); } };
// 톡 눌렀다 떼면 던지고, 누른 채 끌면 그냥 움직이기(실수로 던지지 않게)
let tap = null;
$('bone').addEventListener('pointerdown', e => {
  e.preventDefault(); if (mode !== 'play') return; const [x, y] = at(e); tap = { id: e.pointerId, x, y, t: performance.now() };
  if (stick.id === null) { stick.id = e.pointerId; stick.ox = stick.x = x; stick.oy = stick.y = y; }
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
canvas.addEventListener('pointermove', e => { if (tap?.id === e.pointerId) { const [x, y] = at(e); if (Math.hypot(x - tap.x, y - tap.y) > 10) tap = null; } });
canvas.addEventListener('pointerup', e => { if (tap?.id === e.pointerId) { if (performance.now() - tap.t < 450) throwBone(); tap = null; } });
canvas.addEventListener('pointercancel', () => { tap = null; });
$('throw').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'play') L.throwItem(G); });

// ───────── 소리 ─────────
let ac = null, sir = null;
const tone = (f, at = 0, len = .14, type = 'triangle', v = .12, to = f) => {
  if (!ac || !save.sound) return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + len + .02);
};
function siren(on) {
  if (sir) { sir.o.stop(); sir.l.stop(); sir = null; }
  if (!on || !ac || !save.sound) return;
  const o = ac.createOscillator(), l = ac.createOscillator(), d = ac.createGain(), v = ac.createGain();
  o.type = 'triangle'; o.frequency.value = 660; l.frequency.value = .8; d.gain.value = 170; v.gain.value = .035; l.connect(d).connect(o.frequency); o.connect(v).connect(ac.destination); o.start(); l.start(); sir = { o, l };
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
const FX = {
  pick([, x, z, it]) { tone(780); tone(1170, .08); if (it.big) { tone(1560, .16, .3); buzz(60); } else buzz(15); floats.push({ s: `${it.name} +${it.value.toLocaleString()}`, x, z, t: 0, c: '#ffd36b' }); hud(); },
  key([, x, z]) { [880, 1170, 1560].forEach((f, i) => tone(f, i * .07, .16)); floats.push({ s: '열쇠를 찾았어요', x, z, t: 0, c: '#7ff0c8' }); buzz(30); hud(); },
  open([, x, z]) { tone(220, 0, .1, 'square', .06); tone(520, .12, .25, 'triangle', .12, 780); floats.push({ s: '철컥! 문이 열렸어요', x, z, t: 0, c: '#7ff0c8' }); buzz(40); hud(); },
  locked([, x, z]) { tone(200, 0, .08, 'square', .06); tone(170, .1, .1, 'square', .06); floats.push({ s: '잠겼어요. 열쇠가 필요해요', x, z, t: 0, c: '#ffd36b' }); },
  done() { [660, 880, 1320].forEach((f, i) => tone(f, .1 + i * .09, .18)); if (!G.alarm) banner('출구로 나가요!', 1.8); hud(); },
  alarm() { siren(true); banner('경보! 출구로 뛰어!', 2.4); shake = .6; },
  huh() { tone(420, 0, .12); tone(560, .1, .14); },
  chase([, x, z]) { tone(300, 0, .12, 'square', .06); tone(300, .14, .12, 'square', .06); tone(450, .28, .2, 'square', .06); marks.push({ x, z, r: 1.6, t: 0, c: '#ff5b45' }); buzz([40, 40, 40]); if (!seen.chase) { seen.chase = 1; hint('들켰어요! 불빛 밖으로 도망쳐요', 3); } },
  wake([, x, z]) { floats.push({ s: '으응? 누구야', x, z, t: 0, c: '#fff3dc' }); tone(360, 0, .18, 'triangle', .1, 520); },
  honk([, x, z]) { floats.push({ s: '꽥꽥!', x, z, t: 0, c: '#ff9d3c' }); marks.push({ x, z, r: 3, t: 0, c: '#ff9d3c' }); for (const a of [0, .17, .34]) tone(520, a, .13, 'sawtooth', .07, 330); buzz(50); },
  cam([, x, z]) { floats.push({ s: 'CCTV에 찍혔어요!', x: Math.max(2.3, Math.min(6.7, x)), z, t: 0, c: '#8fe3ff' }); tone(1200, 0, .1, 'square', .05); tone(1200, .15, .1, 'square', .05); buzz([40, 40, 40]); shake = .3; },
  zap([, x, z]) { floats.push({ s: '찌릿! 레이저', x, z, t: 0, c: '#ff8a6a' }); tone(1800, 0, .3, 'sawtooth', .06, 200); buzz(120); shake = .5; },
  lost([, x, z]) { floats.push({ s: '어디 갔지?', x, z, t: 0, c: '#fff3dc' }); },
  throw() { tone(500, 0, .2, 'sine', .1, 900); hud(); },
  bone() { tone(420, 0, .2, 'sine', .1, 760); },
  plop([, x, z]) { tone(700, 0, .07, 'triangle', .08); marks.push({ x, z, r: 1.2, t: 0, c: '#fff3dc' }); },
  eat() { for (const a of [0, .2, .4]) tone(260, a, .08, 'triangle', .1, 180); },
  clank([, x, z]) { tone(1400, 0, .08, 'square', .05); tone(900, .06, .1, 'square', .04); marks.push({ x, z, r: L.T.throwNoise, t: 0, c: '#7ff0c8' }); },
  caught() { tone(420, 0, .5, 'sawtooth', .08, 110); buzz(200); shake = 1; },
  won() { [520, 660, 780, 1040].forEach((f, i) => tone(f, i * .1, .2)); },
};

// ───────── 글자 ─────────
let bt = 0, ht = 0, stepK = 0;
const banner = (s, t) => { $('banner').textContent = s; $('banner').classList.add('on'); bt = t; };
const hint = (s, t = 1e9) => { $('hint').textContent = s; ht = t; };
function hud() {
  const q = mode === 'play' || mode === 'pause' ? L.goalOf(G) : null; $('mission').hidden = !LV.mission; $('banner').classList.toggle('low', !!LV.mission); if (q) { $('mission').textContent = q.text; $('mission').classList.toggle('ok', !!q.exit); const b = document.createElement('b'); b.textContent = `★ ${won(LV.star)}`; b.classList.toggle('on', G.p.value >= LV.star); $('mission').append(b); }
  const p = G.p; $('money').textContent = won(p.value); $('bagText').textContent = p.kg ? `가방 ${p.kg}kg` : '가방 비었음';
  $('fill').style.width = p.kg / LV.loot.reduce((s, l) => s + l.kg, 0) * 100 + '%'; $('fill').style.background = p.kg > 11 ? '#ff6f5c' : p.kg > 5 ? '#ffd36b' : '#7fe3c0';
  $('throw').hidden = !p.bag.length || mode !== 'play'; $('hint').classList.toggle('side', !$('throw').hidden);
  $('bone').hidden = !G.bones || mode !== 'play'; $('hint').classList.toggle('bone', !$('bone').hidden);
}
const STAR = on => `<svg viewBox="-12 -12 24 24"><path d="M0-10 2.9-3.7 9.8-3 4.6 1.6 6.1 8.4 0 4.9-6.1 8.4-4.6 1.6-9.8-3-2.9-3.7Z" fill="${on ? '#ffc93c' : '#d9c7a4'}" stroke="#3a2420" stroke-width="2" stroke-linejoin="round"/></svg>`;
const showStars = s => { const NAMES = [LV.mission ? '미션' : '탈출', '안 들키기', LV.star ? won(LV.star) : '싹쓸이']; $('stars').hidden = false; $('stars').innerHTML = NAMES.map((n, i) => `<li>${STAR(s[i])}${n}</li>`).join(''); };
const face = () => { $('face').src = `img/face${save.skin && '-' + save.skin}.webp`; };
function panel(o) {
  shown = o; inShop = false; face(); if (o.img) $('face').src = o.img; $('goods').hidden = true; $('card').classList.remove('shop'); $('purse').hidden = !!o.noFace; $('shopBtn').hidden = false; $('cash').textContent = won(save.money); $('row').hidden = false;
  $('title').textContent = o.title; $('msg').textContent = o.msg || ''; $('sum').hidden = !o.sum; $('sum').textContent = o.sum || ''; $('stars').hidden = true; if (o.stars) showStars(o.stars);
  $('go').textContent = o.go; $('again').hidden = !o.again; $('menu').hidden = !o.menu; $('places').hidden = $('steps').hidden = $('freeText').hidden = !o.pick; $('go').hidden = !!o.pick; $('card').classList.toggle('pick', !!o.pick); $('face').hidden = !!o.noFace; $('face').classList.toggle('sad', !!o.sad); $('panel').hidden = false; siren(false); hud();
}
function start() {
  G = L.create(LV, save.gear, save.bones); mode = 'play'; look(1); floats = []; marks = []; alarmMix = 0; shake = 0; endT = 0; bt = 0; $('banner').classList.remove('on'); drop(); $('panel').hidden = true; hud(); hint('화면을 누른 채 끌어서 움직여요'); seen = { t0: 1 };
}
function pause() { mode = 'pause'; panel({ title: '잠깐 멈춤', go: '이어 하기', again: true, menu: true, noFace: true, msg: '물건을 담을수록 느려지고\n발소리(초록 점선)가 커져요.' }); }
function finish() {
  mode = 'end';
  if (G.mode === 'won') {
    const s = L.stars(G), v = G.p.value, old = rec(sid(LV)), best = v > old.best; save.lv[sid(LV)] = { best: Math.max(v, old.best), stars: old.stars.map((o, i) => o || +s[i]) }; save.money += v; store();
    const n = STAGES.indexOf(LV), next = n >= 0 && STAGES[n + 1];
    if (n >= 0) panel({ title: `${n + 1}단계 성공!`, sum: won(v), stars: rec(LV.sid).stars, next, go: next ? '다음 단계' : '한 번 더', again: !!next, menu: true, msg: next ? rec(LV.sid).stars.every(Boolean) ? '별 3개를 모두 모았어요!' : '별은 여러 번에 나눠 모아도 돼요.' : '맛보기 3단계를 모두 깼어요!' });
    else panel({ title: s[2] ? '싹쓸이 성공!' : '탈출 성공!', sum: won(v), stars: s, go: '한 번 더', menu: true, msg: best ? '새 기록이에요! 지갑에 넣었어요.' : `지갑에 넣었어요. 최고 기록 ${won(old.best)}` });
  } else panel({ title: '잡혔어요', sad: true, menu: true, go: '다시 하기', msg: `${G.why}.\n${G.p.value ? `${won(G.p.value)}어치를 다 잃었어요.` : '아직 훔친 게 없었어요.'}` });
}
const wakeAudio = () => { try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} };
$('go').onclick = () => {
  wakeAudio(); $('go').blur(); if (inShop) return shown.pick ? pick() : panel(shown); if (shown.next) return brief(shown.next); if (mode === 'pause') { mode = 'play'; $('panel').hidden = true; hud(); if (G.alarm) siren(true); } else start();
};
$('again').onclick = start; $('menu').onclick = () => pick(); $('pause').onclick = () => { if (mode === 'play') pause(); };

// ───────── 가게 ─────────
const LEVELDOT = n => `<span class="lv" aria-label="${n}단계">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const buy = (key, price, text = won(price)) => `<button class="buy${price > save.money ? ' poor' : ''}" data-k="${key}">${text}</button>`, done = t => `<button class="buy done" disabled>${t}</button>`;
function goods() {
  $('cash').textContent = won(save.money);
  const row = (q, extra, b) => `<div class="good"><img src="img/shop/${q.id}.webp" alt=""><div><strong>${q.name}${extra}</strong><small>${q.text}</small></div>${b}</div>`;
  $('goods').innerHTML = GEAR.map(q => { const n = save.gear[q.id] || 0; return row(q, LEVELDOT(n), n < q.price.length ? buy(q.id, q.price[n]) : done('최고 단계')); }).join('')
    + row(BONE, save.bones ? ` ${save.bones}개` : '', save.bones < BONE.max ? buy('bone', BONE.price) : done('가득 찼어요'))
    + `<div id="skins">${SKINS.map(q => `<div><img src="img/face${q.id && '-' + q.id}.webp" alt="">${q.name}${save.skin === q.id ? done('입음') : save.skins.includes(q.id) ? `<button class="buy" data-k="skin:${q.id}">입기</button>` : buy('skin:' + q.id, q.price, q.price.toLocaleString('ko-KR'))}</div>`).join('')}</div>`;
}
function shop() {
  const o = shown; panel({ title: '가게', go: '닫기', msg: '훔친 돈으로 장비를 사요.' }); shown = o; inShop = true;
  $('face').hidden = true; $('shopBtn').hidden = true; $('row').hidden = true; $('goods').hidden = false; $('card').classList.add('shop'); goods(); $('panel').scrollTop = 0;
}
$('shopBtn').onclick = () => { wakeAudio(); shop(); };
const wear = async id => { if (id && !img['thief-' + id]) await load('thief-' + id, `thief-${id}.webp`); save.skin = id; };
$('goods').onclick = async e => {
  const k = e.target.closest('button')?.dataset.k; if (k === undefined || busy) return;
  const say = s => { $('msg').textContent = s; }, poor = p => { if (save.money >= p) return false; say(`${won(p - save.money)} 모자라요.`); tone(240, 0, .16, 'triangle', .1, 180); return true; };
  const paid = s => { say(s); [660, 880, 1170].forEach((f, i) => tone(f, i * .08, .14)); buzz(20); };
  if (k.startsWith('skin:')) {
    const q = SKINS.find(q => q.id === k.slice(5)), own = save.skins.includes(q.id); if (!own && poor(q.price)) return;
    busy = true; try { await wear(q.id); if (!own) { save.money -= q.price; save.skins.push(q.id); } paid(`${q.name} 옷을 입었어요.`); } catch { say('그림을 못 불러왔어요. 다시 눌러 주세요.'); } busy = false;
  } else if (k === 'bone') { if (poor(BONE.price)) return; save.money -= BONE.price; save.bones++; paid('뼈다귀는 한 판에 하나 던질 수 있어요.'); }
  else { const q = GEAR.find(q => q.id === k), n = save.gear[k] || 0, p = q.price[n]; if (poor(p)) return; save.money -= p; save.gear[k] = n + 1; paid(`${q.name} ${n + 1}단계! ${q.text}.`); }
  store(); goods();
};
const sndText = () => { $('snd').textContent = save.sound ? '소리 켬' : '소리 끔'; };
$('snd').onclick = () => { save.sound = !save.sound; store(); sndText(); }; sndText();

// ───────── 돌리기 ─────────
function tick(dt) {
  time += dt; shake = Math.max(0, shake - dt * 2.2); alarmMix += ((G.alarm ? 1 : 0) - alarmMix) * Math.min(1, dt * 5);
  floats = floats.filter(f => (f.t += dt) < 1.2); marks = marks.filter(m => (m.t += dt * 1.6) < 1);
  if (bt > 0 && (bt -= dt) <= 0) $('banner').classList.remove('on');
  if (ht > 0 && (ht -= dt) <= 0) $('hint').textContent = '';
  if (view) look(Math.min(1, dt * 7));
  if (mode !== 'play') return;
  if (G.mode === 'play') {
    const i = input(); for (let r = dt; r > 1e-5; r -= 1 / 60) L.update(G, Math.min(r, 1 / 60), i);
    const p = G.p;
    if (p.moving) { if ((stepK += dt * L.speedOf(G)) > .85) { stepK = 0; tone(150 + Math.random() * 40, 0, .05, 'sine', .05 + p.kg * .004, 80); } }
    if (seen.t0 && !seen.t1 && p.moving) { seen.t1 = G.clock; hint(LV.mission ? L.goalOf(G).text : LV.note, 4); }
    if (seen.t1 && !seen.t2 && G.clock - seen.t1 > 4) { seen.t2 = 1; hint('손을 떼면 숨고, 살살 끌면 조용해요', 3.5); }
    if (seen.t2 === 1 && !seen.bone && G.bones && G.clock - seen.t1 > 8) { seen.bone = 1; hint('뼈다귀를 던지면 강아지가 먹으러 가요', 3.5); }
    if (!seen.heavy && p.kg > 5 && G.clock > 6) { seen.heavy = 1; hint('무거우면 던져요. 소리로 경비를 꾀어요', 3.5); }
  }
  for (const e of G.events.splice(0)) FX[e[0]]?.(e);
  if (G.mode !== 'play' && !endT) { endT = .001; hint(''); siren(false); $('throw').hidden = $('bone').hidden = true; }
  if (endT && (endT += dt) > (G.mode === 'won' ? .5 : .9)) finish();
}
let last = 0;
function frame(t) { const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); last = t; tick(dt); draw(); requestAnimationFrame(frame); }
const load = (n, f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[n] = i; ok(); }; i.onerror = () => no(new Error(f)); i.src = 'img/' + f; });
async function open(lv) {                               // 장소 그림 불러오기
  if (!packs[lv.id]) {
    const p = {}; await Promise.all([['night', 'webp'], ['lit', 'webp'], ['alarm', 'webp'], ['tops', 'png'], ['mask', 'png']].map(async ([n, e]) => { await load(lv.id + n, `${lv.id}/${n}.${e}`); p[n] = img[lv.id + n]; delete img[lv.id + n]; }));
    for (const [n, b] of [['topsNight', 'night'], ['topsAlarm', 'alarm']]) { const t = layer(); t.c.width = p.tops.width; t.c.height = p.tops.height; t.x.drawImage(p.tops, 0, 0); t.x.globalCompositeOperation = 'source-in'; t.x.drawImage(p[b], 0, 0); p[n] = t.c; }
    packs[lv.id] = p;
  }
  const need = lv.guards.map(q => ({ goose: 'goose', sleep: 'clerk' })[q.type]).filter(n => n && !img[n]);
  await Promise.all(need.map(n => load(n, n + '.webp')));
  LV = lv; bgs = packs[lv.id]; G = L.create(lv); alarmMix = 0; if (view) { hud(); resize(); }
}
function pick() {
  mode = 'title'; panel({ title: '어디를 털까요?', pick: true });
  $('steps').innerHTML = STAGES.map((l, i) => { const r = rec(l.sid), on = !i || rec(STAGES[i - 1].sid).stars[0]; return `<button data-i="${i}"${on ? '' : ' disabled'}><b>${on ? i + 1 : '잠김'}</b>${l.name}<span class="s">${r.stars.map(STAR).join('')}</span></button>`; }).join('');
  $('places').innerHTML = LEVELS.map((l, i) => { const r = rec(l.id); return `<button data-i="${i}"><img src="img/${l.id}/thumb.webp" alt=""${l.id === 'bank' ? ' style="object-position:top"' : ''}><em>${l.level}</em>${l.name}<span class="s">${r.stars.map(STAR).join('')}</span><small>${r.best ? won(r.best) : '아직 안 털었어요'}</small></button>`; }).join('');
}
let busy = false;
function picture(id) {                                  // 미션 카드에 넣을 물건 그림
  const q = M.items, i = q.ids.indexOf(id), c = document.createElement('canvas'); c.width = c.height = 240; const w = q.w * (id === 'crown' ? .66 : .52); c.getContext('2d').drawImage(img.items, i % q.cols * q.w + (q.w - w) / 2, Math.floor(i / q.cols) * q.h + q.ay - w * .84, w, w, 0, 0, 240, 240); return c.toDataURL();
}
async function brief(lv) {
  if (busy) return; busy = true;
  try { await open(lv); mode = 'title'; panel({ title: `${STAGES.indexOf(lv) + 1}단계`, sum: lv.title, img: picture(lv.mission.item), msg: lv.tip, stars: rec(lv.sid).stars, go: '시작', menu: true }); $('purse').hidden = true; } catch { $('msg').textContent = '그림을 못 불러왔어요. 다시 눌러 주세요.'; } busy = false;
}
$('steps').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { wakeAudio(); brief(STAGES[b.dataset.i]); } };
$('places').onclick = async e => {
  const b = e.target.closest('button'); if (!b || busy) return; wakeAudio(); busy = true; b.style.opacity = .55;
  try { await open(LEVELS[b.dataset.i]); start(); } catch { $('msg').textContent = '그림을 못 불러왔어요. 다시 눌러 주세요.'; b.style.opacity = 1; } busy = false;
};
async function boot() {
  $('msg').textContent = '몰래 들어가 보물을 훔쳐 나오세요.';
  await Promise.all([load('thief', 'thief.webp'), load('guard', 'guard.webp'), load('items', 'items.webp'), wear(save.skin).catch(() => { save.skin = ''; }), open(LEVELS[0])]);
  try { await Promise.race([document.fonts.load('20px Jua', '출구'), new Promise(r => setTimeout(r, 1500))]); } catch {}
  resize(); new ResizeObserver(resize).observe($('app')); $('go').disabled = false; pick(); $('title').textContent = '한 손 도둑'; $('msg').textContent = '어디를 털까요?'; requestAnimationFrame(frame);
  if (AUTO) window.__t = { L, LEVELS, STAGES, get view() { return view; }, get G() { return G; }, get mode() { return mode; }, hud, tick, draw, get save() { return save; } };
}
boot().catch(() => { $('go').textContent = '다시 불러오기'; $('go').disabled = false; $('go').onclick = () => location.reload(); $('msg').textContent = '그림을 못 불러왔어요. 인터넷을 확인해 주세요.'; });
