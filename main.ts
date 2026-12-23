// Pasar Malam GP — typed headless reference simulation.
// Companion to game/index.html: same constants and fixed-step rules, no DOM.
// Run: node main.ts   (Node >= 22.6 with type stripping)

export type ItemType = 'es-teh' | 'kerupuk' | 'cabai' | 'kembang-api';
export type RaceMode = 'title' | 'countdown' | 'racing' | 'finished';

export const CFG = {
  TRACK_LENGTH: 630,
  ROAD_HALF: 8.4,
  LAPS: 3,
  KMH: 8,
  STEP: 1 / 60,
  TOP_SPEED: 15.4,
  BOOST_TOP: 21,
  DRIFT_TOP: 13.5,
  OFFROAD_TOP: 8.2,
  SLOW_TOP: 10.2,
  REVERSE_TOP: 4.2,
  ACCEL: 9.5,
  BRAKE_DECEL: 14.5,
  REVERSE_ACCEL: 6.0,
  COAST_DRAG: 2.2,
  STEER_RATE: 6.6,
  STEER_DECAY: 0.6,
  DRIFT_RATE: 0.85,
  DRIFT_BOOST_TIME: 2.35,
  DRIFT_BOOST_POWER: 9.5,
  BOOST_ACCEL_MULT: 2.2,
  COUNTDOWN: 2.4,
  GRID: [-34, -18, -5, 8, 23, 39, 56],
  RIVAL_LANES: [-2.6, -2.2, 1.8, -2.9, 2.9, -1.8, 2.6],
  RIVAL_SPEEDS: [13.8, 14.0, 14.2, 14.1, 14.4, 14.7, 15.0],
  BOX_COUNT: 12,
  ITEM_ORDER: ['es-teh', 'kerupuk', 'cabai', 'kembang-api'] as ItemType[],
  ITEM_LABELS: {
    'es-teh': 'ES TEH BOOST',
    kerupuk: 'KERUPUK SHIELD',
    cabai: 'CABAI SLOW',
    'kembang-api': 'KEMBANG API'
  } as Record<ItemType, string>
} as const;

export interface HeldItem {
  type: ItemType;
  power: number;
}

export interface Rival {
  index: number;
  distance: number;
  lane: number;
  baseLane: number;
  laneShift: number;
  slowTime: number;
  boostTime: number;
  shielded: boolean;
  heldItem: HeldItem | null;
  finishTime: number | null;
  speed: number;
}

export interface ItemBox {
  index: number;
  distance: number;
  lateral: number;
  active: boolean;
  timer: number;
}

export interface KartState {
  mode: RaceMode;
  lap: number;
  raceTime: number;
  distance: number;
  speed: number;
  lateral: number;
  driftCharge: number;
  driftHeld: boolean;
  boostTime: number;
  boostPower: number;
  shielded: boolean;
  slowTime: number;
  heldItem: HeldItem | null;
  collisionCooldown: number;
  countdown: number;
  lapTimes: number[];
  lapStart: number;
  nextLapAt: number;
  finishTime: number;
  place: number;
}

export interface Keys {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
}

export interface Toast {
  text: string;
  at: number;
  ms: number;
}

