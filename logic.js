// 한 손 도둑 — 규칙만 (그림·소리 없음). 단위: 1 = 바닥 한 칸, x 오른쪽 / z 아래쪽
export const TUNE = {
  speed: 4.1, speedPerKg: 0.09, speedMin: 2.0,   // 도둑 속도, 1kg마다 느려지는 양
  noise: 1.0, noisePerKg: 0.08,                   // 발소리 반경
  walk: 1.35, look: 2.2, chase: 3.05, alarmUp: 1.12, // 경비: 순찰 / 확인하러 / 쫓기 / 경보 때 배수
  sight: 3.6, sightHidden: 1.3, fov: 0.48,        // 불빛 거리 / 숨었을 때 보이는 거리 / 각도 절반
  spotFar: 0.75, spotNear: 2.2, calm: 0.5,        // 들키는 속도(멀리~가까이, 1초당) / 풀리는 속도
  lose: 1.6,                                      // 이만큼 못 보면 놓침(초)
  ping: 6,                                        // 경보 뒤 도둑 자리로 확인하러 오는 간격(초)
  gooseEar: 0.9, gooseRun: 3.4, sleepEar: 0.65,   // 거위·조는 알바생 귀(발소리 원이 귀 원에 닿으면 들음)
  camSight: 3.5, camFov: 0.36, camRate: 1.25,      // CCTV
  catchR: 0.56, throwDist: 2.6, throwNoise: 4.5,
  smell: 6, eat: 5,                               // 뼈다귀: 냄새 맡는 거리(걸어가는 길이) / 먹는 시간(초)
  shoes: .12, bagUp: .2, cape: .15,               // 장비 한 단계마다 줄어드는 비율
};
  // 장소마다 바뀌는 값
export let LV, T = TUNE, EXIT = { x: 4.5, z: 15.45 };
let MAP, NOPATH, OPEN = true;                       // OPEN: 잠긴 문(D)이 열렸나
export let W = 9, H = 16;
export const R = 0.27;
export function use(lv, gear = {}) {
  LV = lv; MAP = lv.map; NOPATH = new Set(lv.nopath); T = { ...TUNE, ...lv.tune };
  W = MAP[0].length; H = MAP.length; EXIT = { x: MAP[H - 1].indexOf('E') + .5, z: H - .55 }; OPEN = !lv.key;
  const quiet = 1 - T.shoes * (gear.shoes || 0);
  T.noise *= quiet; T.noisePerKg *= quiet; T.speedPerKg *= 1 - T.bagUp * (gear.bag || 0); T.sightHidden *= 1 - T.cape * (gear.cape || 0);
  return lv;
}
export const wall = (x, z) => { const c = MAP[z]?.[x]; return c === undefined || c === '#' || c === 'D' && !OPEN; };
export const sync = g => { OPEN = g.open; };            // 복사한 판을 번갈아 돌릴 때(봇) 문 상태 맞추기
export const opaque = (px, pz) => { const c = MAP[Math.floor(pz)]?.[Math.floor(px)]; return !c || c === '#' || c === 'T' || c === 'D' && !OPEN; };
const walkable = (x, z) => { const c = MAP[z]?.[x]; return (c === '.' || c === 'E' || c === 'D' && OPEN) && !NOPATH.has(x + ',' + z); };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const angle = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);   // 0 = 아래(화면 앞), +90° = 오른쪽
export function ray(x, z, a, max) {
  const dx = Math.sin(a), dz = Math.cos(a);
  for (let d = 0; d < max; d += 0.05) if (opaque(x + dx * d, z + dz * d)) return d;
  return max;
}
function nearCell(p) {                               // 막힌 칸이면 가장 가까운 걸을 수 있는 칸
  const cx = Math.floor(p.x), cz = Math.floor(p.z);
  if (walkable(cx, cz)) return [cx, cz];
  let best = null, bd = 9e9;
  for (let z = cz - 2; z <= cz + 2; z++) for (let x = cx - 2; x <= cx + 2; x++) {
    if (!walkable(x, z)) continue;
    const d = Math.hypot(x + .5 - p.x, z + .5 - p.z);
    if (d < bd) { bd = d; best = [x, z]; }
  }
  return best;
}
export function findPath(from, to) {
  const s = nearCell(from), t = nearCell(to);
  if (!s || !t) return [];
  const key = (x, z) => z * W + x, prev = new Map([[key(...s), null]]), q = [s];
  for (const [x, z] of q) {
    if (x === t[0] && z === t[1]) break;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz;
      if (!walkable(nx, nz) || prev.has(key(nx, nz))) continue;
      prev.set(key(nx, nz), key(x, z)); q.push([nx, nz]);
    }
  }
  const path = []; let k = key(...t);
  if (!prev.has(k)) return path;
  while (k !== null) { path.unshift({ x: k % W + .5, z: Math.floor(k / W) + .5 }); k = prev.get(k); }
  if (path.length > 1) path.shift();
  return path;
}

