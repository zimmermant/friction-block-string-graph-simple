import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELDS, fieldNext, fieldSnap } from '../src/fields.js';
import { DEFAULTS, createState } from '../src/state.js';

// A value different from the field's default, and a raw value that is NOT on its grid (snapping must act on it).
const other = (f) => (f.default === f.max ? f.min : f.max);
const offGrid = (f) => f.min + f.step * 2.4;

test('the store starts at DEFAULTS, which is every field\'s default, and stores the inputs only', () => {
  assert.deepEqual(createState().getState(), DEFAULTS);
  assert.deepEqual(DEFAULTS, Object.fromEntries(FIELDS.map(f => [f.key, f.default])));
  assert.deepEqual(Object.keys(createState().getState()).sort(), FIELDS.map(f => f.key).sort());
});

test('getState returns a copy; mutating it does not change the store', () => {
  const st = createState();
  for (const f of FIELDS) {
    st.getState()[f.key] = other(f);
    assert.equal(st.getState()[f.key], f.default);
  }
});

test('subscribers get a copy of the new state', () => {
  const st = createState();
  let got = null;
  st.subscribe((s) => { got = s; });
  const f = FIELDS[0];
  st.setField(f.key, other(f));
  got[f.key] = 12345;
  assert.equal(st.getState()[f.key], other(f));
});

test('setField snaps through the field\'s own rule, field by field, leaving the others alone', () => {
  for (const f of FIELDS) {
    const st = createState();
    st.setField(f.key, offGrid(f), false);
    assert.equal(st.getState()[f.key], fieldSnap(f, offGrid(f)), f.key);
    for (const g of FIELDS) if (g !== f) assert.equal(st.getState()[g.key], g.default, `${f.key} moved ${g.key}`);
  }
});

test('setField passes the keyboard flag through (a nudge from 0 jumps, only for a field with snap)', () => {
  for (const f of FIELDS) {
    const st = createState();
    st.setField(f.key, 0, false);
    const from = st.getState()[f.key];
    st.setField(f.key, f.step / 2, true);
    assert.equal(st.getState()[f.key], fieldNext(f, from, f.step / 2, true), f.key);
  }
});

test('setField with an unknown key throws', () => {
  assert.throws(() => createState().setField('no-such-input', 1), /no input called/);
});

test('a no-change set does not notify; a change does; a snap back to the same value does not', () => {
  const st = createState();
  let calls = 0;
  st.subscribe(() => { calls++; });
  for (const f of FIELDS) st.setField(f.key, f.default);
  st.set({ ...DEFAULTS }); st.set({}); st.set();
  assert.equal(calls, 0);
  const f = FIELDS[0];
  st.setField(f.key, other(f));
  assert.equal(calls, 1);
  st.setField(f.key, other(f) + (other(f) === f.max ? -f.step / 4 : f.step / 4));   // snaps to the same value: no change
  assert.equal(calls, 1);
});

test('a batch (presets) notifies once, snaps each field, and keeps the fields it lacks', () => {
  const st = createState();
  let calls = 0;
  st.subscribe(() => { calls++; });
  st.set(Object.fromEntries(FIELDS.map(f => [f.key, offGrid(f)])));
  assert.equal(calls, 1);
  for (const f of FIELDS) assert.equal(st.getState()[f.key], fieldSnap(f, offGrid(f)), f.key);
  if (FIELDS.length > 1) {
    const [a, ...rest] = FIELDS;
    const before = st.getState();
    st.set({ [a.key]: other(a) });
    assert.equal(st.getState()[a.key], other(a));
    for (const g of rest) assert.equal(st.getState()[g.key], before[g.key], 'a field the batch lacks is kept');
  }
});

test('unsubscribe stops notifications; reset restores the defaults with one notification', () => {
  const st = createState();
  const f = FIELDS[0];
  let calls = 0;
  const off = st.subscribe(() => { calls++; });
  st.setField(f.key, other(f));
  off();
  st.setField(f.key, f.default);
  assert.equal(calls, 1);
  st.subscribe(() => { calls++; });
  for (const g of FIELDS) st.setField(g.key, other(g));
  const n = calls;
  st.reset();
  assert.deepEqual(st.getState(), DEFAULTS);
  assert.equal(calls, n + 1);
});

// ---- pin: snap to a value computed from the other inputs (friction kit extension) ---------------------------------
import { fieldPin } from '../src/fields.js';
import { controlsView } from '../src/controls.js';
const tField = FIELDS.find(f => f.key === 't');

test('pin-snaps-to-fmax: a T within 0.75 N of f_max = mu N lands exactly on it', () => {
  const st = createState();
  st.setField('t', 39);
  assert.ok(Math.abs(st.getState().t - 39.24) < 1e-9, String(st.getState().t));
  assert.ok(controlsView(st.getState()).atPin.t);
});

test('pin-zone-edge: just outside the zone the slider value stands', () => {
  const st = createState();
  st.setField('t', 38);
  assert.equal(st.getState().t, 38);
  assert.equal(fieldPin(tField, 38.4, { t: 38.4, mu: 0.4 }), 38.4);
  assert.ok(Math.abs(fieldPin(tField, 38.5, { t: 38.5, mu: 0.4 }) - 39.24) < 1e-9, 'inside the zone');
});

test('pin-fixed: with mu fixed the pin is always 39.24 N and stays lit', () => {
  const st = createState();
  st.setField('t', 39);
  assert.ok(Math.abs(st.getState().t - 39.24) < 1e-9);
  assert.equal(controlsView(st.getState()).atPin.t, true);
});

test('keyboard-leaves-pin: a key press from the pinned value steps to the grid just outside the zone', () => {
  const st = createState();
  st.setField('t', 39);
  st.setField('t', 39.5, true);
  assert.equal(st.getState().t, 40);
  st.setField('t', 39);                 // a drag back pins again
  st.setField('t', 39, true);           // key down from the pin
  assert.equal(st.getState().t, 38.0);
});

test('preset-pins: a batch pins T to f_max = 39.24 N like the slider', () => {
  const st = createState();
  st.set({ t: 39.5 });
  assert.ok(Math.abs(st.getState().t - 39.24) < 1e-9, JSON.stringify(st.getState()));
});

test('reset-returns-to-loaded: a store made with initial values resets to them, not to the defaults', () => {
  const st = createState({ t: 50 });
  st.setField('t', 10);
  st.reset();
  assert.deepEqual(st.getState(), { t: 50 });
});
