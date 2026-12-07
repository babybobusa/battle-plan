import { campaign, materialize } from "../js/levels.js";
import {
  createGame,
  step,
  issueMarch,
  route,
  travelLoss,
  dispatch,
  marchKind,
  ownerTallies,
  MINE_DMG,
  SPEED,
  purseFor,
  STRIKE_COST,
} from "../js/sim.js";
import { axialFromOddR, dist } from "../js/hex.js";

let fails = 0;
assertSoonEconomy();
function assertSoonEconomy() {
  if (STRIKE_COST !== 250) {
    fails++;
    console.error("FAIL strike price", STRIKE_COST);
  }
  if (purseFor(1, true) !== 100 || purseFor(30, true) !== 216 || purseFor(4, false) !== 40) {
    fails++;
    console.error("FAIL purse", purseFor(1, true), purseFor(30, true), purseFor(4, false));
  }
}
function assert(cond, msg) {
  if (!cond) {
    fails++;
    console.error("FAIL", msg);
  }
}

function tiny(rows, tune, ai = null) {
  const level = materialize({ id: 90, name: "t", blurb: "", rows, tune, ai });
  return createGame(level, 1);
}

function pathOf(game, from, to) {
  const a = axialFromOddR(from[0], from[1]);
  const b = axialFromOddR(to[0], to[1]);
  const src = game.bases.find((x) => x.q === a.q && x.r === a.r);
  const dst = game.bases.find((x) => x.q === b.q && x.r === b.r);
  return { src, dst, path: route(game, src, dst) };
}

function run(game, seconds, dt = 0.1) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n && game.status === "play"; i++) step(game, dt);
  return game.status;
}

// Capture only strictly below zero. Exact zero leaves the owner in place.
{
  const game = tiny(["1a"], { "0,0": { troops: 10, cap: 20, growth: 0 }, "1,0": { troops: 10, cap: 20, growth: 0 } }, null);
  const { path } = pathOf(game, [0, 0], [1, 0]);
  assert(issueMarch(game, path), "send exact");
  run(game, 3);
  const red = game.bases.find((b) => b.col === 1);
  assert(red.owner === "red" && red.troops === 0, `exact zero stays red with 0, got ${red.owner} ${red.troops}`);
}
{
  const game = tiny(["1a"], { "0,0": { troops: 11, cap: 20, growth: 0 }, "1,0": { troops: 10, cap: 20, growth: 0 } });
  const { path } = pathOf(game, [0, 0], [1, 0]);
  issueMarch(game, path);
  run(game, 3);
  const red = game.bases.find((b) => b.col === 1);
  assert(red.owner === "player" && red.troops === 1, `overflow captures with 1, got ${red.owner} ${red.troops}`);
  assert(game.status === "win", "capture of the only foe wins");
}

// Reinforce. A gray base keeps the map from already being won.
{
  const game = tiny(["11n"], {
    "0,0": { troops: 8, cap: 30, growth: 0 },
    "1,0": { troops: 4, cap: 30, growth: 0 },
    "2,0": { troops: 40 },
  });
  const { path } = pathOf(game, [0, 0], [1, 0]);
  assert(issueMarch(game, path), "reinforce order");
  run(game, 3);
  const dest = game.bases.find((b) => b.col === 1);
  const src = game.bases.find((b) => b.col === 0);
  assert(src.troops === 0 && dest.troops === 12, `reinforce 8+4, got src ${src.troops} dest ${dest.troops}`);
}

// Neutral does not grow. Over cap decays.
{
  const game = tiny(["1n"], { "0,0": { troops: 20, cap: 8, growth: 2 }, "1,0": { troops: 7 } });
  run(game, 8);
  const me = game.bases.find((b) => b.owner === "player");
  const n = game.bases.find((b) => b.owner === "neutral");
  assert(n.troops === 7, `neutral fixed, got ${n.troops}`);
  assert(me.troops < 20 && me.troops >= 8, `overcap decays toward 8, got ${me.troops}`);
}

