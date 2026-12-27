// Run the same staged 60 seconds through the simulation and the offline client.
// No local save is written. Each timed draw includes one 100 ms simulation step.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs/promises");

function deviceName(gl) {
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unidentified";
}

function verifiedDevice(name) {
  return /apple m\d|nvidia|radeon|intel|adreno|mali|geforce/i.test(name) &&
    !/swiftshader|llvmpipe|software|softpipe|warp|lavapipe|basic render|virtualbox/i.test(name);
}

function stageMatch(zoomLevel) {
  reset(true);
  started = false;
  const g = JSON.parse(output(sim, sim.save()));
  const base = g.workers.find((w) => !w.side);
  for (let i = 0; i < 35; i++) {
    const worker = structuredClone(base);
    worker.id = g.next_id++;
    worker.walk.pos = [250 + (i % 7) * 16, 222 + Math.floor(i / 7) * 15];
    g.workers.push(worker);
  }
  sim = stage({ version: saveVersion, game: JSON.stringify(g) });
  read();
  const own = state.workers.filter((u) => !u.side).map((u) => u.id);
  const groups = [[390, 330], [402, 196], [494, 440], [416, 466], [24, 234]];
  for (const [i, [x, y]] of groups.entries()) {
    input(sim, JSON.stringify(own.slice(i * 8, i * 8 + 8)));
    const ok = i ? sim.issue(x, y) : sim.plot(119, x, y, true);
    if (!ok) throw Error("Failed order for group " + i);
  }
  read();
  zoom = zoomLevel;
  cx = 270;
  cy = 330;
  camera();
  scene(0);
  const gl = renderer.render(0).getContext("webgl");
  return { gl, own };
}

function trial(zoomLevel) {
  const { gl, own } = stageMatch(zoomLevel);
  const device = deviceName(gl);
  const pixel = new Uint8Array(4), samples = [];
  // Track actual submissions, including the shadow pass, without exposing
  // profiling state to the client. Restore the context before the next trial.
  const { drawArrays, drawElements, bufferData, bufferSubData } = gl;
  let draws = 0, triangles = 0, uploaded = 0, heap = 0;
  const multi = gl.getExtension("WEBGL_multi_draw");
  const submit = multi?.multiDrawArraysWEBGL;
  if (multi) multi.multiDrawArraysWEBGL = function (mode, starts, first, counts, offset, length) {
    draws++;
    for (let i = 0; i < length; i++) triangles += counts[offset + i] / 3;
    return submit.call(this, mode, starts, first, counts, offset, length);
  };
  gl.drawArrays = function (mode, first, count) {
    draws++;
    triangles += count / 3;
    return drawArrays.call(this, mode, first, count);
  };
  gl.drawElements = function (mode, count, type, offset) {
    draws++;
    triangles += count / 3;
    return drawElements.call(this, mode, count, type, offset);
  };
  gl.bufferData = function (target, data, usage) {
    uploaded += data.byteLength ?? data;
    return bufferData.call(this, target, data, usage);
  };
  gl.bufferSubData = function (target, offset, data) {
    uploaded += data.byteLength;
    return bufferSubData.call(this, target, offset, data);
  };
  try {
    for (let i = 1; i <= 600; i++) {
      const start = performance.now();
      sim.command(1);
      read();
      scene(i / 5);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      samples.push(performance.now() - start);
      if (i % 10 === 0) heap = Math.max(heap, performance.memory?.usedJSHeapSize || 0);
    }
  } finally {
    if (multi) multi.multiDrawArraysWEBGL = submit;
    Object.assign(gl, { drawArrays, drawElements, bufferData, bufferSubData });
  }
  if (gl.isContextLost() || gl.getError()) throw Error("WebGL readback failed");
  samples.sort((a, b) => a - b);
  return { device, scale, workers: own.length, seconds: state.time, stocks: state.stocks,
    meanDrawCalls: +(draws / samples.length).toFixed(1),
    meanTriangles: Math.round(triangles / samples.length),
    meanUploadBytes: Math.round(uploaded / samples.length),
    sampledHeapMiB: heap ? +(heap / 1048576).toFixed(1) : null,
    overBudget: samples.filter((ms) => ms > 33.3).length,
    medianMs: +(0.5 * (samples[299] + samples[300])).toFixed(2), p95Ms: +samples[569].toFixed(2) };
}

const helpers = [stageMatch, deviceName, verifiedDevice].join("\n");

