// 한 손 도둑 — 규칙만 (그림·소리 없음). 단위: 1 = 바닥 한 칸, x 오른쪽 / z 아래쪽
export const TUNE = {
  speed: 4.1, speedPerKg: 0.09, speedMin: 2.0,   // 도둑 속도, 1kg마다 느려지는 양
  noise: 1.0, noisePerKg: 0.08,                   // 발소리 반경
  walk: 1.35, look: 2.2, chase: 3.05, alarmUp: 1.12, // 경비: 순찰 / 확인하러 / 쫓기 / 경보 때 배수
  sight: 3.6, sightHidden: 1.3, fov: 0.48,        // 불빛 거리 / 숨었을 때 보이는 거리 / 각도 절반
  spotFar: 0.75, spotNear: 2.2, calm: 0.5,        // 들키는 속도(멀리~가까이, 1초당) / 풀리는 속도
  lose: 1.6,                                      // 이만큼 못 보면 놓침(초)
  ping: 6,                                        // 경보 뒤 도둑 자리로 확인하러 오는 간격(초)
  catchR: 0.56, throwDist: 2.6, throwNoise: 4.5,
};
export const MAP = [
  '#########',
  '#...#...#',
  '#...#...#',
  '#.......#',
  '#...#...#',
  '##.###.##',
  '#.......#',
  '#.T...T.#',
  '#.......#',
  '#.T...T.#',
  '#.......#',
  '###...###',
  '#.......#',
  '#..TTT..#',
  '#.......#',
  '####E####',
];
export const W = 9, H = 16, R = 0.27;
export const EXIT = { x: 4.5, z: 15.45 };
// y: 놓인 높이(그림용)
export const LOOT = [
  { id: 'ammonite', name: '암모나이트', value: 150, kg: 1, x: 1.5, z: 14.3, y: 0.38 },
  { id: 'egg', name: '공룡 알', value: 200, kg: 1, x: 7.5, z: 14.3, y: 0.38 },
  { id: 'vase', name: '파란 도자기', value: 300, kg: 2, x: 2.5, z: 7.5, y: 0.46 },
  { id: 'pearl', name: '분홍 진주', value: 400, kg: 1, x: 6.5, z: 9.5, y: 0.46 },
  { id: 'cup', name: '황금 잔', value: 500, kg: 2, x: 2.5, z: 9.5, y: 0.46 },
  { id: 'gem', name: '에메랄드', value: 600, kg: 1, x: 6.5, z: 7.5, y: 0.46 },
  { id: 'jar', name: '옛날 항아리', value: 250, kg: 2, x: 3.5, z: 1.4, y: 0 },
  { id: 'coffin', name: '황금 관', value: 1000, kg: 4, x: 1.55, z: 1.6, y: 0.16 },
  { id: 'knight', name: '기사 갑옷', value: 900, kg: 4, x: 7.4, z: 1.6, y: 0.16 },
  { id: 'crown', name: '왕의 왕관', value: 2000, kg: 2, x: 4.5, z: 8.5, y: 0.5, big: true },
];
// 몸이 막히는 네모 [x0, z0, x1, z1]
export const RECTS = [
  [2.09, 7.09, 2.91, 7.91], [6.09, 7.09, 6.91, 7.91], [2.09, 9.09, 2.91, 9.91], [6.09, 9.09, 6.91, 9.91],
  [3.82, 7.95, 5.18, 9.6],                         // 왕관 받침 + 줄 울타리 (위쪽만 열림)
  [2.85, 13.15, 6.15, 13.85],                          // 공룡 받침
  [1.05, 1.0, 2.05, 2.0], [6.92, 1.0, 7.88, 2.0],  // 관, 갑옷 받침
  [1.25, 14.08, 1.75, 14.52], [7.25, 14.08, 7.75, 14.52],
  [2.5, 12.0, 2.92, 12.4], [6.08, 12.0, 6.5, 12.4], // 기둥
];
export const PATROLS = [
  [[1, 6], [7, 6], [7, 10], [4, 10], [4, 12, 1.1], [4, 10], [1, 10]],
  [[6, 2, .6], [6, 3], [2, 3], [2, 2, .6], [2, 3], [2, 6], [6, 6], [6, 3]],
];
const NOPATH = new Set(['4,8', '4,9', '1,1', '7,1', '3,1', '1,14', '7,14']);
export const wall = (x, z) => { const c = MAP[z]?.[x]; return c === undefined || c === '#'; };
export const opaque = (px, pz) => { const c = MAP[Math.floor(pz)]?.[Math.floor(px)]; return !c || c === '#' || c === 'T'; };
const walkable = (x, z) => { const c = MAP[z]?.[x]; return (c === '.' || c === 'E') && !NOPATH.has(x + ',' + z); };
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

