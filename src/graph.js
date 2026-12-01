import { unitText } from './fields.js';
import { forces, frictionMax, kineticFriction } from './physics.js';
import { forceText } from './controls.js';
import { el, clear, text, COLORS } from './svg.js';

// The friction graph: f against T, traced as T changes. Pure geometry; app.js keeps the trace (history, like the motion
// state) and draws what graphView returns. The T axis has the tension slider's scale and the graph its width, so the
// current point sits above the thumb. f never exceeds 60 N here (at rest f = T <= 60 N, slipping f = mu_k N <= 0.75 x
// 0.8 x 98.1 N = 58.9 N, at the wall f = min(T, mu N)), so 0-60 N holds every point; a mu N line above 60 N is clamped to the top edge and says so.
export const GRAPH_H = 120;          // units (px) tall
export const GRAPH_TMAX = 60;        // N, the tension slider's maximum
export const GRAPH_FMAX = 60;        // N
export const TRACE_MAX = 400;        // dots kept
export const GRAPH_PAD = 9;          // margin top and bottom inside the box: a point is r 7 plus a 2-unit ring

// Adds the state's point { t, f, kinetic } unless the trace already has it (a replay repeats the same points); keeps the
// newest TRACE_MAX. Pure.
// Nothing is added while B rests against the wall (Todd): there static friction sits at muN for any larger T, and a flat
// line of dots above mu_k N would read as static friction holding beyond its limit. The current point still shows it.
// Kinetic dots are added only while T > muN (Todd): a slide continuing after T is lowered shows only the current point.
export function traceAdd(trace, s, m) {
  if (m.mode === 'wall') return trace.slice();
  const F = forces(s, m), p = { t: s.t, f: F.f, kinetic: F.kinetic };
  if (p.kinetic && !(s.t > frictionMax(s))) return trace.slice();   // kinetic friction is plotted only while T > muN
  if (trace.some(q => q.t === p.t && q.f === p.f && q.kinetic === p.kinetic)) return trace.slice();
  const out = [...trace, p];
  return out.length > TRACE_MAX ? out.slice(out.length - TRACE_MAX) : out;
}

// With mu fixed the trace is kept from state to state, through replays; only Reset (no previous state) starts a new one.
export function traceKeep(prev, s) {
  return prev !== null && prev !== undefined;
}

// Geometry for a graph `width` units wide: grid lines every 10 N, the mu N and mu_k N lines with their labels, the trace
// dots and the current point.
export function graphView(s, m, trace, width) {
  const X = (t) => t / GRAPH_TMAX * width;
  const Y = (f) => GRAPH_PAD + (GRAPH_H - 2 * GRAPH_PAD) * (1 - Math.min(f, GRAPH_FMAX) / GRAPH_FMAX);
  const F = forces(s, m), fmax = frictionMax(s), fk = kineticFriction(s), off = fmax > GRAPH_FMAX;
  // Label baselines: mu N's just above its line (just under the top edge when the line is at the top), mu_k N's just below
  // its own line (mu_k N < mu N, so it is the lower line), at least 16 under mu N's label and never below 117.
  const nY = Y(fmax), kY = Y(fk);
  const nLabel = nY >= 16 ? nY - 4 : 14;
  const kLabel = Math.min(117, Math.max(kY + 14, nLabel + 16));
  const grid = [];
  for (let t = 10; t < GRAPH_TMAX; t += 10) grid.push(X(t));
  return {
    width, height: GRAPH_H, grid,
    muN: { y: nY, labelY: nLabel, off, text: `μN = ${unitText(forceText(fmax), 'N')}${off ? ' (off the graph)' : ''}` },
    muK: { y: kY, labelY: kLabel, show: s.t > fmax, text: `μₖN = ${unitText(forceText(fk), 'N')}` },
    dots: trace.map(p => ({ x: X(p.t), y: Y(p.f), kinetic: p.kinetic })),
    cur: { x: X(s.t), y: Y(F.f), kinetic: F.kinetic }
  };
}

// Draws a graphView into the <svg>: background, grid, the mu N and mu_k N lines and labels, the trace dots, the current
// point. `pinOn` lights the mu N label while T sits on the pin. Labels are built from our own formatted numbers only.
export function renderGraph(svg, g, pinOn) {
  clear(svg);
  svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
  el('rect', { class: 'bg', x: 0, y: 0, width: g.width, height: g.height, fill: '#f6f7f9', stroke: '#cfd5dd' }, svg);
  for (const x of g.grid) el('line', { class: 'grid', x1: x, y1: 0, x2: x, y2: g.height, stroke: '#e3e7ec' }, svg);
  text(svg, 4, 13, 'f (N)', { size: 12, fill: COLORS.muted }).setAttribute('class', 'ylab');   // the T axis is the slider below
  el('line', { class: 'mun', x1: 0, y1: g.muN.y, x2: g.width, y2: g.muN.y, stroke: COLORS.ink, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, svg);
  if (g.muK.show) el('line', { class: 'muk', x1: 0, y1: g.muK.y, x2: g.width, y2: g.muK.y, stroke: COLORS.fk[1], 'stroke-width': 1.2, 'stroke-dasharray': '2 4' }, svg);
  const mn = text(svg, g.width - 4, g.muN.labelY, g.muN.text, { size: 12, anchor: 'end' });
  mn.setAttribute('class', `mun-label${pinOn ? ' on' : ''}`);
  if (g.muK.show) {
    const mk = text(svg, g.width - 4, g.muK.labelY, g.muK.text, { size: 12, anchor: 'end', fill: COLORS.fk[1] });
    mk.setAttribute('class', 'muk-label');
  }
  for (const d of g.dots) {
    el('circle', { class: `dot ${d.kinetic ? 'kinetic' : 'static'}`, cx: d.x, cy: d.y, r: 2.6, fill: d.kinetic ? COLORS.fk[0] : COLORS.fs[0], opacity: 0.8 }, svg);
  }
  el('circle', { class: `cur ${g.cur.kinetic ? 'kinetic' : 'static'}`, cx: g.cur.x, cy: g.cur.y, r: 7,
    fill: g.cur.kinetic ? COLORS.fk[1] : COLORS.fs[1], stroke: '#ffffff', 'stroke-width': 2 }, svg);
}
