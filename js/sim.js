/** Rules for Battle Plan. No rendering, no DOM. */

import { key, neighbors, dist, lerp, cubeDist, mulberry32 } from "./hex.js";

export const SPEED = { tank: 1.92, hover: 2.28, heli: 2.95, shroud: 1.7 };
export const MINE_DMG = 25;
export const FIRE_DPS = 12;
export const BURN_DPS = 7;
export const BURN_TIME = 1.15;
export const FROST_MULT = 0.46;
export const DECAY = 0.55;
export const TURRET_RANGE = 2;
export const TURRET_GAP = 0.62;
export const STRIKE_DMG = 36;
export const STRIKE_RADIUS = 1;
// 250 matches the original battle button a player described on the lower left.
// No per-level gold table is published; purseFor documents the doubled guess.
export const STRIKE_COST = 250;
export const MEET_DIST = 0.5;

export const SHROUD_SILENCE = 3.4;
export const SHROUD_COVER = 1.15;

const WOKE = {
  fort: { cap: 34, growth: 1.15 },
  pad: { cap: 28, growth: 1.08 },
  skiff: { cap: 30, growth: 1.12 },
  shroud: { cap: 30, growth: 1.05 },
  turret: { cap: 32, growth: 0.72 },
};

export function marchKind(baseKind) {
  if (baseKind === "pad") return "heli";
  if (baseKind === "skiff") return "hover";
  if (baseKind === "shroud") return "shroud";
  return "tank";
}

function blocksWater(kind) {
  return kind === "tank" || kind === "shroud";
}

function ignoresTraps(kind) {
  return kind === "heli";
}

function convertKind(base) {
  if (!base) return null;
  if (base.kind === "pad") return "heli";
  if (base.kind === "skiff") return "hover";
  return null;
}

export function createGame(level, seed = 1) {
  const rng = mulberry32((seed * 997) ^ (level.id * 131));
  const bases = level.bases.map((b, i) => ({
    id: i + 1,
    q: b.q,
    r: b.r,
    col: b.col,
    row: b.row,
    owner: b.owner,
    kind: b.kind,
    troops: b.troops | 0,
    cap: b.cap | 0,
    growth: b.growth,
    frac: 0,
    cool: 0.2 + (i % 4) * 0.12,
  }));
  const aiClock = {};
  for (const b of bases) {
    if (b.owner !== "player" && b.owner !== "neutral" && aiClock[b.owner] == null) {
      aiClock[b.owner] = 0.55 + rng() * 0.4;
    }
  }
  return {
    levelId: level.id,
    name: level.name,
    blurb: level.blurb || "",
    guide: !!level.guide,
    time: 0,
    status: "play",
    hexes: level.hexes,
    bases,
    groups: [],
    fx: [],
    events: [],
    rng,
    ai: level.ai ? { ...level.ai } : null,
    aiClock,
    nextId: 1,
  };
}

export function baseAt(game, hex) {
  if (!hex) return null;
  for (const b of game.bases) {
    if (b.q === hex.q && b.r === hex.r) return b;
  }
  return null;
}

export function cellAt(game, hex) {
  return game.hexes.get(key(hex.q, hex.r)) || null;
}

function pushEvent(game, type) {
  game.events.push(type);
  if (game.events.length > 32) game.events.splice(0, game.events.length - 32);
}

function fx(game, item) {
  game.fx.push(item);
  if (game.fx.length > 90) game.fx.splice(0, game.fx.length - 90);
}

export function travelLoss(game, path, kind, owner) {
  let k = kind;
  let loss = 0;
  for (let i = 1; i < path.length; i++) {
    const cell = cellAt(game, path[i]);
    if (!cell) return Infinity;
    const b = baseAt(game, path[i]);
    const last = i === path.length - 1;
    if (cell.terrain === "water" && blocksWater(k)) return Infinity;
    if (b && !last && b.owner !== owner) return Infinity;
    if (!ignoresTraps(k) && cell.terrain === "mine") loss += MINE_DMG;
    if (!ignoresTraps(k) && cell.terrain === "fire") loss += 10;
    const nextKind = !last && b && b.owner === owner ? convertKind(b) : null;
    if (nextKind) k = nextKind;
  }
  return loss;
}

