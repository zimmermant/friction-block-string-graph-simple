import test from 'node:test';
import assert from 'node:assert/strict';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { createScene, SCENE_TRACKS, FBD_CX, FBD_CY, H_SCALE, V_LEN, sceneBlockLeft, arrowPoints } from '../src/scene.js';
import { MOTION_START, X_WALL } from '../src/motion.js';

installSvgDocument();

const REST = MOTION_START, SLIP = { mode: 'slip', x: 0.5, v: 1 }, WALL = { mode: 'wall', x: X_WALL, v: 0 };
function draw(s, m = REST) {
  const svg = stubElement('svg');
  createScene(svg).render(s, m);
  const cls = (n) => (n.attrs.class || '').split(/\s+/);
  const find = (c) => svg.children.find(n => cls(n).includes(c));
  return { svg, find, cls, texts: svg.children.filter(n => n.tag === 'text') };
}
const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);
// An arrow group: first child a line from its tail (x1) to its tip (x2), then the stylized polygon.
const ends = (g) => ({ x1: Number(g.children[0].attrs.x1), y1: Number(g.children[0].attrs.y1),
                       x2: Number(g.children[0].attrs.x2), y2: Number(g.children[0].attrs.y2) });

test('fbd-point: the body is one dark point with a white ring at the FBD centre, and no extended shape', () => {
  const { find } = draw({ t: 25, mu: 0.4 });
  const p = find('point');
  assert.ok(p, 'no point group');
  const c = p.children.find(n => n.tag === 'circle');
  assert.equal(Number(c.attrs.cx), FBD_CX); assert.equal(Number(c.attrs.cy), FBD_CY); assert.equal(Number(c.attrs.r), 7);
  assert.equal(p.children.filter(n => n.tag === 'rect').length, 0);
});

test('t-and-f-scale: at T = 25 N both horizontal arrows are 47.5 units long, T right and f left', () => {
  const { find } = draw({ t: 25, mu: 0.4 });
  const T = ends(find('force-T')), f = ends(find('force-f'));
  near(H_SCALE, 1.9, 'scale');
  near(T.x1, FBD_CX, 'T tail'); near(T.x2, FBD_CX + 47.5, 'T tip');
  near(f.x1, FBD_CX, 'f tail'); near(f.x2, FBD_CX - 47.5, 'f tip');
});

test('vertical forces are drawn at a fixed length: N up, W down', () => {
  const { find } = draw({ t: 5, mu: 0.8 });
  const N = ends(find('force-N')), W = ends(find('force-W'));
  near(N.y2, FBD_CY - V_LEN, 'N tip'); near(W.y2, FBD_CY + V_LEN, 'W tip');
});

test('kinetic-colour: while slipping the friction arrow uses the kinetic gradient; at rest the static one', () => {
  const fill = (d) => d.find('force-f').children[1].attrs.fill;
  assert.equal(fill(draw({ t: 50, mu: 0.4 }, SLIP)), 'url(#grad-fk)');
  assert.equal(fill(draw({ t: 25, mu: 0.4 })), 'url(#grad-fs)');
});

test('wall-tip-to-tail: at the wall N_C starts at the friction tip and ends where the two add to T', () => {
  const { find } = draw({ t: 45, mu: 0.4 }, WALL);
  const f = ends(find('force-f')), C = ends(find('force-NC'));
  near(f.x2, FBD_CX - 39.24 * 1.9, 'f tip');
  near(C.x1, f.x2, 'N_C tail at f tip');
  near(C.x2, FBD_CX - 45 * 1.9, 'N_C tip');
  near(C.y1, FBD_CY, 'collinear');
});

test('no-wall-arrow-below-limit: at the wall with T within the limit there is no N_C arrow', () => {
  assert.equal(draw({ t: 20, mu: 0.4 }, WALL).find('force-NC'), undefined);
  assert.equal(draw({ t: 20, mu: 0.4 }).find('force-NC'), undefined);
});

test('no T or f arrow at T = 0', () => {
  const d = draw({ t: 0, mu: 0.4 });
  assert.equal(d.find('force-T'), undefined); assert.equal(d.find('force-f'), undefined);
});

