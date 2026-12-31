// Serve only the distribution, so accidental links to the source tree fail.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");

function deploymentOrigin() {
  assert.ok(process.env.ALPHA_URL, "Set ALPHA_URL to the public HTTPS origin");
  const url = new URL(process.env.ALPHA_URL);
  assert.ok(
    url.href === url.origin + "/" &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" && url.hostname === "127.0.0.1")),
    "Use a bare HTTPS origin or a local Wrangler loopback address",
  );
  return url.origin;
}

async function measure(page, origin, label) {
  const response = await page.goto(origin);
  assert.equal(response.url(), origin + "/");
  await page.waitForFunction(
    () => !document.getElementById("new").disabled,
    null,
    { timeout: 90000 },
  );
  const result = await page.evaluate(() => {
    const assets = performance
      .getEntriesByType("resource")
      .filter((r) => r.name.startsWith(location.origin + "/assets/"));
    const wasm = assets.find((r) => r.name.endsWith(".wasm"));
    return {
      build: document.getElementById("buildLabel").textContent,
      readyMs: Math.round(performance.now()),
      assetBytesAtReady: assets.reduce((sum, r) => sum + r.transferSize, 0),
      wasmCached: wasm?.transferSize === 0 && wasm.decodedBodySize > 0,
    };
  });
  console.log(label, result);
  if (process.env.ALPHA_REVISION) {
    assert.match(process.env.ALPHA_REVISION, /^[0-9a-f]{8}$/i);
    assert.equal(
      result.build.split(" · ").at(-1),
      process.env.ALPHA_REVISION.toLowerCase(),
      "Unexpected deployed revision",
    );
  }
  return result;
}

function localServer() {
  const root = "target/cloud";
  const config = JSON.parse(fs.readFileSync("wrangler.jsonc"));
  assert.equal(config.assets.directory, "./" + root);
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, [
    { pattern: "play.flintandfission.com", custom_domain: true },
  ]);
  const files = fs.readdirSync(root, { recursive: true });
  assert.ok(files.length < 20000);
  for (const file of files) {
    assert.ok(fs.statSync(path.join(root, file)).size <= 25 * 1024 ** 2, file);
  }
  return spawn(
    "python",
    [
      "-u",
      "-m",
      "http.server",
      "0",
      "--bind",
      "127.0.0.1",
      "--directory",
      root,
    ],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
}