async function buildProfiler(settlement = false) {
  const client = await fs.readFile("target/FlintAndFission.html", "utf8");
  const profile = await fs.readFile("scripts/art-profile.js", "utf8");
  // Isolate saves and preferences even when opened alongside a real match.
  assert.equal(client.match(/requestAnimationFrame\(frame\);/g)?.length, 3);
  assert.ok(client.includes('    "use strict";') && client.includes("</script>"));
  const fixture = settlement ? helpers + "\n" + settlementTrial : helpers;
  const html = client.replaceAll("requestAnimationFrame(frame);", "")
    .replace('    "use strict";', '$&\nconst localStorage = { getItem: () => null, setItem() {}, removeItem() {} };')
    .replace("</script>", () => fixture + "\n" + profile + "\n</script>");
  await fs.mkdir("target/art", { recursive: true });
  const file = settlement ? "target/art/profile-settlement.html" : "target/art/profile.html";
  await fs.writeFile(file, html);
  console.log(pathToFileURL(file).href);
}

async function recordTrace(page, native) {
  await buildProfiler();
  await page.goto(pathToFileURL("target/art/profile.html").href);
  const button = page.getByRole("button", { name: /Profile GPU|Run unverified diagnostic/ });
  await button.waitFor();
  if (native && await button.textContent() !== "Profile GPU")
    throw Error("Hardware verification failed · " + await button.locator("..").innerText());
  await button.click();
  const link = page.getByText("Download trace", { exact: true });
  await link.or(page.getByText(/^Profile failed/)).first().waitFor({ timeout: 150000 });
  if (!await link.isVisible()) throw Error(await page.getByText(/^Profile failed/).first().innerText());
  const download = page.waitForEvent("download");
  await link.click();
  const path = await (await download).path();
  const data = await fs.readFile(path, "utf8");
  const records = JSON.parse(data);
  assert.deepEqual(records.map(r => r.level), [1.7, 4.5]);
  for (const { intervals, frameCalls, gpuSamples, ...record } of records) {
    assert.equal(record.hardware, verifiedDevice(record.device));
    if (native) assert.ok(record.hardware);
    assert.deepEqual(record.stocks, [975, 845, 360, 0, 0]);
    assert.deepEqual([record.width, record.height], [1920, 1080]);
    assert.equal(intervals.length, frameCalls.length);
    assert.ok(intervals.reduce((a, b) => a + b, 0) >= 59999);
    assert.equal(gpuSamples.length, record.gpu?.samples ?? 0);
    console.log(record);
  }
  return data;
}

// Render-only fixture. Use the same thirty plots, banners and camera motion
// for each build without writing synthetic buildings into the simulation.
async function settlementTrial(view, refresh) {
  reset(true);
  started = false;
  const keep = state.sites.find(b => !b.side && b.kind === "v");
  const sites = [];
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 6; i++) {
      const index = sites.length, type = index % 4;
      const kind = index === 14 ? "v" : type === 3 ? "w" : "h";
      sites.push({ ...keep, id: 1000 + index, kind, x: 92 + i * 90, y: 170 + j * 76,
        improved: kind === "h" && type > 0, level: kind === "h" && type === 2 ? 1 : 0 });
    }
  state = { ...state, sites, resources: [], workers: [], units: [] };
  zoom = view === "field" ? 2.6 : 7;
  cx = 317;
  cy = 306;
  camera();
  scene(0);
  const canvas = renderer.render(0), gl = canvas.getContext("webgl");
  const pixel = new Uint8Array(4), times = [], assembly = [];
  const original = edifice, upload = gl.bufferData, patch = gl.bufferSubData;
  const copy = gl.copyTexImage2D;
  let bytes = 0, calls = 0, elapsed = 0, terrainCopies = 0;
  try {
    for (let i = 0; i < 8; i++) renderer.render(i / 5);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.bufferData = function (target, data, usage) {
      bytes += data.byteLength ?? data;
      return upload.call(this, target, data, usage);
    };
    gl.bufferSubData = function (target, offset, data) {
      bytes += data.byteLength;
      return patch.call(this, target, offset, data);
    };
    gl.copyTexImage2D = function (...args) {
      terrainCopies++;
      return copy.apply(this, args);
    };
    edifice = function (...args) {
      const start = performance.now();
      original(...args);
      elapsed += performance.now() - start;
      calls++;
    };
    for (let i = 0; i < 100; i++) {
      if (refresh && i % 10 === 0) await refresh();
      const start = performance.now();
      elapsed = 0;
      if (view === "pan") {
        cx = 317 + 130 * Math.sin(i * Math.PI / 50);
        camera();
      }
      // Republish the view as a simulation tick would, including an upgrade.
      if (view === "upgrade" && i === 50) {
        sites[16] = { ...sites[16], improved: true, level: 1 };
      }
      state = { ...state, sites: sites.map(b => ({ ...b })) };
      renderer.render(2 + i / 5);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times.push(performance.now() - start);
      assembly.push(elapsed);
    }
  } finally {
    gl.bufferData = upload;
    gl.bufferSubData = patch;
    gl.copyTexImage2D = copy;
    edifice = original;
  }
  if (gl.isContextLost() || gl.getError()) throw Error("Settlement readback failed");
  times.sort((a, b) => a - b);
  const mean = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3);
  // Save the fully settled image outside the timed camera sweep.
  if (view === "pan") renderer.render(2 + 99 / 5);
  const image = canvas.toDataURL();
  if (view === "upgrade") {
    // Exercise eviction and slot reuse after timing, with a fixed clock.
    const full = state, time = 2 + 99 / 5;
    const renderSites = sites => {
      state = { ...full, sites };
      return renderer.render(time).toDataURL();
    };
    const remaining = full.sites.filter(b => b.id !== 1016);
    const removed = renderSites(remaining);
    const replacement = { ...full.sites[16], id: 2000, kind: "w", level: 0, improved: false };
    const rebuilt = renderSites([...remaining, replacement]);
    if (removed === image || rebuilt === image || rebuilt === removed || renderSites(full.sites) !== image)
      throw Error("Stale settlement geometry after rebuilding");
    if (gl.getError()) throw Error("Settlement rebuild failed");
  }
  return { view, device: deviceName(gl), width: canvas.width, height: canvas.height, scale, buildings: sites.length, samples: times.length,
    terrainCopies, meanAssemblies: calls / times.length, meanAssemblyMs: mean(assembly),
    meanUploadBytes: Math.round(bytes / times.length), medianMs: mean(times.slice(49, 51)),
    p95Ms: +times[94].toFixed(2), image };
}