test('images-referenced: block, floor and string are the embedded images', () => {
  const { svg } = draw({ t: 25, mu: 0.4 });
  const hrefs = [];
  const walk = (n) => { if (n.tag === 'image') hrefs.push(n.attrs.href); n.children.forEach(walk); };
  walk(svg);
  for (const a of ['{{asset:metal_block.webp}}', '{{asset:wood_floor2.webp}}', '{{asset:string.webp}}']) assert.ok(hrefs.includes(a), a);
});

test('wall-height: wall C is lower than half the block, so the string clears it', () => {
  const wall = draw({ t: 25, mu: 0.4 }).find('wall').children.find(n => n.tag === 'rect');
  assert.ok(Number(wall.attrs.height) < 32);
});

test('the block moves with the motion state: start at the left, against the wall at the end', () => {
  assert.equal(sceneBlockLeft(0), 60);
  assert.equal(sceneBlockLeft(X_WALL), 160);   // wall C at 280 in this variant (the hand needs the room)
  const blk = (m) => draw({ t: 25, mu: 0.4 }, m).find('block').attrs.transform;
  assert.equal(blk(REST), 'translate(60 136)');
  assert.equal(blk(WALL), 'translate(160 136)');
});

test('arrowPoints: a 7-point polygon whose middle point is the tip', () => {
  const pts = arrowPoints(0, 0, 50, 0).split(' ').map(p => p.split(',').map(Number));
  assert.equal(pts.length, 7);
  assert.deepEqual(pts[3], [50, 0]);
  assert.equal(arrowPoints(0, 0, 0.5, 0), '');
});

test('every text is class t, at least 16 units, and every graphic is a top-level g (defs excepted)', () => {
  const { svg, texts, cls } = draw({ t: 45, mu: 0.4 }, WALL);
  assert.ok(texts.length >= 6);
  for (const n of texts) {
    assert.ok(cls(n).includes('t'), n.textContent);
    assert.ok(Number(n.attrs['font-size']) >= 16, n.textContent);
  }
  // Decoration is not a graphic the harness measures: the sky (class bg) and the small arrow over a label letter (class vb).
  const deco = (n) => n.tag === 'defs' || cls(n).includes('bg') || cls(n).includes('vb');
  for (const n of svg.children.filter(c => c.tag !== 'text' && !deco(c))) assert.ok(cls(n).includes('g'), n.tag);
  assert.equal(svg.children.filter(c => cls(c).includes('bg')).length, 2, 'two backgrounds: the sky and the floor (the C label sits on it)');
});

test('render clears first: drawing twice does not double the figure', () => {
  const svg = stubElement('svg');
  const sc = createScene(svg);
  sc.render({ t: 25, mu: 0.4 }, REST); const n = svg.children.length;
  sc.render({ t: 25, mu: 0.4 }, REST);
  assert.equal(svg.children.length, n);
});

test('SCENE_TRACKS: the T arrow width follows T on one scale', () => {
  const tr = SCENE_TRACKS.find(r => r.sel === 'g.force-T');
  assert.equal(tr.want({ t: 25, mu: 0.4 }), 47.5);
  assert.equal(tr.want({ t: 0, mu: 0.4 }), null);
});

test('labels clear the shapes: B above the block, N_A and W beside their arrows (harness overlap rule)', () => {
  const { texts, find } = draw({ t: 25, mu: 0.4 });
  const B = texts.find(n => n.textContent === 'B');
  assert.ok(Number(B.attrs.y) < 136, 'B label above the block top (y 136)');
  const N = texts.find(n => n.textContent === 'N' && n.children.some(c => c.textContent === 'A'));
  assert.ok(Number(N.attrs.x) - 12 > FBD_CX + 8, 'N_A label right of the N arrow box');
  const Wl = texts.find(n => n.textContent === 'W');
  assert.ok(Number(Wl.attrs.x) - 8 > FBD_CX + 8, 'W label right of the W arrow box');
});

test('short T and f arrows: their labels stay clear of the vertical W/N column and of each other', () => {
  for (const t of [5, 6, 10]) {
    const { texts } = draw({ t, mu: 0.4 });
    const T = texts.find(n => n.textContent === 'T'), f = texts.find(n => n.textContent === 'f');
    assert.ok(Number(T.attrs.x) - 7 > FBD_CX + 8, `T label x ${T.attrs.x}`);
    assert.ok(Number(f.attrs.x) + 10 < FBD_CX - 8, `f label x ${f.attrs.x}`);
  }
});