async function check() {
  const deployed = process.argv.includes("--deployed");
  const server = deployed ? null : localServer();
  let browser;
  try {
    const origin = deployed
      ? deploymentOrigin()
      : "http://127.0.0.1:" +
        /port (\d+)/.exec((await once(server.stdout, "data"))[0])[1];
    browser = await chromium.launch({
      executablePath: process.env.CHROME_SHELL,
      args: [
        "--single-process",
        "--no-zygote",
        "--disable-gpu",
        "--in-process-gpu",
      ],
    });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      locale: "en-US",
    });
    const requests = [],
      errors = [];
    context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    context.on("request", (r) => requests.push(r.url()));
    context.on("requestfailed", (r) => {
      if (r.failure().errorText !== "net::ERR_ABORTED")
        errors.push([r.url(), r.failure().errorText]);
    });
    let simulatedFailure = false;
    context.on("response", (r) => {
      if (deployed && r.status() === 200) {
        const url = new URL(r.url());
        const headers = r.headers();
        const cache = headers["cache-control"] || "";
        if (
          url.pathname.startsWith("/assets/") &&
          (!cache.includes("immutable") || !cache.includes("max-age=31536000"))
        )
          errors.push("Missing immutable cache policy for " + url.pathname);
        if (
          r.request().isNavigationRequest() &&
          (!cache.includes("no-cache") || !cache.includes("no-transform"))
        )
          errors.push(
            "Missing HTML revalidation or no-transform at " + url.pathname,
          );
        if (
          url.pathname.endsWith(".wasm") &&
          !headers["content-type"]?.startsWith("application/wasm")
        )
          errors.push("Incorrect WebAssembly content type");
      }
      if (
        !deployed &&
        !simulatedFailure &&
        r.status() === 503 &&
        r.url().includes("/citizen-")
      )
        simulatedFailure = true;
      else if (r.status() >= 400) errors.push(r.url());
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.decodedClips = 0;
      const decode = AudioContext.prototype.decodeAudioData;
      AudioContext.prototype.decodeAudioData = async function (data) {
        const clip = await decode.call(this, data);
        window.gameAudio = this;
        if (clip.duration > 0) window.decodedClips++;
        return clip;
      };
    });
    if (deployed) {
      // Avoid request interception here. Playwright routing disables HTTP caching.
      const cold = await measure(page, origin, "Cold start");
      const warm = await measure(page, origin, "Return visit");
      assert.equal(warm.build, cold.build);
      assert.ok(warm.wasmCached, "Browser downloaded WebAssembly again");
    } else {
      const broken = "**/citizen-*.json";
      await context.route(broken, (r) => r.fulfill({ status: 503 }), {
        times: 1,
      });
      await page.goto(origin);
      await page.getByText("Try again", { exact: true }).waitFor();
      assert.ok(simulatedFailure);
      assert.ok(await page.isDisabled("#new"));
      await Promise.all([
        page.waitForEvent("load"),
        page.click("#loading button"),
      ]);
    }
    await page.waitForFunction(
      () =>
        !document.getElementById("new").disabled ||
        document.querySelector("#loading button:not([hidden])"),
    );
    assert.ok(await page.isEnabled("#new"), JSON.stringify(errors));
    assert.ok(!(await page.locator("#loading").count()));
    await require("./test-repository-link.cjs")(page);
    assert.ok(!requests.some((url) => /catalog-|scenes-/.test(url)));
    await page.waitForFunction(() => window.decodedClips === 2);
    // Reproduce a browser holding the context until the first gesture.
    await page.evaluate(() => window.gameAudio.suspend());
    await page.locator("#landing h2").click();
    await page.waitForFunction(() => window.gameAudio.state === "running");
    await page.evaluate(() => window.gameAudio.suspend());
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => window.gameAudio.state === "running");
    assert.equal(
      new Set(requests.filter((url) => url.endsWith(".ogg"))).size,
      2,
    );
    const [manual] = await Promise.all([
      context.waitForEvent("page"),
      page.click("#manual"),
    ]);
    await manual.waitForLoadState();
    await require("./test-repository-link.cjs")(manual);
    assert.equal(manual.url(), origin + "/manual/");
    assert.match(await manual.innerText("main"), /Welcome to Flint & Fission/);
    const gameBuild = await page.textContent("#buildLabel");
    assert.equal(await manual.evaluate(() => D.version), gameBuild, "Manual build differs from game");
    const edition = gameBuild.split(" · ").slice(0, 2).join(" · ");
    assert.equal((await manual.innerText("#edition")).split("/")[0].trim(), edition);
    const [pictures, entries] = await manual.evaluate(() => [
      art.length,
      catalog.length,
    ]);
    assert.deepEqual(errors, []);
    assert.ok(pictures > 0);
    assert.equal(pictures, entries);
    await manual.close();
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    const saved = await page.evaluate(() => {
      started = true;
      sim.command(0);
      read();
      return saveMatch();
    });
    assert.ok(saved);
    const savedTime = await page.evaluate(() => state.time);
    await page.reload();
    await page.click("#resume");
    await page.waitForFunction((t) => !inMenu && state.time >= t, savedTime);
    assert.deepEqual(errors, []);
    assert.ok(requests.every((u) => u.startsWith(origin + "/")));
    console.log(
      "Hosted game passed: audio, manual, gameplay, autosave and resume.",
    );
  } finally {
    server?.kill();
    await browser?.close();
  }
}
check().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
