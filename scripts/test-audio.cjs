const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_SHELL,
    args: [
      "--single-process",
      "--no-zygote",
      "--disable-gpu",
      // Exercise the Canvas fallback so software WebGL cannot stall the mixer.
      "--disable-webgl",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1280, height: 800 },
    });
    const errors = [];
    p.on("pageerror", (e) => {
      console.log("Error", e.message.slice(0, 120));
      errors.push(e.message);
    });
    await p.addInitScript(() => {
      const real = window.AudioContext;
      window.fieldHits = [];
      window.notes = [];
      window.AudioContext = class extends real {
        constructor() {
          super();
          window.ac = this;
        }
        createBufferSource() {
          const node = super.createBufferSource();
          const start = node.start.bind(node);
          node.start = (...args) => {
            if (node.loop) window.recordings = node.buffer;
            else if (node.buffer === window.recordings)
              window.fieldHits.push(args[1]);
            else window.notes.push(args[1]);
            start(...args);
          };
          return node;
        }
        createDynamicsCompressor() {
          const node = super.createDynamicsCompressor();
          window.analyser = this.createAnalyser();
          node.connect(analyser);
          return node;
        }
      };
    });
    await p.goto(
      require("url").pathToFileURL("target/FlintAndFission.html").href,
    );
    p.setDefaultTimeout(process.env.CI ? 90000 : 30000);
    await p.waitForFunction(() => $("new").disabled === false);
    assert.equal(await p.locator("#listen").count(), 0);
    // Verify actual output before a click, keyboard event or menu action.
    await p.waitForFunction(() => {
      const samples = new Float32Array(2048);
      window.analyser?.getFloatTimeDomainData(samples);
      return (
        window.ac?.state === "running" &&
        samples.some((x) => Math.abs(x) > 0.005)
      );
    });
    await p.click("#homeSound");
    assert.equal(await p.getAttribute("#homeSound", "aria-pressed"), "true");
    await p.waitForFunction(() => ac.state === "suspended");
    await p.click("#homeSound");
    await p.click("#options");
    await p.click("#audioTab");
    await p.waitForFunction(() => {
      const a = new Float32Array(2048);
      window.analyser?.getFloatTimeDomainData(a);
      return a.some((x) => Math.abs(x) > 0.005);
    });
    console.log(
      "Audio",
      await p.evaluate(() => [ac.state, $("trackName").textContent]),
    );

    await p.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.waitForFunction(() => ac.state === "suspended");
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.waitForFunction(() => ac.state === "running");
    await p.press("#level-music", "ArrowLeft");
    await p.click("#muteAudio");
    await p.waitForFunction(() => ac.state === "suspended");
    await p.reload();
    await p.waitForFunction(() => !$("new").disabled);
    assert.equal(await p.evaluate(() => !!window.ac), false);
    await p.click("#options");
    await p.click("#audioTab");
    assert.equal(await p.inputValue("#level-music"), "71");
    assert.equal(await p.innerText("#muteAudio"), "Unmute");
    await p.click("#muteAudio");
    await p.click("#back");
    await p.click("#new");
    await p.selectOption("#mapSize", "0");
    await p.fill("#mapSeed", "34");
    await p.click("#replace");
    const track = (name) =>
      p.waitForFunction((n) => $("trackName").textContent === n, name);
    await track("Uncharted Water");
    await p.evaluate(() => {
      started = false;
      state.time = atlas.daySeconds;
    });
    await track("Lamps on the Water");
    await p.evaluate(() => {
      // Keep the opening fixed during mixer checks. Background ticks can
      // otherwise introduce a raid that takes priority over construction.
      state.time = 0;
    });
    await track("Uncharted Water");
    const signals = await p.evaluate(() => {
      const slider = $("level-effects"),
        original = slider.value;
      const set = (value) => {
        slider.value = value;
        slider.dispatchEvent(new Event("input"));
      };
      const frame = { ...state, time: state.time + 1, strikes: [] };
      const signal = (research, queues, next = frame) => {
        notes.length = 0;
        riverMusic.observe(state, next, research, queues);
        return notes.length;
      };
      signal(0, 0);
      const counts = [
        signal(0, 0),
        signal(1, 0),
        signal(1, 3),
        signal(2, 4, { ...frame, ages: [state.ages[0] + 1] }),
      ];
      set(0);
      counts.push(signal(3, 5));
      set(original);
      signal(sim.finished_studies(), sim.finished_queues());
      return counts;
    });
    assert.deepEqual(signals, [0, 2, 2, 3, 0]);
    // Render isolated stereo clips using the bank decoded by the actual client.
    // The master bus playing music cannot make a missing effect pass.
    const levels = await p.evaluate(async () => {
      const pos = [cx - (innerWidth * 0.34) / scale, cy];
      const actor = {
        x: pos[0],
        y: cy,
        side: 0,
        route: [],
        job: "Cutting timber",
      };
      const frame = {
        ...state,
        groves: [],
        info: { ...state.info, weather: null },
        size: 1,
      };
      const hidden = new Exploration(state.bounds).observe({
        ...state,
        strikes: [[[2700, 1200], [2700, 1200], { weapon: "shell" }]],
      });
      const measure = async (fn) => {
        const c = new OfflineAudioContext(2, 48000, 24000);
        const out = { ambience: c.destination, effects: c.destination };
        const field = createSoundscape(c, window.recordings, out);
        fn(field);
        const rendered = await c.startRendering();
        return [0, 1].map((i) =>
          Math.max(...rendered.getChannelData(i).map(Math.abs)),
        );
      };
      const trades = {};
      for (const job of [
        "Building",
        "Repairing",
        "Retrofitting",
        "Deploying bridge",
        "Maintaining bridge",
        "Gathering food",
        "Gathering herbs",
        "Hunting",
        "Mining gold",
        "Mining iron",
        "Quarrying stone",
      ]) {
        trades[job] = await measure((f) => f.labor([{ ...actor, job }]));
      }
      const weather = {};
      for (const kind of ["Snow", "Fog", "Wind"]) {
        weather[kind] = await measure((f) =>
          f.environment(
            {
              ...frame,
              info: {
                weather: [{ kind, edge: cx, velocity: 1, duration: 10 }],
              },
            },
            "explore",
          ),
        );
      }
      const eventFrame = (event, x = cx) => ({
        ...frame,
        info: { outlook: { event, phase: "Active", zone: [x, cy, 100, 100] } },
      });
      const ice = eventFrame("Ice");
      const move = (kind, dx = 4, count = 1) =>
        measure((f) => {
          const units = Array.from({ length: count }, (_, id) => ({
            ...actor,
            kind,
            id,
          }));
          f.changes(
            { ...frame, units },
            { ...frame, units: units.map((u) => ({ ...u, x: u.x + dx })) },
          );
        });
      const silo = {
        ...frame,
        info: {
          launches: [
            { side: 0, from: [actor.x, actor.y], impact: frame.time + 10 },
          ],
        },
      };
      const foundation = { ...actor, id: 77, work: 80 };
      const prior = { ...frame, sites: [foundation], info: {} };
      const current = { ...prior, sites: [{ ...foundation, work: 100 }] };
      return {
        trades,
        weather,
        ice: await measure((f) => f.changes(frame, ice)),
        horse: await move("Â"),
        herd: await move("Â", 4, 45),
        tracks: await move(
          String.fromCharCode(
            192 + atlas.troops.findIndex((t) => t?.form === "tank"),
          ),
        ),
        wake: await move("ò"),
        jet: await move("ô"),
        parked: await move("ô", 0),
        collapse: await measure((f) => f.collapse(actor.x, actor.y, 0.1)),
        launch: await measure((f) => f.launches(frame, silo)),
        repeatedLaunch: await measure((f) => f.launches(silo, silo)),
        distantLaunch: await measure((f) =>
          f.launches(frame, {
            ...silo,
            info: {
              launches: [
                { impact: frame.time + 8, from: [cx + innerWidth / scale, cy] },
              ],
            },
          }),
        ),
        beam: await measure((f) =>
          f.launches(frame, {
            ...frame,
            info: {
              orbit: {
                strike: { impact: frame.time + 3, target: [actor.x, actor.y] },
              },
            },
          }),
        ),
        repeatedIce: await measure((f) => f.changes(ice, ice)),
        distantIce: await measure((f) =>
          f.changes(frame, eventFrame("Ice", cx + 400)),
        ),
        flood: await measure((f) =>
          f.environment(eventFrame("Flood"), "explore"),
        ),
        dryBank: await measure((f) =>
          f.environment(eventFrame("Flood", cx + 400), "explore"),
        ),
        completion: await measure((f) => f.changes(prior, current)),
        pickup: await measure((f) =>
          f.changes(
            { ...current, workers: [actor] },
            {
              ...current,
              workers: [
                { ...actor, gathering: true, load: { resource: "timber" } },
              ],
            },
          ),
        ),
        unchanged: await measure((f) => f.changes(current, current)),
        exhausted: await measure((f) =>
          f.labor([{ ...actor, job: "Repairing" }], 0),
        ),
        moving: await measure((f) =>
          f.labor([{ ...actor, job: "Building", route: [1] }]),
        ),
        rival: await measure((f) => f.labor([{ ...actor, side: 1 }])),
        mixed: await measure((f) =>
          f.labor([
            { ...actor, x: cx + (innerWidth * 0.2) / scale },
            { ...actor, job: "Building" },
          ]),
        ),
        impact: await measure((f) =>
          f.changes(prior, {
            ...prior,
            info: {
              outlook: {
                event: "Meteorite",
                phase: "Active",
                zone: [...pos, 50, 50],
              },
            },
          }),
        ),
        hidden: hidden.strikes.length,
        offscreen: await measure((f) => f.order(cx + innerWidth / scale, cy)),
        carrying: await measure((f) =>
          f.labor([{ ...actor, load: { amount: 1 } }]),
        ),
        axe: await measure((f) => f.labor([actor])),
        bow: await measure((f) => f.volley([[pos, pos, { weapon: "arrow" }]])),
        cannon: await measure((f) =>
          f.volley(Array(100).fill([pos, pos, { weapon: "shell" }])),
        ),
        wind: await measure((f) => f.environment(frame, "explore")),
        rain: await measure((f) =>
          f.environment(
            {
              ...frame,
              info: {
                weather: [
                  { kind: "Rain", edge: cx, velocity: 1, duration: 10 },
                ],
              },
            },
            "explore",
          ),
        ),
        birds: await measure((f) =>
          f.environment({ ...frame, groves: [[cx, cy]], time: 80 }, "explore"),
        ),
        night: await measure((f) =>
          f.environment({ ...frame, time: 200 }, "explore"),
        ),
      };
    });
    assert.equal(levels.hidden, 0);
    assert.ok(levels.ice[0] > 0.005);
    assert.ok(levels.flood[0] > levels.dryBank[0]);
    assert.deepEqual(levels.dryBank, levels.wind);
    for (const k of [
      "offscreen",
      "parked",
      "repeatedLaunch",
      "distantLaunch",
      "carrying",
      "moving",
      "rival",
      "unchanged",
      "exhausted",
      "repeatedIce",
      "distantIce",
    ])
      assert.deepEqual(levels[k], [0, 0]);
    assert.ok(
      levels.mixed.every((v) => v > 0.01),
      "both sides of the work site",
    );
    assert.equal(
      new Set(Object.values(levels.weather).map(([v]) => v)).size,
      3,
    );
    assert.ok(Object.values(levels.weather).every(([v]) => v > 0));
    assert.equal(
      new Set(
        ["Mining gold", "Mining iron", "Quarrying stone"].map(
          (k) => levels.trades[k][0],
        ),
      ).size,
      3,
    );
    assert.deepEqual(levels.herd, levels.horse);
    Object.assign(levels, levels.trades);
    for (const k of [
      "horse",
      "tracks",
      "wake",
      "jet",
      "collapse",
      "launch",
      "beam",
      "axe",
      "bow",
      "cannon",
      "completion",
      "impact",
      "pickup",
      ...Object.keys(levels.trades),
    ]) {
      assert.ok(
        levels[k][0] > 0.005 &&
          levels[k][0] > levels[k][1] * 2 &&
          levels[k][0] < 1,
        k,
      );
    }
    for (const k of ["rain", "birds", "night"])
      assert.ok(levels[k][0] > levels.wind[0], k);
    for (const width of [1024, 1280, 1600]) {
      await p.setViewportSize({ width, height: 720 });
      assert.ok(
        await p.evaluate(
          () =>
            $("battleScreen").getBoundingClientRect().right <= innerWidth &&
            $("battleSound").querySelector("svg").getBoundingClientRect()
              .width > 0,
        ),
      );
    }
    await p.click("#battleSound");
    await p.waitForFunction(() => ac.state === "suspended");
    assert.equal(await p.getAttribute("#homeSound", "aria-pressed"), "true");
    await p.click("#battleSound");
    await p.waitForFunction(() => ac.state === "running");
    assert.equal(await p.inputValue("#level-music"), "71");
    // Build a wall with real orders. Hold the first stationary work frame
    // long enough for the real-time mixer, then finish it in the simulation.
    const wall = await p.evaluate(() => {
      started = false;
      input(
        sim,
        JSON.stringify(state.workers.filter((w) => !w.side).map((w) => w.id)),
      );
      if (output(sim, sim.wall(390, 294, 390, 366, true, false)) !== "true")
        throw Error("wall placement failed");
      for (let i = 0; i < 36; i++) {
        sim.command(0);
        read();
        if (
          state.workers.some(
            (w) => !w.side && w.job === "Building" && !w.route.length,
          )
        ) {
          window.fieldHits.length = 0;
          return true;
        }
      }
      return false;
    });
    assert.ok(wall);
    const clips = require("../assets/soundscape.json");
    await p.waitForFunction(
      ([a, b]) => fieldHits.includes(a) && fieldHits.includes(b),
      [clips.hammer[0], clips.hammer2[0]],
    );
    // The construction cue expires five audio seconds after the last
    // building tick. Check it on that frame before finishing the wall.
    await track("Raising the Town");
    await p.evaluate(() => {
      for (let i = 0; i < 36; i++) sim.command(0);
      read();
      const worker = state.workers.find((w) => !w.side && !w.load);
      const tree = state.resources
        .filter((n) => n.kind === "timber")
        .sort(
          (a, b) =>
            Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy),
        )[0];
      input(sim, JSON.stringify([worker.id]));
      if (!sim.issue(tree.x, tree.y)) throw Error("Timber order failed");
      for (let i = 0; i < 45; i++) {
        sim.command(0);
        read();
        const w = state.workers.find((u) => u.id === worker.id);
        if (w.job === "Cutting timber" && !w.load && !w.route.length) {
          window.fieldHits.length = 0;
          return;
        }
      }
      throw Error("No chopping frame");
    });
    await p.waitForFunction(
      (axes) => fieldHits.some((offset) => axes.includes(offset)),
      [clips.axe[0], clips.axe2[0], clips.axe3[0]],
    );
    await p.evaluate(() => {
      started = true;
    });
    await p.evaluate(() =>
      riverMusic.observe(state, {
        ...state,
        time: state.time + 1,
        strikes: [[[1, 2], [cx, cy], { weapon: "shell" }]],
      }),
    );
    await track("Hold the Ford");
    await p.keyboard.press("p");
    await p.waitForFunction(() => ac.state === "suspended");
    await p.keyboard.press("p");
    await p.waitForFunction(() => ac.state === "running");
    await p.keyboard.press("Alt+m");
    await p.waitForFunction(() => ac.state === "suspended");
    await p.keyboard.press("Alt+m");
    await p.waitForFunction(() => ac.state === "running");
    await p.evaluate(() => {
      started = false;
      state.result = "Victory";
    });
    await track("A New Morning");
    await p.evaluate(() => {
      state.result = "Defeat";
    });
    await track("Embers");
    await p.evaluate(() => {
      state.result = "Draw";
    });
    await track("Still Water");
    await p.evaluate(() => {
      state.result = "Surrendered";
    });
    await track("Embers");
    assert.deepEqual(errors, []);
    console.log("sound check passed");
  } finally {
    await b.close();
  }
})();
