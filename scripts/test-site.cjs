const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
(async () => {
  const live = process.argv.includes("--live");
  const config = JSON.parse(fs.readFileSync("wrangler.site.jsonc"));
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.assets.directory, "./target/site");
  assert.deepEqual(
    config.routes.map((r) => r.pattern),
    ["flintandfission.com", "www.flintandfission.com"],
  );
  const server = live
    ? null
    : spawn(
        "python",
        [
          "-u",
          "-m",
          "http.server",
          "0",
          "--directory",
          "target/site",
          "--bind",
          "127.0.0.1",
        ],
        { stdio: ["ignore", "pipe", "ignore"] },
      );
  let browser;
  try {
    const origin = live
      ? "https://flintandfission.com"
      : "http://127.0.0.1:" +
        /port (\d+)/.exec((await once(server.stdout, "data"))[0])[1];
    browser = await chromium.launch({
      executablePath: process.env.CHROME_SHELL,
      args: [
        "--single-process",
        "--in-process-gpu",
        "--no-zygote",
        "--disable-gpu",
      ],
    });
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (!r.url().startsWith(origin + "/")) errors.push(r.url());
    });
    await page.goto(origin);
    await page.waitForFunction(
      () => document.querySelector("#epoch")?.options.length === 14,
    );
    assert.equal(await page.locator("h1").textContent(), "Flint & Fission");
    assert.equal(
      await page.locator(".play").getAttribute("href"),
      "https://play.flintandfission.com/",
    );
    assert.equal(
      await page
        .locator('a[href="https://play.flintandfission.com/manual/"]')
        .count(),
      2,
    );
    for (const width of [1440, 390, 320, 810]) {
      await page.setViewportSize({ width, height: 850 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow at " + width,
      );
      await require("./test-repository-link.cjs")(page);
      if (process.env.CAPTURE_SITE)
        await page.screenshot({
          path: "target/site-" + width + ".jpg",
          fullPage: true,
        });
    }
    await page.locator("#split").scrollIntoViewIfNeeded();
    await page.locator("#split").press("ArrowRight");
    assert.equal(
      await page
        .locator(".scene")
        .evaluate((e) => e.style.getPropertyValue("--cut")),
      "39%",
    );
    for (let i = 0; i < 14; i++) {
      await page.selectOption("#epoch", String(i));
      assert.equal(
        await page.innerText("#name"),
        await page.locator("#epoch option:checked").innerText(),
      );
      await page.evaluate(() =>
        Promise.all([...document.images].map((img) => img.decode())),
      );
      assert.equal(
        await page.locator("#later").getAttribute("src"),
        "/lane-" + i + ".webp",
      );
    }
    await page.click("#prev");
    assert.equal(await page.inputValue("#epoch"), "12");
    assert.deepEqual(errors, []);
    if (live) {
      await page.goto("https://www.flintandfission.com/");
      await page.waitForURL(origin + "/");
      await page.locator(".play").click();
      await page.waitForURL("https://play.flintandfission.com/");
      await page.waitForFunction(
        () => document.getElementById("new")?.disabled === false,
        null,
        { timeout: 90000 },
      );
    }
    console.log("Home page passed at four widths across all fourteen epochs.");
  } finally {
    server?.kill();
    await browser?.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
