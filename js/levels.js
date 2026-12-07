/** Hand-built campaign. Grids are odd-r; see LEGEND. */

import { axialFromOddR, key } from "./hex.js";

/**
 * . land   ~ water   m mine (25)   v fire   z frost   # empty
 * 1 tank   2 helipad  3 hover dock  4 tower   5 shroud yard   player
 * a tank   b helipad  c hover dock  d tower   s shroud yard   crimson
 * e tank   f helipad  g hover dock  h tower   q shroud yard   amber
 * i tank   j helipad  k hover dock  l tower   u shroud yard   verdant
 * n gray tank  o gray pad  p gray tower  r gray shroud yard
 */
const TERRAIN = {
  ".": "land",
  "~": "water",
  m: "mine",
  v: "fire",
  z: "frost",
};

const BASES = {
  1: { owner: "player", kind: "fort", troops: 18, cap: 34, growth: 1.28 },
  2: { owner: "player", kind: "pad", troops: 16, cap: 30, growth: 1.16 },
  3: { owner: "player", kind: "skiff", troops: 16, cap: 32, growth: 1.2 },
  4: { owner: "player", kind: "turret", troops: 20, cap: 36, growth: 0.72 },
  5: { owner: "player", kind: "shroud", troops: 16, cap: 30, growth: 1.1 },
  a: { owner: "red", kind: "fort", troops: 14, cap: 32, growth: 1.0 },
  b: { owner: "red", kind: "pad", troops: 13, cap: 28, growth: 0.98 },
  c: { owner: "red", kind: "skiff", troops: 14, cap: 30, growth: 1.02 },
  d: { owner: "red", kind: "turret", troops: 16, cap: 32, growth: 0.66 },
  s: { owner: "red", kind: "shroud", troops: 14, cap: 28, growth: 0.95 },
  e: { owner: "amber", kind: "fort", troops: 14, cap: 32, growth: 0.98 },
  f: { owner: "amber", kind: "pad", troops: 13, cap: 28, growth: 0.96 },
  g: { owner: "amber", kind: "skiff", troops: 14, cap: 30, growth: 1.0 },
  h: { owner: "amber", kind: "turret", troops: 16, cap: 32, growth: 0.64 },
  q: { owner: "amber", kind: "shroud", troops: 14, cap: 28, growth: 0.95 },
  i: { owner: "verdant", kind: "fort", troops: 15, cap: 34, growth: 1.0 },
  j: { owner: "verdant", kind: "pad", troops: 13, cap: 28, growth: 0.96 },
  k: { owner: "verdant", kind: "skiff", troops: 14, cap: 30, growth: 1.0 },
  l: { owner: "verdant", kind: "turret", troops: 16, cap: 34, growth: 0.66 },
  u: { owner: "verdant", kind: "shroud", troops: 14, cap: 28, growth: 0.95 },
  n: { owner: "neutral", kind: "fort", troops: 14, cap: 14, growth: 0 },
  o: { owner: "neutral", kind: "pad", troops: 14, cap: 14, growth: 0 },
  p: { owner: "neutral", kind: "turret", troops: 18, cap: 18, growth: 0 },
  r: { owner: "neutral", kind: "shroud", troops: 14, cap: 14, growth: 0 },
};

export const AI = {
  calm: { gap: 3.4, advantage: 1.35, reach: 8, focus: 0.6, expand: 4, pack: false },
  steady: { gap: 2.4, advantage: 1.22, reach: 9, focus: 1, expand: 3, pack: false },
  bold: { gap: 1.7, advantage: 1.12, reach: 12, focus: 1.4, expand: 2, pack: true },
  sharp: { gap: 1.25, advantage: 1.06, reach: 14, focus: 1.8, expand: 1.4, pack: true },
};

