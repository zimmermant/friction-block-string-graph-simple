# Block pulled by a string: friction graph (simplified)

**Live:** https://zimmermant.github.io/friction-block-string-graph-simple/dist/friction_block_string_graph_simple.html

A simplified version of [Block pulled by a string: friction graph](https://zimmermant.github.io/friction-block-string-graph/dist/friction_block_string_graph.html) for students: **the tension T is the only control**. A hand pulls the string; μ is fixed at 0.40 (μₖ = 0.30), there is no worked calculation, and the block replays its slide instead of stopping at the wall.

The graph plots friction f against T as T changes: f = T up to μN = 39.2 N (orange dots), then the kinetic value μₖN = 29.4 N while T > μN (purple). A slide ends at wall C, holds 1.5 s, and starts again from the left with T unchanged. The trace is kept through replays (a point already on it is not added again) and cleared only by Reset.

## Controls

| Control | What it does |
|---|---|
| **Tension T** | 0 to 60 N, step 0.5 N; the graph's T axis is the slider's scale. Moving it during the hold at the wall cancels the replay. |
| **Reset** | B back to the start, T back to its loaded value, the trace cleared. |

URL preset: `?t=50`. An old link with `mu=` gets a "Fixed here: μ = 0.40" note.

Open `dist/friction_block_string_graph_simple.html` in any browser: one self-contained file, no server, no network.

## Building and checking

- `npm test` (Node 22): physics, motion and replay, the scene and the hand, the presets note, unit lints, the template, the build.
- `node build.js`: writes `dist/friction_block_string_graph_simple.html` (one offline file, byte-reproducible, ≤ 250 KB).
- `tools/browser-harness.js`: layout checks in a real browser at 1280×720 and 800×750 (see the file's header).
- `node tools/mutations.mjs --coverage --strict`: the mutation audit (cap memory: `NODE_OPTIONS=--max-old-space-size=2048`).

The hand image was generated with Codex image generation; its source is in `assets/source/`.

## License

MIT (see `LICENSE`).