export interface World {
  state: KartState;
  rivals: Rival[];
  boxes: ItemBox[];
  keys: Keys;
  rng: () => number;
  now: number;
  toasts: Toast[];
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function fmtTime(t: number): string {
  const totalTenths = Math.max(0, Math.round(t * 10));
  const tenths = totalTenths % 10;
  const secs = Math.floor(totalTenths / 10) % 60;
  const mins = Math.floor(totalTenths / 600);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function lcg(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createWorld(rng: () => number = Math.random): World {
  const state: KartState = {
    mode: 'title',
    lap: 1,
    raceTime: 0,
    distance: 0,
    speed: 0,
    lateral: 0,
    driftCharge: 0,
    driftHeld: false,
    boostTime: 0,
    boostPower: 0,
    shielded: false,
    slowTime: 0,
    heldItem: null,
    collisionCooldown: 0,
    countdown: 0,
    lapTimes: [],
    lapStart: 0,
    nextLapAt: CFG.TRACK_LENGTH,
    finishTime: 0,
    place: 1
  };
  const rivals: Rival[] = CFG.GRID.map((_, i) => ({
    index: i,
    distance: CFG.GRID[i],
    lane: CFG.RIVAL_LANES[i],
    baseLane: CFG.RIVAL_LANES[i],
    laneShift: 0,
    slowTime: 0,
    boostTime: 0,
    shielded: false,
    heldItem: null,
    finishTime: null,
    speed: CFG.RIVAL_SPEEDS[i]
  }));
  const boxes: ItemBox[] = [];
  for (let i = 0; i < CFG.BOX_COUNT; i++) {
    boxes.push({
      index: i,
      distance: CFG.TRACK_LENGTH / 24 + i * (CFG.TRACK_LENGTH / 12),
      lateral: [0, 2.6, -2.6][i % 3],
      active: true,
      timer: 0
    });
  }
  return {
    state,
    rivals,
    boxes,
    keys: { accelerate: false, brake: false, left: false, right: false, drift: false },
    rng,
    now: 0,
    toasts: []
  };
}

function toast(w: World, text: string, ms = 1000): void {
  w.toasts.push({ text, at: w.now, ms });
}

export function computePosition(w: World): number {
  let place = 1;
  for (const r of w.rivals) if (r.distance > w.state.distance) place++;
  return place;
}

export function bestLapTime(w: World): number | null {
  let best: number | null = null;
  for (const t of w.state.lapTimes) {
    if (t > 0.05 && (best === null || t < best)) best = t;
  }
  return best;
}

export function resetRace(w: World): void {
  const st = w.state;
  st.mode = 'countdown';
  st.countdown = CFG.COUNTDOWN;
  st.lap = 1;
  st.raceTime = 0;
  st.distance = 0;
  st.speed = 0;
  st.lateral = 0;
  st.driftCharge = 0;
  st.driftHeld = false;
  st.boostTime = 0;
  st.boostPower = 0;
  st.shielded = false;
  st.slowTime = 0;
  st.heldItem = null;
  st.collisionCooldown = 0;
  st.lapTimes = [];
  st.lapStart = 0;
  st.nextLapAt = CFG.TRACK_LENGTH;
  st.finishTime = 0;
  st.place = 1;
  for (let i = 0; i < w.rivals.length; i++) {
    const r = w.rivals[i];
    r.distance = CFG.GRID[i];
    r.baseLane = CFG.RIVAL_LANES[i];
    r.laneShift = 0;
    r.lane = CFG.RIVAL_LANES[i];
    r.slowTime = 0;
    r.boostTime = 0;
    r.shielded = false;
    r.heldItem = null;
    r.finishTime = null;
  }
  for (const b of w.boxes) {
    b.active = true;
    b.timer = 0;
  }
  w.toasts = [];
}

export function makeItem(type: ItemType, rng: () => number): HeldItem {
  if (type === 'es-teh') return { type, power: 6.8 + rng() * 2.4 };
  if (type === 'kembang-api') return { type, power: 1.3 + rng() * 0.2 };
  return { type, power: 1 };
}

export function rollItemForPosition(w: World, pos: number): HeldItem {
  const c = clamp((pos - 1) / (w.rivals.length), 0, 1);
  const weights = [3.4 - c, 3 - 1.5 * c, 0.9 + 1.9 * c, 0.65 + 2.7 * c];
  const sum = weights.reduce((a, b) => a + b, 0);
  const roll = w.rng() * sum;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (roll < acc) return makeItem(CFG.ITEM_ORDER[i], w.rng);
  }
  return makeItem(CFG.ITEM_ORDER[CFG.ITEM_ORDER.length - 1], w.rng);
}

export function useRacerItem(w: World): void {
  const st = w.state;
  if (st.mode !== 'racing' || !st.heldItem) return;
  const it = st.heldItem;
  st.heldItem = null;
  if (it.type === 'es-teh') {
    st.boostTime = Math.max(st.boostTime, CFG.DRIFT_BOOST_TIME);
    st.boostPower = Math.max(st.boostPower, it.power);
    toast(w, 'ES TEH BOOST!');
  } else if (it.type === 'kerupuk') {
    st.shielded = true;
    toast(w, 'KERUPUK SHIELD!');
  } else if (it.type === 'cabai') {
    let target: Rival | null = null;
    for (const r of w.rivals) {
      const gap = r.distance - st.distance;
      if (gap > 0 && (target === null || gap < target.distance - st.distance)) target = r;
    }
    if (target) target.slowTime = Math.max(target.slowTime, 2.8);
    toast(w, 'CABAI HIT!');
  } else {
    for (const r of w.rivals) {
      if (Math.abs(r.distance - st.distance) < 18) {
        r.distance -= 2.6 * it.power;
        const side = r.lane >= st.lateral ? 1 : -1;
        r.laneShift = clamp(side * 0.7, -1.9, 1.9);
        r.lane = clamp(r.baseLane + r.laneShift, -3.2, 3.2);
      }
    }
    toast(w, 'KEMBANG API!');
  }
}

function finishRace(w: World): void {
  const st = w.state;
  st.mode = 'finished';
  st.lap = CFG.LAPS;
  st.finishTime = st.raceTime;
  st.driftHeld = false;
  st.driftCharge = 0;
  st.boostTime = 0;
  st.boostPower = 0;
  let place = 1;
  for (const r of w.rivals) if (r.finishTime !== null && r.finishTime < st.finishTime) place++;
  st.place = place;
}

function stepRivals(w: World, dt: number): void {
  const st = w.state;
  const t = st.raceTime;
  const ramp = Math.min(1, t / 1.8);
  for (const r of w.rivals) {
    if (r.slowTime > 0) r.slowTime = Math.max(0, r.slowTime - dt);
    let pace = r.speed * ramp;
    if (r.slowTime > 0) pace *= 0.68;
    if (r.boostTime > 0) {
      r.boostTime = Math.max(0, r.boostTime - dt);
      pace *= 1.15;
    }
    if (r.finishTime === null) {
      r.distance += pace * dt;
      if (r.distance >= CFG.TRACK_LENGTH * CFG.LAPS) r.finishTime = t;
    }
    r.lane = clamp(r.baseLane + r.laneShift + Math.sin(t * 0.75 + r.index * 1.9) * 0.12, -3.2, 3.2);
  }
}

function stepBoxes(w: World, dt: number): void {
  const st = w.state;
  for (const box of w.boxes) {
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) {
        box.timer = 0;
        box.active = true;
      }
      continue;
    }
    if (st.heldItem !== null) continue;
    if (Math.abs(box.distance - st.distance) < 1.8 && Math.abs(box.lateral - st.lateral) < 1.7) {
      st.heldItem = rollItemForPosition(w, computePosition(w));
      box.active = false;
      box.timer = 6.0;
    }
  }
}