const RAW = [
  {
    id: 1,
    name: "First Signal",
    guide: true,
    blurb: "Drag through both blue bases, then onto the bigger gray one.",
    ai: null,
    rows: ["n.n", "...", "1.1"],
    tune: {
      "0,0": { troops: 18 },
      "2,0": { troops: 8 },
      "0,2": { troops: 11, cap: 24, growth: 1.5 },
      "2,2": { troops: 11, cap: 24, growth: 1.5 },
    },
  },
  {
    id: 2,
    name: "Twin Fords",
    blurb: "Crimson trains troops. Clear the gray bases, then the red.",
    ai: AI.calm,
    rows: [".a.", "n.n", "...", ".1."],
    tune: {
      "1,0": { troops: 8, cap: 24, growth: 0.7 },
      "0,1": { troops: 11 },
      "2,1": { troops: 12 },
      "1,3": { troops: 22, cap: 34, growth: 1.35 },
    },
  },
  {
    id: 3,
    name: "Low Ridge",
    blurb: "The middle gray base is tougher. Send both yards at once.",
    ai: AI.calm,
    rows: ["n.a.n", ".....", "1.n.1"],
    tune: {
      "2,0": { troops: 11, cap: 26, growth: 0.75 },
      "0,0": { troops: 9 },
      "4,0": { troops: 9 },
      "2,2": { troops: 20 },
      "0,2": { troops: 14, cap: 30, growth: 1.3 },
      "4,2": { troops: 14, cap: 30, growth: 1.3 },
    },
  },
  {
    id: 4,
    name: "Red Camp",
    blurb: "Two crimson camps. Take gray ground before they do.",
    ai: AI.calm,
    rows: ["a.n.a", ".....", "n.1.n", "..1.."],
    tune: {
      "0,0": { troops: 8, cap: 24, growth: 0.65 },
      "4,0": { troops: 8, cap: 24, growth: 0.65 },
      "2,0": { troops: 15 },
      "0,2": { troops: 10 },
      "4,2": { troops: 10 },
      "2,2": { troops: 16, cap: 30, growth: 1.3 },
      "2,3": { troops: 14, cap: 28, growth: 1.25 },
    },
  },
  {
    id: 5,
    name: "Split Trail",
    blurb: "Three of your yards. Chain a swipe through all of them.",
    ai: AI.calm,
    rows: ["n.a.n", ".....", "..1..", ".n.n.", "1...1"],
    tune: {
      "2,0": { troops: 12, cap: 28, growth: 0.8 },
      "0,0": { troops: 12 },
      "4,0": { troops: 12 },
      "2,2": { troops: 14, cap: 30, growth: 1.25 },
      "1,3": { troops: 14 },
      "3,3": { troops: 14 },
      "0,4": { troops: 12, cap: 28, growth: 1.25 },
      "4,4": { troops: 12, cap: 28, growth: 1.25 },
    },
  },
  {
    id: 6,
    name: "Gray Gate",
    blurb: "The road north runs through two gray gates.",
    ai: AI.calm,
    rows: ["..a..", "..n..", ".....", "..n..", ".1.1."],
    tune: {
      "2,0": { troops: 13, cap: 30, growth: 0.85 },
      "2,1": { troops: 16 },
      "2,3": { troops: 22 },
      "1,4": { troops: 15, cap: 30, growth: 1.3 },
      "3,4": { troops: 15, cap: 30, growth: 1.3 },
    },
  },
  {
    id: 7,
    name: "Marsh Cut",
    blurb: "Water blocks armor. Walk the dry hexes around it.",
    ai: AI.calm,
    rows: ["n.a.n", ".....", ".~~..", "1...1"],
    tune: {
      "2,0": { troops: 12, cap: 28, growth: 0.8 },
      "0,0": { troops: 11 },
      "4,0": { troops: 12 },
      "0,3": { troops: 16, cap: 32, growth: 1.3 },
      "4,3": { troops: 16, cap: 32, growth: 1.3 },
    },
  },
  {
    id: 8,
    name: "Island Step",
    blurb: "A ribbon of water. Stay on land until you own a rotor.",
    ai: AI.calm,
    rows: ["n.~.a", "...~.", "....n", "1.1.."],
    tune: {
      "4,0": { troops: 11, cap: 26, growth: 0.75 },
      "0,0": { troops: 12 },
      "4,2": { troops: 13 },
      "0,3": { troops: 16, cap: 30, growth: 1.3 },
      "2,3": { troops: 14, cap: 28, growth: 1.25 },
    },
  },
  {
    id: 9,
    name: "Broken Bridge",
    blurb: "One dry bridge. Whoever holds it owns the crossing.",
    ai: AI.steady,
    rows: ["n...a", "~~.~~", "n...n", ".....", "1.1.1"],
    tune: {
      "4,0": { troops: 12, cap: 28, growth: 0.85 },
      "0,0": { troops: 12 },
      "0,2": { troops: 14 },
      "4,2": { troops: 14 },
      "0,4": { troops: 14, cap: 30, growth: 1.25 },
      "2,4": { troops: 16, cap: 32, growth: 1.3 },
      "4,4": { troops: 14, cap: 30, growth: 1.25 },
    },
  },
  {
    id: 10,
    name: "Rotor Yard",
    tip: "heli",
    blurb: "Helicopters cross water and ignore mines, fire, and frost. Tanks still walk.",
    ai: AI.calm,
    rows: ["n.~.a", ".....", "2...1"],
    tune: {
      "4,0": { troops: 12, cap: 26, growth: 0.8 },
      "0,0": { troops: 14 },
      "0,2": { troops: 15, cap: 28, growth: 1.2 },
      "4,2": { troops: 14, cap: 30, growth: 1.25 },
    },
  },
  {
    id: 11,
    name: "Over the Blue",
    blurb: "March tanks through your helipad. They become helicopters and cross.",
    ai: AI.calm,
    rows: ["n.~.a", "~~~~~", "2...1"],
    tune: {
      "4,0": { troops: 10, cap: 24, growth: 0.7 },
      "0,0": { troops: 16 },
      "0,2": { troops: 14, cap: 28, growth: 1.2 },
      "4,2": { troops: 14, cap: 30, growth: 1.3 },
    },
  },
  {
    id: 12,
    name: "High Pad",
    blurb: "Crimson helicopters can cross the same water you can.",
    ai: AI.steady,
    rows: ["b.~.n", ".....", ".~.~.", "1...2"],
    tune: {
      "0,0": { troops: 11, cap: 26, growth: 0.75 },
      "4,0": { troops: 13 },
      "0,3": { troops: 18, cap: 32, growth: 1.3 },
      "4,3": { troops: 15, cap: 28, growth: 1.18 },
    },
  },
  {
    id: 13,
    name: "Quiet Mines",
    blurb: "A mine knocks 25 off tanks, hovercraft, and shroud trucks. Helicopters sail over.",
    ai: AI.steady,
    rows: ["1.m.n", ".....", "n...a"],
    tune: {
      "0,0": { troops: 22, cap: 36, growth: 1.3 },
      "4,0": { troops: 16 },
      "0,2": { troops: 12 },
      "4,2": { troops: 13, cap: 28, growth: 0.85 },
    },
  },
  {
    id: 14,
    name: "Diamond Field",
    blurb: "Mines sit on the short roads. The long road is clean.",
    ai: AI.steady,
    rows: ["n.m.n", "m...m", "1.a.1"],
    tune: {
      "0,0": { troops: 12 },
      "4,0": { troops: 12 },
      "2,2": { troops: 12, cap: 28, growth: 0.8 },
      "0,2": { troops: 20, cap: 36, growth: 1.3 },
      "4,2": { troops: 18, cap: 34, growth: 1.28 },
    },
  },
  {
    id: 15,
    name: "Mine Alley",
    blurb: "The straight lane is mined. Shoulder past it.",
    ai: AI.steady,
    rows: ["..n..", "..m..", "..m..", "..a..", ".....", "1...1"],
    tune: {
      "2,0": { troops: 14 },
      "2,3": { troops: 14, cap: 30, growth: 0.9 },
      "0,5": { troops: 20, cap: 36, growth: 1.3 },
      "4,5": { troops: 18, cap: 34, growth: 1.28 },
    },
  },
  {
    id: 16,
    name: "Cinder Patch",
    blurb: "Fire chews armor while it stands there, then a little after.",
    ai: AI.steady,
    rows: ["n.v.a", ".....", "1.v.1"],
    tune: {
      "4,0": { troops: 13, cap: 28, growth: 0.85 },
      "0,0": { troops: 14 },
      "0,2": { troops: 18, cap: 34, growth: 1.3 },
      "4,2": { troops: 16, cap: 32, growth: 1.25 },
    },
  },
  {
    id: 17,
    name: "Frost Mile",
    blurb: "Frost slows tanks, hovercraft, and shroud trucks. Helicopters keep their pace.",
    ai: AI.steady,
    rows: ["a.z.n", ".....", "z.1.z", "..1.."],
    tune: {
      "0,0": { troops: 13, cap: 30, growth: 0.85 },
      "4,0": { troops: 16 },
      "2,2": { troops: 16, cap: 32, growth: 1.28 },
      "2,3": { troops: 16, cap: 30, growth: 1.25 },
    },
  },
  {
    id: 18,
    name: "Ember and Ice",
    blurb: "Your helicopter ignores both traps. Tanks should go around.",
    ai: AI.steady,
    rows: ["n.v.a", ".z.z.", "1...2", "..n.."],
    tune: {
      "4,0": { troops: 14, cap: 30, growth: 0.9 },
      "0,0": { troops: 15 },
      "2,3": { troops: 16 },
      "0,2": { troops: 16, cap: 32, growth: 1.28 },
      "4,2": { troops: 16, cap: 30, growth: 1.18 },
    },
  },
  {
    id: 19,
    name: "Watch Ring",
    blurb: "Towers shoot nearby enemies. A fuller tower hits harder.",
    ai: AI.steady,
    rows: ["..d..", ".n.n.", ".....", "n.1.n", "..1.."],
    tune: {
      "2,0": { troops: 14, cap: 28, growth: 0.6 },
      "1,1": { troops: 12 },
      "3,1": { troops: 12 },
      "0,3": { troops: 12 },
      "4,3": { troops: 12 },
      "2,3": { troops: 18, cap: 34, growth: 1.3 },
      "2,4": { troops: 16, cap: 32, growth: 1.25 },
    },
  },
  {
    id: 20,
    name: "Crossfire",
    blurb: "Two towers watch the north. Grow a stack, then push.",
    ai: AI.bold,
    rows: ["d.n.n.d", ".......", "..n.n..", ".1...1.", "...1..."],
    tune: {
      "0,0": { troops: 12, cap: 26, growth: 0.55 },
      "6,0": { troops: 12, cap: 26, growth: 0.55 },
      "2,0": { troops: 12 },
      "4,0": { troops: 12 },
      "2,2": { troops: 14 },
      "4,2": { troops: 14 },
      "1,3": { troops: 16, cap: 32, growth: 1.25 },
      "5,3": { troops: 16, cap: 32, growth: 1.25 },
      "3,4": { troops: 18, cap: 34, growth: 1.3 },
    },
  },
  {
    id: 21,
    name: "Tower Road",
    tip: "shroud",
    blurb: "Shroud trucks blank enemy towers for a few seconds and cover nearby friends.",
    ai: AI.bold,
    rows: ["..a..", "..n..", "..4..", ".....", ".5.1."],
    tune: {
      "2,0": { troops: 16, cap: 32, growth: 0.95 },
      "2,1": { troops: 18 },
      "2,2": { troops: 18, cap: 34, growth: 0.75 },
      "1,4": { troops: 16, cap: 32, growth: 1.28 },
      "3,4": { troops: 16, cap: 32, growth: 1.28 },
    },
  },
  {
    id: 22,
    name: "Amber Enters",
    blurb: "Amber and crimson fight each other. You still need every base.",
    ai: AI.steady,
    rows: ["a.n.e", ".....", "n.1.n", "..1.."],
    tune: {
      "0,0": { troops: 12, cap: 28, growth: 0.85 },
      "4,0": { troops: 12, cap: 28, growth: 0.85 },
      "2,0": { troops: 14 },
      "0,2": { troops: 11 },
      "4,2": { troops: 11 },
      "2,2": { troops: 16, cap: 32, growth: 1.28 },
      "2,3": { troops: 16, cap: 30, growth: 1.25 },
    },
  },
  {
    id: 23,
    name: "Cross Claims",
    blurb: "Hold the middle gray bases and the rivals stay split.",
    ai: AI.bold,
    rows: ["a.n.n.e", ".......", "..n.n..", ".1...1."],
    tune: {
      "0,0": { troops: 13, cap: 30, growth: 0.9 },
      "6,0": { troops: 13, cap: 30, growth: 0.9 },
      "2,0": { troops: 12 },
      "4,0": { troops: 12 },
      "2,2": { troops: 15 },
      "4,2": { troops: 15 },
      "1,3": { troops: 18, cap: 34, growth: 1.3 },
      "5,3": { troops: 18, cap: 34, growth: 1.3 },
    },
  },
  {
    id: 24,
    name: "Amber Coast",
    blurb: "Pockets of water. Helicopters skip them; tanks walk the spine.",
    ai: AI.bold,
    rows: ["e.~.n.a", ".......", "~~...~~", ".1.2.1."],
    tune: {
      "0,0": { troops: 13, cap: 30, growth: 0.9 },
      "6,0": { troops: 13, cap: 30, growth: 0.9 },
      "4,0": { troops: 14 },
      "1,3": { troops: 16, cap: 32, growth: 1.26 },
      "3,3": { troops: 15, cap: 28, growth: 1.16 },
      "5,3": { troops: 16, cap: 32, growth: 1.26 },
    },
  },
  {
    id: 25,
    name: "Skiff Launch",
    tip: "hover",
    blurb: "Hovercraft cross water, but mines, fire, and frost still catch them.",
    ai: AI.bold,
    rows: ["n.m.~.a", "~.~~~.~", "3.....1"],
    tune: {
      "6,0": { troops: 14, cap: 30, growth: 0.9 },
      "0,0": { troops: 16 },
      "0,2": { troops: 20, cap: 34, growth: 1.22 },
      "6,2": { troops: 16, cap: 32, growth: 1.26 },
    },
  },
  {
    id: 26,
    name: "Reed Channel",
    blurb: "A river splits the map. Hovercraft and helicopters are your bridges.",
    ai: AI.bold,
    rows: [
      "n..a..n",
      "...~...",
      "~~.~~~.",
      "..n....",
      "...~..e",
      ".......",
      "3.5.1.2",
    ],
    tune: {
      "3,0": { troops: 14, cap: 30, growth: 0.9 },
      "0,0": { troops: 12 },
      "6,0": { troops: 12 },
      "2,3": { troops: 16 },
      "6,4": { troops: 14, cap: 30, growth: 0.9 },
      "0,6": { troops: 18, cap: 32, growth: 1.2 },
      "3,6": { troops: 16, cap: 32, growth: 1.26 },
      "6,6": { troops: 15, cap: 28, growth: 1.16 },
    },
  },
  {
    id: 27,
    name: "Wide Front",
    blurb: "Drag empty ground to look up the map. The front is tall.",
    ai: AI.bold,
    rows: [
      "a.n.n.e",
      ".m...z.",
      ".......",
      "..n.n..",
      "..~.~..",
      "..v.v..",
      ".1...1.",
      "...2...",
      ".......",
    ],
    tune: {
      "0,0": { troops: 14, cap: 32, growth: 0.95 },
      "6,0": { troops: 14, cap: 32, growth: 0.95 },
      "2,0": { troops: 13 },
      "4,0": { troops: 13 },
      "2,3": { troops: 15 },
      "4,3": { troops: 15 },
      "1,6": { troops: 18, cap: 34, growth: 1.28 },
      "5,6": { troops: 18, cap: 34, growth: 1.28 },
      "3,7": { troops: 16, cap: 30, growth: 1.16 },
    },
  },
  {
    id: 28,
    name: "Verdant Line",
    blurb: "A third banner, green. All three rivals can march on you.",
    ai: AI.bold,
    rows: [
      "a..n..e",
      "...i...",
      ".n...n.",
      ".......",
      "..v....",
      ".z...m.",
      "~.....~",
      "1..2..1",
      "..n....",
    ],
    tune: {
      "0,0": { troops: 12, cap: 30, growth: 0.9 },
      "6,0": { troops: 12, cap: 30, growth: 0.9 },
      "3,0": { troops: 14 },
      "3,1": { troops: 13, cap: 30, growth: 0.9 },
      "1,2": { troops: 12 },
      "5,2": { troops: 12 },
      "2,8": { troops: 14 },
      "0,7": { troops: 17, cap: 34, growth: 1.28 },
      "3,7": { troops: 16, cap: 30, growth: 1.16 },
      "6,7": { troops: 17, cap: 34, growth: 1.28 },
    },
  },
  {
    id: 29,
    name: "Banner Clash",
    blurb: "Towers, water, traps, three colors. Capture the grays too.",
    ai: AI.bold,
    rows: [
      "d..n..h",
      ".s...e.",
      "..~.~..",
      ".n.i.n.",
      "..~.~..",
      ".m.v.z.",
      ".......",
      "..n.n..",
      "1..3..1",
      "...2...",
      ".......",
    ],
    tune: {
      "0,0": { troops: 12, cap: 26, growth: 0.55 },
      "6,0": { troops: 12, cap: 26, growth: 0.55 },
      "1,1": { troops: 12, cap: 28, growth: 0.85 },
      "5,1": { troops: 12, cap: 28, growth: 0.85 },
      "3,0": { troops: 12 },
      "1,3": { troops: 13 },
      "3,3": { troops: 14, cap: 30, growth: 0.9 },
      "5,3": { troops: 13 },
      "2,7": { troops: 14 },
      "4,7": { troops: 14 },
      "0,8": { troops: 18, cap: 36, growth: 1.3 },
      "3,8": { troops: 16, cap: 32, growth: 1.2 },
      "6,8": { troops: 18, cap: 36, growth: 1.3 },
      "3,9": { troops: 16, cap: 30, growth: 1.16 },
    },
  },
  {
    id: 30,
    name: "Last Hex",
    blurb: "Every banner is on the field. Leave no gray base behind.",
    ai: AI.sharp,
    rows: [
      ".a.n.b.",
      "..d...e",
      ".~~.~~.",
      "n.....n",
      "..i.j..",
      ".m.v.z.",
      ".......",
      "..n....",
      ".~~.~~.",
      "...n...",
      "..4.3..",
      ".1.5.1.",
      ".......",
      "...n...",
    ],
    tune: {
      "1,0": { troops: 12, cap: 30, growth: 0.85 },
      "3,0": { troops: 14 },
      "5,0": { troops: 11, cap: 26, growth: 0.8 },
      "2,1": { troops: 12, cap: 26, growth: 0.55 },
      "6,1": { troops: 12, cap: 28, growth: 0.85 },
      "0,3": { troops: 13 },
      "6,3": { troops: 13 },
      "2,4": { troops: 13, cap: 30, growth: 0.9 },
      "4,4": { troops: 12, cap: 26, growth: 0.85 },
      "2,7": { troops: 16 },
      "3,9": { troops: 14 },
      "2,10": { troops: 18, cap: 34, growth: 0.75 },
      "4,10": { troops: 16, cap: 32, growth: 1.18 },
      "1,11": { troops: 18, cap: 36, growth: 1.3 },
      "5,11": { troops: 18, cap: 36, growth: 1.3 },
      "3,13": { troops: 12 },
    },
  },
];

