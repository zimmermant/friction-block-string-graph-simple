import test from 'node:test';
import assert from 'node:assert/strict';
import { GRAPH_H, GRAPH_TMAX, GRAPH_FMAX, TRACE_MAX, traceAdd, traceKeep, graphView } from '../src/graph.js';
import { MOTION_START, X_WALL } from '../src/motion.js';
import { nb } from './nb.js';

const REST = MOTION_START, SLIP = { mode: 'slip', x: 0.5, v: 1 }, WALL = { mode: 'wall', x: X_WALL, v: 0 };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);
// The plot keeps a 9-unit margin top and bottom (a point is r 7 plus a 2-unit ring): f = 0 at y 111, f = 60 N at y 9.
const Yf = (f) => 9 + 102 * (1 - f / 60);

test('constants: 120 units tall, T and f both 0-60 N, at most 400 trace dots', () => {
  assert.equal(GRAPH_H, 120); assert.equal(GRAPH_TMAX, 60); assert.equal(GRAPH_FMAX, 60); assert.equal(TRACE_MAX, 400);
});

test('geometry: x = T on the slider scale, y = f up from the bottom; the muN and mu_k N lines; grid every 10 N', () => {
  const g = graphView({ t: 25, mu: 0.4 }, REST, [], 600);
  assert.equal(g.width, 600); assert.equal(g.height, 120);
  near(g.cur.x, 250, 'cur x'); near(g.cur.y, Yf(25), 'cur y'); assert.equal(g.cur.kinetic, false);
  near(g.muN.y, Yf(39.24), 'muN y'); assert.equal(g.muN.off, false); assert.equal(g.muN.text, nb('μN = 39.2~N'));
  near(g.muK.y, Yf(29.43), 'mu_k N y'); assert.equal(g.muK.text, nb('μₖN = 29.4~N'));
  assert.deepEqual(g.grid, [100, 200, 300, 400, 500]);
});


test('kinetic-dot: while slipping the current point is at mu_k N and marked kinetic', () => {
  const g = graphView({ t: 50, mu: 0.4 }, SLIP, [], 600);
  near(g.cur.x, 500, 'x'); near(g.cur.y, Yf(29.43), 'y'); assert.equal(g.cur.kinetic, true);
});

test('wall-dot: at the wall the point is static friction at its maximum', () => {
  const g = graphView({ t: 45, mu: 0.4 }, WALL, [], 600);
  near(g.cur.y, Yf(39.24), 'y'); assert.equal(g.cur.kinetic, false);
});

test('dots: the trace is drawn on the same scale as the current point', () => {
  const tr = traceAdd(traceAdd([], { t: 10, mu: 0.4 }, REST), { t: 50, mu: 0.4 }, SLIP);
  const g = graphView({ t: 50, mu: 0.4 }, SLIP, tr, 300);
  assert.equal(g.dots.length, 2);
  near(g.dots[0].x, 50, 'x0'); near(g.dots[0].y, Yf(10), 'y0'); assert.equal(g.dots[0].kinetic, false);
  near(g.dots[1].x, 250, 'x1'); assert.equal(g.dots[1].kinetic, true);
});

test('dedupe: adding the same state twice keeps one point; the input trace is not changed', () => {
  const a = traceAdd([], { t: 10, mu: 0.4 }, REST);
  const b = traceAdd(a, { t: 10, mu: 0.4 }, REST);
  assert.equal(b.length, 1); assert.equal(a.length, 1);
  assert.deepEqual(b[0], { t: 10, f: 10, kinetic: false });
  const c = traceAdd(b, { t: 11, mu: 0.4 }, REST);
  assert.equal(c.length, 2); assert.equal(b.length, 1, 'pure');
});

test('cap-400: 450 different points keep the newest 400', () => {
  let tr = [];
  for (let i = 0; i < 450; i++) tr = traceAdd(tr, { t: i / 10, mu: 0.8 }, REST);
  assert.equal(tr.length, 400);
  near(tr[0].t, 5, 'oldest kept'); near(tr[399].t, 44.9, 'newest');
});

test('trace-kept: with mu fixed the trace is kept from state to state; only Reset (no previous state) starts a new one', () => {
  assert.equal(traceKeep({ t: 25 }, { t: 30 }), true);
  assert.equal(traceKeep(null, { t: 25 }), false);
});