export function create(lv, gear, bones = 0) {
  use(lv, gear);
  return {
    mode: 'play', clock: 0, alarm: false, pingT: 0, chased: false, why: '', events: [],
    p: { x: EXIT.x, z: H - 1.55, dir: Math.PI, kg: 0, value: 0, moving: false, bag: [], step: 0, frac: 0 },
    loot: LV.loot.map((l, i) => ({ ...l, i, taken: false, cool: 0, floor: false })),
    guards: LV.guards.map(({ route: r, type = 'guard', dir = Math.PI / 2 }) => ({ type, x: r[0][0] + .5, z: r[0][1] + .5, dir, home: dir, route: r, next: r.length > 1 ? 1 : 0, path: [], state: 'patrol', spot: 0, wait: 0, unseen: 0, sees: false, step: 0, moving: false, asleep: type === 'sleep', honk: 0 })),
    cams: (LV.cams || []).map(c => ({ ...c, base: c.dir, t: 0, spot: 0, rest: 0, sees: false })),
    lasers: (LV.lasers || []).map(l => ({ ...l, lit: false, rest: 0 })),
    key: lv.key ? { ...lv.key, taken: false } : null, open: !lv.key, lockT: 0, done: false,
    fly: null, bones: Math.min(1, bones), bone: null,   // 뼈다귀는 한 판에 하나
  };
}
export const speedOf = g => Math.max(T.speedMin, T.speed - g.p.kg * T.speedPerKg);
// 살살 끌면(frac 작음) 조용하다
export const noiseOf = g => g.p.moving ? (T.noise + g.p.kg * T.noisePerKg) * (.3 + .7 * g.p.frac) : 0;

function pushOut(p) {
  const fix = (x0, z0, x1, z1) => {
    const nx = Math.max(x0, Math.min(p.x, x1)), nz = Math.max(z0, Math.min(p.z, z1)), d = Math.hypot(p.x - nx, p.z - nz);
    if (d === 0) {                                   // 완전히 안에 들어가면 가까운 변으로
      const o = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      p.x += o[1] * (o[0] + R); p.z += o[2] * (o[0] + R);
    } else if (d < R) { p.x += (p.x - nx) / d * (R - d); p.z += (p.z - nz) / d * (R - d); }
  };
  for (let n = 0; n < 2; n++) {
    for (const r of LV.rects) fix(...r);
    const cx = Math.floor(p.x), cz = Math.floor(p.z);
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) if (wall(x, z) && z < H) fix(x, z, x + 1, z + 1);
  }
  p.z = Math.min(p.z, H - R);
}

