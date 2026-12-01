import { FIELDS } from './fields.js';
import { createState } from './state.js';
import { createScene } from './scene.js';
import { createControls, statusView, controlsView, forceText } from './controls.js';
import { graphView, renderGraph, traceAdd, traceKeep } from './graph.js';
import { forces } from './physics.js';
import { parsePresets, describePresets, presetsPinned } from './presets.js';
import { MOTION_START, motionCheck, motionStep, motionCancelHold } from './motion.js';

const APP_TITLE = 'Block pulled by a string: friction graph';
const ANIM_SPEED = 1;          // real time: a 2 m slide takes about 1.4-2 s, slow enough to watch (4 made it 0.35 s)
const ANIM_DT_MAX = 0.05;      // s of real time per frame at most (a hidden tab resumes without a jump)

// Everything is looked up by id here, once. The input (T) lives in the store; the block's history (rest, slipping,
// against the wall, a replay pending) lives in `motion`, stepped by an animation frame loop while B slides or holds.
function appStart() {
  document.title = APP_TITLE;
  const $ = (id) => document.getElementById(id);

  // Presets from the link: the store starts from (and resets to) the link's values over the defaults.
  const presets = parsePresets(location.search);
  const state = createState();
  state.set(presets.values);
  const loaded = state.getState();
  const store = createState(loaded);
  const note = describePresets(presetsPinned(presets, loaded));   // the note shows the values the page uses
  const link = $('from-link');
  link.textContent = note;            // text only: the link's own text can never become markup
  link.hidden = note === '';

  const scene = createScene($('fig'));
  const parts = { reset: $('reset'), sliders: {}, readouts: {}, zeros: {}, marks: {} };
  for (const f of FIELDS) {
    parts.sliders[f.key] = $(`${f.id}-slider`);
    parts.readouts[f.key] = $(`${f.id}-readout`);
    if (f.snap) parts.zeros[f.key] = $(`${f.id}-zero`);
    if (f.mark) parts.marks[f.key] = $(`${f.id}-mark`);
  }
  const controls = createControls($('controls'), store, parts);
  const g = { readout: $('f-readout'), graph: $('fgraph'), status: $('status') };
  let trace = [], traced = null;       // the f-vs-T trace (history, like motion) and the inputs it belongs to

  let motion = motionCheck(loaded, MOTION_START);
  let frame = null, last = null;
  const moving = () => motion.mode === 'slip' || (motion.mode === 'wall' && motion.hold !== null);

  function draw() {
    const s = store.getState();
    scene.render(s, motion);
    controls.render(s);
    const st = statusView(motion);
    if (!traceKeep(traced, s)) trace = [];
    trace = traceAdd(trace, s, motion);
    traced = s;
    const rect = typeof g.graph.getBoundingClientRect === 'function' ? g.graph.getBoundingClientRect() : null;
    const width = rect && rect.width > 0 ? rect.width : Number(g.graph.getAttribute('data-width')) || 600;
    const gv = graphView(s, motion, trace, width);
    renderGraph(g.graph, gv, controlsView(s).atPin.t === true);
    g.readout.textContent = forceText(forces(s, motion).f);
    if (g.status.textContent !== st.text) g.status.textContent = st.text;
    g.status.setAttribute('class', `status ${st.cls}`);
    g.status.setAttribute('aria-busy', String(moving()));   // a replay can loop forever: announce where it settles
  }

  function tick(now) {
    frame = null;
    if (!moving()) { last = null; return; }
    const dt = last === null ? 0 : Math.min(ANIM_DT_MAX, (now - last) / 1000);
    last = now;
    motion = motionStep(store.getState(), motion, dt * ANIM_SPEED);
    if (!moving()) last = null;
    draw();
    schedule();
  }
  function schedule() {
    if (moving() && frame === null && typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(tick);
  }
  function onInput() {
    motion = motionCheck(store.getState(), motionCancelHold(motion));   // the slider moved: no replay; B stays put
    draw();
    schedule();
  }

  store.subscribe(onInput);
  parts.reset.addEventListener('click', () => {
    motion = MOTION_START;
    trace = []; traced = null;
    store.reset();
    onInput();                         // also when reset changed no input: the block goes back to the start
  });

  // Test hook (tests and the browser harness only): run the slide to its end at once, in fixed 1/60 s steps. It stops at
  // the wall with the replay still pending (it does not run the hold).
  globalThis.__friction = {
    settle() {
      for (let i = 0; i < 100000 && motion.mode === 'slip'; i++) motion = motionStep(store.getState(), motion, 1 / 60);
      draw();
    }
  };

  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', draw);
  draw();
  schedule();
}

appStart();
