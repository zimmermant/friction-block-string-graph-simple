import { MASS, frictionMax, kineticFriction } from './physics.js';

// The block's history, which the inputs alone cannot say: is B at rest, slipping, or resting against wall C?
// m = { mode: 'rest' | 'slip' | 'wall', x, v, hold }: x in m from the start position (the wall at X_WALL), v in m/s (>= 0:
// B only ever slides toward the wall), hold: seconds at the wall after sliding into it (null: no replay pending).
// Pure: every function returns a new object and never changes its argument.
export const X_WALL = 2.0;
export const MOTION_START = Object.freeze({ mode: 'rest', x: 0, v: 0, hold: null });
export const HOLD_S = 1.5;            // s at the wall before the replay (Todd: replay, keep T)

// After an input change: B at rest starts to slip when the pull exceeds what static friction can supply.
// T equal to mu N still holds (the limit is static).
export function motionCheck(s, m) {
  if (m.mode === 'rest' && s.t > frictionMax(s)) return { mode: 'slip', x: m.x, v: m.v, hold: null };
  return { ...m };
}

// One time step of a slide (dt in s): a = (T - mu_k N) / m. v never goes negative; when it reaches 0 with the pull
// within the static limit B is at rest again; reaching the wall stops B there.
// At the wall with a hold pending, HOLD_S later B is back at the start at rest, T unchanged, and re-checked: the same slide
// repeats until T changes.
export function motionStep(s, m, dt) {
  if (m.mode === 'wall' && m.hold !== null && m.hold !== undefined) {
    const hold = m.hold + dt;
    return hold >= HOLD_S ? motionCheck(s, MOTION_START) : { ...m, hold };
  }
  if (m.mode !== 'slip') return { ...m };
  const a = (s.t - kineticFriction(s)) / MASS;
  const v = Math.max(0, m.v + a * dt);
  const x = m.x + v * dt;
  if (x >= X_WALL) return { mode: 'wall', x: X_WALL, v: 0, hold: 0 };
  if (v === 0 && s.t <= frictionMax(s)) return { mode: 'rest', x, v: 0, hold: null };
  return { mode: 'slip', x, v, hold: null };
}

// The replay is cancelled (the slider moved during the hold): B stays at the wall.
export function motionCancelHold(m) {
  return { ...m, hold: null };
}
