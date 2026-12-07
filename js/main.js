import { campaign } from "./levels.js";
import { key, hexToPoint, pointToHex, hexLine } from "./hex.js";
import {
  createGame,
  step,
  planMarch,
  issueMarch,
  applyStrike,
  purseFor,
  STRIKE_COST,
  baseAt,
} from "./sim.js";
import { drawBoard } from "./draw.js";
import { createAudio } from "./audio.js";

const SAVE_KEY = "hexfronts.save.v1";
const audio = createAudio();

const GUIDE = [
  {
    title: "Your yards",
    body: "Blue numbers are your troops. Yards train up to a limit. Gray yards never train.",
  },
  {
    title: "Drag to march",
    body: "Press a blue yard and drag onto another yard. Release to send everyone. The yard you leave is empty.",
  },
  {
    title: "One stroke, many yards",
    body: "Drag through several of your yards, then onto the target. Every yard on that stroke sends its troops.",
  },
  {
    title: "Take the whole map",
    body: "Capture every yard, including gray ones. If you have no yards and no troops still marching, the front is lost. Gold stays either way.",
  },
];

const TIPS = {
  heli: "Helicopters cross water and ignore mines, fire, and frost. A friendly pad converts a march for free.",
  hover: "Hovercraft cross water, but traps still hit them. A friendly dock converts a march.",
  shroud: "Shroud trucks blank enemy towers for a few seconds and cover nearby friends.",
};

function freshSave() {
  return { gold: 0, unlocked: 1, cleared: {}, mute: false, guideSeen: false, tips: {} };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const s = JSON.parse(raw);
    return {
      gold: Math.max(0, Math.floor(Number(s.gold) || 0)),
      unlocked: Math.min(30, Math.max(1, Math.floor(Number(s.unlocked) || 1))),
      cleared: s.cleared && typeof s.cleared === "object" ? s.cleared : {},
      mute: !!s.mute,
      guideSeen: !!s.guideSeen,
      tips: s.tips && typeof s.tips === "object" ? s.tips : {},
    };
  } catch {
    return freshSave();
  }
}

let save = loadSave();
audio.setMuted(save.mute);

const $ = (id) => document.getElementById(id);
const canvas = $("board");
const ctx = canvas.getContext("2d");

let screen = "title";
let level = null;
let game = null;
let running = false;
let outcomeShown = false;
let cam = null;
let pointer = null;
let path = null;
let strikeMode = false;
let aimHex = null;
let guideOpen = false;
let guideStep = 0;
let blurbOn = true;
let last = 0;
let fittedFor = -1;
let toastTimer = 0;

function writeSave() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.hidden = true;
  }, 1700);
}

function syncMute() {
  document.querySelectorAll("[data-mute]").forEach((el) => {
    el.textContent = save.mute ? "Sound off" : "Sound on";
    el.setAttribute("aria-pressed", String(save.mute));
  });
}

function toggleMute() {
  save.mute = !save.mute;
  audio.setMuted(save.mute);
  writeSave();
  syncMute();
}

function syncGold() {
  const n = String(save.gold);
  $("gold-title").textContent = n;
  $("gold-levels").textContent = n;
  $("gold-play").textContent = n;
  $("strike-cost").textContent = String(STRIKE_COST);
  $("strike").classList.toggle("poor", save.gold < STRIKE_COST);
  $("strike").classList.toggle("armed", strikeMode);
  $("strike").setAttribute("aria-pressed", String(strikeMode));
}

function showScreen(name) {
  screen = name;
  for (const id of ["title", "help", "levels", "play"]) {
    $("screen-" + id).hidden = id !== name;
  }
  if (name !== "play") running = false;
}

function renderLevels() {
  const grid = $("level-grid");
  grid.replaceChildren();
  for (const entry of campaign()) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-btn";
    const locked = entry.id > save.unlocked;
    btn.disabled = locked;
    if (save.cleared[entry.id]) btn.classList.add("cleared");
    btn.innerHTML = `<span class="ln">${entry.id}</span>${save.cleared[entry.id] ? '<span class="tick">✓</span>' : ""}`;
    btn.setAttribute("aria-label", `${entry.name}${locked ? ", locked" : ""}`);
    if (!locked) btn.addEventListener("click", () => startLevel(entry.id));
    grid.appendChild(btn);
  }
  syncGold();
}