export function canSee(g, e) {
  const d = dist(e, g.p), hot = e.state === 'chase' && e.unseen < .5;
  if (d > (g.p.moving || hot ? T.sight : T.sightHidden)) return false;
  const a = angle(e, g.p);
  return Math.abs(turn(a, e.dir)) < (hot ? T.fov * 1.5 : T.fov) && ray(e.x, e.z, a, d) >= d;
}
function lookAt(g, e, spot) {
  if (e.state === 'eat') return;
  if (e.type === 'goose') { if (e.state !== 'run') g.events.push(['huh', e.x, e.z]); e.state = 'run'; e.run = 2.6; e.path = findPath(e, spot); return; }
  if (e.asleep) { e.asleep = false; e.spot = 0; g.events.push(['wake', e.x, e.z]); }
  if (e.state === 'patrol') g.events.push(['huh', e.x, e.z]);
  e.state = 'look'; e.wait = 1.5; e.path = findPath(e, spot);
}
function follow(e, v, dt, face) {
  e.moving = false;
  const t = e.path[0]; if (!t) return;
  const d = dist(e, t), a = angle(e, t), s = v * dt;
  if (face === null && d > .02) e.dir += turn(a, e.dir) * Math.min(1, dt * 7);
  if (d <= s) { e.x = t.x; e.z = t.z; e.path.shift(); } else { e.x += Math.sin(a) * s; e.z += Math.cos(a) * s; }
  e.moving = true; e.step += dt * v * 3.6;
}
const callAll = (g, spot) => { for (const e of g.guards) if (e.type !== 'goose' && e.state !== 'chase') lookAt(g, e, spot); };
function gooseStep(g, e, dt) {                        // 붙잡지는 않고 꽥꽥 울어 경비를 부른다
  const p = g.p, d = dist(e, p); e.honk = Math.max(0, e.honk - dt);
  if (g.p.moving && d < noiseOf(g) + T.gooseEar && e.honk < 1.6) { if (e.state !== 'run') g.events.push(['huh', e.x, e.z]); e.state = 'run'; e.run = 2.2; e.path = d > 1 ? findPath(e, p) : []; }
  if (e.state === 'run') {
    e.run -= dt;
    if (d < 1.35 && e.honk <= 0 && ray(e.x, e.z, angle(e, p), d) >= d) { e.honk = 3.4; e.dir = angle(e, p); g.events.push(['honk', e.x, e.z]); callAll(g, p); }
    if (e.run <= 0) { e.state = 'patrol'; e.path = []; }
    if (d > .8) follow(e, T.gooseRun, dt, null); else { e.moving = false; e.path = []; }
    return;
  }
  if (!e.path.length) {
    e.moving = false; if (e.wait > 0) { e.wait -= dt; return; }
    e.next = (e.next + 1) % e.route.length; const [x, z, w] = e.route[e.next]; e.path = findPath(e, { x: x + .5, z: z + .5 }); e.wait = w || 0;
  }
  follow(e, 1, dt, null);
}
function camStep(g, c, dt) {
  c.t += dt; c.rest = Math.max(0, c.rest - dt); c.dir = c.base + Math.sin(c.t * c.w) * c.amp;
  const p = g.p, d = dist(c, p), a = angle(c, p);
  c.sees = p.moving && d < T.camSight && Math.abs(turn(a, c.dir)) < T.camFov && ray(c.x, c.z, a, d) >= d;
  c.spot = c.sees && !c.rest ? c.spot + dt * T.camRate : Math.max(0, c.spot - dt * .6);
  if (c.spot >= 1) { c.spot = 0; c.rest = 3; g.chased = true; g.events.push(['cam', c.x, c.z]); callAll(g, p); }
}
export const laserAt = (l, t) => (t + l.t) % (l.on + l.off);   // < off: 꺼짐, 나머지: 켜짐
function laserStep(g, l, dt) {
  l.lit = laserAt(l, g.clock) >= l.off; l.rest = Math.max(0, l.rest - dt); const p = g.p;
  if (l.lit && !l.rest && Math.abs(p.z - l.z) < .2 && p.x > l.x0 - .2 && p.x < l.x1 + .2) { l.rest = 2.5; g.chased = true; g.events.push(['zap', p.x, p.z]); callAll(g, p); }
}
function guardStep(g, e, dt) {
  if (e.type === 'goose') return gooseStep(g, e, dt);
  if (e.asleep) { e.moving = false; e.sees = false; if (g.p.moving && dist(e, g.p) < noiseOf(g) + T.sleepEar) lookAt(g, e, g.p); else return; }
  const p = g.p, d = dist(e, p), up = g.alarm ? T.alarmUp : 1;
  if (e.state === 'eat') {                           // 뼈다귀로 가서 먹는 동안은 아무것도 못 본다
    e.sees = false; e.spot = 0;
    if (e.path.length) return follow(e, T.look * 1.15, dt, null);
    e.moving = false; if (!e.eat) { e.eat = T.eat; g.events.push(['eat', e.x, e.z]); }
    if ((e.eat -= dt) <= 0) { e.eat = 0; e.state = 'patrol'; g.bone = null; g.events.push(['full', e.x, e.z]); }
    return;
  }
  const sees = e.sees = canSee(g, e);
  if (sees) e.spot = Math.min(1, e.spot + dt * (T.spotNear + (T.spotFar - T.spotNear) * Math.min(1, d / T.sight)));
  else if (e.state !== 'chase') e.spot = Math.max(0, e.spot - dt * T.calm);

  if (d < T.catchR && ray(e.x, e.z, angle(e, p), d) >= d) {
    g.mode = 'lost'; g.why = e.state === 'chase' ? '쫓아온 경비에게 붙잡혔어요' : '경비와 부딪혔어요'; g.events.push(['caught', p.x, p.z]); return;
  }
  if (e.state === 'chase') {
    if (sees) { e.unseen = 0; e.last = { x: p.x, z: p.z }; } else e.unseen += dt;
    const face = sees ? angle(e, p) : null;
    if (sees) e.dir += turn(face, e.dir) * Math.min(1, dt * 9);
    if (sees && d < 1.6) {                           // 코앞이면 곧장
      const a = angle(e, p), s = T.chase * up * dt; e.x += Math.sin(a) * s; e.z += Math.cos(a) * s; pushOut(e); e.moving = true; e.step += dt * 11; e.path = [];
      return;
    }
    if (sees || !e.path.length) e.path = findPath(e, e.last);
    if (!sees && e.unseen > T.lose || !sees && dist(e, e.last) < .75) {
      e.state = 'look'; e.wait = 1.8; e.path = []; e.spot = .5; g.events.push(['lost', e.x, e.z]); return;
    }
    follow(e, T.chase * up, dt, face); return;
  }
  if (e.spot >= 1) {
    e.state = 'chase'; e.unseen = 0; e.last = { x: p.x, z: p.z }; e.path = findPath(e, p); g.chased = true; g.events.push(['chase', e.x, e.z]); return;
  }
  if (sees && e.spot > .3) lookAt(g, e, p);
  else if (!sees && d < noiseOf(g) && (e.state === 'patrol' || !e.path.length)) lookAt(g, e, p);

  if (!e.path.length) {
    e.moving = false;
    if (e.type === 'sleep' && e.state === 'patrol' && !g.alarm && Math.hypot(e.x - e.route[0][0] - .5, e.z - e.route[0][1] - .5) < .1 && e.wait <= 0) { e.asleep = true; e.dir = e.home; e.spot = 0; return; }
    if (e.wait > 0) {                                // 두리번
      e.wait -= dt;
      if (sees) e.dir += turn(angle(e, p), e.dir) * Math.min(1, dt * 5); else e.dir += Math.sin(e.wait * 4) * 2.4 * dt;
      return;
    }
    if (e.state === 'look') e.state = 'patrol'; else e.next = (e.next + 1) % e.route.length;
    const [x, z, w] = e.route[e.next];
    e.path = findPath(e, { x: x + .5, z: z + .5 }); e.wait = w || (e.type === 'sleep' ? 1.5 : 0);
  }
  follow(e, (e.state === 'look' ? T.look : T.walk) * up, dt, null);
  if (sees) e.dir += turn(angle(e, p), e.dir) * Math.min(1, dt * 5);
}

