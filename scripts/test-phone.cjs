const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({
    args: [
      "--single-process",
      "--in-process-gpu",
      "--disable-gpu",
      "--no-zygote",
    ],
  });
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Exercise real MP3 decoding with Vorbis unavailable and autoplay blocked.
    await page.addInitScript(() => {
      const canPlay = HTMLMediaElement.prototype.canPlayType;
      HTMLMediaElement.prototype.canPlayType = function (type) {
        return type.includes("ogg") ? "" : canPlay.call(this, type);
      };
      const Base = AudioContext;
      window.decodedBanks = 0;
      window.AudioContext = class extends Base {
        constructor() {
          super();
          window.phoneAudio = this;
          this.suspend();
        }
        async decodeAudioData(data) {
          if (new DataView(data).getUint32(0) === 0x4f676753)
            throw Error("Unsupported Ogg");
          const result = await super.decodeAudioData(data);
          window.decodedBanks++;
          return result;
        }
        createDynamicsCompressor() {
          const node = super.createDynamicsCompressor();
          window.outputMeter = this.createAnalyser();
          node.connect(window.outputMeter);
          return node;
        }
      };
    });
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.waitForFunction(() => window.decodedBanks === 2);
    await page.evaluate(() => phoneAudio.suspend());
    await page.waitForFunction(
      () => $("homeSound").getAttribute("aria-pressed") === "true",
    );
    await page.tap("#homeSound");
    const audible = () => {
      const samples = new Float32Array(2048);
      outputMeter.getFloatTimeDomainData(samples);
      return (
        phoneAudio.state === "running" &&
        samples.some((v) => Math.abs(v) > 0.001)
      );
    };
    await page.waitForFunction(audible);
    await page.tap("#homeSound");
    await page.waitForFunction(() => phoneAudio.state === "suspended");
    await page.tap("#homeSound");
    await page.waitForFunction(audible);
    await page.tap("#new");
    await page.tap("#replace");
    await page.waitForFunction(() => !inMenu);
    const session = await page.context().newCDPSession(page);
    const touch = (type, ...points) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    await page.evaluate(() => phoneAudio.suspend());
    await page.touchscreen.tap(165, 370);
    await page.waitForFunction(audible);
    // At strategic zoom a 19px near miss lies outside the desktop hit radius.
    const worker = await page.evaluate(() => {
      const u = state.workers
        .filter((w) => !w.side)
        .sort((a, b) => a.x - b.x)[0];
      const original = zoom;
      zoom = 0.5 / fitScale();
      camera();
      return {
        id: u.id,
        original,
        center: cx,
        x: Math.round(innerWidth / 2 + (u.x - cx) * scale),
        y: Math.round((innerHeight - 74) / 2 + (u.y - 13 - cy) * scale),
      };
    });
    const { x, y } = worker;
    await touch("touchStart", [x - 19, y]);
    await touch("touchMove", [x - 27, y]);
    await touch("touchEnd");
    assert.equal(await page.evaluate(() => selected), worker.id);
    assert.equal(await page.evaluate(() => cx), worker.center);
    await page.tap("#touchAdd");
    await page.touchscreen.tap(x, y);
    assert.equal(await page.evaluate(() => group.length), 0);
    await page.tap("#touchAdd");
    await page.touchscreen.tap(x - 32, y);
    assert.equal(await page.evaluate(() => selected), 0);
    // Move the rendered worker between contact and release. A fresh hit test
    // on release would miss the worker that was under the finger.
    await touch("touchStart", [x, y]);
    const startX = await page.evaluate((id) => {
      const u = state.workers.find((w) => w.id === id);
      const start = u.x;
      u.x += 150;
      return start;
    }, worker.id);
    await touch("touchEnd");
    assert.equal(await page.evaluate(() => selected), worker.id);
    await page.evaluate(
      ({ id, startX }) => {
        state.workers.find((w) => w.id === id).x = startX;
      },
      { id: worker.id, startX },
    );
    // Repeat the same tap over two overlapping figures.
    const other = await page.evaluate((id) => {
      const u = state.workers.find((w) => w.id === id);
      const v = state.workers.find((w) => !w.side && w.id !== id);
      const saved = { id: v.id, x: v.x, y: v.y };
      v.x = u.x + 5;
      v.y = u.y;
      return saved;
    }, worker.id);
    await page.touchscreen.tap(x, y);
    assert.equal(await page.evaluate(() => selected), other.id);
    await page.evaluate(
      (saved) =>
        Object.assign(
          state.workers.find((w) => w.id === saved.id),
          saved,
        ),
      other,
    );
    await page.evaluate((original) => {
      zoom = original;
      camera();
    }, worker.original);
    await page.tap("#touchWorkers");
    assert.equal(await page.evaluate(() => group.length), 5);
    await page.tap("#touchOrder");
    const before = await page.evaluate(() => zoom);
    await touch("touchStart", [100, 380], [300, 380]);
    await touch("touchMove", [145, 380], [255, 380]);
    await touch("touchEnd");
    await page.waitForFunction((start) => zoom < start, before);
    assert.equal(await page.evaluate(() => touchMode), "order");
    await page.touchscreen.tap(245, 510);
    await page.waitForFunction(
      () =>
        touchMode === "" &&
        state.workers.some((w) => !w.side && w.route.length),
    );
    const center = await page.evaluate(() => cx);
    await touch("touchStart", [180, 360]);
    await touch("touchMove", [125, 360]);
    await touch("touchEnd");
    await page.waitForFunction((x) => cx !== x, center);
    assert.equal(await page.evaluate(() => group.length), 5);
    await page.tap("#touchCancel");
    assert.equal(await page.evaluate(() => group.length), 0);
    await page.tap("#touchAdd");
    await touch("touchStart", [22, 180]);
    await touch("touchMove", [369, 650]);
    await touch("touchEnd");
    await page.waitForFunction(() => group.length > 0);
    await page.tap("#touchAdd");
    const target = await page.evaluate(() =>
      ground({ clientX: 150, clientY: 445 }),
    );
    await touch("touchStart", [150, 445]);
    await page.waitForTimeout(550);
    await touch("touchEnd");
    await page.waitForFunction(
      ([x, y]) =>
        state.workers.some((w) => {
          const dest = w.route.at(-1);
          return (
            group.includes(w.id) &&
            dest &&
            Math.hypot(dest[0] - x, dest[1] - y) < 45
          );
        }),
      target,
    );
    await page.tap("#studyButton");
    await page.tap("#ledgerButton");
    assert.ok(await page.isHidden("#studyPanel"));
    assert.ok(await page.isVisible("#ledger"));
    await page.tap("#studyButton");
    assert.ok(await page.isHidden("#ledger"));
    await page.tap("#studyClose");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.tap("#pause");
    await page.waitForFunction(() => paused);
    await page.tap("#pause");
    await page.tap("#menu");
    await page.waitForFunction(() => inMenu);
    assert.deepEqual(errors, []);
    console.log("Phone audio and controls passed in portrait and landscape");
  } finally {
    await browser.close();
  }
})();