export function planMarch(game, rawPath) {
  if (!rawPath || rawPath.length < 2) return { ok: false, reason: "short" };
  for (let i = 0; i < rawPath.length; i++) {
    if (!cellAt(game, rawPath[i])) return { ok: false, reason: "void" };
    if (i > 0 && dist(rawPath[i - 1], rawPath[i]) !== 1) return { ok: false, reason: "gap" };
  }
  let targetIndex = -1;
  const senderIdx = [];
  for (let i = 0; i < rawPath.length; i++) {
    const b = baseAt(game, rawPath[i]);
    if (!b) continue;
    if (b.owner === "player" && i < rawPath.length - 1) {
      senderIdx.push(i);
      continue;
    }
    targetIndex = i;
    break;
  }
  if (targetIndex < 0) return { ok: false, reason: "notarget" };
  const target = baseAt(game, rawPath[targetIndex]);
  const trimmed = rawPath.slice(0, targetIndex + 1);
  const seen = new Set();
  const sends = [];
  for (const i of senderIdx) {
    if (i >= targetIndex) break;
    const b = baseAt(game, rawPath[i]);
    if (!b || b.id === target.id || seen.has(b.id)) continue;
    seen.add(b.id);
    if (b.troops < 1) continue;
    const sub = trimmed.slice(i);
    const kind = marchKind(b.kind);
    const loss = travelLoss(game, sub, kind, "player");
    sends.push({
      base: b,
      path: sub,
      loss,
      legal: loss < Infinity,
      amount: b.troops,
    });
  }
  if (!sends.length) return { ok: false, reason: "nosend", target, path: trimmed };
  return { ok: sends.every((s) => s.legal), target, path: trimmed, sends };
}

export function dispatch(game, base, path) {
  if (!base || base.troops < 1 || !path || path.length < 2) return false;
  if (base.q !== path[0].q || base.r !== path[0].r) return false;
  const amount = base.troops;
  base.troops = 0;
  base.frac = 0;
  game.groups.push({
    id: game.nextId++,
    owner: base.owner,
    kind: marchKind(base.kind),
    amount,
    hurt: 0,
    path: path.map((p) => ({ q: p.q, r: p.r })),
    seg: 0,
    t: 0,
    burn: 0,
    mined: new Set(),
    arrived: false,
  });
  fx(game, { type: "send", q: base.q, r: base.r, owner: base.owner, life: 0.45 });
  return true;
}

export function issueMarch(game, rawPath) {
  if (game.status !== "play") return false;
  const plan = planMarch(game, rawPath);
  if (!plan.ok) return false;
  let n = 0;
  for (const s of plan.sends) {
    if (dispatch(game, s.base, s.path)) n++;
  }
  if (n) pushEvent(game, "send");
  return n > 0;
}

export function route(game, src, dest) {
  const startKind = marchKind(src.kind);
  const goalK = key(dest.q, dest.r);
  const sk = key(src.q, src.r) + "|" + startKind;
  const cost = new Map([[sk, 0]]);
  const prev = new Map();
  const pos = new Map([[sk, { q: src.q, r: src.r, kind: startKind }]]);
  const open = [sk];
  while (open.length) {
    open.sort((a, b) => cost.get(a) - cost.get(b));
    const ck = open.shift();
    const cur = pos.get(ck);
    if (key(cur.q, cur.r) === goalK) {
      const path = [];
      let k = ck;
      const guard = new Set();
      while (k && !guard.has(k)) {
        guard.add(k);
        const p = pos.get(k);
        path.push({ q: p.q, r: p.r });
        k = prev.get(k);
      }
      path.reverse();
      const clean = [];
      for (const p of path) {
        const last = clean[clean.length - 1];
        if (!last || last.q !== p.q || last.r !== p.r) clean.push(p);
      }
      return clean.length >= 2 ? clean : null;
    }
    for (const n of neighbors(cur.q, cur.r)) {
      const cell = cellAt(game, n);
      if (!cell) continue;
      let kind = cur.kind;
      const b = baseAt(game, n);
      const isGoal = key(n.q, n.r) === goalK;
      if (cell.terrain === "water" && blocksWater(kind)) continue;
      if (b && !isGoal && b.owner !== src.owner) continue;
      let step = 1;
      if (!ignoresTraps(kind)) {
        if (cell.terrain === "mine") step = 12;
        else if (cell.terrain === "fire") step = 4;
        else if (cell.terrain === "frost") step = 2;
      }
      const turned = b && b.owner === src.owner && !isGoal ? convertKind(b) : null;
      if (turned) kind = turned;
      const nk = key(n.q, n.r) + "|" + kind;
      const nd = cost.get(ck) + step;
      if (nd < (cost.get(nk) ?? Infinity)) {
        cost.set(nk, nd);
        prev.set(nk, ck);
        pos.set(nk, { q: n.q, r: n.r, kind });
        if (!open.includes(nk)) open.push(nk);
      }
    }
  }
  return null;
}