// Water blocks armor, rotors cross, pad converts armor.
{
  const blocked = tiny(["1~a"]);
  const p1 = pathOf(blocked, [0, 0], [2, 0]).path;
  assert(p1 == null, "armor cannot path across water");
}
{
  const fly = tiny(["2~a"]);
  const p2 = pathOf(fly, [0, 0], [2, 0]).path;
  assert(p2 && p2.length >= 2, "rotor paths across water");
}
{
  const conv = tiny(["1.2", "~~~", "..a"]);
  const src = conv.bases.find((b) => b.kind === "fort" && b.owner === "player");
  const pad = conv.bases.find((b) => b.kind === "pad");
  const foe = conv.bases.find((b) => b.owner === "red");
  const via = route(conv, src, foe);
  assert(via && via.some((h) => h.q === pad.q && h.r === pad.r), "armor routes through the pad");
  const loss = travelLoss(conv, via, marchKind("fort"), "player");
  assert(loss < Infinity, `converted route is legal, loss ${loss}`);
}

// Hovercraft cross water. A friendly dock converts tanks so they can too.
{
  const fly = tiny(["3~n"]);
  assert(pathOf(fly, [0, 0], [2, 0]).path, "hovercraft crosses water");
}
{
  const conv = tiny(["1.3", "~~~", "..n"]);
  const src = conv.bases.find((b) => b.kind === "fort");
  const dock = conv.bases.find((b) => b.kind === "skiff");
  const via = route(conv, src, conv.bases.find((b) => b.owner === "neutral"));
  assert(via && via.some((h) => h.q === dock.q && h.r === dock.r), "tanks route through a hover dock");
  assert(travelLoss(conv, via, marchKind("fort"), "player") < Infinity, "dock conversion makes the water legal");
}

// Capturing a helipad, then marching, sends helicopters.
{
  const game = tiny(["1b"], { "0,0": { troops: 20, cap: 30, growth: 0 }, "1,0": { troops: 6, cap: 20, growth: 0 } });
  const { path } = pathOf(game, [0, 0], [1, 0]);
  issueMarch(game, path);
  run(game, 3);
  const pad = game.bases.find((b) => b.kind === "pad");
  assert(pad.owner === "player" && pad.troops === 14, `fight then hold the pad, got ${pad.owner} ${pad.troops}`);
  const foe = { q: pad.q + 1, r: pad.r };
  game.hexes.set(`${foe.q},${foe.r}`, { ...foe, terrain: "land" });
  game.bases.push({
    id: 9,
    q: foe.q,
    r: foe.r,
    owner: "red",
    kind: "fort",
    troops: 3,
    cap: 20,
    growth: 0,
    frac: 0,
    cool: 0,
  });
  const hopped = route(game, pad, game.bases[game.bases.length - 1]);
  dispatch(game, pad, hopped);
  assert(game.groups[0].kind === "heli", `pad sends helicopters, got ${game.groups[0] && game.groups[0].kind}`);
}

// A shroud truck silences a nearby enemy tower and shields friends from its fire.
{
  const game = tiny(["d1n", "5.."], {
    "0,0": { troops: 40, cap: 40, growth: 0 },
    "1,0": { troops: 18, cap: 30, growth: 0 },
    "2,0": { troops: 12 },
    "0,1": { troops: 10, cap: 20, growth: 0 },
  });
  const shroud = game.bases.find((b) => b.kind === "shroud");
  const neutral = game.bases.find((b) => b.owner === "neutral");
  const home = game.bases.find((b) => b.kind === "fort" && b.owner === "player");
  dispatch(game, shroud, route(game, shroud, neutral));
  run(game, 0.3);
  const tower = game.bases.find((b) => b.kind === "turret");
  assert(tower.silent > 1, `tower silenced, got ${tower.silent}`);
  const before = home.troops;
  run(game, 2);
  assert(home.troops === before, `silenced tower does not fire, ${before} -> ${home.troops}`);
}

// Mines delete a thin stack and leave a thick one.
{
  const game = tiny(["1mn"], { "0,0": { troops: 20, cap: 40, growth: 0 }, "2,0": { troops: 30, cap: 40, growth: 0 } });
  const { path } = pathOf(game, [0, 0], [2, 0]);
  // Force the mined path even if Dijkstra would rather not — this map's only path is mined.
  issueMarch(game, path);
  run(game, 4);
  const groups = game.groups;
  const neutral = game.bases.find((b) => b.col === 2);
  assert(groups.length === 0 && neutral.owner === "neutral", "20 through a mine dies before contact");
}
{
  const game = tiny(["1mn"], { "0,0": { troops: 40, cap: 50, growth: 0 }, "2,0": { troops: 10, cap: 10, growth: 0 } });
  const { path } = pathOf(game, [0, 0], [2, 0]);
  issueMarch(game, path);
  run(game, 4);
  const neutral = game.bases.find((b) => b.col === 2);
  assert(
    neutral.owner === "player" && neutral.troops === 40 - MINE_DMG - 10,
    `40-25-10 captures, got ${neutral.owner} ${neutral.troops}`
  );
}

