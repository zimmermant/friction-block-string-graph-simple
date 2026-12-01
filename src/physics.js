// The physics of a block B pulled to the right by a string on a level floor, with a wall C at the end of its travel.
// Pure functions of the stored inputs s = { t, mu } (tension T in N, static coefficient mu) and of the motion state m
// (motion.js: rest, slipping, or resting against the wall). No DOM.
export const W = 98.1;               // weight of B in N (m = 10 kg), fixed
export const MASS = 10;              // kg
export const KINETIC_RATIO = 0.75;   // mu_k = 0.75 mu, fixed
export const FORCE_DP = 1;           // decimals printed for every force
export const MU = 0.4;               // the coefficient of friction, fixed in this simplified variant (no slider)

// Level floor: the normal force balances the weight.
export function normalForce(s) {
  return W;
}

// The largest static friction the floor can supply: f_max = mu N.
export function frictionMax(s) {
  return MU * normalForce(s);
}

// Kinetic friction while B slides: mu_k N.
export function kineticFriction(s) {
  return KINETIC_RATIO * MU * normalForce(s);
}

// Every force on B. f >= 0 is the size of the friction force, which points LEFT (against the pull) in every state of
// this simulation; NC is the push of wall C to the left (0 unless B rests against it).
// rest: f = T (equilibrium). slip: f = mu_k N. wall: static friction takes the load first, up to mu N; the wall takes
// any excess.
export function forces(s, m) {
  const T = s.t, N = normalForce(s), fmax = frictionMax(s);
  if (m.mode === 'slip') return { T, N, fmax, f: kineticFriction(s), NC: 0, kinetic: true };
  if (m.mode === 'wall') {
    const f = Math.min(T, fmax);
    return { T, N, fmax, f, NC: T - f, kinetic: false };
  }
  return { T, N, fmax, f: T, NC: 0, kinetic: false };
}