function groupPos(g) {
  const a = g.path[g.seg];
  const b = g.path[Math.min(g.seg + 1, g.path.length - 1)];
  const t = g.seg >= g.path.length - 1 ? 0 : g.t;
  return lerp(a, b, t);
}

function speedOf(game, g) {
  let s = SPEED[g.kind] || SPEED.tank;
  if (ignoresTraps(g.kind)) return s;
  const here = g.path[g.seg];
  const next = g.path[g.seg + 1];
  const a = cellAt(game, here);
  const b = next ? cellAt(game, next) : null;
  if ((a && a.terrain === "frost") || (b && b.terrain === "frost")) s *= FROST_MULT;
  return s;
}

function chip(g, dmg) {
  g.hurt += dmg;
  if (g.hurt >= 1) {
    const whole = Math.floor(g.hurt);
    g.amount -= whole;
    g.hurt -= whole;
    if (g.amount <= 0) {
      g.amount = 0;
      return true;
    }
  }
  return false;
}

function enterHex(game, g) {
  const hex = g.path[g.seg];
  const cell = cellAt(game, hex);
  if (!cell) {
    g.amount = 0;
    return;
  }
  if (cell.terrain === "water" && blocksWater(g.kind)) {
    g.amount = 0;
    pushEvent(game, "splash");
    fx(game, { type: "splash", q: hex.q, r: hex.r, life: 0.4 });
    return;
  }
  if (!ignoresTraps(g.kind) && cell.terrain === "mine") {
    const k = key(hex.q, hex.r);
    if (!g.mined.has(k)) {
      g.mined.add(k);
      g.amount -= MINE_DMG;
      pushEvent(game, "mine");
      fx(game, { type: "mine", q: hex.q, r: hex.r, life: 0.45, text: "-" + MINE_DMG });
      if (g.amount <= 0) g.amount = 0;
    }
  }
}

function advanceGroup(game, g, dt) {
  let left = dt;
  let guard = 0;
  while (left > 1e-6 && g.amount > 0 && guard++ < 6) {
    if (g.seg >= g.path.length - 1) {
      g.arrived = true;
      return;
    }
    const speed = speedOf(game, g);
    const need = (1 - g.t) / speed;
    if (left + 1e-8 >= need) {
      left -= need;
      g.seg += 1;
      g.t = 0;
      enterHex(game, g);
      if (g.amount <= 0) return;
      const end = g.seg >= g.path.length - 1;
      const b = baseAt(game, g.path[g.seg]);
      if (end || (b && b.owner !== g.owner)) {
        g.arrived = true;
        return;
      }
      const turned = b && b.owner === g.owner ? convertKind(b) : null;
      if (turned) {
        g.kind = turned;
        pushEvent(game, "convert");
      }
    } else {
      g.t += left * speed;
      left = 0;
    }
  }
}

function scorch(game, g, dt) {
  if (g.amount <= 0 || ignoresTraps(g.kind)) return;
  const hex = g.path[g.seg];
  const cell = cellAt(game, hex);
  if (cell && cell.terrain === "fire") {
    g.burn = BURN_TIME;
    if (chip(g, FIRE_DPS * dt)) {
      fx(game, { type: "mine", q: hex.q, r: hex.r, life: 0.35 });
    }
  } else if (g.burn > 0) {
    g.burn -= dt;
    chip(g, BURN_DPS * dt);
  }
}

