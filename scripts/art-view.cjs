const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs/promises");
const assert = require("node:assert/strict");

async function capture(classic, flat = false) {
  const browser = await chromium.launch({
    args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, offline: true });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    if (flat) await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === "webgl" ? null : get.call(this, type, ...args);
      };
    });
    await page.goto(pathToFileURL("target/FlintAndFission.html").href + (classic ? "#classic" : ""));
    await page.click("#new");
    await page.fill("#mapSeed", "4122077388");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    await page.evaluate(() => {
      // Prevent automatic ticks between key presses and the placement click.
      reset(true);
      $("speed").add(new Option("Capture", "0", true, true));
      camera();
    });
    await page.keyboard.press("z");
    await page.keyboard.press("w");
    const [x, y] = await page.evaluate(() => [
      innerWidth / 2 + (390 - cx) * scale,
      (innerHeight - 74) / 2 + (330 - cy) * scale,
    ]);
    await page.mouse.click(x, y);
    await page.mouse.click(950, 800);
    const scene = await page.evaluate(() => {
      started = false;
      animationTime = 0;
      for (let i = 0; i < 180; i++) sim.command(1);
      read();
      const site = state.sites.find((b) => !b.side && b.kind === "w");
      return { site, time: state.time, authored: !!renderer && !!workshopMesh, age: state.ages[0], webgl: !!renderer, zoom, seed: state.mapSeed };
    });
    assert.equal(scene.authored, !classic && !flat);
    assert.equal(scene.webgl, !flat);
    assert.equal(scene.time, 18);
    assert.equal(scene.age, 5);
    assert.equal(scene.site?.work, 100);
    if (scene.authored) await page.evaluate(() => {
      const site = state.sites.find(b => !b.side && b.kind === "w");
      const [points, faces] = workshopMesh;
      if (faces.length >= 1000 || !points.length) throw Error("Workshop triangle budget");
      const finishes = new Set(faces.map(face => face[3] >>> 24));
      if (![6, 11, 12, 13, 14, 15].every(code => finishes.has(code))) throw Error("Missing workshop finish");
      const yard = new Mesh(), model = new Mesh();
      edifice(model, { ...site, work: 99 }, 5, 0, yard);
      if (yard.vertices.length) throw Error("Premature entrance wear");
      edifice(model, site, 5, 0, yard);
      if (yard.vertices.length !== stride * 6 * 20) throw Error("Missing workshop yard");
      const [,offset,,length]=entranceYard(site,5);
      const retained=new Mesh();
      edifice(retained,site,5,0,new Mesh(),[]);
      if(retained.vertices.length>1280*3*stride || !retained.vertices.every(Number.isFinite))
        throw Error("Invalid retained Workshop");
      for (let i = 0; i < yard.vertices.length; i += stride) {
        const [x, y, z, u, v] = yard.vertices.slice(i, i + stride);
        const width=yard.vertices[i+5];
        const target=model.point([u,offset+v*length/32,0]);
        const blend=clamp(Math.max(Math.abs(u)-width,(Math.abs(v)-16)*length/32)/12,0,1);
        target[2]+=(relief(target[0],target[1])-target[2])*blend;
        if (Math.hypot(x - target[0], y - target[1], z - target[2]) > .01)
          throw Error("Workshop yard detached from threshold");
      }
    });
    const dir = classic ? "target/art-baseline" : flat ? "target/art-flat" : "target/art";
    await fs.mkdir(dir, { recursive: true });
    for (const view of ["normal", "fit", "close"]) {
      const cameraState = await page.evaluate(async (view) => {
        if (view === "fit") fit();
        if (view === "close") {
          magnify(12);
          if(zoomMotion) advanceZoom(zoomMotion.start+161);
          cx = 390;
          cy = 320;
          camera();
          scene(0);
          if(cx!==390 || cy!==320 || scale<5) throw Error("Workshop camera did not settle");
        }
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return { cx, cy, scale, zoom };
      }, view);
      scene[view] = cameraState;
      await page.screenshot({ path: dir + "/" + view + ".png" });
      if (view === "close")
        await page.screenshot({
          path: dir + "/detail.png",
          clip: { x: 630, y: 170, width: 660, height: 530 },
        });
    }
    const hall = await page.evaluate(() => {
      const keep = state.sites.find(b => !b.side && b.kind === "v");
      zoom = 8;
      cx = keep.x;
      cy = keep.y - 22;
      camera();
      scene(0);
      if (renderer && !classicBuildings) {
        for (const level of [0, 1, 2]) {
          const model = new Mesh(), yard = new Mesh();
          edifice(model, { ...keep, level }, 5, 0, yard);
          if (yard.vertices.length !== 20 * 6 * stride || !model.vertices.every(Number.isFinite))
            throw Error("Invalid hall geometry");
          const finishes = new Set();
          for (let i = 6; i < model.vertices.length; i += stride)
            finishes.add(Math.floor(model.vertices[i]));
          if (![6, 12, 14, 15].every(code => finishes.has(code)))
            throw Error("Missing hall masonry or hip roof");
        }
        if (renderer.render(0).getContext("webgl").getError()) throw Error("Hall rendering failed");
      }
      return [keep.x, keep.y, keep.work, state.time];
    });
    assert.deepEqual(hall, [220, 330, 100, 18]);
    await page.screenshot({ path: dir + "/hall.png", clip: { x: 490, y: 140, width: 940, height: 720 } });
    // Repeat the opening with one real home and both available Feudal upgrades.
    scene.homes = [];
    for (const [file, name] of [["house", "House"], ["longhouse", "Longhouse"], ["courtyard", "Courtyard House"]]) {
      const result = await page.evaluate(first => {
        const home = () => state.sites.find(b => !b.side && b.kind === "h");
        if (first) {
          reset(true);
          started = false;
          input(sim, "[1]");
          if (!sim.plot("h".charCodeAt(0), 390, 330, true)) throw Error("Cannot place House");
        } else if (!sim.act("0".charCodeAt(0), home().id)) throw Error("Cannot upgrade " + home().name);
        for (let i = 0; i < (first ? 220 : 200); i++) sim.command(1);
        read();
        const site = home();
        zoom = 10;
        cx = site.x;
        cy = site.y - 11;
        camera();
        scene(0);
        if (renderer && !classicBuildings) {
          const build = () => {
            const model = new Mesh(), yard = new Mesh();
            edifice(model, site, 5, 0, yard);
            if (yard.vertices.length !== 20 * 6 * stride) throw Error("Missing house yard");
            return model.vertices;
          };
          // Reconstruct the animated frame from the retained shell and
          // its cloth anchors. Both must match the original mesh exactly.
          const shell = new Mesh(), flags = [], complete = new Mesh();
          edifice(shell, site, 5, 0, new Mesh(), flags);
          if (flags.length !== 1) throw Error("Missing house banner");
          const shellEnd = shell.vertices.length;
          for (const t of [0, 1.75]) {
            shell.vertices.length = shellEnd;
            complete.vertices.length = 0;
            for (const [a, d, h] of flags) bannerCloth(shell, a, d, h, pigment(teams[site.side]), t);
            edifice(complete, site, 5, t, new Mesh());
            if (shell.vertices.length !== complete.vertices.length ||
                shell.vertices.some((v, i) => v !== complete.vertices[i])) throw Error("Detached banner");
          }
          const vertices = build(), repeat = build();
          if (vertices.length !== repeat.length || vertices.some((v, i) => v !== repeat[i]))
            throw Error("House appearance changed on redraw");
          if (!vertices.some((v, i) => i % stride === 6 && Math.floor(v) === 11))
            throw Error("Missing limewash");
          if (renderer.render(0).getContext("webgl").getError()) throw Error("House rendering failed");
        }
        return [site.name, site.x, site.y, site.work];
      }, file === "house");
      assert.deepEqual(result, [name, 390, 330, 100]);
      scene.homes.push(result);
      await page.screenshot({ path: dir + "/" + file + ".png", clip: { x: 560, y: 200, width: 800, height: 600 } });
    }
    assert.deepEqual(errors, []);
    await fs.writeFile(dir + "/scene.json", JSON.stringify(scene, null, 2));
    return scene;
  } finally {
    await browser.close();
  }
}
async function compare() {
  const baseline = await capture(true);
  const proposed = await capture(false);
  assert.deepEqual(proposed, { ...baseline, authored: true });
  assert.deepEqual(await capture(false, true), { ...baseline, webgl: false });
  const detail = (dir) => fs.readFile("target/" + dir + "/detail.png");
  assert.ok(!(await detail("art")).equals(await detail("art-baseline")));
  console.log("Twin Fords Workshop, hall and homes captured in classic, authored and flat views.");
}
compare().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