export function create() {
  return {
    mode: 'play', clock: 0, alarm: false, pingT: 0, chased: false, why: '', events: [],
    p: { x: EXIT.x, z: 14.45, dir: Math.PI, kg: 0, value: 0, moving: false, bag: [], step: 0 },
    loot: LOOT.map((l, i) => ({ ...l, i, taken: false, cool: 0, floor: false })),
    guards: PATROLS.map(r => ({ x: r[0][0] + .5, z: r[0][1] + .5, dir: Math.PI / 2, route: r, next: 1, path: [], state: 'patrol', spot: 0, wait: 0, unseen: 0, sees: false, step: 0, moving: false })),
    fly: null,
  };
}
export const speedOf = g => Math.max(TUNE.speedMin, TUNE.speed - g.p.kg * TUNE.speedPerKg);
export const noiseOf = g => g.p.moving ? TUNE.noise + g.p.kg * TUNE.noisePerKg : 0;

function pushOut(p) {
  const fix = (x0, z0, x1, z1) => {
    const nx = Math.max(x0, Math.min(p.x, x1)), nz = Math.max(z0, Math.min(p.z, z1)), d = Math.hypot(p.x - nx, p.z - nz);
    if (d === 0) {                                   // 완전히 안에 들어가면 가까운 변으로
      const o = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      p.x += o[1] * (o[0] + R); p.z += o[2] * (o[0] + R);
    } else if (d < R) { p.x += (p.x - nx) / d * (R - d); p.z += (p.z - nz) / d * (R - d); }
  };
  for (let n = 0; n < 2; n++) {
    for (const r of RECTS) fix(...r);
    const cx = Math.floor(p.x), cz = Math.floor(p.z);
    for (let z = cz - 1; z <= cz + 1; z++) for (let x = cx - 1; x <= cx + 1; x++) if (wall(x, z) && z < H) fix(x, z, x + 1, z + 1);
  }
  p.z = Math.min(p.z, H - R);
}

