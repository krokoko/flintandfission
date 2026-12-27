// Synthetic render workload in an isolated offline page. Never save the fixture.
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs/promises");
const assert = require("node:assert/strict");

async function study(page, rigged) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("about:blank");
  await page.goto(pathToFileURL("target/FlintAndFission.html").href + (rigged ? "" : "#procedural"));
  await page.click("#new");
  await page.selectOption("#mapSize", "0");
  await page.selectOption("#startingAge", "5");
  await page.fill("#mapSeed", "4122077388");
  await page.click("#replace");
  await page.waitForFunction(() => !inMenu);
  const result = await page.evaluate(() => {
    if (!renderer) throw Error("WebGL required");
    started = false;
    scene(0);
    if (citizenRig) {
      const cloth = document.getElementById("workwear");
      if (cloth.naturalWidth !== 256 || cloth.naturalHeight !== 256) throw Error("Missing cloth texture");
      for (const rig of [citizenRig.close, citizenRig.medium, citizenRig.field]) {
        if (rig.ao.length * 3 !== rig.clips.idle[0][0].length) throw Error("Incorrect occlusion count");
        const layers = new Set();
        for (const face of rig.parts.Citizen) {
          const uv = face.slice(4);
          const layer = Math.floor(-uv[0] / 4194304);
          if (uv.length !== 3 || uv.some((v) => Math.floor(-v / 4194304) !== layer))
            throw Error("Inconsistent material layer");
          layers.add(layer);
        }
        if (![0, 1, 2, 3].every((i) => layers.has(i))) throw Error("Missing workwear layer");
      }
    }
    // A tree above the edge can still cast a shadow into the view.
    const high = projectedChunks([1, 2, 100, 0, 0, 0, 0])[0];
    if (high.top > -77 || high.right < 64 || high.bottom < 27)
      throw Error("Shadow or raised canopy clipped by static bounds");
    const worker = state.workers[0];
    const grove = state.resources.find((n) => n.wood && n.x === 494);
    const views = [-0.55, 0.65, 1.65, 2.65];
    const samples = [];
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 440;
    const ctx = canvas.getContext("2d");
    cx = 402;
    cy = 345;
    zoom = 12;
    camera();
    const units = (count, spacing) => Array.from({ length: count }, (_, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = cx + (col - 1.5) * spacing, y = cy + (row - 0.5) * 52;
      return { ...worker, id: 100 + i, x, y, kind: "c", side: 0, idle: false,
        route: row ? [[x + 40, y]] : [], job: "Cutting timber",
        load: row ? { resource: "timber" } : null, heading: views[col] };
    });
    state = { ...state, workers: units(8, 56), sites: [], units: [], resources: [] };
    const render = (i, workers) => {
      state = { ...state, workers, time: Math.floor(i / 10), phase: i % 10 };
      return renderer.render(i / 5);
    };
    const actors = state.workers;
    render(0, actors);
    for (let tick = 1; tick <= 6; tick++) {
      const view = render(tick, actors);
      if (tick === 6) ctx.drawImage(view, -28, -76);
    }
    const still = canvas.toDataURL();
    // Isolate four approaches to the actual block, with the feet 19 units away.
    const block = [grove.x + cuttingBlock[0], grove.y + 0.62 * cuttingBlock[1]];
    state = { ...state, resources: [grove] };
    cx = block[0];
    cy = block[1] - 12;
    camera();
    canvas.width = 1040;
    canvas.height = 520;
    for (let i = 0; i < views.length; i++) {
      const a = views[i];
      const cutter = { ...actors[0], id: 300 + i, heading: undefined,
        x: block[0] - 19 * Math.cos(a), y: block[1] - 19 * 0.62 * Math.sin(a) };
      const pose = citizenPose(cutter, null, 0);
      if (Math.abs(pose.heading - a) > 0.001) throw Error("Incorrect cutting direction");
      let view;
      for (let j = 0; j <= 6; j++) view = render(i * 7 + j, [cutter]);
      ctx.drawImage(view, 268, 193, 520, 260, (i % 2) * 520, Math.floor(i / 2) * 260, 520, 260);
    }
    const contact = canvas.toDataURL();
    state = { ...state, resources: [] };
    zoom = 3.2;
    camera();
    const crowd = Array.from({ length: 40 }, (_, i) => ({
      ...actors[4 + (i % 4)], id: 100 + i, x: cx + (i % 8 - 4) * 76,
      y: cy + (Math.floor(i / 8) - 2) * 62,
      load: i % 2 ? null : { resource: "timber" },
    }));
    // Force completion of both passes before recording each time.
    const gl = renderer.render(1).getContext("webgl");
    const pixel = new Uint8Array(4);
    for (let i = 0; i < 40; i++) {
      const workers = crowd.map((u) => ({ ...u, x: u.x + (i % 15) * 3, route: [[u.x + 80, u.y]] }));
      const before = performance.now();
      render(i + 7, workers);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i >= 10) samples.push(performance.now() - before);
    }
    // Keep the four hood colors visible against grass and dirt.
    const field = render(0, crowd.map((u, i) => ({
      ...u, x: cx + (i % 8 - 4) * 62 - 29, side: i % 4, era: 5,
    }))).toDataURL();
    let medium, reference;
    if (citizenRig) {
      // Cross the 16-bit draw boundary with all 40 close bodies visible.
      zoom = 11;
      camera();
      const batch = crowd.map((u, i) => ({ ...u, x: cx + (i % 8 - 3.5) * 30,
        y: cy + (Math.floor(i / 8) - 2) * 32, route: [], idle: true, job: "", load: null }));
      const original = gl.drawElements;
      const counts = [];
      try {
        gl.drawElements = function (mode, count, type, offset) {
          counts.push(count);
          return original.call(this, mode, count, type, offset);
        };
        render(0, batch);
      } finally {
        gl.drawElements = original;
      }
      const half = counts.length / 2;
      if (half < 2 || !Number.isInteger(half) ||
          counts.slice(half).reduce((a, b) => a + b, 0) !== 3 * batch.length * citizenRig.close.parts.Citizen.length ||
          counts.slice(0, half).some((n, i) => n <= 0 || n >= counts[i + half]))
        throw Error("Incomplete index batches or missing worker shadows");
      // Revisit both scenery levels and all three body meshes.
      const upload = gl.bufferData;
      let rebuilt = 0;
      try {
        gl.bufferData = function (target, data, usage) {
          if (usage === gl.STATIC_DRAW && data.byteLength) rebuilt++;
          return upload.call(this, target, data, usage);
        };
        for (const level of [8, 3.2, 11, 8, 3.2, 11]) {
          zoom = level;
          camera();
          render(0, batch);
        }
      } finally {
        gl.bufferData = upload;
      }
      if (rebuilt !== 1) throw Error("Static uploads on zoom revisit " + rebuilt);
      zoom = 8;
      camera();
      medium = render(0, batch).toDataURL();
      const detail = citizenRig.medium;
      try {
        citizenRig.medium = citizenRig.close;
        reference = render(0, batch).toDataURL();
      } finally {
        citizenRig.medium = detail;
      }
      if (medium === reference) throw Error("Intermediate detail never selected");
      // Rereading a command at mid-stride must preserve both position and gait.
      started = true;
      paused = false;
      elapsed = 0.05;
      const walking = [{ ...batch[0], x: cx, y: cy, route: [[cx + 55, cy]], idle: false }];
      render(4, walking);
      walking[0] = { ...walking[0], x: cx + 8 };
      const moving = render(5, walking).toDataURL();
      if (render(5, walking).toDataURL() !== moving) throw Error("Stride jumped during refresh");
      // A worker hidden and revealed during the same tick starts a new track.
      render(5, []);
      const revealed = render(5, walking).toDataURL();
      render(0, []);
      if (render(5, walking).toDataURL() !== revealed) throw Error("Stride crossed a visibility gap");
      started = false;
      render(0, batch);
      // A fresh simulation with the same seed and tick must forget the old pose.
      const replacement = batch.map((u) => ({ ...u, job: "Cutting timber", idle: false }));
      sim = stage({ version: saveVersion, game: output(sim, sim.save()) });
      const reloaded = render(0, replacement).toDataURL();
      // Drop the tracks, then compare the same instant. Advancing the
      // world clock also changes the light and animated terrain.
      render(5, []);
      const fresh = render(0, replacement).toDataURL();
      if (reloaded !== fresh) throw Error("Stale animation on reload");
      if (gl.getError() || gl.isContextLost()) throw Error("WebGL crowd render failed");
    }
    samples.sort((a, b) => a - b);
    return { rigged: !!citizenRig, still, contact, field, medium, reference,
      median: (samples[14] + samples[15]) / 2, p95: samples[28] };
  });
  assert.equal(result.rigged, rigged);
  assert.deepEqual(errors, []);

  const file = rigged ? "citizen" : "procedural";
  await fs.writeFile("target/art/" + file + ".png", Buffer.from(result.still.split(",")[1], "base64"));
  await fs.writeFile("target/art/" + file + "-contact.png", Buffer.from(result.contact.split(",")[1], "base64"));
  await fs.writeFile("target/art/" + file + "-field.png", Buffer.from(result.field.split(",")[1], "base64"));
  if (rigged) for (const key of ["medium", "reference"])
    await fs.writeFile("target/art/" + key + ".png", Buffer.from(result[key].split(",")[1], "base64"));
  return { model: file, medianMs: +result.median.toFixed(2), p95Ms: +result.p95.toFixed(2) };
}

async function compare() {
  await fs.mkdir("target/art", { recursive: true });
  const browser = await chromium.launch({
    args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1056, height: 720 } });
    const results = [await study(page, false), await study(page, true)];
    console.table(results);
    await fs.writeFile("target/art/crowd.json", JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
}
compare().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