// Meeting stacks subtract, and the survivor keeps marching.
{
  const game = tiny(["1..a"], {
    "0,0": { troops: 10, cap: 30, growth: 0 },
    "3,0": { troops: 6, cap: 30, growth: 0 },
  });
  const left = game.bases.find((b) => b.col === 0);
  const right = game.bases.find((b) => b.col === 3);
  const pathL = route(game, left, right);
  const pathR = route(game, right, left);
  dispatch(game, left, pathL);
  dispatch(game, right, pathR);
  run(game, 4);
  assert(game.events.includes("clash"), "opposing stacks clash");
  const taken = game.bases.find((b) => b.col === 3);
  assert(taken.owner === "player" && taken.troops === 4, `10-6 survivor takes the base with 4, got ${taken.owner} ${taken.troops}`);
}

// Multi-base swipe sends every yard on the stroke.
{
  const game = tiny(["1.1", "n.n"], {
    "0,0": { troops: 8, cap: 20, growth: 0 },
    "2,0": { troops: 9, cap: 20, growth: 0 },
    "0,1": { troops: 30 },
    "2,1": { troops: 5 },
  });
  const a = axialFromOddR(0, 0);
  const b = axialFromOddR(1, 0);
  const c = axialFromOddR(2, 0);
  const d = axialFromOddR(2, 1);
  assert(dist(a, b) === 1 && dist(b, c) === 1 && dist(c, d) === 1, "swipe hexes are contiguous");
  assert(issueMarch(game, [a, b, c, d]), "combined swipe issues");
  const yards = game.bases.filter((x) => x.row === 0);
  assert(yards.every((x) => x.troops === 0), "both yards emptied");
  assert(game.groups.length === 2, `two groups marched, got ${game.groups.length}`);
}

// An empty yard is still yours. You lose only when it is taken and nothing of yours is marching.
{
  const game = tiny(["a1"], { "0,0": { troops: 9, cap: 20, growth: 0 }, "1,0": { troops: 4, cap: 20, growth: 0 } });
  const player = game.bases.find((b) => b.owner === "player");
  const red = game.bases.find((b) => b.owner === "red");
  const marching = route(game, player, red);
  issueMarch(game, marching);
  assert(player.troops === 0, "yard left empty");
  assert(game.status === "play", "troops in flight are not a loss");
  run(game, 2);
  assert(game.status === "play", "empty yard still counts as held");
  const counter = route(game, red, player);
  dispatch(game, red, counter);
  run(game, 3);
  assert(game.status === "lose", `no yards and no troops is a loss, got ${game.status}`);
}

// Captured gray yard starts training. A remaining foe keeps the map in play.
{
  const game = tiny(["1na"], {
    "0,0": { troops: 20, cap: 30, growth: 0 },
    "1,0": { troops: 5 },
    "2,0": { troops: 40, cap: 40, growth: 0 },
  });
  const { path } = pathOf(game, [0, 0], [1, 0]);
  issueMarch(game, path);
  run(game, 2);
  const taken = game.bases.find((b) => b.col === 1);
  assert(taken.owner === "player" && taken.growth > 0, "captured gray yard wakes");
  const before = taken.troops;
  run(game, 3);
  assert(game.status === "play", "map still contested");
  assert(taken.troops > before, `woken yard grows ${before} -> ${taken.troops}`);
}

// Tower chips a stack in range and does not capture by shooting.
{
  const game = tiny(["4.a"], {
    "0,0": { troops: 40, cap: 40, growth: 0 },
    "2,0": { troops: 30, cap: 40, growth: 0 },
  });
  const foe = game.bases.find((b) => b.owner === "red");
  run(game, 3);
  assert(foe.owner === "red" && foe.troops < 30, `tower damaged red to ${foe.troops}`);
}

// Campaign shape.
const levels = campaign();
assert(levels.length === 30, `expected 30 levels, got ${levels.length}`);
assert(levels.every((l, i) => l.id === i + 1), "ids are 1..30");
assert(levels[0].guide === true, "level 1 carries the guide");
for (const level of levels) {
  assert(level.bases.some((b) => b.owner === "neutral"), `${level.id} has a gray base`);
  assert(level.bases.filter((b) => b.owner === "player").length >= 1, `${level.id} playable`);
}