function resolveClashes(game) {
  const gs = game.groups.filter((g) => g.amount > 0);
  const n = gs.length;
  if (n < 2) return;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const pos = gs.map(groupPos);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (gs[i].owner !== gs[j].owner && cubeDist(pos[i], pos[j]) <= MEET_DIST) {
        parent[find(i)] = find(j);
      }
    }
  }
  const clusters = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!clusters.has(r)) clusters.set(r, []);
    clusters.get(r).push(i);
  }
  for (const idxs of clusters.values()) {
    if (idxs.length < 2) continue;
    const members = idxs.map((i) => gs[i]);
    const owners = new Set(members.map((g) => g.owner));
    if (owners.size < 2) continue;
    const totals = new Map();
    for (const g of members) totals.set(g.owner, (totals.get(g.owner) || 0) + g.amount);
    let all = 0;
    for (const v of totals.values()) all += v;
    const spot = pos[idxs[0]];
    fx(game, { type: "clash", q: spot.q, r: spot.r, life: 0.38 });
    pushEvent(game, "clash");
    for (const owner of owners) {
      const survive = totals.get(owner) * 2 - all;
      const side = members.filter((g) => g.owner === owner).sort((a, b) => b.amount - a.amount);
      if (survive <= 0) {
        for (const g of side) g.amount = 0;
      } else {
        side[0].amount = survive;
        for (let i = 1; i < side.length; i++) side[i].amount = 0;
      }
    }
  }
}

function wake(base) {
  const w = WOKE[base.kind] || WOKE.fort;
  base.growth = w.growth;
  base.cap = Math.max(w.cap, base.troops);
}

function resolveArrivals(game) {
  for (const g of game.groups) {
    if (!g.arrived || g.amount <= 0) continue;
    const hex = g.path[g.path.length - 1];
    const base = baseAt(game, hex);
    if (!base) {
      g.amount = 0;
      continue;
    }
    if (base.owner === g.owner) {
      base.troops += g.amount;
      pushEvent(game, "reinforce");
      fx(game, { type: "reinforce", q: base.q, r: base.r, owner: g.owner, life: 0.4 });
    } else {
      base.troops -= g.amount;
      fx(game, {
        type: "hit",
        q: base.q,
        r: base.r,
        life: 0.45,
        text: "-" + g.amount,
      });
      if (base.troops < 0) {
        const left = -base.troops;
        base.owner = g.owner;
        base.troops = left;
        base.frac = 0;
        if (base.growth === 0) wake(base);
        pushEvent(game, "capture");
        fx(game, { type: "capture", q: base.q, r: base.r, owner: g.owner, life: 0.85 });
      } else {
        pushEvent(game, "hit");
      }
    }
    g.amount = 0;
  }
  game.groups = game.groups.filter((g) => g.amount > 0);
}

function nearestHex(g) {
  return g.path[Math.min(g.seg, g.path.length - 1)];
}

function coveredByShroud(game, group) {
  const p = groupPos(group);
  for (const g of game.groups) {
    if (g.kind !== "shroud" || g.owner !== group.owner || g.amount <= 0) continue;
    if (cubeDist(p, groupPos(g)) <= SHROUD_COVER) return true;
  }
  return false;
}

function applyShroud(game, dt) {
  for (const b of game.bases) {
    if (b.silent > 0) b.silent = Math.max(0, b.silent - dt);
  }
  for (const g of game.groups) {
    if (g.kind !== "shroud" || g.amount <= 0) continue;
    const h = nearestHex(g);
    for (const b of game.bases) {
      if (b.kind !== "turret" || b.owner === g.owner || b.owner === "neutral") continue;
      if (dist(h, b) <= TURRET_RANGE) b.silent = Math.max(b.silent || 0, SHROUD_SILENCE);
    }
  }
}

