import { el, clear, text, COLORS } from './svg.js';
import { forces } from './physics.js';
import { X_WALL } from './motion.js';

// The figure, viewBox 0 0 740 300: on the left (x 0-420) block B on an oak floor, pulled by a string toward a low
// wall C; on the right (x 440-740) the free-body diagram of B drawn as a point. Drawn from the inputs s and the motion
// state m. Texts are class t (>= 16 units); every graphic sits in a top-level element of class g (the harness rule).
const SCENE_W = 420;
const FLOOR_Y = 200;
const BLOCK_W = 120;
const BLOCK_H = 64;
const BLOCK_X0 = 60;                  // block's left edge at the start (x = 0)
const WALL_X = 280;                   // wall C's face: left of the original's 372, so the hand stays in view at the wall
const WALL_H = 10;                    // a low curb: the hand (its rope tail hangs 17 units below the string) clears it by 4
const STRING = 80;                    // string length from the block to the hand
const HAND_W = 116;                   // the hand image, units wide (crop 360 x 104: the rope enters the fist at (123, 49.9),
const HAND_CROP = { w: 360, h: 104, ex: 123, ey: 49.9, fist: 228 };   // the fist ends at x 228)
export const FBD_CX = 590;
export const FBD_CY = 150;
export const H_SCALE = 1.9;           // units per newton for T, f and N_C (one scale)
export const V_LEN = 95;              // N and W drawn at a fixed length (they never change here)
const LABEL = 16;

// The hand pulling the string (a Codex image): its box when the string ends at (hx, cy); fistRight is where the fist ends.
export function sceneHand(hx, cy) {
  const k = HAND_W / HAND_CROP.w, x = hx - HAND_CROP.ex * k, y = cy - HAND_CROP.ey * k;
  return { x, y, w: HAND_W, h: HAND_CROP.h * k, fistRight: x + HAND_CROP.fist * k };
}

// Left edge of the block for a slide distance x (0 at the start, X_WALL against the wall).
export function sceneBlockLeft(x) {
  return BLOCK_X0 + (WALL_X - BLOCK_W - BLOCK_X0) * x / X_WALL;
}

// What the harness's SIM.tracks must say (test/harness.test.js compares). The T arrow depends on the input alone.
export const SCENE_TRACKS = [
  { sel: 'g.force-T', measure: 'width', want: (s) => (s.t === 0 ? null : s.t * H_SCALE) }
];

// The stylized arrow outline from (x1, y1) to the tip (x2, y2): tapered shaft, notched head. '' when too short to draw.
export function arrowPoints(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const head = Math.min(16, len * 0.55), hw = 8, tw = 1.6, sw = 3.6, notch = 3;
  const bx = x2 - ux * head, by = y2 - uy * head;
  const pts = [[x1 + px * tw, y1 + py * tw], [bx + px * sw, by + py * sw], [bx + ux * notch + px * hw, by + uy * notch + py * hw],
    [x2, y2], [bx + ux * notch - px * hw, by + uy * notch - py * hw], [bx - px * sw, by - py * sw], [x1 - px * tw, y1 - py * tw]];
  return pts.map(p => p.map(c => Number(c.toFixed(2))).join(',')).join(' ');
}

