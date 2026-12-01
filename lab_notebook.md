# Lab notebook — Block pulled by a string: friction graph (simplified)

## 2026-12-01 — Built, verified, reviewed

**Summary.** Built natively from the plan's task for this variant. Tests: # pass 202, # fail 0, # skipped 13. Browser harness (`tools/browser-harness.js`, fixed-size iframes because the Browser pane was hidden) at 1280×720 and 800×750: sweep 0 violations, sensitivity flagged, budget ok, query probes 0 violations; re-run after the final-review fixes, still clean. Screenshots checked: rest, sliding, at the wall/stop with the hand.

**Decisions (rulings, cost if wrong in the plan ledger).**
- μ fixed at 0.40 (μₖ = 0.30); the force is the only input; the calculation panel and panel.js are gone; `forceText` moved to controls.js. A small "μ = 0.40 (fixed)" line heads the controls (spec silent: students lose the μ readout with the slider).
- Replay (Todd: "Replay, keep T"): arrival at a wall/stop starts `hold: 0`; after `HOLD_S = 1.5` s `motionStep` returns `motionCheck(s, MOTION_START)`, so the slide repeats with the force unchanged. Slider input calls `motionCancelHold` (the object stays); Reset sets `MOTION_START` first, so no replay fires. The status is `aria-busy` while sliding or holding (a replay can loop forever).
- Old links: `parsePresets` collects `mu`/`theta` keys into `fixed`; `describePresets` appends "Fixed here: … (the link's value is not used)". The note survives the pin (`presetsPinned` copies `fixed`).
- Hand: a Codex image (`assets/hand_*.webp`, source in `assets/source/`), class `vb` (decoration), clipped to the scene; it does not grow with the force.
- Harness: `calcId` points at #controls (no calculation); `drive()` settles each state (`__friction.settle()`), so walls/stops are measured with the replay pending.
- Mutation rows: the kit's multi-field store rows (and the allow-list row where the allow-list is empty) are equivalent mutations with one input, and were dropped.
- Physics, motion, presets, scene, fields and state (and their tests) are byte-identical to `../friction_block_string_simple`: the originals' files were identical.
- Graph: `traceKeep` no longer depends on μ (only Reset clears the trace); `traceAdd` drops a point the trace already has anywhere, so replays add nothing (tested over 20 cycles). The original's "μN above 60 N / off the graph" rows were dropped (unreachable at μN = 39.2 N).
- Wall C at x 280, a 10-unit curb, as in the block variant.

**Problems and fixes.** Inherited tests that read the calculation or varied μ/θ were rewritten for the fixed values; the units lint floors recalibrated (no calculation source). A first strict mutation audit of the block variant missed 7 rows: 5 equivalent with one input (dropped), 2 real gaps closed with tests (`hand-follows-string`, `fixed-note-survives-pin`); 4 unreached tests got rows. The final review (fresh Opus reviewer, all four variants): no critical issues; fixed the incline's rope stub over B at stop C and the block sims' rope tail touching the curb.

**Deferred minors (final review).** Ladder: the palm's heel sits under curb C at stop C; "μ = 0.40 at A" (link note) vs "μ_A = 0.40 (fixed)" (controls); a stale "P and mu unchanged" comment. All: an old link whose μ equals 0.40 still gets the "Fixed here" note. Block sims: an extra `<defs>` for the clip path.

**Open.** The final strict mutation audit was still running at publish time (Todd asked to publish all four); its result goes in the next entry. Not tried: Firefox, Safari, a real Canvas iframe.

## 2026-12-01 — Start

**Summary.** Simplified variant of `../friction_block_string_graph` (copied from its main at e0e6629): the tension is the only control, μ fixed at 0.40, no worked calculation, replay at wall C, a Codex hand pulling the string; the f-vs-T graph keeps its trace across replays. Spec and plan: `../friction_tutorial/docs/superpowers/specs/2026-12-01-simplified-variants-design.md`, `../friction_tutorial/docs/superpowers/plans/2026-12-01-simplified-variants.md`. Shares its physics, motion, presets, scene and fields with `../friction_block_string_simple` (the originals' files were identical).

**Open.** Everything in the plan's Task 2.