function turrets(game, dt) {
  applyShroud(game, dt);
  for (const base of game.bases) {
    if (base.kind !== "turret" || base.owner === "neutral" || base.troops < 1) continue;
    if (base.silent > 0) continue;
    base.cool -= dt;
    if (base.cool > 0) continue;
    let best = null;
    let bestD = Infinity;
    for (const g of game.groups) {
      if (g.owner === base.owner || g.amount <= 0 || coveredByShroud(game, g)) continue;
      const h = nearestHex(g);
      const d = dist(base, h);
      if (d <= TURRET_RANGE && d < bestD) {
        best = { type: "group", group: g, q: h.q, r: h.r };
        bestD = d;
      }
    }
    if (!best) {
      for (const b of game.bases) {
        if (b.owner === base.owner || b.owner === "neutral") continue;
        const d = dist(base, b);
        if (d <= TURRET_RANGE && d < bestD) {
          best = { type: "base", base: b, q: b.q, r: b.r };
          bestD = d;
        }
      }
    }
    if (!best) continue;
    base.cool = TURRET_GAP;
    const dmg = Math.max(1, Math.round(base.troops * 0.08));
    if (best.type === "group") {
      best.group.amount -= dmg;
      if (best.group.amount < 0) best.group.amount = 0;
    } else {
      best.base.troops = Math.max(0, best.base.troops - dmg);
    }
    fx(game, {
      type: "shot",
      q: base.q,
      r: base.r,
      tq: best.q,
      tr: best.r,
      owner: base.owner,
      life: 0.22,
    });
    pushEvent(game, "shot");
  }
  game.groups = game.groups.filter((g) => g.amount > 0);
}

function grow(game, dt) {
  for (const b of game.bases) {
    if (b.owner === "neutral" || !(b.growth > 0)) continue;
    if (b.troops < b.cap) {
      b.frac += b.growth * dt;
      if (b.frac >= 1) {
        const add = Math.min(b.cap - b.troops, Math.floor(b.frac));
        b.troops += add;
        b.frac -= add;
      }
    } else if (b.troops > b.cap) {
      b.frac += DECAY * dt;
      if (b.frac >= 1) {
        const sub = Math.min(b.troops - b.cap, Math.floor(b.frac));
        b.troops -= sub;
        b.frac -= sub;
      }
    } else {
      b.frac = 0;
    }
  }
}

function pressure(game, base) {
  let p = 0;
  for (const g of game.groups) {
    if (g.owner === base.owner || g.amount <= 0) continue;
    const dest = g.path[g.path.length - 1];
    if (dest.q === base.q && dest.r === base.r) p += g.amount;
    else if (dist(g.path[g.seg], base) <= 2) p += Math.ceil(g.amount * 0.45);
  }
  return p;
}

function aiThink(game, faction) {
  const cfg = game.ai;
  if (!cfg) return;
  const mine = game.bases.filter((b) => b.owner === faction);
  const alive = mine.filter((b) => b.troops >= 1);
  if (!alive.length) return;

  const threatened = mine.find((b) => pressure(game, b) >= b.troops + 6 && b.troops < 12);
  if (threatened) {
    const helpers = alive
      .filter((b) => b !== threatened)
      .map((b) => ({ b, path: route(game, b, threatened), troops: b.troops }))
      .filter((h) => h.path && h.troops >= 8)
      .sort((a, b) => b.troops - a.troops);
    if (helpers[0]) {
      dispatch(game, helpers[0].b, helpers[0].path);
      pushEvent(game, "ai");
      return;
    }
  }

  let best = null;
  for (const target of game.bases) {
    if (target.owner === faction) continue;
    for (const src of alive) {
      if (src.troops < 6) continue;
      const path = route(game, src, target);
      if (!path) continue;
      const hops = path.length - 1;
      if (hops > cfg.reach || hops < 1) continue;
      const kind = marchKind(src.kind);
      const loss = travelLoss(game, path, kind, faction);
      if (loss === Infinity) continue;
      const power = src.troops - loss;
      if (power <= 0) continue;
      const eta = hops / (SPEED[kind] || 2);
      const growBy = target.owner === "neutral" || !(target.growth > 0) ? 0 : target.growth * eta;
      const defend = target.troops + growBy;
      if (power <= defend) continue;
      if (power < defend * cfg.advantage) continue;
      let score = power - defend - hops * 0.85;
      if (target.owner === "neutral") score += cfg.expand ?? 2;
      else if (target.owner === "player") score += (cfg.focus ?? 1) * 5;
      else score += 2.5;
      if (pressure(game, src) > src.troops * 0.55) score -= 4;
      if (!best || score > best.score) {
        best = { src, path, score, target, troops: src.troops };
      }
    }
  }
  if (!best) return;
  dispatch(game, best.src, best.path);
  pushEvent(game, "ai");
  if (cfg.pack) {
    const other = alive.find((b) => b !== best.src && b.troops >= 8);
    if (other && best.troops < best.target.troops * (cfg.advantage + 0.3)) {
      const p2 = route(game, other, best.target);
      if (p2 && p2.length - 1 <= cfg.reach) {
        const loss = travelLoss(game, p2, marchKind(other.kind), faction);
        if (loss < Infinity && other.troops - loss > 0) dispatch(game, other, p2);
      }
    }
  }
}