async function run() {
  const flags = process.argv.slice(2);
  if (flags.includes("--profile")) {
    assert.ok(flags.every(flag => ["--profile", "--settlement"].includes(flag)));
    return buildProfiler(flags.includes("--settlement"));
  }
  const trace = flags.includes("--trace");
  assert.ok(flags.every(flag => ["--trace", "--native", "--pair", "--settlement"].includes(flag)));
  assert.ok(!trace || !flags.includes("--pair"), "A trace always runs both views");
  const settlement = flags.includes("--settlement");
  assert.ok(!settlement || (!trace && !flags.includes("--pair")));
  const native = process.argv.includes("--native");
  const gpuArgs = native ? ["--enable-gpu", "--disable-software-rasterizer"] : ["--enable-unsafe-swiftshader"];
  const browser = await chromium.launch({ args: ["--single-process", "--in-process-gpu", ...gpuArgs] });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1920, height: 1080 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    if (trace) {
      const data = await recordTrace(page, native);
      assert.deepEqual(errors, []);
      await fs.writeFile(native ? "target/art/trace-native.json" : "target/art/trace.json", data);
      return;
    }
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.addScriptTag({ content: helpers });
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.fill("#mapSeed", "4122077388");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    if (native) {
      const name = await page.evaluate(() => deviceName(renderer?.render(0).getContext("webgl")));
      if (!verifiedDevice(name)) throw Error("No verified native WebGL renderer available · " + name);
    }
    const records = [];
    if (settlement) {
      const dir = "target/art/settlement" + (native ? "-native" : "-profile");
      await fs.mkdir(dir, { recursive: true });
      for (const view of ["field", "close", "pan", "upgrade"]) {
        const { image, ...record } = await page.evaluate(settlementTrial, view);
        if (native) assert.ok(verifiedDevice(record.device));
        assert.ok(record.meanUploadBytes > 0);
        if (view === "pan") assert.ok(record.terrainCopies > 0 && record.terrainCopies < 10);
        else assert.equal(record.terrainCopies, 0);
        assert.equal(record.meanAssemblies * record.samples, view === "upgrade" ? 1 : 0);
        console.log(record);
        records.push(record);
        await fs.writeFile(dir + "/" + view + ".png", Buffer.from(image.split(",")[1], "base64"));
      }
      assert.deepEqual(errors, []);
      await fs.writeFile(dir + "/timings.json", JSON.stringify(records, null, 2));
      return;
    }
    const pair = process.argv.includes("--pair");
    for (const zoom of pair ? [1.7, 4.5] : [1.7, 4.5, 4.5, 1.7, 1.7, 4.5]) {
      const sample = await page.evaluate(trial, zoom);
      console.log(sample);
      if (native) assert.ok(verifiedDevice(sample.device));
      assert.equal(sample.workers, 40);
      assert.equal(sample.seconds, 60);
      assert.ok(sample.meanTriangles > 0 && sample.meanUploadBytes > 0);
      assert.deepEqual(sample.stocks, [975, 845, 360, 0, 0]);
      assert.equal(sample.scale >= 2.5, zoom === 4.5);
      if (records.length) assert.deepEqual(sample.stocks, records[0].stocks);
      records.push(sample);
    }
    assert.deepEqual(errors, []);
    await fs.mkdir("target/art", { recursive: true });
    const file = "target/art/match" + (native ? "-native" : "") + (pair ? "-pair" : "") + ".json";
    await fs.writeFile(file, JSON.stringify(records, null, 2));
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