// An arrow group: a (transparent) centre line first, then the filled outline. Nothing when too short.
function sceneArrow(svg, x1, y1, x2, y2, grad, cls) {
  const pts = arrowPoints(x1, y1, x2, y2);
  if (!pts) return null;
  const g = el('g', { class: `g force ${cls}`, filter: 'url(#arrow-shadow)' }, svg);
  el('line', { x1, y1, x2, y2, stroke: 'none' }, g);
  el('polygon', { points: pts, fill: `url(#${grad})`, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, g);
  return g;
}

// A force label: italic letter, optional upright subscript, and a small arrow drawn over the letter (its own g).
function sceneLabel(svg, x, y, letter, sub, color) {
  const t = text(svg, x, y, letter, { size: LABEL + 2, italic: true, serif: true, fill: color, anchor: 'middle' });
  t.setAttribute('class', 't');
  if (sub) {
    const ts = el('tspan', { 'font-size': 13, 'font-style': 'normal', dy: 4 }, t);
    ts.textContent = sub;
  }
  const g = el('g', { class: 'vb' }, svg);          // decoration of the label, not a measured graphic
  el('path', { d: `M${x - 7} ${y - 16} h12 m-3 -3 l3 3 l-3 3`, stroke: color, 'stroke-width': 1.4, fill: 'none' }, g);
}

function sceneCaption(svg, x, y, str, opts = {}) {
  const t = text(svg, x, y, str, { size: LABEL, ...opts });
  t.setAttribute('class', 't');
  return t;
}

function sceneDefs(svg) {
  const clip = el('clipPath', { id: 'scene-clip' }, el('defs', {}, svg));
  el('rect', { x: 0, y: 0, width: SCENE_W, height: FLOOR_Y }, clip);
  const defs = el('defs', {}, svg);
  for (const k of ['T', 'fs', 'fk', 'N', 'W', 'NC']) {
    const lg = el('linearGradient', { id: `grad-${k}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': COLORS[k][0] }, lg);
    el('stop', { offset: 1, 'stop-color': COLORS[k][1] }, lg);
  }
  const f = el('filter', { id: 'arrow-shadow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
  el('feDropShadow', { dx: 0, dy: 1.5, stdDeviation: 1.2, 'flood-opacity': 0.3 }, f);
  const b = el('filter', { id: 'block-shadow', x: '-20%', y: '-20%', width: '140%', height: '160%' }, defs);
  el('feDropShadow', { dx: 0, dy: 3, stdDeviation: 3, 'flood-opacity': 0.28 }, b);
}

function sceneWorld(svg, m) {
  el('rect', { class: 'bg sky', x: 0, y: 0, width: SCENE_W, height: FLOOR_Y, fill: COLORS.sky }, svg);   // background, not measured
  const floor = el('g', { class: 'bg floor' }, svg);   // scenery: the C label sits on it
  el('image', { href: '{{asset:wood_floor2.webp}}', x: 0, y: FLOOR_Y, width: SCENE_W, height: 60, preserveAspectRatio: 'xMinYMin slice' }, floor);
  const wall = el('g', { class: 'g wall' }, svg);
  el('rect', { x: WALL_X, y: FLOOR_Y - WALL_H, width: 14, height: WALL_H, rx: 1.5, fill: COLORS.wall, stroke: '#3f444c', 'stroke-width': 0.8 }, wall);
  sceneCaption(svg, WALL_X + 7, FLOOR_Y + 22, 'C', { weight: 700, anchor: 'middle' });   // under the curb, below the floor line: the hand never reaches it

  const left = sceneBlockLeft(m.x), midY = FLOOR_Y - BLOCK_H / 2;
  const right = left + BLOCK_W, hx = right + STRING;
  const str = el('g', { class: 'g string' }, svg);
  el('image', { href: '{{asset:string.webp}}', x: right, y: midY - 4.5, width: Math.max(0, hx - right), height: 9, preserveAspectRatio: 'none' }, str);
  const blk = el('g', { class: 'g block', transform: `translate(${left} ${FLOOR_Y - BLOCK_H})`, filter: 'url(#block-shadow)' }, svg);
  el('image', { href: '{{asset:metal_block.webp}}', x: 0, y: 0, width: BLOCK_W, height: BLOCK_H, preserveAspectRatio: 'none' }, blk);
  sceneCaption(svg, left + BLOCK_W / 2, FLOOR_Y - BLOCK_H - 8, 'B', { anchor: 'middle', weight: 700 });
  // The hand: decoration (vb), clipped to the scene, drawn over the string's end (its own rope stub enters the fist there).
  const hb = sceneHand(hx, midY);
  const hand = el('g', { class: 'vb hand', 'clip-path': 'url(#scene-clip)' }, svg);
  el('image', { href: '{{asset:hand_pull.webp}}', x: Number(hb.x.toFixed(2)), y: Number(hb.y.toFixed(2)), width: HAND_W, height: Number(hb.h.toFixed(2)), preserveAspectRatio: 'none' }, hand);
}

function sceneFbd(svg, s, m) {
  const F = forces(s, m), cx = FBD_CX, cy = FBD_CY;
  sceneCaption(svg, 590, 24, 'Free-body diagram of B', { anchor: 'middle', weight: 600 });
  sceneArrow(svg, cx, cy, cx, cy - V_LEN, 'grad-N', 'force-N');
  sceneArrow(svg, cx, cy, cx, cy + V_LEN, 'grad-W', 'force-W');
  const tTip = cx + F.T * H_SCALE, fTip = cx - F.f * H_SCALE, cTip = fTip - F.NC * H_SCALE;
  sceneArrow(svg, cx, cy, tTip, cy, 'grad-T', 'force-T');
  sceneArrow(svg, cx, cy, fTip, cy, F.kinetic ? 'grad-fk' : 'grad-fs', 'force-f');
  if (F.NC > 0) sceneArrow(svg, fTip, cy, cTip, cy, 'grad-NC', 'force-NC');

  sceneLabel(svg, cx + 26, cy - V_LEN + 16, 'N', 'A', COLORS.N[1]);
  sceneLabel(svg, cx + 24, cy + V_LEN - 4, 'W', '', COLORS.W[1]);
  // Below the axis at the arrow's middle, but never closer than 24 units to the vertical N/W column.
  if (F.T * H_SCALE >= 8) sceneLabel(svg, Math.max((cx + tTip) / 2, cx + 24), cy + 32, 'T', '', COLORS.T[1]);
  if (F.f * H_SCALE >= 8) sceneLabel(svg, Math.min((cx + fTip) / 2, cx - 26), cy + 32, 'f', 'A', (F.kinetic ? COLORS.fk : COLORS.fs)[1]);
  if (F.NC * H_SCALE >= 8) sceneLabel(svg, (fTip + cTip) / 2, cy - 16, 'N', 'C', COLORS.NC[1]);
  const p = el('g', { class: 'g point' }, svg);
  el('circle', { cx, cy, r: 7, fill: COLORS.ink, stroke: '#ffffff', 'stroke-width': 2 }, p);
  sceneCaption(svg, 590, 292, 'Horizontal forces to scale', { anchor: 'middle', fill: COLORS.muted });
}

// render(s, m) clears the figure and redraws it from the inputs s and the motion state m.
export function createScene(svg) {
  return {
    render(s, m) {
      clear(svg);
      sceneDefs(svg);
      sceneWorld(svg, m);
      sceneFbd(svg, s, m);
    }
  };
}

// Scene geometry for tests (the hand must stay in view and off the curb at every block position).
export const SCENE_GEOM = { SCENE_W, FLOOR_Y, BLOCK_W, BLOCK_H, WALL_H, STRING, blockLeft: (x) => sceneBlockLeft(x) };
