# Building Flint & Fission

Flint & Fission runs locally on macOS. Rust owns the simulation. The browser edition runs the same simulation as WebAssembly and draws the world with JavaScript. The build embeds the simulation, interface and art in one HTML file. No server or database is required.

## Static alpha

Complete the first build below. Use `mise run setup:browser` if the Playwright browser is missing.

| Task | Result |
|---|---|
| `mise run build:cloud` | Builds just the public site in `target/cloud/`. This directory is replaced on each build. |
| `mise run preview:cloud` | Serves the site at [localhost](http://127.0.0.1:8787/) until you press Ctrl+C. |
| `mise run check:scheduled` | Runs the complexity, waiver and external link checks. Lychee finds public Markdown links and curl checks them over HTTP or HTTPS. |
| `mise run check:phone` | Tests selection, orders, panning, pinch zoom and rotation in Chromium touch emulation. |
| `mise run check:cloud` | Tests a broken download, retry, audio decoding, the manual, a skirmish and save recovery over local HTTP. |
| `mise run check:cloudflare` | Runs the browser check and a pinned Wrangler dry run. No login or public upload is needed. |
| `mise run deploy:alpha` | Runs those checks and publishes the result. Use only when ready to make the game public. |
| `mise run verify:alpha` | Tests an existing release in a fresh Chromium profile without publishing or touching your browser saves. |

If a publisher blocks automated requests, open the page and check that it still supports the citation. Add only that exact URL to `scripts/restricted-links.txt` after verification. It still gets checked on every run. Only HTTP 403 and 429 become warnings for listed pages. A missing page still fails. A timeout or temporary server outage leaves the existing GitHub issue unchanged unless another link has a confirmed failure.

Set `ALPHA_URL` to the HTTPS origin printed by Wrangler. Set `ALPHA_REVISION` to the expected eight-character commit ID to reject an outdated or modified build. For example, after deploying the current checkout, run

```sh
ALPHA_URL=https://play.flintandfission.com ALPHA_REVISION=$(git rev-parse --short=8 HEAD) mise run verify:alpha
```

The check reports time until New game is enabled and asset bytes transferred by then on a cold and a repeat visit. It checks HTML revalidation, the no-transform policy that prevents automatic analytics injection, immutable asset headers, WebAssembly caching, audio, the manual and autosave recovery. It also accepts a loopback Wrangler preview such as `http://127.0.0.1:8788`. Python preview lacks the edge cache headers.

Authenticate Wrangler with the Cloudflare account that manages flintandfission.com. The game uses the custom domain `play.flintandfission.com`. Keep both `workers_dev` and `preview_urls` disabled so players only see the branded address. In automation, use a scoped Workers deployment token and account ID through the runner’s secret store. Keep credentials out of the repository and public build. Confirm the project name in `wrangler.jsonc` before publishing. Check the URL Wrangler returns, open the manual and reload a saved skirmish. The URL becomes part of the save location, so keep it stable. To roll back, restore the previous deployment from the Cloudflare dashboard.

Only static assets are configured. There is no Worker application, origin server, paid storage, custom domain or remote save service. Local preview uses Python and does not apply Cloudflare’s cache headers. The hosted site requires HTTPS for browser save IDs. Loopback HTTP also works.

## Marketing site and deployment

The public [home page](https://flintandfission.com/) is a separate static deployment. Its www alias redirects in the browser. The build reads the checked-in handbook and the valley artwork. Run `mise run preview:site` to preview it on port 8789, `mise run check:site` to check four screen widths and fourteen epochs, and `mise run verify:site` to check the live site through to a ready game. Use `mise run deploy:site` for a manual publication.

This copy has no automatic publishing job. The checked-in Wrangler examples reference the official domains. Before deploying your own instance, change both project names, routes, redirects, website links and live verification targets. Keep deployment credentials out of public builds. For local testing use the preview tasks above.

## First build

Install Git, the Xcode Command Line Tools for the native linker, and [mise](https://mise.jdx.dev/) 2026.10.7 or newer. Open a terminal at the repository root. Inspect [mise.toml](../mise.toml) before trusting the checkout.

```sh
mise trust
mise install --locked
mise run
mise run setup
mise run build:web
```

The first run prints `Flint & Fission | Prehistoric Age | 1 Settlement | 5 Citizens | No army`. Setup fetches locked Rust crates and prepares the documentation checker. The web build uses rustup to add the WebAssembly target if needed. Allow network access on the first build.

Open `target/FlintAndFission.html` in a browser. Run `mise run play` to rebuild and launch it in one step. To use the terminal version, run `mise run build` and then `mise run start`.

## Tools by workflow

| Work | Dependencies and outputs |
| --- | --- |
| Game | mise pins Rust, Python and the supporting tools in [mise.toml](../mise.toml) and [mise.lock](../mise.lock). Cargo reads [Cargo.lock](../Cargo.lock). The browser build uses the committed files in [assets](../assets). |
| Browser tests and captures | Run `mise run setup:browser` before the first art capture or handbook build. It installs packages from [package-lock.json](../package-lock.json) with npm and downloads Playwright's Chromium headless shell. The browser check also prepares these dependencies. |
| Handbook | Run `mise run manual` after a player-facing change. Commit [flint-and-fission.html](flint-and-fission.html) and [handbook-art](handbook-art) together. Share `target/FlintAndFission-handbook.html` if someone needs a single offline file. |
| Source art | Blender is optional. The authoring tasks use `/Applications/Blender.app/Contents/MacOS/Blender`. The current assets were developed with Blender 5.3.1. Blender runs the Python scripts with its own interpreter. |

Sculta was used for a wheel comparison. The game and all current tasks work without it.

## Where to change things

| Path | Responsibility |
| --- | --- |
| [src](../src) | Simulation, rules, tests and command handling. Start with [lib.rs](../src/lib.rs) for the game loop, [main.rs](../src/main.rs) for the terminal and [view.rs](../src/view.rs) for browser data. |
| [ui](../ui) | Browser controls, rendering and layout. [play.py](../scripts/play.py) inserts scripts and assets into [index.html](../ui/index.html). Register new browser modules in both places. |
| [art](../art) and [assets](../assets) | Modeling scripts, materials, handbook inputs and capture templates live in art. Runtime meshes, poses and textures live in assets. |
| [scripts](../scripts) and [examples](../examples) | Build scripts, test drivers and capture tools. Edit [handbook.html](../scripts/handbook.html) for prose and [manual.rs](../src/manual.rs) for game data. The [handbook builder](../scripts/handbook-build.cjs) assembles both editions. |
| [proofs](../proofs) and [quality](../quality) | Payment proofs, check definitions and component commands. See [architecture](../ARCHITECTURE.md) for dependency direction and [stack](stack.md) for implementation details. |
| [docs](.) | Player manual, development roadmap, experiments and design decisions. Keep local builds, editable scenes and temporary comparisons in the ignored `target/` directory. |

## Changing art

Use `mise run art:citizen` for poses and clothing, `mise run art:settlement` for building shells and masonry, and `mise run art:workshop` for the Workshop. The terrain bake, `mise run art:ground`, downloads source materials with curl and verifies the checksums in [ground.json](../art/ground.json). These tasks can overwrite tracked assets. Review the resulting changes before committing.

The repository stores Blender source scripts and material inputs in `art/` and game exports in `assets/`. Each modeling task also saves an editable scene under `target/art/`. Git ignores this directory. Save a copy of any hand edits before rebuilding a scene. To reproduce a change from a fresh checkout, update the source script and commit the matching exports.

| Task | Editable scene | Tracked game exports |
| --- | --- | --- |
| `mise run art:citizen` | `citizen.blend` | `citizen.json`, `workwear.png` |
| `mise run art:settlement` | `settlement.blend` | `settlement.json`, `masonry.png` |
| `mise run art:workshop` | `workshop.blend` | `workshop.json` |

Run `mise run art:readability` to check worker selection, the active Workshop and the camera at two window sizes. Run `mise run art:epochs` for a local comparison across ages. Open `target/art/epoch-audit.html` after it finishes. The HTML templates in [art](../art) power repeatable checks. Leave the resulting galleries out of Git.

## Before a pull request

1. Run `mise run doctor` to check the project layout. Use `mise tasks` to find the relevant workflow.
2. Run `mise run test`, `mise run smoke` and `mise run coverage`. The coverage task installs LLVM tools if needed. For browser changes run `mise run check:browser`. If the host restricts Chromium helper processes, set `CHROME_SHELL` to the absolute path of a local Chromium headless shell.
3. Compare the manual with the affected behavior. Follow the [verification guide](verification.md). The manual task checks both editions offline. Avoid running it alongside the browser check, which reinstalls Node dependencies.
4. Run `mise run check` for the pull request checks. This includes Kani proofs and an online OSV dependency scan. If a network check fails, rerun that task after restoring access. A failed lookup gives no assurance about vulnerabilities.
5. Run `mise run mutation` to compare the worktree with HEAD. CI measures HEAD. Inspect `report.json`, `metrics.json` and `summary.md` in `.artifacts/mutation/`. Mutation 0.0.7 reports file costs through `mutation query metrics --judge`. It calculates scores differently from 0.0.6, so compare changes using the same CLI version. The root `mutation.yml` excludes only the generated manual HTML and its artwork bundles. The handbook sources and tests stay in scope. Use `mise exec -- mutation query outline src/lib.rs` with the relevant source path to investigate a finding. See [Contributing](../CONTRIBUTING.md) for review expectations.