function bounds(size) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of game.hexes.values()) {
    const p = hexToPoint(cell.q, cell.r, size);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY };
}

function fit() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!game || w < 2 || h < 2) return;
  const b1 = bounds(1);
  const worldW = b1.maxX - b1.minX + 2.5;
  const size = Math.max(18, Math.min(56, (w - 8) / worldW));
  const b = bounds(size);
  const pad = size * 1.2;
  const contentW = b.maxX - b.minX + pad * 2;
  const contentH = b.maxY - b.minY + pad * 2;
  cam = {
    size,
    w,
    h,
    ox: (w - contentW) / 2 - (b.minX - pad),
    oy: contentH < h - 4 ? (h - contentH) / 2 - (b.minY - pad) : 8 - (b.minY - pad),
  };
  fittedFor = w;
}

function clampCam() {
  if (!cam) return;
  const b = bounds(cam.size);
  const pad = 36;
  const right = cam.ox + b.maxX;
  const left = cam.ox + b.minX;
  const bottom = cam.oy + b.maxY;
  const top = cam.oy + b.minY;
  if (right < pad) cam.ox += pad - right;
  if (left > cam.w - pad) cam.ox -= left - (cam.w - pad);
  if (bottom < pad) cam.oy += pad - bottom;
  if (top > cam.h - pad) cam.oy -= top - (cam.h - pad);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (cam) {
    cam.w = w;
    cam.h = h;
  }
}

function renderGuide() {
  $("guide-kicker").textContent = `Step ${guideStep + 1} of ${GUIDE.length}`;
  $("guide-title").textContent = GUIDE[guideStep].title;
  $("guide-body").textContent = GUIDE[guideStep].body;
  $("guide-next").textContent = guideStep === GUIDE.length - 1 ? "March" : "Next";
}

function startLevel(id) {
  level = campaign().find((entry) => entry.id === id);
  if (!level) return;
  game = createGame(level, ((Date.now() / 1000) | 0) + id * 17);
  outcomeShown = false;
  strikeMode = false;
  aimHex = null;
  path = null;
  pointer = null;
  blurbOn = true;
  guideStep = 0;
  guideOpen = id === 1 && !save.guideSeen;
  $("guide").hidden = !guideOpen;
  $("pause").hidden = true;
  $("result").hidden = true;
  if (guideOpen) renderGuide();
  running = !guideOpen;
  $("level-name").textContent = `${level.id}. ${level.name}`;
  const firstTip = level.tip && TIPS[level.tip] && !save.tips[level.tip];
  $("blurb").textContent = firstTip ? TIPS[level.tip] : level.blurb || "Drag from a blue yard.";
  if (firstTip) {
    save.tips[level.tip] = true;
    writeSave();
  }
  showScreen("play");
  syncGold();
  requestAnimationFrame(() => {
    resize();
    fit();
  });
}

function eventPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left - cam.ox,
    y: e.clientY - rect.top - cam.oy,
    px: e.clientX - rect.left,
    py: e.clientY - rect.top,
  };
}

function eventHex(e) {
  if (!cam) return null;
  const p = eventPoint(e);
  return pointToHex(p.x, p.y, cam.size);
}

function onMap(hex) {
  return !!(hex && game && game.hexes.has(key(hex.q, hex.r)));
}

function extendPath(hex) {
  const idx = path.findIndex((p) => p.q === hex.q && p.r === hex.r);
  if (idx >= 0) {
    path.length = idx + 1;
    return;
  }
  const last = path[path.length - 1];
  const line = hexLine(last, hex);
  for (const step of line.slice(1)) {
    if (!game.hexes.has(key(step.q, step.r))) return;
    const prev = path[path.length - 1];
    if (prev.q === step.q && prev.r === step.r) continue;
    path.push({ q: step.q, r: step.r });
  }
}

