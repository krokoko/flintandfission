const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs/promises");
const assert = require("node:assert/strict");

function replay(frames, bank, compare = false) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flint & Fission · Timber route</title>
<style>
*{box-sizing:border-box}
body{background:#142422;color:#f5eddc;font:16px system-ui;margin:0}
main{max-width:1100px;margin:auto;padding:4vw}
header,footer{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
header{justify-content:space-between}
h1{font:normal clamp(28px,4vw,46px) Georgia;margin:8px 0 20px}
small,output{color:#cebd97;letter-spacing:.06em;font-variant-numeric:tabular-nums}
section{display:grid;grid-template-columns:1fr 1fr;gap:16px}
figure{margin:0;background:#0b1716;border:1px solid #41554e}
figcaption{display:flex;justify-content:space-between;padding:12px}
img{width:100%;display:block;aspect-ratio:3/2;object-fit:cover}
footer{margin:20px 0}
input{flex:1;accent-color:#e6bd77}
button{background:#e6bd77;color:#172621;border:0;border-radius:5px;padding:10px 20px;font-weight:bold}
p{line-height:1.6;color:#bacdc3}
@media(max-width:740px){section{grid-template-columns:1fr}}
</style>
<main>
<header><small>FLINT &amp; FISSION &nbsp; / &nbsp; TWIN FORDS</small><small>FEUDAL AGE</small></header>
<h1>${compare ? "Citizen motion study" : "A timber delivery at the south ford"}</h1>
<section>
${compare
  ? '<figure><img id="original" alt="Original Citizen"><figcaption>Original <output>Procedural</output></figcaption></figure>'
  : `<figure><img src="${bank}" alt="Workshop and timber grove near the south ford before departure"><figcaption>Riverbank <output>Before departure</output></figcaption></figure>` }
<figure><img id="frame" alt="Citizen on the timber route"><figcaption><b>${compare ? "Blender · " : ""}<span id="action"></span></b><output id="clock"></output></figcaption></figure>
</section>
<footer><button id="play">Play</button><input aria-label="Simulation tick" type="range" min="0" value="0" max="${frames.length - 1}"><output id="stocks"></output></footer>
<p>The Citizen passes the Workshop, cuts timber at the edge of the grove and delivers it to the Settlement. Drag the slider to examine the grip, axe contact and change of stride. Each frame advances the game by one tenth of a second.</p>
</main>
<script>
const frames = ${JSON.stringify(frames)};
const slider = document.querySelector('input');
const button = document.querySelector('button');
let timer;
function show(i) {
  const f = frames[i];
  slider.value = i;
  document.querySelector('#frame').src = f.image;
  if (f.original) document.querySelector('#original').src = f.original;
  document.querySelector('#action').textContent = f.action;
  document.querySelector('#clock').textContent = (i / 10).toFixed(1) + ' s';
  document.querySelector('#stocks').textContent = 'Grove ' + f.supply + '   ·   Settlement ' + f.timber;
}
function stop() {
  clearInterval(timer);
  timer = null;
  button.textContent = 'Play';
}
slider.oninput = () => { stop(); show(+slider.value); };
button.onclick = () => {
  if (timer) return stop();
  if (+slider.value === frames.length - 1) show(0);
  button.textContent = 'Pause';
  timer = setInterval(() => {
    show(+slider.value + 1);
    if (+slider.value === frames.length - 1) stop();
  }, 100);
};
show(0);
</script></html>`;
}

async function capture(original = null) {
  const browser = await chromium.launch({
    args: ["--single-process", "--in-process-gpu", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1056, height: 720 }, offline: true });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(pathToFileURL("target/FlintAndFission.html").href + (original ? "" : "#procedural"));
    assert.equal(await page.evaluate(() => !!citizenRig), !!original);
    await page.click("#new");
    await page.fill("#mapSeed", "4122077388");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "5");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    await page.evaluate(() => {
      reset(true);
      started = false;
    });
    const dir = original ? "target/art" : "target/art-baseline";
    await fs.mkdir(dir, { recursive: true });
    const initial = await page.evaluate(() => {
      input(sim, "[1]");
      if (!sim.plot("w".charCodeAt(0), 390, 330, true)) throw Error("Workshop placement failed");
      input(sim, "[4]");
      if (!sim.explore(...atlas.river.decks[1][1])) throw Error("Scout order failed");
      input(sim, "[5]");
      if (!sim.explore(568, 444)) throw Error("Bank order failed");
      for (let i = 0; i < 180; i++) {
        sim.command(1);
        if (i % 5 === 0) read();
      }
      read();
      if (!renderer || !inSight(568, 444) || !inSight(...atlas.river.decks[1][1]))
        throw Error("Scouted riverbank is not visible in WebGL");
      if (!state.sites.some((b) => b.kind === "w" && !b.side && b.work === 100))
        throw Error("Workshop incomplete");
      const node = state.resources.find((n) => n.wood && n.x === 494);
      input(sim, "[3]");
      if (!sim.issue(node.x, node.y)) throw Error("Timber order failed");
      read();
      return { timber: state.timber, supply: node.remaining, id: node.id };
    });
    const normal = await page.evaluate(() => {
      camera();
      scene(0);
      return world.toDataURL();
    });
    await fs.writeFile(dir + "/timber-normal.png", Buffer.from(normal.split(",")[1], "base64"));
    const overview = await page.evaluate(() => {
      zoom = 4.6;
      cx = 580;
      cy = 449;
      camera();
      scene(0);
      return world.toDataURL();
    });
    await fs.writeFile(dir + "/bank.png", Buffer.from(overview.split(",")[1], "base64"));
    const frames = [];
    for (let tick = 0; tick < 150; tick++) {
      const frame = await page.evaluate(({ tick, id }) => {
        if (tick) sim.command(1);
        read();
        const u = state.workers.find((u) => u.id === 3);
        zoom = 12;
        cx = u.x;
        cy = u.y - 12;
        camera();
        animationTime = tick / 10;
        scene(animationTime * 2);
        const crop = document.createElement("canvas");
        crop.width = 480;
        crop.height = 320;
        crop.getContext("2d").drawImage(world, -288, -163);
        return {
          x: u.x, y: u.y, timber: state.timber,
          supply: state.resources.find((n) => n.id === id).remaining,
          action: u.load?.resource === "timber" ? "Carrying" : u.route.length ? "Walking" : "Cutting",
          image: crop.toDataURL("image/jpeg", 0.91),
        };
      }, { tick, id: initial.id });
      frames.push(frame);
      if (frame.timber > initial.timber) break;
    }
    const actions = [...new Set(frames.map((frame) => frame.action))];
    console.log(initial, actions, frames.length);
    for (const action of actions) {
      const group = frames.filter((frame) => frame.action === action);
      const frame = group[Math.floor(group.length / 2)];
      await fs.writeFile(dir + "/" + action + ".jpg", Buffer.from(frame.image.split(",")[1], "base64"));
    }
    assert.deepEqual(actions, ["Walking", "Cutting", "Carrying"]);
    const last = frames.at(-1);
    assert.ok(last.timber > initial.timber);
    assert.equal(initial.supply - last.supply, last.timber - initial.timber);
    const beforeLoad = frames.find((frame) => frame.action === "Cutting");
    const loaded = frames.find((frame) => frame.action === "Carrying");
    assert.equal(beforeLoad.supply, initial.supply);
    assert.equal(loaded.supply, last.supply);
    assert.equal(loaded.timber, initial.timber);
    assert.equal(last.supply, initial.supply - 16);
    if (!original) {
      assert.deepEqual(errors, []);
      return frames;
    }
    assert.equal(frames.length, original.length);
    const paired = frames.map(({ image, ...pose }, i) => {
      const { image: prior, ...reference } = original[i];
      assert.deepEqual(pose, reference);
      return { ...pose, image, original: prior };
    });
    for (const action of actions)
      assert.ok(paired.some((f) => f.action === action && f.original !== f.image));
    const trees = await page.evaluate((id) => {
      const crowns = () => timberCrowns(state.resources.find((n) => n.id === id));
      const before = crowns();
      for (let i = 0; i < 1200 && crowns() === before; i++) {
        const prior=state;
        sim.command(1);
        read();
        if(crowns()===before)continue;
        // Advance from the actual chopping tick. No fall on reveal or replay seek.
        const priorTick=prior.time*10+prior.phase;
        const tick=state.time*10+state.phase;
        const next=state;
        const falls=new Map();
        updateFelling(falls,prior,next,()=>false,true);
        if(falls.size)throw Error("Hidden logging animation");
        updateFelling(falls,prior,{...next,time:state.time+9},()=>true,true);
        if(falls.size)throw Error("Logging replayed after seek");
        updateFelling(falls,prior,next,()=>true,true);
        if(falls.size!==1)throw Error("Missing tree fall "+[priorTick,tick]);
        const draw=age=>{
          const mesh=new Mesh();
          fallingTimber(mesh,falls,tick/10+age,()=>true,false);
          if(!mesh.vertices.every(Number.isFinite))throw Error("Invalid tree");
          return mesh.vertices;
        };
        const upright=draw(0),down=draw(1.12);
        if(!upright.length || !down.length || upright.every((v,i)=>v===down[i]) || draw(2).length || falls.size)
          throw Error("Tree did not fall and clear");
      }
      scene(0);
      return [before, crowns()];
    }, initial.id);
    assert.deepEqual(trees, [6, 5]);
    // Reassign during a later swing. A cancelled chop must not deliver timber.
    const interrupted = await page.evaluate(() => {
      const worker = () => state.workers.find((u) => u.id === 3);
      for (let i = 0; i < 140; i++) {
        sim.command(1);
        read();
        if (worker().job === "Cutting timber" && !worker().route.length && !worker().load) break;
      }
      const pose = citizenPose(worker(), null, state.time * 10 + state.phase);
      const balance = state.timber;
      input(sim, "[3]");
      sim.issue(421, 397);
      sim.command(0);
      read();
      const next = citizenPose(worker(), pose, state.time * 10 + state.phase);
      return [pose.clip === "chop", next.clip !== "chop", state.timber === balance];
    });
    assert.deepEqual(interrupted, [true, true, true]);
    await fs.writeFile(dir + "/timber.html", replay(frames, overview));
    const file = dir + "/citizen.html";
    await fs.writeFile(file, replay(paired, null, true));
    await page.goto(pathToFileURL(file).href);
    await page.click("#play");
    await page.waitForFunction(() => Number(document.querySelector("input").value) > 0);
    await page.click("#play");
    assert.equal(await page.innerText("#play"), "Play");
    await page.locator("input").press("End");
    assert.match(await page.innerText("#stocks"), /Grove 384.*Settlement 461/);
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
capture().then(capture).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