export function materialize(def) {
  const width = def.rows[0].length;
  const hexes = new Map();
  const bases = [];
  def.rows.forEach((row, r) => {
    if (row.length !== width) {
      throw new Error(`Level ${def.id} row ${r} width ${row.length} != ${width}`);
    }
    [...row].forEach((ch, c) => {
      if (ch === "#" || ch === " ") return;
      const axial = axialFromOddR(c, r);
      const terrain = TERRAIN[ch];
      const spec = BASES[ch];
      if (!terrain && !spec) throw new Error(`Level ${def.id} bad '${ch}' at ${c},${r}`);
      const cell = { ...axial, col: c, row: r, terrain: terrain || "land" };
      hexes.set(key(axial.q, axial.r), cell);
      if (spec) {
        const tune = def.tune?.[`${c},${r}`] || {};
        const base = {
          ...spec,
          ...axial,
          col: c,
          row: r,
          troops: tune.troops ?? spec.troops,
          cap: tune.cap ?? spec.cap,
          growth: tune.growth ?? spec.growth,
        };
        if (base.owner === "neutral") {
          base.growth = tune.growth ?? 0;
          if (tune.cap == null) base.cap = base.troops;
        }
        bases.push(base);
      }
    });
  });
  if (!bases.some((b) => b.owner === "player")) {
    throw new Error(`Level ${def.id} has no player base`);
  }
  return {
    id: def.id,
    name: def.name,
    blurb: def.blurb || "",
    guide: !!def.guide,
    tip: def.tip || "",
    ai: def.ai,
    rows: def.rows.length,
    cols: width,
    hexes,
    bases,
  };
}

let cache = null;

export function campaign() {
  if (!cache) cache = RAW.map(materialize);
  return cache;
}

export function levelById(id) {
  return campaign().find((l) => l.id === id) || null;
}

export const LEVEL_COUNT = RAW.length;