test('dedupe-whole-trace: a point already anywhere in the trace is not added again (replays add nothing)', () => {
  const REST0 = MOTION_START;
  let tr = traceAdd([], { t: 10 }, REST0);
  tr = traceAdd(tr, { t: 11 }, REST0);
  tr = traceAdd(tr, { t: 10 }, REST0);
  assert.equal(tr.length, 2);
});

test('nothing leaves the box: every point and line is within 0..width and 0..120 over the input grid', () => {
  for (let t = 0; t <= 60; t += 2.5) for (const mu of [0.1, 0.4, 0.62, 0.8]) for (const m of [REST, SLIP, WALL]) {
    const g = graphView({ t, mu }, m, [], 600);
    for (const p of [g.cur]) { assert.ok(p.x >= 0 && p.x <= 600 && p.y - 9 >= 0 && p.y + 9 <= 120, `${t} ${mu} ${m.mode}: the whole point stays in the box`); }
    assert.ok(g.muN.y >= 0 && g.muN.y <= 120 && g.muK.y >= 0 && g.muK.y <= 120);
  }
});

import { bareNumbers, plainSpaceNumbers } from './unit-rule.js';
import { STATE_MOTIONS } from './grid.js';
test('graph labels: every number carries its unit with a no-break space, over every state of the grid', () => {
  let n = 0;
  for (const { s, m } of STATE_MOTIONS) {
    const g = graphView(s, m, [], 600);
    for (const t of [g.muN.text, g.muK.text]) {
      assert.deepEqual(bareNumbers(t), [], t); assert.deepEqual(plainSpaceNumbers(t), [], t); n++;
    }
  }
  assert.ok(n > 100, `only ${n} labels linted`);   // one input (T) in this variant
});

test('label positions: both labels stay inside the 120-unit box and never overlap, for every mu', () => {
  for (let k = 10; k <= 80; k++) {
    const mu = k / 100;
    for (const m of [REST, SLIP, WALL]) {
      const g = graphView({ t: 30, mu }, m, [], 600);
      for (const y of [g.muN.labelY, g.muK.labelY]) assert.ok(y - 12 >= 0 && y + 3 <= 120, `mu ${mu}: label baseline ${y}`);
      assert.ok(Math.abs(g.muK.labelY - g.muN.labelY) >= 15, `mu ${mu}: labels ${g.muN.labelY} / ${g.muK.labelY}`);
    }
  }
  const g = graphView({ t: 30, mu: 0.4 }, REST, [], 600);
  near(g.muN.labelY, g.muN.y - 4, 'muN label just above its line');
  near(g.muK.labelY, g.muK.y + 14, 'mu_k N label just below its line');
});

test('wall-not-traced: while B rests against the wall no dot is added (only the current point shows there)', () => {
  const tr = traceAdd([], { t: 50, mu: 0.4 }, SLIP);
  assert.equal(traceAdd(tr, { t: 50, mu: 0.4 }, WALL).length, 1);
  assert.equal(traceAdd(tr, { t: 60, mu: 0.4 }, WALL).length, 1);
  assert.equal(traceAdd([], { t: 20, mu: 0.4 }, WALL).length, 0);
});

// ---- kinetic friction only once T exceeds the static limit (Todd, 2026-11-29) -----------------------------------------
test('muK-hidden-below-limit: the mu_k N line shows only while T > mu N', () => {
  assert.equal(graphView({ t: 25, mu: 0.4 }, REST, [], 600).muK.show, false);
  assert.equal(graphView({ t: 0.4 * 98.1, mu: 0.4 }, REST, [], 600).muK.show, false, 'T = mu N is not above it');
  assert.equal(graphView({ t: 50, mu: 0.4 }, SLIP, [], 600).muK.show, true);
  assert.equal(graphView({ t: 35, mu: 0.4 }, SLIP, [], 600).muK.show, false, 'T lowered mid-slide');
});

test('no-kinetic-dots-below-limit: a slide with T at or below mu N adds no dot', () => {
  assert.equal(traceAdd([], { t: 35, mu: 0.4 }, SLIP).length, 0);
  assert.equal(traceAdd([], { t: 50, mu: 0.4 }, SLIP).length, 1);
  assert.equal(traceAdd([], { t: 35, mu: 0.4 }, REST).length, 1, 'static dots are unaffected');
});
