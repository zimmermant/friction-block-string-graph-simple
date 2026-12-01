// The simplified variant (spec: ../friction_tutorial/docs/superpowers/specs/2026-12-01-simplified-variants-design.md):
// T is the only input, mu fixed at 0.40, no worked calculation, replay at wall C, a hand pulling the string.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIELDS } from '../src/fields.js';
import { parsePresets, describePresets } from '../src/presets.js';
import { statusView } from '../src/controls.js';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { createScene, sceneHand, SCENE_GEOM } from '../src/scene.js';
import { MOTION_START, X_WALL } from '../src/motion.js';
import { nb } from './nb.js';

installSvgDocument();
const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const html = readFileSync(join(src, 'index.template.html'), 'utf8');

test('one input: the tension (mu is fixed, no slider)', () => {
  assert.deepEqual(FIELDS.map(f => f.key), ['t']);
  assert.ok(!html.includes('mu-slider'), 'no mu slider in the page');
});

test('no worked calculation: no calculation panel, no panel module', () => {
  assert.ok(!html.includes('id="calc"') && !html.includes('calc-panel'));
  const build = readFileSync(join(src, '..', 'build.js'), 'utf8');
  assert.ok(!build.includes("'panel.js'"));
});

test('example link: under the controls, it sets only T', () => {
  const m = html.match(/<a id="example-link"[^>]*href="\?([^"]*)"/);
  assert.ok(m); assert.deepEqual([...new URLSearchParams(m[1].replace(/&amp;/g, '&')).keys()], ['t']);
});

test('fixed-note: an old link with mu gets "Fixed here: mu = 0.40"; T still applies', () => {
  const p = parsePresets('?t=45&mu=0.6');
  assert.deepEqual(p.values, { t: 45 });
  assert.equal(describePresets(p), nb("From the link: T = 45.0~N. Fixed here: μ = 0.40 (the link's value is not used)."));
  assert.equal(describePresets(parsePresets('?mu=0.6')), "Fixed here: μ = 0.40 (the link's value is not used).");
  assert.equal(describePresets(parsePresets('?t=45')), nb('From the link: T = 45.0~N.'));
});

test('status: a pending replay says so; a cancelled one is just "against wall C"', () => {
  assert.deepEqual(statusView({ mode: 'wall', hold: 0.3 }), { cls: 'wall', text: 'Hit wall C: replaying' });
  assert.deepEqual(statusView({ mode: 'wall', hold: null }), { cls: 'wall', text: 'At rest against wall C' });
});

// ---- the hand ---------------------------------------------------------------------------------------------------------
const draw = (s, m) => { const svg = stubElement('svg'); createScene(svg).render(s, m); return svg; };
const cls = (n) => (n.attrs.class || '').split(/\s+/);
const WALL = { mode: 'wall', x: X_WALL, v: 0, hold: null };

test('hand: the overhand grip on the string\'s end replaces the blue handle; decoration (vb), clipped to the scene', () => {
  const svg = draw({ t: 25 }, MOTION_START);
  const hand = svg.children.find(n => cls(n).includes('hand'));
  assert.ok(hand && cls(hand).includes('vb'));
  const img = hand.children.find(n => n.tag === 'image');
  assert.equal(img.attrs.href, '{{asset:hand_pull.webp}}');
  assert.ok(hand.attrs['clip-path']);
  assert.equal(svg.children.find(n => cls(n).includes('handle')), undefined, 'no blue handle');
});

test('hand-at-wall: the whole fist is inside the scene, and the hand never reaches down to the curb', () => {
  const G = SCENE_GEOM;
  for (const x of [0, 0.5, 1, 1.5, X_WALL]) {
    const hx = G.blockLeft(x) + G.BLOCK_W + G.STRING;
    const b = sceneHand(hx, G.FLOOR_Y - G.BLOCK_H / 2);
    assert.ok(b.fistRight <= G.SCENE_W, `x ${x}: fist ends at ${b.fistRight}`);
    assert.ok(b.y + b.h <= G.FLOOR_Y - G.WALL_H - 3, `x ${x}: hand bottom ${b.y + b.h} is within 3 units of the curb top ${G.FLOOR_Y - G.WALL_H} (it looks as if the hand sits on wall C)`);
  }
});

test('C label below the floor line, under the curb: the hand (above the floor) can never cover it', () => {
  const svg = draw({ t: 45 }, WALL);
  const c = svg.children.find(n => n.tag === 'text' && n.textContent === 'C');
  assert.ok(Number(c.attrs.y) > SCENE_GEOM.FLOOR_Y + 12, `C at y ${c.attrs.y}`);
});

test('hand-follows-string: the drawn hand sits on the string\'s end, at the start and at the wall', () => {
  const G = SCENE_GEOM, cy = G.FLOOR_Y - G.BLOCK_H / 2;
  for (const [m, x] of [[MOTION_START, 0], [WALL, X_WALL]]) {
    const img = draw({ t: 45 }, m).children.find(n => cls(n).includes('hand')).children.find(n => n.tag === 'image');
    const want = sceneHand(G.blockLeft(x) + G.BLOCK_W + G.STRING, cy);
    assert.ok(Math.abs(Number(img.attrs.x) - want.x) < 0.01, `${m.mode}: hand at ${img.attrs.x}, string end wants ${want.x}`);
  }
});

import { presetsPinned } from '../src/presets.js';
test('fixed-note-survives-pin: a pinned T and an old mu in one link: the note still says mu is fixed', () => {
  const p = presetsPinned(parsePresets('?t=39&mu=0.6'), { t: 39.24 });
  assert.ok(describePresets(p).endsWith("Fixed here: μ = 0.40 (the link's value is not used)."), describePresets(p));
});
