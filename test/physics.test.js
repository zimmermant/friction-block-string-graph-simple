import test from 'node:test';
import assert from 'node:assert/strict';
import { W, MASS, KINETIC_RATIO, FORCE_DP, normalForce, frictionMax, kineticFriction } from '../src/physics.js';
import { MU } from '../src/physics.js';

// The fixed physics of the block (forces in every state are tested in test/motion.test.js).
test('fixed values: W = 98.1 N for m = 10 kg, mu_k = 0.75 mu, forces printed with 1 decimal', () => {
  assert.equal(W, 98.1); assert.equal(MASS, 10); assert.equal(KINETIC_RATIO, 0.75); assert.equal(FORCE_DP, 1);
});

test('mu-fixed: N = W, f_max = 0.40 W = 39.24 N and mu_k N = 29.43 N whatever the state says', () => {
  for (const mu of [undefined, 0.1, 0.8]) {
    assert.equal(normalForce({ t: 30, mu }), 98.1);
    assert.ok(Math.abs(frictionMax({ t: 0, mu }) - 39.24) < 1e-12);
    assert.ok(Math.abs(kineticFriction({ t: 0, mu }) - 29.43) < 1e-12);
  }
  assert.equal(MU, 0.4);
});
