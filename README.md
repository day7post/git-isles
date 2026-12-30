<p align="center">
  <a href="https://day7post.github.io/git-isles/?lang=en"><img src="docs/day.webp" alt="GitIsles drawing its own source tree. Nine islands around a red and white lighthouse, with a timeline below." width="100%"></a>
</p>

# GitIsles · 码屿

**Sail through the history of a codebase.** Folders become islands. Files become buildings. Every commit leaves a different skyline.

[**Open the live map ↗**](https://day7post.github.io/git-isles/?lang=en) · [简体中文](docs/zh.md) · [2D chart](https://day7post.github.io/git-isles/?view=chart&lang=en) · [Snapshot format](docs/format.md) · [Build status](https://github.com/day7post/git-isles/actions/workflows/pages.yml)

## A first voyage

The map opens on the very repository you're reading. Each release rebuilds that view from Git. Drag the timeline all the way back, then press **Space** to watch the islands fill up.

1. Press **/** and search for `app/main.ts`. Pick a bar in its history to jump to that snapshot.
2. Select an island name to browse that directory. Roof color tells you the file type. Height follows byte size on a logarithmic scale.
3. Press **N** to light the windows, **H** to hide the controls, and **Esc** to bring them back. Save your view as a PNG postcard.

[![Night watch, with a rotating lighthouse and illuminated windows](docs/night.webp)](docs/voyage.webp)

[Watch the orbit in motion · animated WebP](docs/voyage.webp) · [See the mobile file inspector](docs/phone.webp)

**Change the weather.** Press **W** for clear skies, rain or snow. Watch the wake behind each sailboat in daylight, then turn on the beacon with **N**. Snow collects on roof ridges, leaving the file type visible. Try [a rainy crossing](https://day7post.github.io/git-isles/?weather=rain&lang=en) or [a winter night](https://day7post.github.io/git-isles/?weather=snow&night=1&lang=en).

## Bring a repository

| Source | What you get |
| --- | --- |
| **Open repo** → `owner/repo` | Public GitHub tree. Tick recent history for up to eight snapshots. |
| Drop a folder or a standard UTF-8 ZIP | One local snapshot, without uploading your files or extracting the ZIP. |
| Drop a `.isles.json` file | Replay up to 64 frames, including offline. |
| **… → Download offline app** | A single HTML file with the renderer, fonts and this example embedded. Open it directly in a modern browser. |

For a longer history, use Node.js 24+ and Git in a checkout of GitIsles. This command needs no installed npm packages.

```sh
node tools/snapshot.mjs /path/to/your/repository voyage.isles.json 32
```

The CLI reads tracked paths and sizes along the first-parent chain. It works with private repositories on your machine and when GitHub's anonymous API is rate-limited. The app never needs an access token. **Check paths and project names before sharing** a snapshot. Postcards include the project name.

### When the public API is busy

GitIsles shows GitHub’s retry time when available. A connection failure gets one retry for the interrupted request. Use the ZIP link for a single frame, or run the following from a GitIsles checkout with a signed-in [GitHub CLI](https://cli.github.com/manual/gh_api) for recent history.

```sh
node tools/public.mjs day7post/git-isles voyage.isles.json --recent
```

Drop the output on the map. This one-shot command checks that the repository is public and uses your local `gh` session. No server or browser token is involved. Omit `--recent` for the latest tree only. See [GitHub’s rate-limit guide](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

## How to read the map

- **A stable address.** The layout uses the union of paths across the selected history. A building can disappear and return to the same lot. Changing scope or orientation can redraw the layout.
- **A bounded skyline.** Above 12 groups, smaller folders share the last island. Above 28 lots per island, buildings hold groups of files. Search and the inspector still show individual paths.
- **Compare any two snapshots.** Click the commit above the slider. Choose **From** and **To**, then swap them to reverse the comparison. The panel lists additions, removals, size changes and the net byte difference. Same-size edits are invisible. Renames appear as removal and addition.
- **A second renderer.** Without WebGL2, the Canvas chart uses the same addresses, timeline, search and exports. The map respects reduced motion.

Drag to orbit, use the wheel or pinch to zoom, and Shift-drag or move two fingers to pan. The arrow keys rotate, **+ / −** zoom, **[ / ]** step through history and **R** resets the view. Press **?** for the guide.

### A second way to sail

Press **M** to switch between the miniature and the illustrated chart, even with a file open. Both trace the same coastline. The dotted line marks the fleet’s route, computed from the outermost points of the islands with room for docks. If the GPU context disappears, the chart takes over in place.

[![The same repository on a nautical chart with a dotted sailing route](docs/chart.webp)](https://day7post.github.io/git-isles/?view=chart&lang=en)

## Build it

```sh
git clone https://github.com/day7post/git-isles.git
cd git-isles
npm ci --ignore-scripts
npm run dev
```

Open [localhost:5188](http://127.0.0.1:5188/). Run `npm run build` to generate `dist/index.html`. Use a full clone for the complete demo history.

| Check | Command |
| --- | --- |
| TypeScript and generated property tests | `npm run check` and `npm test` |
| Browser flows after a build | `npm run smoke` with Playwright Chromium, or set `BROWSER` to `chrome` or `msedge` |
| Lookup benchmark and browser frame timings | `npm run bench` and `npm run profile` |
| Production bundle comparison | `node tools/build.mjs --audit` |

The data pipeline lives in [sources](sources) and [atlas](atlas). The [world](world) renderer batches geometry, instances the buildings and shares the same camera math with the chart. [The interface](app) is plain TypeScript and CSS.

[Read the engineering notes](docs/engineering.md) for the layout and sailing proofs, failure cases and reproducible performance measurements.

[MIT](LICENSE) · Built with [Three.js](https://threejs.org/) and [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans). Third-party license notices travel with the HTML.