function stepCollisions(w: World): void {
  const st = w.state;
  if (st.collisionCooldown > 0) return;
  for (const r of w.rivals) {
    if (Math.abs(r.distance - st.distance) < 2.05 && Math.abs(r.lane - st.lateral) < 1.5) {
      const side = st.lateral >= r.lane ? 1 : -1;
      st.collisionCooldown = 0.85;
      if (st.shielded) {
        st.shielded = false;
        r.distance -= 0.9;
        toast(w, 'KERUPUK BLOCK!');
      } else {
        st.lateral = clamp(st.lateral + side * 1.15, -12, 12);
        st.speed *= 0.82;
        r.distance -= 0.35;
        toast(w, 'BUMP!');
      }
      return;
    }
  }
}

export function stepSim(w: World, dt: number): void {
  const st = w.state;
  w.now += dt;
  if (st.mode === 'countdown') {
    st.countdown -= dt;
    if (st.countdown <= 0) {
      st.countdown = 0;
      st.mode = 'racing';
      st.raceTime = 0;
      st.lapStart = 0;
    }
    return;
  }
  if (st.mode !== 'racing') return;

  st.raceTime += dt;
  if (st.boostTime > 0) {
    st.boostTime = Math.max(0, st.boostTime - dt);
    if (st.boostTime === 0) st.boostPower = 0;
  }
  if (st.slowTime > 0) st.slowTime = Math.max(0, st.slowTime - dt);
  if (st.collisionCooldown > 0) st.collisionCooldown = Math.max(0, st.collisionCooldown - dt);

  const throttle = w.keys.accelerate;
  const braking = w.keys.brake;
  const driftKey = w.keys.drift;
  const steerDir = (w.keys.left ? -1 : 0) + (w.keys.right ? 1 : 0);

  if (st.driftHeld) {
    if (!driftKey) {
      st.driftHeld = false;
      const c = st.driftCharge;
      st.driftCharge = 0;
      if (c >= 0.05) {
        let power = 3.0;
        let label = 'BOOST!';
        if (c >= 0.80) {
          power = CFG.DRIFT_BOOST_POWER;
          label = 'SAMBAL BOOST!';
        } else if (c >= 0.30) {
          power = 6.0;
          label = 'ORANGE BOOST!';
        }
        st.boostTime = Math.max(st.boostTime, CFG.DRIFT_BOOST_TIME);
        st.boostPower = Math.max(st.boostPower, power);
        toast(w, label);
      }
    } else if (braking || st.speed <= 1.0) {
      st.driftHeld = false;
      st.driftCharge = 0;
    } else {
      st.driftCharge = Math.min(1, st.driftCharge + CFG.DRIFT_RATE * dt);
    }
  } else if (driftKey && st.speed > 1.2 && !braking) {
    st.driftHeld = true;
    st.driftCharge = Math.min(1, st.driftCharge + CFG.DRIFT_RATE * dt);
  }

  const offroad = Math.abs(st.lateral) > CFG.ROAD_HALF;
  let top: number = CFG.TOP_SPEED;
  if (st.boostTime > 0) top = CFG.BOOST_TOP;
  if (st.slowTime > 0) top = Math.min(top, CFG.SLOW_TOP);
  if (st.driftHeld) top = Math.min(top, CFG.DRIFT_TOP);
  if (offroad) top = Math.min(top, CFG.OFFROAD_TOP);

  if (braking) {
    if (st.speed > 0) {
      st.speed = Math.max(0, st.speed - CFG.BRAKE_DECEL * dt);
      if (st.speed < 0.02) st.speed = 0;
    } else if (!throttle) {
      st.speed = Math.max(-CFG.REVERSE_TOP, st.speed - CFG.REVERSE_ACCEL * dt);
    }
  } else if (throttle) {
    if (st.speed < 0) {
      st.speed = Math.min(0, st.speed + CFG.BRAKE_DECEL * 0.8 * dt);
    } else {
      let accel: number = CFG.ACCEL;
      if (st.boostTime > 0) accel = CFG.ACCEL * CFG.BOOST_ACCEL_MULT + st.boostPower * 2.0;
      st.speed = Math.min(top, st.speed + accel * dt);
    }
  } else if (st.boostTime > 0) {
    const accel = 3.0 + st.boostPower * 2.0;
    st.speed = Math.min(top, st.speed + accel * dt);
  } else {
    st.speed = Math.max(0, st.speed - CFG.COAST_DRAG * dt);
  }
  if (st.speed > 0 && st.speed > top) st.speed = top;

  if (steerDir !== 0 && Math.abs(st.speed) > 0.3) {
    const eff = Math.min(1, Math.abs(st.speed) / 4);
    st.lateral = clamp(st.lateral + steerDir * CFG.STEER_RATE * eff * dt, -12, 12);
  } else if (steerDir === 0) {
    const d0 = CFG.STEER_DECAY * dt;
    if (Math.abs(st.lateral) <= d0) st.lateral = 0;
    else st.lateral -= Math.sign(st.lateral) * d0;
  }

  st.distance += st.speed * dt;

  while (st.nextLapAt <= st.distance) {
    const dur = Math.max(0, st.raceTime - st.lapStart);
    st.lapTimes.push(dur);
    st.lapStart = st.raceTime;
    st.nextLapAt += CFG.TRACK_LENGTH;
    if (st.lapTimes.length >= CFG.LAPS) {
      finishRace(w);
      return;
    }
    st.lap = st.lapTimes.length + 1;
  }

  stepRivals(w, dt);
  stepBoxes(w, dt);
  stepCollisions(w);
}