function boneStep(g, dt) {
  const b = g.bone; if (!b) return;
  if (b.t < 1) { if ((b.t += dt / .38) >= 1) g.events.push(['plop', b.x, b.z]); return; }
  if (b.who) return;                                 // 가까운 강아지 한 마리만
  let best = null, bd = T.smell;
  for (const e of g.guards) {
    if (e.type !== 'guard' || e.state === 'eat') continue;
    const path = findPath(e, b), n = (path.length ? path.length : dist(e, b) < 1.2 ? 0 : 99) - (e.state === 'chase' ? 3 : 0);   // 쫓아오던 강아지 먼저
    if (n < bd) { bd = n; best = [e, path]; }
  }
  if (best) { const [e, path] = best; b.who = true; e.state = 'eat'; e.eat = 0; e.path = path; e.wait = 0; }
}
export function throwBone(g) {
  const p = g.p; if (!g.bones || g.mode !== 'play') return false;
  const d = Math.max(.1, ray(p.x, p.z, p.dir, T.throwDist) - .4), to = { x: p.x + Math.sin(p.dir) * d, z: p.z + Math.cos(p.dir) * d }; pushOut(to);
  g.bones--; g.bone = { x0: p.x, z0: p.z, x: to.x, z: to.z, t: 0, who: false };
  g.events.push(['bone', p.x, p.z]); return true;
}

export function throwItem(g) {
  const p = g.p; if (!p.bag.length || g.mode !== 'play' || g.fly) return false;
  const keep = i => LV.mission?.item === g.loot[i].id ? 1e6 : g.loot[i].value;
  p.bag.sort((a, b) => keep(a) - keep(b));           // 싼 것부터, 미션 물건은 맨 나중
  const it = g.loot[p.bag.shift()], d = Math.max(0.1, ray(p.x, p.z, p.dir, T.throwDist) - .4);
  p.kg -= it.kg; p.value -= it.value;
  const to = { x: p.x + Math.sin(p.dir) * d, z: p.z + Math.cos(p.dir) * d }; pushOut(to);
  g.fly = { i: it.i, x0: p.x, z0: p.z, x1: to.x, z1: to.z, t: 0 };
  g.events.push(['throw', p.x, p.z]); return true;
}

