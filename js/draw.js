/** Original canvas art for Hex Fronts. Pointy-top hexes, flat shapes. */

import { hexToPoint, hexCorners, dist } from "./hex.js";
import { STRIKE_RADIUS } from "./sim.js";

const FACTION = {
  player: ["#2f8cff", "#0d5ec4", "#08356e"],
  red: ["#ef4b55", "#c42734", "#6e121c"],
  amber: ["#f0a202", "#c47e00", "#6c4600"],
  verdant: ["#1eae74", "#0d7d50", "#064833"],
  neutral: ["#8e98ab", "#5e687a", "#2c3442"],
};

function faction(owner) {
  return FACTION[owner] || FACTION.neutral;
}

function trace(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function center(q, r, view) {
  const p = hexToPoint(q, r, view.size);
  return { x: view.ox + p.x, y: view.oy + p.y };
}

function drawHex(ctx, x, y, size, fill, stroke) {
  const pts = hexCorners(x, y, size);
  ctx.save();
  ctx.translate(1.5, 3);
  trace(ctx, pts);
  ctx.fillStyle = "rgba(28, 60, 90, 0.08)";
  ctx.fill();
  ctx.restore();
  trace(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(pts[5][0], pts[5][1]);
  ctx.lineTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.25;
  ctx.stroke();
}

function landColor(q, r) {
  const n = Math.abs((q * 13 + r * 7) % 5);
  const mixes = ["#f7efd8", "#f3e7c8", "#f8f1de", "#efe2c2", "#f6ecd4"];
  return mixes[n];
}

function drawTerrainMarks(ctx, cell, x, y, size, time) {
  if (cell.terrain === "water") {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const shift = Math.sin(time * 1.6 + i + cell.q) * 2;
      ctx.beginPath();
      ctx.arc(-size * 0.15, -size * 0.18 + i * size * 0.22 + shift, size * 0.22, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (cell.terrain === "mine") {
    ctx.fillStyle = "#5c4636";
    for (const [dx, dy] of [
      [0, -0.08],
      [-0.16, 0.12],
      [0.16, 0.1],
    ]) {
      diamond(ctx, x + dx * size, y + dy * size, size * 0.09);
    }
  } else if (cell.terrain === "fire") {
    const flick = 0.75 + Math.sin(time * 9 + cell.q * 2) * 0.25;
    ctx.fillStyle = `rgba(255, 122, 40, ${0.35 + flick * 0.4})`;
    ctx.beginPath();
    ctx.arc(x, y + 2, size * 0.22 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd27a";
    ctx.beginPath();
    ctx.arc(x, y + 4, size * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (cell.terrain === "frost") {
    ctx.strokeStyle = "#7ec8ee";
    ctx.lineWidth = 1.4;
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.22);
      ctx.lineTo(0, size * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function diamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fill();
}

function drawIcon(ctx, kind, x, y, r, time) {
  ctx.save();
  ctx.translate(x, y - r * 0.55);
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = Math.max(1.4, r * 0.12);
  ctx.lineCap = "round";
  if (kind === "pad") {
    ctx.beginPath();
    ctx.arc(0, r * 0.42, r * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, r * 0.42);
    ctx.rotate(time * 8);
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, 0);
    ctx.lineTo(r * 0.28, 0);
    ctx.moveTo(0, -r * 0.28);
    ctx.lineTo(0, r * 0.28);
    ctx.stroke();
    ctx.restore();
  } else if (kind === "skiff") {
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === "turret") {
    ctx.strokeRect(-r * 0.16, -r * 0.05, r * 0.32, r * 0.38);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.05);
    ctx.lineTo(r * 0.34, -r * 0.28);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, r * 0.12);
    ctx.lineTo(0, -r * 0.22);
    ctx.lineTo(r * 0.28, r * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function label(ctx, text, x, y, size, fill) {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size * 0.18);
  ctx.strokeStyle = "rgba(8, 20, 40, 0.55)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

export function drawBoard(ctx, game, view) {
  const { w, h } = view;
  ctx.clearRect(0, 0, w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#d7ecff");
  sky.addColorStop(1, "#f6fbff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const inset = view.size * 0.93;
  for (const cell of game.hexes.values()) {
    const c = center(cell.q, cell.r, view);
    const base = game.bases.find((b) => b.q === cell.q && b.r === cell.r);
    let fill = landColor(cell.q, cell.r);
    let stroke = "#e3d3aa";
    if (cell.terrain === "water") {
      fill = "#4eb6d6";
      stroke = "#2f93b4";
    } else if (cell.terrain === "fire") {
      fill = "#f6d7b0";
      stroke = "#e7b48a";
    } else if (cell.terrain === "frost") {
      fill = "#e7f4fb";
      stroke = "#c5e2f2";
    } else if (cell.terrain === "mine") {
      fill = "#efe0c4";
      stroke = "#d7c39a";
    }
    drawHex(ctx, c.x, c.y, inset, fill, stroke);
    if (!base) drawTerrainMarks(ctx, cell, c.x, c.y, view.size, view.time || 0);
    if (base) {
      ctx.save();
      trace(ctx, hexCorners(c.x, c.y, inset));
      ctx.clip();
      ctx.fillStyle = faction(base.owner)[0] + "22";
      ctx.fillRect(c.x - view.size, c.y - view.size, view.size * 2, view.size * 2);
      ctx.restore();
    }
  }

  if (view.aim) {
    for (const cell of game.hexes.values()) {
      if (dist(cell, view.aim) <= STRIKE_RADIUS) {
        const c = center(cell.q, cell.r, view);
        trace(ctx, hexCorners(c.x, c.y, inset));
        ctx.fillStyle = "rgba(240, 162, 2, 0.28)";
        ctx.fill();
      }
    }
  }

  const plan = view.preview;
  const route = plan?.path || view.rawPath;
  if (route && route.length > 1) {
    ctx.beginPath();
    route.forEach((h, i) => {
      const c = center(h.q, h.r, view);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    ctx.lineWidth = Math.max(4, view.size * 0.16);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const blocked = plan && plan.ok === false && plan.sends?.some((s) => !s.legal);
    ctx.strokeStyle = blocked ? "rgba(225, 80, 70, 0.85)" : "rgba(28, 126, 240, 0.8)";
    ctx.stroke();
    if (plan?.target) {
      const c = center(plan.target.q, plan.target.r, view);
      trace(ctx, hexCorners(c.x, c.y, inset + 2));
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1c7ef0";
      ctx.stroke();
    }
  }

  for (const base of game.bases) {
    const c = center(base.q, base.r, view);
    const [fill, deep] = faction(base.owner);
    const r = view.size * 0.46;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + r * 0.85, r * 0.7, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(20, 40, 70, 0.15)";
    ctx.fill();
    ctx.beginPath();
    if (base.kind === "skiff") ctx.ellipse(c.x, c.y, r * 1.12, r * 0.78, 0, 0, Math.PI * 2);
    else if (base.kind === "turret") ctx.rect(c.x - r * 0.78, c.y - r * 0.78, r * 1.56, r * 1.56);
    else ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.strokeStyle = "white";
    ctx.stroke();
    if (base.kind === "pad") {
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    const cap = Math.max(1, base.cap);
    const ratio = Math.min(1, base.troops / cap);
    ctx.beginPath();
    ctx.arc(c.x, c.y, r + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.strokeStyle = base.troops > base.cap ? "#ffb020" : deep;
    ctx.lineWidth = 3;
    ctx.stroke();
    drawIcon(ctx, base.kind, c.x, c.y, r, view.time || 0);
    const font = Math.max(12, r * (base.troops >= 100 ? 0.62 : 0.78));
    label(ctx, String(base.troops), c.x, c.y + r * 0.22, font, "#fff");
  }

  if (plan?.sends) {
    for (const s of plan.sends) {
      const c = center(s.base.q, s.base.r, view);
      label(ctx, String(s.amount), c.x, c.y - view.size * 0.62, Math.max(12, view.size * 0.28), s.legal ? "#1c7ef0" : "#d64545");
    }
  }

  for (const g of game.groups) {
    const a = g.path[g.seg];
    const b = g.path[Math.min(g.seg + 1, g.path.length - 1)];
    const t = g.seg >= g.path.length - 1 ? 0 : g.t;
    const pa = center(a.q, a.r, view);
    const pb = center(b.q, b.r, view);
    const x = pa.x + (pb.x - pa.x) * t;
    const y = pa.y + (pb.y - pa.y) * t;
    const [fill] = faction(g.owner);
    const rad = Math.max(11, view.size * 0.28);
    ctx.beginPath();
    if (g.kind === "skiff" || g.kind === "hover") ctx.ellipse(x, y, rad * 1.15, rad * 0.82, 0, 0, Math.PI * 2);
    else ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "white";
    ctx.stroke();
    if (g.kind === "air") {
      ctx.save();
      ctx.translate(x, y - rad * 0.1);
      ctx.rotate((view.time || 0) * 10);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-rad, 0);
      ctx.lineTo(rad, 0);
      ctx.moveTo(0, -rad * 0.7);
      ctx.lineTo(0, rad * 0.7);
      ctx.stroke();
      ctx.restore();
    }
    label(ctx, String(g.amount), x, y, Math.max(11, rad * 0.85), "#fff");
  }

  for (const f of game.fx) {
    const c = center(f.q, f.r, view);
    if (f.type === "capture") {
      const k = 1 - f.life / 0.85;
      ctx.beginPath();
      ctx.arc(c.x, c.y, view.size * (0.3 + k * 0.9), 0, Math.PI * 2);
      ctx.strokeStyle = faction(f.owner)[0];
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (f.type === "clash" || f.type === "mine" || f.type === "hit") {
      ctx.globalAlpha = Math.max(0, f.life * 2);
      label(ctx, f.text || "×", c.x, c.y - view.size * 0.35, Math.max(13, view.size * 0.3), "#fff");
      ctx.globalAlpha = 1;
    } else if (f.type === "shot") {
      const t = center(f.tq, f.tr, view);
      ctx.strokeStyle = faction(f.owner)[0];
      ctx.globalAlpha = Math.min(1, f.life * 4);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (f.type === "strike") {
      const k = 1 - f.life / 0.7;
      ctx.beginPath();
      ctx.arc(c.x, c.y, view.size * (0.2 + k * 1.6), 0, Math.PI * 2);
      ctx.strokeStyle = "#f0a202";
      ctx.globalAlpha = 1 - k;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