function autoPan() {
  if (!pointer || !cam) return;
  const rect = canvas.getBoundingClientRect();
  const x = pointer.x - rect.left;
  const y = pointer.y - rect.top;
  const edge = 36;
  if (y < edge) cam.oy += 7;
  else if (y > rect.height - edge) cam.oy -= 7;
  if (x < edge) cam.ox += 6;
  else if (x > rect.width - edge) cam.ox -= 6;
  clampCam();
}

function onDown(e) {
  if (!game || !cam || !running) return;
  audio.unlock();
  canvas.setPointerCapture(e.pointerId);
  const hex = eventHex(e);
  const base = onMap(hex) ? baseAt(game, hex) : null;
  pointer = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    mode: "pan",
    hex,
  };
  if (strikeMode && onMap(hex)) {
    pointer.mode = "aim";
    aimHex = hex;
    return;
  }
  if (base && base.owner === "player" && base.troops >= 1) {
    pointer.mode = "draw";
    path = [{ q: base.q, r: base.r }];
  } else {
    path = null;
  }
}

function onMove(e) {
  if (!pointer || pointer.id !== e.pointerId || !cam) return;
  if (pointer.mode === "pan") {
    cam.ox += e.clientX - pointer.x;
    cam.oy += e.clientY - pointer.y;
    clampCam();
  }
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  const hex = eventHex(e);
  if (pointer.mode === "draw" && onMap(hex)) extendPath(hex);
  if (pointer.mode === "aim" && onMap(hex)) {
    pointer.hex = hex;
    aimHex = hex;
  }
}

function onUp(e) {
  if (!pointer || pointer.id !== e.pointerId) return;
  if (pointer.mode === "draw" && path && path.length > 1) {
    const plan = planMarch(game, path);
    if (plan.ok) {
      issueMarch(game, path);
      blurbOn = false;
    } else if (plan.sends?.some((s) => !s.legal)) {
      toast("Tanks can't cross water. Use a helipad or hover dock, or walk around.");
    }
  } else if (pointer.mode === "aim" && pointer.hex) {
    confirmStrike(pointer.hex);
  }
  path = null;
  pointer = null;
}

function confirmStrike(hex) {
  if (save.gold < STRIKE_COST) {
    toast("Win maps to earn gold.");
    strikeMode = false;
    syncGold();
    return;
  }
  save.gold -= STRIKE_COST;
  writeSave();
  applyStrike(game, hex.q, hex.r);
  strikeMode = false;
  aimHex = null;
  syncGold();
  if (navigator.vibrate) navigator.vibrate(16);
}

function drainEvents() {
  const ev = game.events.splice(0, game.events.length);
  for (const name of ev) {
    if (name === "send" || name === "capture" || name === "clash" || name === "mine" || name === "shot" || name === "strike") {
      audio.play(name === "send" ? "send" : name);
    }
    if (name === "capture" && navigator.vibrate) navigator.vibrate(14);
  }
}

function finish(status) {
  if (outcomeShown) return;
  outcomeShown = true;
  running = false;
  strikeMode = false;
  if (status === "win") {
    const first = !save.cleared[level.id];
    const gain = purseFor(level.id, first);
    save.gold += gain;
    save.cleared[level.id] = true;
    if (save.unlocked < 30 && level.id >= save.unlocked) save.unlocked = Math.min(30, level.id + 1);
    writeSave();
    audio.play("win");
    $("result-title").textContent = "Front secured";
    $("result-copy").textContent = level.id === 30 ? "Every map in the campaign is yours." : "Every yard on this map is yours.";
    $("result-gold").hidden = false;
    $("result-gold").innerHTML = `<span class="coin" aria-hidden="true"></span> +${gain} gold`;
    $("result-next").hidden = level.id >= 30;
  } else {
    audio.play("lose");
    $("result-title").textContent = "Front collapsed";
    $("result-copy").textContent = "No yards left, and no troops still marching. Your gold is untouched.";
    $("result-gold").hidden = true;
    $("result-next").hidden = true;
  }
  $("result").hidden = false;
  syncGold();
}

function openPause() {
  if (screen !== "play" || guideOpen || outcomeShown) return;
  running = false;
  $("pause").hidden = false;
}

function closePause() {
  $("pause").hidden = true;
  if (!guideOpen && !outcomeShown && game && game.status === "play") running = true;
}