function keyStep(g, dt) {
  const p = g.p, k = g.key, d = LV.door;
  if (k && !k.taken && dist(k, p) < .92) { k.taken = true; g.events.push(['key', k.x, k.z]); }
  if (!g.open && p.x > d.x - .3 && p.x < d.x + 1.3 && p.z > d.z - .6 && p.z < d.z + 1.75) {
    if (k.taken) { g.open = OPEN = true; g.events.push(['open', d.x + .5, d.z + 1]); }
    else if ((g.lockT -= dt) <= 0) { g.lockT = 3; g.events.push(['locked', d.x + .5, d.z + 1]); }
  }
  if (LV.mission) { const was = g.done; g.done = p.bag.some(i => g.loot[i].id === LV.mission.item); if (g.done && !was) g.events.push(['done', p.x, p.z]); }
}
export function goalOf(g) {                          // 지금 할 일과 그 자리
  if (!LV.mission) return null;
  if (g.done) return { text: '출구로 나가요', x: EXIT.x, z: EXIT.z, y: 0, exit: true };
  if (!g.open) return g.key.taken ? { text: '금고 방 문을 열어요', x: LV.door.x + .5, z: LV.door.z + 1.35, y: .9 } : { text: '열쇠를 찾아요', x: g.key.x, z: g.key.z, y: g.key.y };
  const it = g.loot.find(l => l.id === LV.mission.item); return { text: LV.mission.text, x: it.x, z: it.z, y: it.y, at: it.at };
}

export function update(g, dt, input) {
  if (g.mode !== 'play') return;
  OPEN = g.open; g.clock += dt;
  const p = g.p, size = Math.hypot(input.x, input.z);
  p.moving = size > .15; p.frac = Math.min(1, size);
  if (p.moving) {
    const k = Math.min(1, size) / size * speedOf(g) * dt, v = speedOf(g) * Math.min(1, size);
    p.x += input.x * k; p.z += input.z * k; p.dir = Math.atan2(input.x, input.z); p.step += dt * v * 3.2;
    pushOut(p);
  }
  if (g.fly && (g.fly.t += dt / .38) >= 1) {
    const f = g.fly, it = g.loot[f.i]; g.fly = null;
    Object.assign(it, { taken: false, floor: true, x: f.x1, z: f.z1, y: 0, cool: 1.2 });
    g.events.push(['clank', it.x, it.z]);
    for (const e of g.guards) if (dist(e, it) < T.throwNoise && !e.sees) lookAt(g, e, it);
  }
  for (const it of g.loot) {
    if (it.cool > 0) it.cool -= dt;
    if (it.taken || it.cool > 0 || g.fly?.i === it.i || dist(it, p) > (it.floor ? .5 : .92)) continue;
    if (ray(p.x, p.z, angle(p, it), dist(p, it)) < dist(p, it) - .95) continue;
    it.taken = true; p.kg += it.kg; p.value += it.value; p.bag.push(it.i);
    g.events.push(['pick', it.x, it.z, it]);
    if (it.big && !g.alarm) { g.alarm = true; g.alarmAt = g.clock; g.pingT = 0; g.events.push(['alarm', it.x, it.z]); }
  }
  keyStep(g, dt);
  if (g.alarm && (g.pingT -= dt) <= 0) {
    g.pingT = T.ping;
    const free = g.guards.filter(e => e.type !== 'goose' && e.state !== 'chase').sort((a, b) => dist(a, p) - dist(b, p));
    for (const e of g.clock - g.alarmAt < .1 ? free : free.slice(0, 1)) lookAt(g, e, p);   // 처음엔 둘 다, 그 뒤엔 가까운 경비만
  }
  boneStep(g, dt);
  for (const c of g.cams) camStep(g, c, dt);
  for (const l of g.lasers) laserStep(g, l, dt);
  for (const e of g.guards) { guardStep(g, e, dt); if (g.mode !== 'play') return; }
  if (dist(p, EXIT) < .6 && (LV.mission ? g.done : p.value)) { g.mode = 'won'; g.events.push(['won', p.x, p.z]); }
}
export function stars(g) { return [g.mode === 'won', g.mode === 'won' && !g.chased, g.mode === 'won' && (LV.star ? g.p.value >= LV.star : g.p.bag.length === g.loot.length)]; }