export function canSee(g, e) {
  const d = dist(e, g.p), hot = e.state === 'chase' && e.unseen < .5;
  if (d > (g.p.moving || hot ? TUNE.sight : TUNE.sightHidden)) return false;
  const a = angle(e, g.p);
  return Math.abs(turn(a, e.dir)) < (hot ? TUNE.fov * 1.5 : TUNE.fov) && ray(e.x, e.z, a, d) >= d;
}
function lookAt(g, e, spot) {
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
function guardStep(g, e, dt) {
  const p = g.p, d = dist(e, p), up = g.alarm ? TUNE.alarmUp : 1;
  const sees = e.sees = canSee(g, e);
  if (sees) e.spot = Math.min(1, e.spot + dt * (TUNE.spotNear + (TUNE.spotFar - TUNE.spotNear) * Math.min(1, d / TUNE.sight)));
  else if (e.state !== 'chase') e.spot = Math.max(0, e.spot - dt * TUNE.calm);

  if (d < TUNE.catchR && ray(e.x, e.z, angle(e, p), d) >= d) {
    g.mode = 'lost'; g.why = e.state === 'chase' ? '쫓아온 경비에게 붙잡혔어요' : '경비와 부딪혔어요'; g.events.push(['caught', p.x, p.z]); return;
  }
  if (e.state === 'chase') {
    if (sees) { e.unseen = 0; e.last = { x: p.x, z: p.z }; } else e.unseen += dt;
    const face = sees ? angle(e, p) : null;
    if (sees) e.dir += turn(face, e.dir) * Math.min(1, dt * 9);
    if (sees && d < 1.6) {                           // 코앞이면 곧장
      const a = angle(e, p), s = TUNE.chase * up * dt; e.x += Math.sin(a) * s; e.z += Math.cos(a) * s; pushOut(e); e.moving = true; e.step += dt * 11; e.path = [];
      return;
    }
    if (sees || !e.path.length) e.path = findPath(e, e.last);
    if (!sees && e.unseen > TUNE.lose || !sees && dist(e, e.last) < .75) {
      e.state = 'look'; e.wait = 1.8; e.path = []; e.spot = .5; g.events.push(['lost', e.x, e.z]); return;
    }
    follow(e, TUNE.chase * up, dt, face); return;
  }
  if (e.spot >= 1) {
    e.state = 'chase'; e.unseen = 0; e.last = { x: p.x, z: p.z }; e.path = findPath(e, p); g.chased = true; g.events.push(['chase', e.x, e.z]); return;
  }
  if (sees && e.spot > .3) lookAt(g, e, p);
  else if (!sees && d < noiseOf(g) && (e.state === 'patrol' || !e.path.length)) lookAt(g, e, p);

  if (!e.path.length) {
    e.moving = false;
    if (e.wait > 0) {                                // 두리번
      e.wait -= dt;
      if (sees) e.dir += turn(angle(e, p), e.dir) * Math.min(1, dt * 5); else e.dir += Math.sin(e.wait * 4) * 2.4 * dt;
      return;
    }
    if (e.state === 'look') e.state = 'patrol'; else e.next = (e.next + 1) % e.route.length;
    const [x, z, w] = e.route[e.next];
    e.path = findPath(e, { x: x + .5, z: z + .5 }); e.wait = w || 0;
  }
  follow(e, (e.state === 'look' ? TUNE.look : TUNE.walk) * up, dt, null);
  if (sees) e.dir += turn(angle(e, p), e.dir) * Math.min(1, dt * 5);
}

export function throwItem(g) {
  const p = g.p; if (!p.bag.length || g.mode !== 'play' || g.fly) return false;
  p.bag.sort((a, b) => g.loot[a].value - g.loot[b].value);     // 싼 것부터
  const it = g.loot[p.bag.shift()], d = Math.max(0.1, ray(p.x, p.z, p.dir, TUNE.throwDist) - .4);
  p.kg -= it.kg; p.value -= it.value;
  const to = { x: p.x + Math.sin(p.dir) * d, z: p.z + Math.cos(p.dir) * d }; pushOut(to);
  g.fly = { i: it.i, x0: p.x, z0: p.z, x1: to.x, z1: to.z, t: 0 };
  g.events.push(['throw', p.x, p.z]); return true;
}

export function update(g, dt, input) {
  if (g.mode !== 'play') return;
  g.clock += dt;
  const p = g.p, size = Math.hypot(input.x, input.z);
  p.moving = size > .15;
  if (p.moving) {
    const k = Math.min(1, size) / size * speedOf(g) * dt, v = speedOf(g) * Math.min(1, size);
    p.x += input.x * k; p.z += input.z * k; p.dir = Math.atan2(input.x, input.z); p.step += dt * v * 3.2;
    pushOut(p);
  }
  if (g.fly && (g.fly.t += dt / .38) >= 1) {
    const f = g.fly, it = g.loot[f.i]; g.fly = null;
    Object.assign(it, { taken: false, floor: true, x: f.x1, z: f.z1, y: 0, cool: 1.2 });
    g.events.push(['clank', it.x, it.z]);
    for (const e of g.guards) if (dist(e, it) < TUNE.throwNoise && !e.sees) lookAt(g, e, it);
  }
  for (const it of g.loot) {
    if (it.cool > 0) it.cool -= dt;
    if (it.taken || it.cool > 0 || g.fly?.i === it.i || dist(it, p) > (it.floor ? .5 : .92)) continue;
    if (ray(p.x, p.z, angle(p, it), dist(p, it)) < dist(p, it) - .95) continue;
    it.taken = true; p.kg += it.kg; p.value += it.value; p.bag.push(it.i);
    g.events.push(['pick', it.x, it.z, it]);
    if (it.big && !g.alarm) { g.alarm = true; g.alarmAt = g.clock; g.pingT = 0; g.events.push(['alarm', it.x, it.z]); }
  }
  if (g.alarm && (g.pingT -= dt) <= 0) {
    g.pingT = TUNE.ping;
    const free = g.guards.filter(e => e.state !== 'chase').sort((a, b) => dist(a, p) - dist(b, p));
    for (const e of g.clock - g.alarmAt < .1 ? free : free.slice(0, 1)) lookAt(g, e, p);   // 처음엔 둘 다, 그 뒤엔 가까운 경비만
  }
  for (const e of g.guards) { guardStep(g, e, dt); if (g.mode !== 'play') return; }
  if (p.value && dist(p, EXIT) < .6) { g.mode = 'won'; g.events.push(['won', p.x, p.z]); }
}
export function stars(g) { return [g.mode === 'won', g.mode === 'won' && !g.chased, g.mode === 'won' && g.p.bag.length === g.loot.length]; }
