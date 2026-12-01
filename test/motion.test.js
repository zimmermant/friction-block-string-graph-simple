import { test } from 'node:test';
import assert from 'node:assert/strict';
import { W, normalForce, frictionMax, kineticFriction, forces } from '../src/physics.js';
import { MOTION_START, X_WALL, HOLD_S, motionCheck, motionStep, motionCancelHold } from '../src/motion.js';

// Hand-derived at mu = 0.40: N = W = 98.1 N, f_max = 39.24 N, mu_k N = 0.75 * 0.40 * 98.1 = 29.43 N.
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);
const at = (t) => ({ t });   // mu is fixed at 0.40 in this variant: the inputs are only { t }

test('physics: N = W on level ground, f_max = mu N, kinetic = 0.75 mu N', () => {
  near(W, 98.1, 'W');
  near(normalForce(at(0)), 98.1, 'N');
  near(frictionMax(at(0)), 39.24, 'f_max');
  near(kineticFriction(at(0)), 29.43, 'mu_k N');
});

test('at-rest-f-equals-T: static friction is whatever balances the pull', () => {
  const F = forces(at(25), MOTION_START);
  near(F.f, 25, 'f'); near(F.NC, 0, 'NC'); assert.equal(F.kinetic, false);
  near(F.T, 25, 'T'); near(F.fmax, 39.24, 'fmax'); near(F.N, 98.1, 'N');
});

test('slips-past-limit: T above mu N starts a slide; T equal to mu N still holds', () => {
  assert.equal(motionCheck(at(39.5), MOTION_START).mode, 'slip');
  assert.equal(motionCheck(at(39.24), MOTION_START).mode, 'rest');
});

test('kinetic-value: while slipping, f = mu_k N whatever T is', () => {
  const m = { mode: 'slip', x: 0.5, v: 1 };
  const F = forces(at(50), m);
  near(F.f, 29.43, 'f'); assert.equal(F.kinetic, true); near(F.NC, 0, 'NC');
});

test('wall-takes-excess: at the wall static friction is at its max and the wall takes the rest', () => {
  const F = forces(at(45), { mode: 'wall', x: X_WALL, v: 0 });
  near(F.f, 39.24, 'f'); near(F.NC, 5.76, 'NC'); assert.equal(F.kinetic, false);
});

test('wall-friction-falls-with-T: below mu N the wall pushes with zero force and f = T', () => {
  const F = forces(at(20), { mode: 'wall', x: X_WALL, v: 0 });
  near(F.f, 20, 'f'); near(F.NC, 0, 'NC');
});

test('mu-fixed: a mu in the state is ignored (friction is always 0.40)', () => {
  near(frictionMax({ t: 0, mu: 0.8 }), 39.24, 'f_max'); near(kineticFriction({ t: 0, mu: 0.1 }), 29.43, 'mu_k N');
});

test('t-drop-mid-slide: with the pull gone the block slows, never reverses, and comes to rest', () => {
  let m = { mode: 'slip', x: 0.3, v: 0.5 };
  let steps = 0;
  while (m.mode === 'slip' && steps < 10_000) {
    const v0 = m.v;
    m = motionStep(at(0), m, 1 / 60);
    assert.ok(m.v >= 0, 'velocity never negative');
    assert.ok(m.v <= v0, 'velocity never grows with no pull');
    steps++;
  }
  assert.equal(m.mode, 'rest'); near(m.v, 0, 'v');
});

test('reaches-wall: a hard pull slides the block into the wall, never past it', () => {
  let m = motionCheck(at(50), MOTION_START);
  let i = 0;
  for (; i < 600 && m.mode === 'slip'; i++) {
    m = motionStep(at(50), m, 1 / 60);
    assert.ok(m.x <= X_WALL, `x ${m.x} past the wall`);
  }
  assert.equal(m.mode, 'wall'); near(m.x, X_WALL, 'x'); near(m.v, 0, 'v'); assert.equal(m.hold, 0, 'the hold starts');
});

test('motion is pure: the input motion object is not changed', () => {
  const m = { mode: 'slip', x: 0.3, v: 0.5 };
  const copy = { ...m };
  motionStep(at(50), m, 1 / 60); motionCheck(at(50), m);
  assert.deepEqual(m, copy);
  assert.deepEqual({ ...MOTION_START }, { mode: 'rest', x: 0, v: 0, hold: null }); assert.ok(Object.isFrozen(MOTION_START));
});

// ---- replay at wall C (Todd: replay, keep T) ----------------------------------------------------------------------
const WALL0 = { mode: 'wall', x: X_WALL, v: 0, hold: 0 };
test('replay: 1.5 s at the wall, then back to the start with T unchanged, and it slides again', () => {
  assert.equal(HOLD_S, 1.5);
  let m = motionStep(at(50), WALL0, 1.49);
  assert.equal(m.mode, 'wall'); near(m.hold, 1.49, 'hold counts');
  m = motionStep(at(50), m, 0.02);
  assert.equal(m.mode, 'slip'); near(m.x, 0, 'back at the start'); near(m.v, 0, 'from rest'); assert.equal(m.hold, null);
});

test('replay-holds: if T now holds, the block comes back to rest at the start', () => {
  assert.deepEqual(motionStep(at(30), { ...WALL0, hold: 1.4 }, 0.2), { mode: 'rest', x: 0, v: 0, hold: null });
});

test('hold-cancel: a cancelled hold never replays; the block stays at the wall', () => {
  let m = motionCancelHold({ ...WALL0, hold: 0.7 });
  assert.equal(m.hold, null);
  for (let i = 0; i < 300; i++) m = motionStep(at(50), m, 1 / 60);
  assert.deepEqual(m, { mode: 'wall', x: X_WALL, v: 0, hold: null });
});

test('hold is pure: stepping a frozen holding state does not change it', () => {
  const h = Object.freeze({ ...WALL0, hold: 0.2 });
  motionStep(at(50), h, 0.1); motionCancelHold(h);
});