function evaluate(game) {
  if (game.bases.length && game.bases.every((b) => b.owner === "player")) {
    game.status = "win";
    pushEvent(game, "win");
    return;
  }
  const haveBase = game.bases.some((b) => b.owner === "player");
  const haveTroops = game.groups.some((g) => g.owner === "player" && g.amount > 0);
  if (!haveBase && !haveTroops) {
    game.status = "lose";
    pushEvent(game, "lose");
  }
}

function substep(game, dt) {
  for (const g of game.groups) advanceGroup(game, g, dt);
  game.groups = game.groups.filter((g) => g.amount > 0);
  resolveClashes(game);
  game.groups = game.groups.filter((g) => g.amount > 0);
  for (const g of game.groups) scorch(game, g, dt);
  game.groups = game.groups.filter((g) => g.amount > 0);
  resolveArrivals(game);
  turrets(game, dt);
  grow(game, dt);
  if (game.ai) {
    for (const faction of Object.keys(game.aiClock)) {
      if (!game.bases.some((b) => b.owner === faction)) continue;
      game.aiClock[faction] -= dt;
      if (game.aiClock[faction] <= 0) {
        aiThink(game, faction);
        game.aiClock[faction] = game.ai.gap * (0.86 + game.rng() * 0.28);
      }
    }
  }
  evaluate(game);
}

export function step(game, dt) {
  if (game.status !== "play") return game.status;
  const slice = Math.min(Math.max(dt, 0), 0.1);
  const n = Math.max(1, Math.ceil(slice / 0.05));
  const h = slice / n;
  for (let i = 0; i < n && game.status === "play"; i++) substep(game, h);
  game.time += slice;
  for (const f of game.fx) f.life -= slice;
  game.fx = game.fx.filter((f) => f.life > 0);
  return game.status;
}

export function applyStrike(game, q, r) {
  if (game.status !== "play") return false;
  const center = { q, r };
  if (!cellAt(game, center)) return false;
  let hits = 0;
  for (const g of game.groups) {
    if (g.owner === "player" || g.amount <= 0) continue;
    const h = nearestHex(g);
    if (dist(center, h) <= STRIKE_RADIUS) {
      g.amount = Math.max(0, g.amount - STRIKE_DMG);
      hits++;
    }
  }
  for (const b of game.bases) {
    if (b.owner === "player" || b.owner === "neutral") continue;
    if (dist(center, b) <= STRIKE_RADIUS) {
      b.troops = Math.max(0, b.troops - STRIKE_DMG);
      hits++;
    }
  }
  game.groups = game.groups.filter((g) => g.amount > 0);
  fx(game, { type: "strike", q, r, life: 0.7 });
  pushEvent(game, "strike");
  evaluate(game);
  return hits >= 0;
}

// No published per-level gold figure. A typical first clear that keeps a
// 250 strike expensive is about 50 + 2*(level-1). A typical repeat is about 20.
// Both are paid at double that. There is no second currency and no ad bonus.
export function purseFor(levelId, first) {
  const id = Math.max(1, levelId | 0);
  if (first) return 2 * (50 + 2 * (id - 1));
  return 2 * 20;
}

export function ownerTallies(game) {
  const t = {};
  for (const b of game.bases) t[b.owner] = (t[b.owner] || 0) + 1;
  return t;
}