canvas.addEventListener("pointerdown", onDown);
canvas.addEventListener("pointermove", onMove);
canvas.addEventListener("pointerup", onUp);
canvas.addEventListener("pointercancel", onUp);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener(
  "wheel",
  (e) => {
    if (!cam || screen !== "play") return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const wx = (px - cam.ox) / cam.size;
    const wy = (py - cam.oy) / cam.size;
    cam.size = Math.max(16, Math.min(70, cam.size * (e.deltaY < 0 ? 1.07 : 0.93)));
    cam.ox = px - wx * cam.size;
    cam.oy = py - wy * cam.size;
    clampCam();
  },
  { passive: false }
);

$("go-campaign").addEventListener("click", () => {
  audio.unlock();
  audio.play("ui");
  renderLevels();
  showScreen("levels");
});
$("go-help").addEventListener("click", () => {
  audio.play("ui");
  showScreen("help");
});
$("help-back").addEventListener("click", () => showScreen("title"));
$("levels-back").addEventListener("click", () => showScreen("title"));
$("help-play").addEventListener("click", () => {
  if (guideOpen) return;
  running = false;
  guideStep = 0;
  guideOpen = true;
  renderGuide();
  $("guide").hidden = false;
});
$("guide-next").addEventListener("click", () => {
  audio.play("ui");
  if (guideStep < GUIDE.length - 1) {
    guideStep += 1;
    renderGuide();
    return;
  }
  guideOpen = false;
  $("guide").hidden = true;
  save.guideSeen = true;
  writeSave();
  if (!outcomeShown && game && game.status === "play") running = true;
});
$("pause-btn").addEventListener("click", openPause);
$("resume").addEventListener("click", closePause);
$("retry").addEventListener("click", () => startLevel(level.id));
$("to-levels").addEventListener("click", () => {
  $("pause").hidden = true;
  renderLevels();
  showScreen("levels");
});
$("result-next").addEventListener("click", () => startLevel(level.id + 1));
$("result-retry").addEventListener("click", () => startLevel(level.id));
$("result-levels").addEventListener("click", () => {
  $("result").hidden = true;
  renderLevels();
  showScreen("levels");
});
$("strike").addEventListener("click", () => {
  audio.unlock();
  if (!running || !game || game.status !== "play") return;
  if (save.gold < STRIKE_COST) {
    toast("Win maps to earn gold.");
    return;
  }
  strikeMode = !strikeMode;
  aimHex = null;
  path = null;
  if (strikeMode) toast("Tap the map. The strike hits rivals there.");
  syncGold();
});
document.querySelectorAll("[data-mute]").forEach((el) => el.addEventListener("click", toggleMute));

addEventListener("keydown", (e) => {
  if (e.key === "Escape" && screen === "play") {
    if (!$("pause").hidden) closePause();
    else openPause();
  }
  if (e.key === "m" || e.key === "M") toggleMute();
});

new ResizeObserver(() => {
  resize();
  if (!game || screen !== "play") return;
  if (!cam || Math.abs(canvas.clientWidth - fittedFor) > 48) fit();
  else {
    cam.w = canvas.clientWidth;
    cam.h = canvas.clientHeight;
  }
}).observe(canvas);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  if (pointer?.mode === "draw") autoPan();
  if (game && running) {
    const status = step(game, dt);
    drainEvents();
    if (status === "win" || status === "lose") finish(status);
  }
  if (game && screen === "play" && cam) {
    const preview = path ? planMarch(game, path) : null;
    $("blurb").hidden = !blurbOn;
    drawBoard(ctx, game, {
      ...cam,
      time: now / 1000,
      preview,
      rawPath: path,
      aim: strikeMode ? aimHex : null,
    });
  }
}

syncMute();
syncGold();
requestAnimationFrame(frame);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch(() => {});
}

window.__HEX__ = {
  get save() {
    return save;
  },
  get game() {
    return game;
  },
  get cam() {
    return cam;
  },
  start: startLevel,
  center(q, r) {
    const p = hexToPoint(q, r, cam.size);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + cam.ox + p.x, y: rect.top + cam.oy + p.y };
  },
};
