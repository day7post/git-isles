# How GitIsles stays on course

[Open the map](https://day7post.github.io/git-isles/) · [Snapshot format](format.md) · [Tests](../test)

## A file needs one address

Moving a file when a neighbour disappears would make the timeline hard to read. [The planner](../atlas/plan.ts) takes the sorted union of all paths in the current folder across the selected frames. Each path belongs to exactly one first component. The first 11 groups keep their islands when the number of groups exceeds 12. All remaining paths share the last island.

For a group of `n` paths, set `m = min(28, n)`. Path `i` goes to lot `floor(i × m / n)`. The first index is zero, the last is `m − 1` and each step adds either zero or one. Every lot is used, every path has a single address, and no frame can require more than 336 buildings. This holds for a fixed history, folder and orientation. Count the paths to recover the file total.

[The house renderer](../world/houses.ts) reuses instanced geometry. The timeline caches the census per visited frame, discarding it when the layout changes. [The inspector](../atlas/history.ts) builds a path-to-size map on the first lookup for each frame. Frame objects are immutable by convention. A weak key lets the index expire with the imported data.

## Two endpoints, one comparison

Let `S(F)` be the sum of all byte sizes within scope in frame `F`. For each path exactly one of the following cases holds.

| A | B | Contribution to the result | Byte delta |
| --- | --- | --- | --- |
| absent | present | added | B |
| present | absent | removed | −A |
| present | present, unequal | resized | B − A |
| present | present, equal | omitted | 0 |
| absent | absent | omitted | 0 |

Thus `net(A,B) = S(B) − S(A)`. Reversing the endpoints negates the delta, and `net(A,B) + net(B,C) = net(A,C)`. Applying the path changes to A reconstructs B. A zero-byte file is present. Only a missing map entry yields `undefined`. A one-byte change remains visible when both formatted sizes round to the same string.

The [schema](../atlas/voyage.ts) admits at most 60,000 paths per frame and 2³⁶ bytes per file. Even the sum of two full frames is below 2⁵³. Integer arithmetic remains exact for totals, signed deltas and intermediate partial sums. Same-size edits are outside this model. [Generated checks](../test/plan.test.ts) cover reconstruction, conservation, reversed ranges, empty frames and grouping.

## Water between the islands

The planner places each new centre beyond the last intersection of its placement ray with every previous exclusion disk. For a centre projected onto the ray at distance `p`, transverse distance `q` and required separation `r`, that exit is `p + √(r² − q²)` when `|q| < r`. Taking the maximum preserves every earlier separation. Portrait layout applies the same construction on parallel lines. The extra gap is 1.6 world units. A coastline can extend less than 0.66 units beyond its disk.

The [fleet](../atlas/lane.ts) uses 128 unit normals. For each normal `u`, choose the support line `u·x = maxᵢ(u·cᵢ + rᵢ) + 2.72`. Neighbouring line intersections form its endpoints. By linearity every point `x` on the segment satisfies `u·(x − cᵢ) ≥ rᵢ + 2.72`. Its distance from each centre is at least that large. The [lane tests](../test/lane.test.ts) check the closest point on each segment, including points between vertices. Distance along the closed polyline wraps modulo its length.

[The camera](../world/camera.ts) clamps pitch to [0.26, 1.42] radians. At half-span `h` and pitch `p`, the view distance is at least `h cot(p) + 32`. The lowest parallel ray starts above water even at extreme zoom. [Camera tests](../test/camera.test.ts) trace all four corner rays and check the projection of selectable roofs.

## Failure cases worth preserving

| Reproduction | Contract and automated check |
| --- | --- |
| Drag the timeline, then press Space | [Keyboard tests](../test/browser.mjs) retain native slider arrows, allow playback and leave typing in search alone. A controlled clock checks either side of 1,350 ms. |
| Lose WebGL during a session | The shared camera, selection and frame survive a switch to Canvas. The browser suite also exercises single-frame archives and histories up to 64 frames. |
| Compare commits 1 and 2 without commit IDs | The UI counts from one and the model counts from zero. Browser tests choose option values explicitly and verify both endpoints after each swap. |
| Export many long Unicode paths | [Round-trip tests](../test/voyage.test.ts) use UTF-8 byte lengths. Downloads above the 32 MiB import budget are declined while the map stays usable. |
| Hit a quota or interrupt a tree request | [Transport tests](../test/transport.test.mjs) allow one retry of a transient GET and none after cancellation. An aborted import cannot install its result. |
| Import a ZIP with malformed metadata | [Source tests](../test/sources.test.ts) check a bounded central directory and arbitrary payload bytes. The importer never inflates an entry. |

Local imports use metadata only. The viewer contacts GitHub's API when a public project is requested. A public tree marked as truncated is rejected. The browser omits credentials, rejects redirects and constructs links only for repositories opened as public. A snapshot may still disclose a project name, paths, sizes, times and commit IDs. Review it before sharing.

## The weather leaves the data alone

Weather changes drawing state only. The 3D renderer moves 4,608 particles in one draw call and hides them during reflection passes. On the first snowfall it caches two ground palettes. The blend depends on height and upward surface normal, leaving sheer cliff faces uncovered. Thaw copies the original floats back into the same GPU attribute. [Generated tests](../test/weather.test.ts) exercise arbitrary freeze and thaw sequences. An independent strip of snow on each ridge leaves the language tint on the eaves.

Both renderers advance from the same clock. Pausing ambient motion stops wave, light, ship and precipitation time while preserving deliberate navigation and timeline controls.

## Reproduce the measurements

Recorded on [726a7db](https://github.com/day7post/git-isles/commit/726a7db32a80a3fed3053afa1093d4dd26c76476) with Node 24.22.1 and a Ryzen 9 8945HX. `npm run bench` checks identical outputs, warms up twice and reports medians across nine runs. The path and history timings below exclude index construction.

| Workload | Scan | Indexed | One-time setup |
| --- | ---: | ---: | ---: |
| 1,024 addresses in 30,000 files | 80.093 ms | 0.017 ms | 16.68 ms for the full plan |
| Size histories of 64 files across 300,000 records | 59.119 ms | 0.012 ms | 15.35 ms for the frame indexes |

Use these figures for repeated lookups only. For one lookup, building a new index may cost more than a scan. `npm run profile` measures complete visible frames and the synchronous work in the timeline input handler separately. On Edge with an RTX 5060 Laptop GPU, the 30,000-file scene ran at 60 fps at 1440 × 900 and in a simulated 390 × 844 viewport. Cached timeline updates took 0.5 ms at the median in both viewports. Hardware, browser and display refresh affect these results.

`node tools/build.mjs --audit` compares esbuild output with and without tree shaking and minification, including the demo data. The JavaScript went from 1,971,335 to 666,090 bytes (66.2% smaller). The standalone HTML contained 727,143 bytes. This measures delivered bytes. The repository was built from an empty directory and has no previous source tree against which to claim a 50% reduction in handwritten code.
