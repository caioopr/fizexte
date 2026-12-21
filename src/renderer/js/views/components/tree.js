import { shade } from '../../lib/color.js';
import { clamp01 } from '../../lib/util.js';
import { esc } from '../../lib/dom.js';

// Pixel-art tree on a 19×28 grid that grows with `growth` (0..1).
const W = 19, H = 28, CENTER = 9, GROUND = 26;
const SPROUT_UNTIL = 0.12;
const COLORS = {
  grass: '#5d8a32', deadGrass: '#8a7f5a', soil: '#7a5a3a',
  bark: '#6b4423', barkShadow: '#46290f', deadBark: '#5e5142', deadBarkShadow: '#463c31', deadLeaf: '#9a8a73',
};

function paletteFor(color, withered) {
  const leaf = withered ? COLORS.deadLeaf : color;
  return {
    leaf, light: shade(leaf, 0.3), dark: shade(leaf, -0.25), edge: shade(leaf, -0.55),
    bark: withered ? COLORS.deadBark : COLORS.bark,
    barkShadow: withered ? COLORS.deadBarkShadow : COLORS.barkShadow,
    grass: withered ? COLORS.deadGrass : COLORS.grass,
  };
}

function drawGround(set, p, c) {
  const half = 3 + Math.round(p * 5);
  for (let x = CENTER - half; x <= CENTER + half; x++) { set(x, GROUND, c.grass); set(x, GROUND + 1, COLORS.soil); }
}

function drawSprout(set, p, c) {
  set(CENTER, GROUND - 1, c.dark); set(CENTER, GROUND - 2, c.dark);
  set(CENTER - 1, GROUND - 3, c.leaf); set(CENTER + 1, GROUND - 3, c.dark);
  if (p < 0.05) return;
  set(CENTER - 2, GROUND - 4, c.leaf); set(CENTER - 1, GROUND - 4, c.light);
  set(CENTER + 2, GROUND - 4, c.dark); set(CENTER + 1, GROUND - 4, c.leaf); set(CENTER, GROUND - 3, c.dark);
}

function drawTree(set, p, c) {
  const trunkHeight = 2 + Math.round(p * 7);
  const trunkHalf = p < 0.45 ? 0 : 1;
  for (let y = GROUND - trunkHeight; y < GROUND; y++) {
    for (let x = CENTER - trunkHalf; x <= CENTER + trunkHalf; x++) set(x, y, trunkHalf && x === CENTER + trunkHalf ? c.barkShadow : c.bark);
  }

  // canopy: a slightly tall ellipse, outlined, lit from the top-left with a dither
  const k = (p - SPROUT_UNTIL) / (1 - SPROUT_UNTIL);
  const rx = 2.2 + k * 5.3, ry = rx * 1.15;
  const cy = GROUND - trunkHeight + 1 - ry * 0.85;
  const inside = (x, y) => ((x - CENTER) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1;
  for (let y = 0; y < GROUND; y++) {
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      const light = (x - CENTER) / rx + (y - cy) / ry; // negative = top-left
      const dither = (x + y) % 2 === 0;
      let color = c.leaf;
      if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) color = c.edge;
      else if (light < -0.75 || (light < -0.3 && dither)) color = c.light;
      else if (light > 0.55 || (light > 0.2 && dither)) color = c.dark;
      set(x, y, color);
    }
  }
}

/** Grid → SVG, merging horizontal runs of the same color into one rect. */
function toSvg(grid) {
  let rects = '';
  grid.forEach((row, y) => {
    for (let x = 0; x < W;) {
      const color = row[x];
      if (!color) { x++; continue; }
      let end = x;
      while (end + 1 < W && row[end + 1] === color) end++;
      rects += `<rect x="${x}" y="${y}" width="${end - x + 1}" height="1" fill="${color}"/>`;
      x = end + 1;
    }
  });
  return `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
}

export function treeSvg(growth, color = '#3a7d44', withered = false) {
  const p = clamp01(growth);
  const grid = Array.from({ length: H }, () => Array(W).fill(null));
  const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c; };
  const palette = paletteFor(color, withered);
  drawGround(set, p, palette);
  if (p < SPROUT_UNTIL) drawSprout(set, p, palette);
  else drawTree(set, p, palette);
  return toSvg(grid);
}

/** Tree inside a sized wrapper. size: 'mini' | 'small' | 'big' | 'huge' */
export const tree = ({ growth, color, withered = false, size, id = '', title = '' }) =>
  `<div class="tree ${size}"${id ? ` id="${id}"` : ''}${title ? ` title="${esc(title)}"` : ''}>${treeSvg(growth, color, withered)}</div>`;