export interface RaceOrderRow {
  who: string;
  finishTime: number;
  kmh: number;
}

// AI-only race: rivals run the full 3 laps with no player input (kart parked on the grid).
export function simulateAiOnlyRace(seed = 7): RaceOrderRow[] {
  const w = createWorld(lcg(seed));
  resetRace(w);
  let guard = 0;
  while (guard++ < 60 * 200) {
    stepSim(w, CFG.STEP);
    if (w.state.mode === 'racing' && w.rivals.every((r) => r.finishTime !== null)) break;
  }
  const rows: RaceOrderRow[] = w.rivals.map((r) => ({
    who: `rival-${r.index + 1}`,
    finishTime: r.finishTime ?? Infinity,
    kmh: Math.round(r.speed * CFG.KMH)
  }));
  rows.sort((a, b) => a.finishTime - b.finishTime);
  return rows;
}

// Scripted player: full throttle, lets go of drift at SAMBAL, uses the held item at once.
export function simulateScriptedPlayer(seed = 7): { place: number; total: string; best: string; wallSec: number } {
  const w = createWorld(lcg(seed));
  resetRace(w);
  w.keys.accelerate = true;
  let guard = 0;
  let releaseHold = 0;
  while (guard++ < 60 * 200) {
    const st = w.state;
    if (st.mode === 'racing') {
      if (st.heldItem) useRacerItem(w);
      if (st.driftHeld && st.driftCharge >= 0.98) {
        w.keys.drift = false;
        releaseHold = 0.1;
      } else if (releaseHold > 0) {
        releaseHold -= CFG.STEP;
        if (releaseHold <= 1e-9) w.keys.drift = true;
      } else if (!st.driftHeld && st.speed > 13 && st.boostTime <= 0 && Math.abs(st.lateral) < 1) {
        w.keys.drift = true;
      }
    }
    stepSim(w, CFG.STEP);
    if (st.mode === 'finished') break;
  }
  const st = w.state;
  const best = bestLapTime(w);
  return {
    place: st.place,
    total: fmtTime(st.finishTime),
    best: best !== null ? fmtTime(best) : '--:--.-',
    wallSec: +(w.now).toFixed(1)
  };
}

const isMain = typeof process !== 'undefined' && process.argv && process.argv[1] && /main\.(ts|js|mjs)$/.test(process.argv[1]);
if (isMain) {
  console.log('AI-only race order (3 laps, player parked):');
  for (const row of simulateAiOnlyRace()) console.log(`  ${row.who}\t${fmtTime(row.finishTime)}\t${row.kmh} km/h`);
  const scripted = simulateScriptedPlayer();
  console.log(`Scripted player: ${scripted.place === 1 ? 'Winner!' : 'Finish!'} place=${scripted.place} total=${scripted.total} best=${scripted.best} simSec=${scripted.wallSec}`);
}