function inbound(game, base) {
  let n = 0;
  for (const g of game.groups) {
    if (g.owner === base.owner || g.amount <= 0) continue;
    const dest = g.path[g.path.length - 1];
    if (dest.q === base.q && dest.r === base.r) n += g.amount;
  }
  return n;
}

function defendAt(target, eta) {
  const grow = target.owner !== "neutral" && target.growth > 0 ? target.growth * eta : 0;
  return target.troops + grow;
}

function botAct(game) {
  const mine = game.bases.filter((b) => b.owner === "player" && b.troops >= 1);
  if (!mine.length) return false;
  const foes = game.bases.filter((b) => b.owner !== "player");
  let best = null;

  for (const target of foes) {
    const options = [];
    for (const src of mine) {
      const path = route(game, src, target);
      if (!path) continue;
      const hops = path.length - 1;
      const kind = marchKind(src.kind);
      const loss = travelLoss(game, path, kind, "player");
      if (!(loss < Infinity)) continue;
      const power = src.troops - loss;
      if (power <= 0) continue;
      const eta = hops / (SPEED[kind] || 2);
      options.push({ src, path, power, eta, troops: src.troops });
    }
    if (!options.length) continue;
    options.sort((a, b) => a.eta - b.eta || b.power - a.power);
    const candidates = [];
    {
      const pack = [];
      let power = 0;
      let eta = 0;
      for (const o of options) {
        pack.push(o);
        power += o.power;
        eta = Math.max(eta, o.eta);
        if (power > defendAt(target, eta)) {
          candidates.push({ pack: pack.slice(), power, defend: defendAt(target, eta), eta, target });
          break;
        }
      }
    }
    for (const o of options) {
      const defend = defendAt(target, o.eta);
      if (o.power > defend) {
        candidates.push({ pack: [o], power: o.power, defend, eta: o.eta, target });
      }
    }
    for (const c of candidates) {
      const kept = mine.filter((b) => !c.pack.some((p) => p.src.id === b.id));
      const hostileLeft = foes.filter((b) => b !== target && b.owner !== "neutral").length;
      let score = 14 + (c.power - c.defend) * 0.4 - c.eta * 0.75 - (c.pack.length - 1) * 0.25;
      score += target.owner === "neutral" ? 4 : 5.5;
      score += Math.max(0, 16 - target.troops) * 0.12;
      if (kept.length === 0 && hostileLeft > 0) score -= 9;
      if (!best || score > best.score) best = { ...c, score };
    }
  }

  const hot = game.bases.find(
    (b) => b.owner === "player" && inbound(game, b) > b.troops + 2
  );
  if (hot) {
    const helper = mine
      .filter((b) => b.id !== hot.id)
      .map((b) => ({ b, path: route(game, b, hot), troops: b.troops }))
      .filter((h) => h.path && h.troops >= 12)
      .sort((a, b) => b.troops - a.troops)[0];
    if (helper && (!best || best.score < 9)) {
      dispatch(game, helper.b, helper.path);
      return true;
    }
  }

  if (!best || best.score < 5) return false;
  for (const p of best.pack) dispatch(game, p.src, p.path);
  return true;
}

function playLevel(level, limit = 170) {
  const game = createGame(level, 1);
  let next = 0.4;
  while (game.time < limit && game.status === "play") {
    if (game.time >= next) {
      botAct(game);
      next = game.time + 0.9;
    }
    step(game, 0.1);
  }
  return game;
}

console.log("\nCampaign:");
const lost = [];
for (const level of levels) {
  const game = playLevel(level, level.id >= 27 ? 210 : 170);
  const tally = ownerTallies(game);
  const line = `L${String(level.id).padStart(2, " ")} ${level.name.padEnd(16, " ")} ${game.status.padEnd(4, " ")} ${game.time.toFixed(0)}s ${JSON.stringify(tally)}`;
  console.log(line);
  if (game.status !== "win") {
    lost.push(level.id + " " + level.name);
    assert(false, `level ${level.id} ${level.name} not won (${game.status}) ${JSON.stringify(tally)}`);
  }
}

if (fails) {
  console.error(`\n${fails} failed`);
  process.exit(1);
}
console.log("\nAll rules and all 30 levels passed.");
