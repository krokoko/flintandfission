// Run the embedded offline client through mise run check:browser.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

// Exercise the vacant rival camp in practice, without advancing the live match.
function auditRuin() {
  const trial = new WebAssembly.Instance(engine).exports;
  trial.restart(320, 0, 0, 0);
  trial.enable_scouting();
  const before = snapshotOf(trial);
  const fog = new Exploration(before.bounds);
  const hidden = fog.observe(before).info.ruin === undefined;
  const pos = JSON.parse(output(trial, trial.save())).frontier.ruin;
  if (!trial.act("d".charCodeAt(0), before.sites[0].id)) throw Error("Scout training failed");
  for (let i = 0; i < 4; i++) trial.command(0);
  const scout = snapshotOf(trial).units.find(u => u.kind === "d");
  function visit(x, y, seconds) {
    input(trial, JSON.stringify([scout.id]));
    if (!trial.issue(x, y)) throw Error("Scout could not reach destination");
    for (let i = 0; i < seconds; i++) trial.command(0);
    return snapshotOf(trial);
  }
  const sighting = fog.observe(visit(pos[0], pos[1] - 95, 52));
  const away = fog.observe(visit(470, 170, 45));
  const restored = new Exploration(before.bounds, fog.save());
  const report = restored.reports.get("ruin")?.name;
  const claimed = restored.observe(visit(...pos, 45));
  return [hidden, sighting.info.ruin?.coin, !away.info.ruin, report,
    claimed.info.ruin?.claimed?.[0], claimed.stocks[4], restored.reports.has("ruin")];
}

// Use isolated simulations so inspecting later catalogs cannot advance the match.
function auditResearchTabs() {
  const game = JSON.parse(output(sim, sim.save()));
  return atlas.ages.map((era, age) => {
    game.nations[0].age = age;
    game.nations[0].keep = 100 + age * 5;
    const trial = stage({version: saveVersion, game: JSON.stringify(game)});
    const board = JSON.parse(output(trial, trial.research_board()));
    const units = researchCards(board, "units", age);
    const technology = researchCards(board, "technology", age);
    const medical = researchCards(board, "medical", age);
    const humanities = researchCards(board, "humanities", age);
    if (!units.length || units.some(t => !t.from || !t.to || t.effect || t.field || t.medical))
      throw Error("Unexpected unit study in " + era.name);
    if (technology.filter(t => t.subsistence).length !== 3 ||
        technology.some(t => !t.subsistence && (t.field !== "technology" || age < (t.craft ? t.firstAge : 11))) ||
        (technology.find(t=>t.required)?.name ?? null) !== era.technology ||
        medical.some(t => !t.medical) || humanities.some(t => t.field !== "humanities"))
      throw Error("Incorrect research category in " + era.name);
    const energy = researchCards(board, "energy", age);
    if (!energy.every(t => t.energy) || !researchCards(board, "supply", age).every(t => t.price))
      throw Error("Incorrect Energy or Equipment category in " + era.name);
    const visible = [...units, ...technology, ...medical, ...humanities, ...energy];
    const expected = [...board.choices.filter(t => age >= 11 || t.field !== "technology"), ...board.subsistence, ...board.crafts.filter(t=>t.firstAge<=age), board.energy];
    if (visible.length !== expected.length || !expected.every(t => visible.includes(t)))
      throw Error("Duplicate or missing research in " + era.name);
    return units.length;
  });
}

async function checkCivilization(page) {
  await page.click("#new");
  await page.selectOption("#tradition", "1");
  await page.selectOption("#mapSize", "0");
  await page.selectOption("#startingAge", "8");
  await page.click("#replace");
  await page.click("#ledgerButton");
  await page.focus("#charterPick");
  assert.ok(await page.evaluate(() => $("charterPick").dispatchEvent(
    new KeyboardEvent("keydown", {key:"ArrowDown", bubbles:true, cancelable:true}))));
  await page.keyboard.press("t");
  assert.equal(await page.inputValue("#charterPick"), "1");
  await page.selectOption("#charterPick", "0");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => state.info.civic.history[1][1]), "Granaries");
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#ledger"));
  assert.ok(await page.isHidden("#landing"));
  // A version 33 charter existed before the timeline recorded adoption times.
  assert.ok(await page.evaluate(() => {
    if (!saveMatch("Early charter")) return false;
    const old = slots().find(s => s.name === "Early charter");
    const game = JSON.parse(old.record.game), snapshot = JSON.parse(old.checkpoint);
    for (const nation of game.nations) delete nation.civic;
    for (const site of snapshot.sites) delete site.hall;
    delete snapshot.info.civic;
    old.record.version = 33;
    old.record.game = JSON.stringify(game);
    old.checkpoint = JSON.stringify(snapshot);
    if (!restore(old) || state.info.civic.history[1][0] !== null) return false;
    return state.info.civic.stage === 5;
  }));
  if (await page.isHidden("#ledger")) await page.click("#ledgerButton");
  assert.match(await page.innerText("#civicLand"), /Harbor guild/);
  assert.match(await page.innerText("#civicPreview"), /60%/);
  await page.click("#civicChoose");
  assert.equal(await page.innerText("#civicTitle"), "Steam reform");
  assert.ok(await page.isDisabled("#civicChoose"));
  assert.equal(await page.evaluate(() => {
    $("civicChoose").click();
    return state.info.civic.history.length;
  }), 3);
  assert.equal(await page.evaluate(() => state.sites[0].hall), "Quay");
  await page.selectOption("#civicPick", {label:"Reclaimed timber"});
  assert.match(await page.innerText("#civicPreview"), /0 timber/);
  await page.click("#civicChoose");
  await page.click("#civicUse");
  assert.ok(await page.isDisabled("#civicUse"));
  assert.match(await page.innerText("#civicEffect"), /Next activation/);
  await page.click("#civicTimeline summary");
  assert.equal(await page.locator("#civicEvents li").count(), 4);
  assert.match(await page.innerText("#civicEvents"), /Steam · Reclaimed timber/);
  assert.ok(await page.evaluate(() => {
    if (!saveMatch("Landmark")) return false;
    const slot = slots().find(s => s.name === "Landmark");
    if (!restore(slot) || sim.activate_civic() || state.info.civic.uses !== 1) return false;
    const meshSizes = ["Quay","Relay","Works","Watch"].map(hall => {
      const m = new Mesh();
      landmark(m,hall,5,0x1199cc);
      if (!m.vertices.every(Number.isFinite)) throw Error("Invalid landmark geometry");
      return m.vertices.length;
    });
    if (!sim.surrender()) return false;
    read();
    if (!$("dialog").textContent.includes("Granaries (earlier save)") ||
        !$("dialog").textContent.includes("Reclaimed timber")) return false;
    reset(true);
    return new Set(meshSizes).size === 4 && !state.sites[0].hall && state.info.civic.history.length === 1;
  }));
}

async function checkPractice(page) {
  await page.click("#new");
  assert.equal(await page.inputValue("#opponents"), "1");
  await page.selectOption("#objective", "Timed");
  await page.selectOption("#teamMode", "fixed");
  await page.selectOption("#opponents", "0");
  for (const id of ["objective", "teamMode", "matchLevel", "rivalOptions"])
    assert.ok(await page.isHidden("#" + id), id);
  await page.selectOption("#mapSize", "0");
  assert.equal(await page.inputValue("#opponents"), "0");
  assert.ok(await page.isEnabled("#replace"));
  await page.evaluate(() => applyScenario(scenarioCode()));
  await page.click("#replace");
  await page.waitForFunction(() => !inMenu);
  assert.equal(await page.textContent("#goal"), "Practice");
  await page.keyboard.press("p");
  assert.deepEqual(await page.evaluate(() => {
    for (let i = 0; i < 10; i++) sim.command(0);
    read();
    return [state.hp.length, state.result, state.workers.length, saveMatch()];
  }), [1, "", 5, true]);
  await page.reload();
  await page.click("#resume");
  await page.waitForFunction(() => !inMenu);
  assert.equal(await page.evaluate(() => state.hp.length), 1);
  if (!(await page.evaluate(() => paused))) await page.keyboard.press("p");
  assert.equal(await page.textContent("#surrender"), "End practice…");
  page.once("dialog", dialog => dialog.accept());
  await page.click("#surrender");
  assert.equal(await page.textContent("#dialog h2"), "Practice ended");
  assert.match(await page.inputValue("#resultText"), /Practice ended/);
  await page.click("#dialog .resultActions .primary");
  assert.deepEqual(await page.evaluate(() => [state.hp.length, state.result]), [1, ""]);
  await page.click("#menu");
  await page.click("#new");
  await page.selectOption("#mapSize", "2");
  await page.selectOption("#opponents", "0");
  await page.selectOption("#startingAge", "13");
  await page.click("#replace");
  await page.waitForFunction(() => !inMenu);
  assert.deepEqual(await page.evaluate(() => [state.hp.length, state.age, state.result]), [1, "Orbital Age", ""]);
  await page.click("#menu");
  await page.click("#new");
  await page.selectOption("#opponents", "1");
  assert.ok(await page.isVisible("#objective"));
  await page.click("#replace");
  await page.waitForFunction(() => !inMenu);
  assert.equal(await page.evaluate(() => state.hp.length), 2);
}

async function check() {
  const browser = await chromium.launch(
    process.env.CHROME_SHELL
      ? {
          executablePath: process.env.CHROME_SHELL,
          args: ["--single-process", "--no-zygote", "--disable-gpu", "--in-process-gpu"],
        }
      : {},
  );
  try {
    const context = await browser.newContext({
      locale: "en-US",
      viewport: { width: 1280, height: 720 },
    });
    // Software WebGL on hosted runners can take several seconds per frame.
    // Use the Canvas game path for controls, then exercise both in the render test.
    if (process.env.CI) {
      await context.addInitScript(() => {
        document.addEventListener("game-ready", () => {
          window.testRenderer = renderer;
          renderer = null;
        }, { capture: true, once: true });
      });
    }
    // Rival troops may already exist in a checkpoint synthesized from a
    // live match. These fields came after the legacy save formats.
    await context.addInitScript(() => {
      window.legacyTroops = ({ units }) => {
        for (const unit of units) {
          delete unit.flight;
          delete unit.heading;
          delete unit.cancelDrill;
          delete unit.drill;
          delete unit.drillLeft;
        }
      };
    });
    const page = await context.newPage();
    // A software-rendered Fit repaint can take several seconds on the
    // single-process shell. Keep the usual deadline for desktop Chromium.
    const timeout = process.env.CI ? 90000 : process.env.CHROME_SHELL ? 30000 : 5000;
    page.setDefaultTimeout(timeout);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(pathToFileURL("target/FlintAndFission.html").href);
    await page.waitForFunction(() => document.getElementById("food").textContent === "75");
    await page.evaluate(() => document.getElementById("materials").decode());
    assert.ok(await page.isVisible("#landing"));
    assert.equal(await page.innerText("#landing h2"), "Flint & Fission");
    const [manual] = await Promise.all([page.waitForEvent("popup"),page.click("#manual")]);
    await manual.waitForLoadState();
    assert.ok(manual.url().endsWith("/docs/flint-and-fission.html"));
    assert.match(await manual.title(), /Flint & Fission/);
    await manual.close();
    for (const width of [420, 1920, 2560]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.locator("#landing article").evaluate(el => el.scrollWidth <= el.clientWidth),
        "Landing page scrolls horizontally at width " + width);
    }
    await page.setViewportSize({width:1280,height:720});
    assert.ok(await page.isVisible("#buildLabel"));
    assert.match(await page.innerText("#buildLabel"), /^Version [^ ]+ · Build [0-9]+ · .+/);
    assert.ok(await page.evaluate(() => languageRows.every((row) => row.length === 7 && row.every(Boolean))));
    for (const [code, label] of [
      ["es", "Nueva partida"],
      ["zh", "新游戏"],
      ["hi", "नया खेल"],
      ["fr", "Nouvelle partie"],
      ["ja", "新しいゲーム"],
      ["ar", "لعبة جديدة"],
    ]) {
      await page.selectOption("#language", code);
      if (code === "ja") {
        assert.equal(await page.textContent("#matchWeather option:first-child"), "天候が変化");
        assert.match(await page.textContent("#matchWeatherHelp"), /気象イベント/);
        assert.deepEqual(await page.evaluate(() => [
          translated("Energy production +1/s · Demand 0.5/s"),
          translated("Fission Reactor · 1 energy/s"),
          translated("Flood · in 40s"),
        ]), ["発電状況 +1/秒 · 電力需要 0.5/秒", "核分裂炉 · 1 電力/秒", "洪水 · あと40秒で発生"]);
      }
      assert.equal(await page.innerText("#new"), label);
      assert.equal(await page.evaluate(() => document.documentElement.dir), code === "ar" ? "rtl" : "ltr");
      await page.click("#new");
      assert.notEqual(await page.innerText("#replace"), "Start game");
      assert.equal(await page.inputValue("#objective"), "Conquest");
      await page.click("#cancel");
    }
    await page.reload();
    await page.waitForFunction(() => !document.getElementById("new").disabled);
    assert.equal(await page.inputValue("#language"), "ar");
    await page.click("#homeScreen");
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    const home = () => page.evaluate(() => [cx,cy,scale,...state.camps[0]]);
    const [homeX,homeY,startScale,campX,campY] = await home();
    assert.deepEqual([homeX,homeY],[campX,campY]);
    assert.ok(startScale >= 1.25);
    await page.click("#fit");
    assert.equal(await page.evaluate(()=>zoom),1);
    await page.keyboard.press("j");
    assert.deepEqual(await home(),[homeX,homeY,startScale,campX,campY]);
    await page.keyboard.press("z");
    assert.equal(await page.innerText("#studyLabel"), "الأبحاث");
    assert.match(await page.innerText("#orders"), /منزل/);
    await page.click("#battleScreen");
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.click("#battleScreen");
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.fullscreenElement);
    assert.ok(await page.isHidden("#landing"));
    await page.click("#menu");
    await page.selectOption("#language", "en");
    await page.evaluate(() => {
      document.documentElement.requestFullscreen = () => Promise.reject(new Error("blocked"));
    });
    await page.click("#homeScreen");
    await page.waitForSelector("#screenNotice");
    assert.match(await page.innerText("#screenNotice"), /Fullscreen unavailable/);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => !document.getElementById("new").disabled);
    await page.keyboard.press("n");
    assert.equal(await page.textContent("#food"), "75");
    await page.click("#options");
    await page.click("#controlsTab");
    assert.match(await page.innerText("#controls"), /Cast selected hero/);
    assert.ok((await page.locator("#controls kbd").count()) >= 10);
    assert.ok((await page.locator('#controls svg[aria-label="Right mouse"]').count()) > 0);
    await page.click("#gameplayTab");
    await page.selectOption("#weatherEffects", "reduced");
    await page.selectOption("#panSpeed", "1100");
    await page.uncheck("#edgeScroll");
    await page.selectOption("#speed", "1.5");
    await page.uncheck("#routes");
    await page.click("#back");
    await page.reload();
    await page.click("#options");
    assert.equal(await page.inputValue("#weatherEffects"), "reduced");
    assert.equal(await page.inputValue("#panSpeed"), "1100");
    assert.equal(await page.isChecked("#edgeScroll"), false);
    await page.check("#edgeScroll");
    assert.equal(await page.inputValue("#speed"), "1.5");
    assert.equal(await page.textContent("#customRate"), "1.5×");
    assert.equal(await page.isChecked("#routes"), false);
    await page.selectOption("#speed", "1");
    await page.check("#routes");
    await page.click("#back");
    await page.click("#new");
    const titles = page.locator("#confirm label .settingTitle");
    assert.equal(await titles.count(), await page.locator("#confirm label").count());
    await titles.first().hover();
    assert.ok(await page.isVisible("#opponentsHelp"));
    await page.keyboard.press("Escape");
    assert.ok(await page.isHidden("#opponentsHelp"));
    await page.mouse.move(0, 0);
    await page.focus("#opponents");
    await page.keyboard.press("Tab");
    assert.ok(await page.isVisible("#mapSizeHelp"));
    await page.focus("#matchLevel");
    for (const id of ["teamMode", "objective"]) {
      await page.keyboard.press("Tab");
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      assert.ok(await page.isVisible("#" + id + "Help"));
    }
    await page.keyboard.press("Escape");
    assert.equal(await page.getAttribute("#tradition", "aria-describedby"), "traditionHint traditionHelp");
    await page.click("#terrainOptions summary");
    await page.click("label:has(#caves) .settingTitle");
    assert.ok(await page.isVisible("#cavesHelp"));
    assert.equal(await page.isChecked("#caves"), false);
    await page.click("#terrainOptions summary");
    assert.equal(await page.inputValue("#opponents"), "1");
    assert.equal(await page.inputValue("#matchWeather"), "dynamic");
    await page.selectOption("#matchWeather", "clear");
    assert.equal(await page.inputValue("#mapSize"), "2");
    assert.equal(await page.inputValue("#visibility"), "explore");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "0");
    await page.click("#replace");
    await page.waitForFunction(() => !inMenu);
    assert.ok(await page.isHidden("#powerButton"));
    assert.equal(await page.textContent("#ledgerButton"), "Economy");
    const researchBox = await page.locator("#studyButton").boundingBox();
    const economy = await page.locator("#ledgerButton").boundingBox();
    assert.ok(economy.y === researchBox.y && economy.x >= researchBox.x + researchBox.width);
    const clickWorld = async (x, y, button = "left") => {
      const [sx, sy] = await page.evaluate(
        ([x, y]) => [innerWidth / 2 + (x - cx) * scale, (innerHeight - 74) / 2 + (y - cy) * scale],
        [x, y],
      );
      if (button === "hover") await page.mouse.move(sx, sy);
      else await page.mouse.click(sx, sy, { button });
    };
    const dragWorld = async (x1, y1, x2, y2) => {
      await clickWorld(x1, y1, "hover");
      await page.mouse.down();
      await clickWorld(x2, y2, "hover");
      await page.mouse.up();
    };
    const ticks = async (n) =>
      page.evaluate((n) => {
        for (let i = 0; i < n; i++) sim.command(0);
        read();
      }, n);
    const setTruce = () => page.evaluate(() => {
      const data = JSON.parse(output(sim, sim.save()));
      data.truces = [2, 1, 0, 0];
      sim = stage({ version: saveVersion, game: JSON.stringify(data) });
      read();
    });
    const key = (k) => page.keyboard.press(k);
    const snapshot = () => page.evaluate(() => state);
    // Isolate an unlock from the resource grant of a later starting age.
    const fixtureAge = age => page.evaluate(age => {
      const data=JSON.parse(output(sim,sim.save()));
      data.nations[0].age=age;
      data.nations[0].keep=100+5*age;
      sim=stage({version:saveVersion,game:JSON.stringify(data)});
      read();
    },age);
    const cycle = await page.evaluate(() => {
      const before = state.time;
      const phases = [0, 80, 159, 160, 200, 239, 240].map(second => {
        state.time = second;
        update();
        const night = $("skyPhase").dataset.night === "true";
        const icon = $(night ? "moonMark" : "sunMark");
        return [night,icon.getBoundingClientRect().width>0,Math.round(sunlight(second)) || 0];
      });
      state.time = before;
      update();
      return phases;
    });
    assert.deepEqual(cycle,[[false,true,0],[false,true,1],[false,true,0],[true,true,0],
      [true,true,-1],[true,true,0],[false,true,0]]);
    const opening = await snapshot();
    assert.ok(!opening.build.some(a=>"tmy57¶".includes(a.key)));
    assert.equal(opening.build.find(a=>a.key==="Z").name,"Teaching Hearth");
    await page.click("#eraButton");
    for (let age=0;age<14;age++) {
      await page.locator("#periods button").nth(age).click();
      assert.match(await page.innerText("#eraPeriod"),/BCE|CE|future/);
      assert.doesNotMatch(await page.innerText("#eraStudy"),/undefined|null/);
      const context = await page.innerText("#eraContext");
      if (age===10) assert.match(context,/1939.*Flak Towers/);
      if (age===12) assert.match(context,/Railgun carrier.*Photon Spire.*speculative/);
      if (!age) {
        assert.match(context,/Palisade.*finished section/);
        assert.match(await page.innerText("#eraStudy"),/Stone hafting/);
        assert.match(await page.innerText("#eraRoster"),/Clubman.*Hunting Camp/s);
        assert.doesNotMatch(await page.innerText("#eraUnlocks"),/Tower|University|Research Center/);
      }
    }
    await page.click("#closeAtlas");
    assert.equal(opening.info.weather, undefined);
    assert.equal(opening.info.outlook, undefined);
    assert.ok(await page.evaluate(() => !JSON.parse(output(sim, sim.save())).recon));
    assert.equal(opening.age, "Prehistoric Age");
    assert.equal(opening.units.length, 0);
    for (const side of [0, 1]) {
      assert.equal(opening.sites.filter((b) => b.side === side && b.name === "Settlement").length, 1);
      assert.equal(opening.workers.filter((w) => w.side === side).length, 5);
    }
    assert.equal(opening.resources.length, 30);
    const herd = opening.resources.find(n => n.herd);
    assert.equal(herd.name, "Deer herd");
    assert.equal(herd.kind, "food");
    assert.equal(opening.info.foodYear.season, "Spring");
    assert.match(await page.locator("#foodYear").textContent(), /Spring.*30s/);
    await clickWorld(herd.x, herd.y, "hover");
    await page.waitForFunction(() => $("buildingHealth").textContent.includes("Deer herd · 300 left"));
    assert.deepEqual(await page.evaluate(() => [300,225,150,75,0].map(remaining => {
      const mesh = new Mesh();
      deerHerd(mesh, {...state.resources.find(n => n.herd),remaining}, 0, false);
      if (!mesh.vertices.every(Number.isFinite)) throw Error("Non-finite herd geometry");
      return mesh.vertices.length;
    }).map((n,i,all) => i === 4 ? n === 0 : n > all[i+1])), [true,true,true,true,true]);
    await page.keyboard.down("Shift");
    await dragWorld(100, 235, 350, 440);
    await page.keyboard.up("Shift");
    assert.equal(await page.evaluate(() => group.length), 5);
    await clickWorld(360, 275);
    await key("n");
    await key("b");
    assert.deepEqual(await snapshot(), opening);
    await key("j");
    assert.ok(await page.isDisabled("#order-u"));
    assert.ok(await page.isDisabled("#order-e"));
    const tip = page.locator("#upgradeTip");
    await page.hover("#order-u");
    assert.ok(await tip.isHidden());
    await page.hover("#info-u");
    assert.match(await tip.innerText(), /House.*Missing.*75 \/ 30.*110 \/ 25/s);
    await page.hover("#order-u");
    assert.ok(await tip.isHidden());
    await page.hover("#info-e");
    assert.match(await tip.innerText(), /Town Center.*Missing.*Hunting Camp.*Missing.*75 \/ 200.*110 \/ 150/s);
    assert.deepEqual(await snapshot(), opening);
    await clickWorld(303, 275);
    assert.match(await page.innerText("#focus"), /HP 6\/6/);
    assert.match(await page.innerText("#focus"), /DEF 0/);
    assert.match(await page.innerText("#focus"), /ATK 0/);
    await page.click("#journal");
    assert.match(await page.innerText("#record"), /Home · Settlement/);
    await clickWorld(394, 204, "hover");
    await page.waitForFunction(() => $("buildingHealth").textContent.includes("Berries · 300 left"));
    const bush = await page.evaluate(() => {
      const { x, y } = resourceAt(394, 204);
      return [x, y];
    });
    await clickWorld(394, 204, "right");
    assert.deepEqual(await page.evaluate(() => {
      const rings = [], draw = ring;
      try {
        ring = (x, y, radius, color) => {
          if (color === "#fff1a6") rings.push([x, y]);
          draw(x, y, radius, color);
        };
        scene(0);
        return rings;
      } finally {
        ring = draw;
      }
    }), [bush]);
    await ticks(4);
    assert.equal((await snapshot()).food, 75);
    assert.match(await page.innerText("#record"), /Occupation · Forager/);
    await page.click("#journal");
    await page.waitForFunction(() => $("buildingHealth").textContent.includes("284 left"));
    assert.equal(await page.textContent("#workers"), "1 / 5");
    await page.click("#menu");
    const before = await snapshot();
    await page.waitForTimeout(300);
    assert.deepEqual(await snapshot(), before);
    await page.click("#new");
    await page.click("#cancel");
    await page.click("#resume");
    await clickWorld(315, 320);
    await clickWorld(172, 202, "right");
    await ticks(11);
    assert.ok((await snapshot()).timber > 110);
    await clickWorld(302, 373);
    await page.click("#order-b");
    await page.click("#fit");
    await clickWorld(720, 310);
    assert.equal((await snapshot()).sites.filter((b) => !b.side).length, 1);
    await clickWorld(390, 330);
    await ticks(4);
    await page.click("#pause");
    const checkpoint = await snapshot();
    const site = (g) => g.sites.find((b) => b.kind === "b" && !b.side);
    assert.ok(site(checkpoint).work > 0 && site(checkpoint).work < 100);
    assert.equal(site(checkpoint).builders, 1);
    assert.deepEqual(
      site(checkpoint).actions.map((a) => a.name),
      ["Cancel build"],
    );
    await page.click("#menu");
    assert.equal(await page.textContent("#saveBubble"), "✓ Autosaved");
    await page.click("#options");
    await page.click("#savesTab");
    await page.fill("#saveName", "Foundation");
    await page.click("#newSlot button");
    await page.locator(".slot").filter({ hasText: "Foundation" }).getByText("Rename").click();
    await page.fill('input[aria-label="Rename save"]', "First camp");
    await page.getByText("Apply", { exact: true }).click();
    const named = page.locator(".slot").filter({ hasText: "First camp" });
    await page.reload();
    await page.click("#resume");
    assert.deepEqual(await snapshot(), checkpoint);
    await key("p");
    await clickWorld(394, 204, "right");
    const held = site(await snapshot()).work;
    await ticks(3);
    assert.equal(site(await snapshot()).work, held);
    await key("z");
    await clickWorld(390, 330, "right");
    await ticks(9);
    assert.equal(site(await snapshot()).work, 100);
    await clickWorld(390, 330);
    await page.hover("#info-n");
    assert.match(
      await tip.innerText(),
      /Clubman.*20 food.*Level 1.*4s.*melee.*HP.*6.*Attack.*3.*Defense.*1.*Attack range.*32/is,
    );
    await page.hover("#info-r");
    assert.match(await tip.innerText(), /Rock Thrower.*Attack range.*120/s);
    // Queue both in the same frame so the first cannot finish during a slow repaint.
    const training = await page.evaluate(() => {
      $("order-n").click();
      $("order-r").click();
      $("pause").click();
      const game = JSON.parse(output(sim, sim.save()));
      return game.sites.find(b => b.kind === "b" && !b.side).queue.map(job => job.remaining);
    });
    assert.deepEqual(training, [40, 50]);
    assert.equal((await snapshot()).units.filter((u) => !u.side).length, 0);
    assert.match(await page.innerText("#focus"), /Clubman.*waiting/);
    assert.equal(await page.locator("#focus progress").count(), 1);
    const finished = await page.evaluate(() => sim.finished_queues());
    const queueState = await snapshot();
    await page.reload();
    await page.click("#resume");
    assert.deepEqual(await snapshot(), queueState);
    // Unpause and take control of the clock before any animation frame.
    assert.ok(await page.evaluate(() => {
      $("pause").click();
      const running = active();
      started = false;
      return running;
    }));
    await ticks(4);
    assert.deepEqual(
      (await snapshot()).units.filter((u) => !u.side).map((u) => u.kind),
      ["n"],
    );
    assert.equal(await page.evaluate(() => sim.finished_queues()),finished);
    assert.deepEqual((await snapshot()).units.find((u) => !u.side).route, []);
    await key("a");
    await page.hover("#focus");
    assert.ok(await tip.isHidden());
    await page.hover("#info-focus");
    assert.match(await tip.innerText(), /Clubman.*Level 1.*Attack range.*32/is);
    await page.keyboard.down("Shift");
    await dragWorld(510, 490, 60, 100);
    await page.keyboard.up("Shift");
    assert.equal(await page.evaluate(() => group.length), 6);
    await key("a");
    // Keep the camp alive while testing movement, construction and advancement.
    await setTruce();
    // Freeze movement between assertions. A truced worker near the camp
    // must never intercept a ground order.
    const pauseAfterClick = () => page.evaluate(() => {
      world.addEventListener("contextmenu", () => { started = false; }, { once: true });
    });
    await pauseAfterClick();
    await clickWorld(470, 330, "right");
    await ticks(5);
    await key("a");
    assert.match(await page.innerText("#focus"), /DEF 1/);
    assert.match(await page.innerText("#focus"), /ATK 3/);
    await page.hover("#info-focus");
    assert.match(await tip.innerText(), /2 selected.*Clubman.*Rock Thrower/s);
    await key("a");
    assert.equal(await page.evaluate(() => group.length), 2);
    await page.click("#fit");
    await pauseAfterClick();
    await clickWorld(1130, 330, "right");
    const crossingOrders = (await snapshot()).units.filter((u) => !u.side);
    assert.deepEqual(crossingOrders.map(u=>u.route.at(-1)?.[0]),[1220,1220]);
    await clickWorld(720, 580, "right");
    assert.ok((await snapshot()).units.filter((u) => !u.side).every((u) => u.lane === 1));
    await page.click("#in");
    await page.click("#mini");
    await page.click("#fit");
    await key("z");
    await key("h");
    await clickWorld(270, 185);
    await ticks(15);
    await key("j");
    await page.hover("#info-u");
    assert.match(await page.innerText("#upgradeTip"), /Town Center.*Population capacity.*10 → 15/s);
    await page.click("#order-u");
    assert.equal((await snapshot()).sites[0].name, "Town Center");
    await key("z");
    await clickWorld(394, 204, "right");
    await ticks(12);
    await clickWorld(172, 202, "right");
    await ticks(12);
    await key("j");
    const funded = await snapshot();
    assert.equal(funded.age, "Prehistoric Age");
    // Fund the civilization-wide price.
    await page.evaluate(() => {
      const data = JSON.parse(output(sim, sim.save()));
      data.nations[0].food = 650;
      data.nations[0].timber = 650;
      sim = stage({ version: saveVersion, game: JSON.stringify(data) });
      started = false;
      read();
    });
    await page.hover("#info-e");
    assert.match(await tip.innerText(), /Town Center.*Ready.*Hunting Camp.*Ready.*650 \/ 200.*650 \/ 150/s);
    assert.ok(await page.isDisabled("#order-e"));
    await key("z");
    await page.selectOption("#shelf", "1");
    await page.click("#order-Z");
    await clickWorld(180, 480);
    await ticks(24);
    assert.ok((await snapshot()).sites.some(b => !b.side && b.kind === "Z" && b.work === 100));
    await clickWorld(180, 455);
    assert.equal(await page.locator("#order-u").count(), 0);
    await page.click("#studyButton");
    for (const tab of ["energy","humanities","medical","hall","supply"])
      assert.ok(await page.isHidden("#"+tab+"Tab"));
    assert.match(await page.innerText("#studyTitle"),/Clubman.*Stone hafting/);
    assert.deepEqual(await page.locator("#tiles [data-topic]").evaluateAll(nodes => nodes.map(n => n.dataset.topic)), ["n","r"]);
    assert.equal((await page.evaluate(auditResearchTabs)).length, 14);
    await page.click("#journalTab");
    assert.match(await page.innerText("#studyTree"),/No completed studies/);
    await page.click("#treeTab");
    await page.click('[data-study="»"]');
    assert.match(await page.innerText("#studyTitle"),/Programmable matter/);
    assert.ok(await page.isDisabled("#fundStudy"));
    await page.locator(".studyBranch").filter({has:page.locator('[data-study="»"]')}).locator(".studyOrigins button").click();
    assert.equal(await page.innerText("#studyTitle"),"Robotics");
    assert.equal((await snapshot()).info.program.project,null);
    await page.click("#technologyTab");
    assert.deepEqual(await page.locator("#tiles [data-topic]").evaluateAll(nodes => nodes.map(n => n.dataset.topic)), ["~","²","³","°"]);
    for (const [topic, title] of [["²", "Seed saving"], ["³", "Goat herding"]]) {
      await page.hover('[data-topic="' + topic + '"]');
      assert.equal(await page.innerText("#studyTitle"), title);
      assert.match(await page.innerText("#studyGate"), /Garden Plot/);
    }
    await page.hover('[data-topic="~"]');
    assert.match(await page.innerText("#studyDetail"), /Firekeeping.*25%/s);
    await page.click('[data-topic="~"]');
    await page.click("#fundStudy");
    await page.click("#unitsTab");
    assert.match(await page.innerText("#projectText"), /Firekeeping/);
    assert.ok(await page.isDisabled("#fundStudy"));
    await page.click("#stopStudy");
    await page.hover('[data-topic="r"]');
    assert.match(await page.innerText("#studyDetail"), /Rock Thrower.*30 food/s);
    await page.click('[data-topic="n"]');
    await page.click("#fundStudy");
    await ticks(3);
    await page.click("#stopStudy");
    assert.equal((await snapshot()).info.program.project, null);
    await page.click("#fundStudy");
    await ticks(12);
    assert.ok(await page.evaluate(() => sim.finished_studies() > 0));
    assert.equal(await page.evaluate(() => sim.unit_rank("n".charCodeAt(0))), 2);
    await page.click("#journalTab");
    assert.match(await page.innerText("#studyDetail"),/Clubman.*Level 2.*4 attack/s);
    assert.ok(await page.isHidden("#fundStudy"));
    await page.click("#studyClose");
    await key("j");
    await page.click("#order-e");
    await ticks(3);
    await page.click("#eraButton");
    const paid = await snapshot();
    const refund = (await page.innerText("#cancelEpoch")).match(/\d+/g).map(Number);
    await page.click("#cancelEpoch");
    await page.click("#closeAtlas");
    const cancelled = await snapshot();
    assert.equal(cancelled.advancement, 0);
    assert.deepEqual([cancelled.food - paid.food, cancelled.timber - paid.timber], refund);
    await page.click("#order-e");
    assert.equal((await snapshot()).age, "Prehistoric Age");
    assert.ok(await page.isDisabled("#order-e"));
    assert.match(await page.innerText("#next"), /Copper Age/);
    assert.ok(await page.isVisible("#epochProgress"));
    const checkProgress = async (key, total, remaining) => {
      const bar = page.locator("#order-" + key + " progress");
      assert.ok(await bar.isVisible());
      // Read both values in the same frame so a live tick cannot split the assertion.
      const [max, value, liveRemaining] = await bar.evaluate(
        (p, k) => [p.max, p.value, k === "e" ? state.advancement : inspect().offline],
        key,
      );
      assert.deepEqual([max, value], [total, total - (remaining ?? liveRemaining)]);
      assert.ok(await page.isDisabled("#order-" + key));
    };
    await ticks(15);
    await key("p");
    const remaining = (await snapshot()).advancement;
    await checkProgress("e", 450, remaining);
    await page.evaluate(() => {
      sim = stage({ version: 13, game: output(sim, sim.save()) });
      read();
    });
    await checkProgress("e", 450, remaining);
    await key("p");
    await key("z");
    assert.ok(await page.isHidden("#orders progress"));
    await key("j");
    await checkProgress("e", 450);
    await ticks(30);
    assert.ok(await page.isHidden("#order-e progress"));
    assert.equal((await snapshot()).age, "Copper Age");
    assert.ok(await page.isHidden("#epochProgress"));
    await page.hover("#info-u");
    assert.match(await tip.innerText(), /Capitol.*Copper Age.*Ready.*Temple.*Missing/s);
    await page.hover("#info-e");
    assert.match(await tip.innerText(), /Bronze Age.*Capitol.*Missing.*Tower.*Missing/s);
    assert.match(await tip.innerText(),/Alloying/);
    await page.click("#studyButton");
    await page.click("#unitsTab");
    await page.click("#researchPath button:last-child");
    assert.match(await page.innerText("#studyTitle"),/Alloying/);
    assert.match(await page.innerText("#studyType"),/Bronze Age/i);
    assert.equal((await snapshot()).info.program.project,null);
    await page.click("#studyClose");
    // Each plan has a distinct silhouette or materials in all three ages.
    assert.ok(
      await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 180;
        canvas.height = 160;
        const original = c,
          age = state.ages[0];
        c = canvas.getContext("2d");
        try {
          return state.build.every(
            ({ key }) =>
              new Set(
                [0, 1, 2].map((a) => {
                  state.ages[0] = a;
                  c.clearRect(0, 0, 180, 160);
                  at(90, 110, 1, () => structure(key));
                  return canvas.toDataURL();
                }),
              ).size === 3,
          );
        } finally {
          state.ages[0] = age;
          c = original;
        }
      }),
    );
    await ticks(5);
    assert.ok((await snapshot()).time > 75);
    assert.equal(await page.isVisible("#overlay"), false);
    await page.click("#menu");
    await page.click("#options");
    await page.click("#savesTab");
    await named.getByText("Load").click();
    await named.getByText("Replace battle").click();
    assert.deepEqual(await snapshot(), checkpoint);
    await page.click("#menu");
    await page.click("#options");
    await page.click("#savesTab");
    await named.getByText("Delete").click();
    await named.getByText("Confirm delete").click();
    assert.equal(await named.count(), 0);
    const slotCount = await page.locator(".slot").count();
    assert.equal(slotCount, 2);
    // Neither an incompatible checkpoint nor a failed write may destroy a live battle.
    assert.ok(
      await page.evaluate(() => {
        const before = JSON.stringify(state);
        const bad = { ...slots()[0], checkpoint: "invalid" };
        return !restore(bad) && JSON.stringify(state) === before && inMenu;
      }),
    );
    await page.click("#back");
    await page.click("#resume");
    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new Error("Storage full");
      };
      try {
        saveMatch();
      } finally {
        Storage.prototype.setItem = original;
      }
    });
    assert.match(await page.textContent("#saveBubble"), /Save failed/);
    const timing = await page.evaluate(() => {
      $("saveBubble").hidden = true;
      activeMs = 0;
      autosaveClock(59999);
      const early = !$("saveBubble").hidden;
      autosaveClock(1);
      return [early, $("saveBubble").hidden, $("saveBubble").textContent, slots().length];
    });
    assert.deepEqual(timing, [false, false, "✓ Autosaved", slotCount]);
    // Two tabs resume the same save, then make progress independently.
    const other = await page.context().newPage();
    other.setDefaultTimeout(timeout);
    await other.goto(page.url());
    await other.click("#resume");
    const first = await page.evaluate(() => {
      saveMatch();
      return session.id;
    });
    await other.evaluate(() => {
      sim.command(1);
      read();
      saveMatch();
    });
    assert.ok(await page.evaluate((id) => slots().some((s) => s.id === id), first));
    await other.close();
    // An arbitrary number of accepted inputs must not expand the saved state.
    assert.ok(
      await page.evaluate(() => {
        input(sim, "[1]");
        for (let i = 0; i < 100001; i++) if (!sim.issue(350, 310)) return false;
        read();
        if (!saveMatch()) return false;
        const entry = slots().find((s) => s.id === session.id);
        return entry.record.game.length < 10000 && restore(entry);
      }),
    );
    await page.click("#menu");
    await page.evaluate((fixture) => {
      localStorage.clear();
      localStorage.setItem(prefix + "broken", "{");
      localStorage.setItem(storageKey, JSON.stringify([null, fixture]));
    }, require("./legacy-save.json"));
    await page.reload();
    await page.click("#resume");
    assert.equal(await page.evaluate(() => state.time), 9);
    assert.equal(await page.evaluate(() => state.hp.length), 2);
    assert.ok(await page.evaluate(() => saveMatch("Old battle")));
    await page.evaluate(() => {
      for (let i = 0; i < 300 && !state.result; i++) {
        sim.command(0);
        read();
      }
    });
    assert.equal(await page.evaluate(() => state.result), "Defeat");
    await page.getByRole("button", { name: "New skirmish" }).click();
    assert.ok(await page.isVisible("#confirm"));
    assert.ok(await page.isHidden("#overlay"));
    await page.click("#cancel");
    assert.ok(await page.isVisible("#new"));
    assert.ok(await page.isHidden("#overlay"));
    await page.reload();
    await page.waitForFunction(() => !$("new").disabled);
    assert.equal(await page.isVisible("#resume"), false);
    await page.click("#loadGame");
    await page.locator(".slot").filter({ hasText: "Old battle" }).getByText("Load").click();
    assert.equal(await page.evaluate(() => state.time), 9);
    assert.equal(await page.evaluate(() => state.hp.length), 2);
    // The preceding release saved this game with a pending 25-second choice.
    const imported = await page.evaluate((item) => {
      if (!restore(item)) return false;
      sim.command(0);
      read();
      return [
        state.age,
        state.time,
        JSON.parse(output(sim,sim.save())).frontier == null,
        $("overlay").hidden,
        saveMatch(),
        slots().find((s) => s.id === session.id)?.record.version,
      ];
    }, require("./legacy-v2.json"));
    assert.deepEqual(imported, ["Prehistoric Age", 26, true, true, true, 35]);
    await page.evaluate(() => {
      $("visibility").value = "full";
      $("mapSize").value = "0";
      reset();
    });
    await fixtureAge(1);
    await key("z");
    await key("t");
    await clickWorld(390, 330);
    await ticks(10);
    await clickWorld(390, 300);
    await page.waitForSelector("#buildingHealth:not([hidden])");
    assert.match(await page.innerText("#buildingHealth"), /Tower.*47 \/ 47 HP/);
    assert.match(await page.innerText("#focus"), /Range 155/);
    assert.ok(
      await page.evaluate(() => {
        const arcs = [],
          old = ctx.arc;
        ctx.arc = (...args) => {
          arcs.push(args);
          old.apply(ctx, args);
        };
        scene(0);
        ctx.arc = old;
        return arcs.some(([x, y, r]) => x === inspect().x && y === inspect().y && r === 155);
      }),
    );
    // Inspecting an unavailable upgrade must work without purchasing anything.
    assert.ok(await page.isDisabled("#order-q"));
    await page.hover("#info-q");
    assert.match(
      await tip.innerText(),
      /24 stone.*Max HP.*47 → 78.*Damage per shot.*3.*Range.*155.*Insufficient resources/is,
    );
    await page.click("#info-0");
    assert.match(
      await tip.innerText(),
      /Bastion.*30 wood.*8s.*Max HP.*47 → 70.*Damage per shot.*3 → 5.*Range.*155.*unchanged/is,
    );
    assert.equal((await snapshot()).sites.find((b) => b.kind === "t" && !b.side).offline, 0);
    await key("Escape");
    assert.ok(await tip.isHidden());
    await page.focus("#info-q");
    assert.ok(await tip.isVisible());
    await page.evaluate(() => document.activeElement.blur());
    assert.ok(await tip.isHidden());
    await page.click("#order-0");
    await ticks(9);
    await page.hover("#info-q");
    assert.match(await tip.innerText(), /70 → 117/);
    await clickWorld(520, 365, "hover");
    await page.waitForSelector("#buildingHealth", { state: "hidden" });
    await page.evaluate(() => reset());
    await key("z");
    await key("h");
    await page.click("#fit");
    await clickWorld(1000, 110);
    await ticks(31);
    assert.ok((await snapshot()).sites.some((b) => b.kind === "h" && !b.side && b.x > 860 && b.work === 100));
    const fresh = await snapshot();
    assert.notDeepEqual(fresh.groves, opening.groves);
    await page.evaluate(() => reset(true));
    assert.deepEqual((await snapshot()).groves, fresh.groves);
    const startX = await page.evaluate(() => cx);
    await page.keyboard.down("Space");
    await dragWorld(250, 330, 490, 330);
    await page.keyboard.up("Space");
    assert.ok((await page.evaluate(() => cx)) < startX);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "3");
    await page.click("#terrainOptions summary");
    await page.selectOption("#islands", "1");
    assert.equal(await page.inputValue("#ocean"), "1");
    await page.selectOption("#mountains", "1");
    await page.selectOption("#sand", "1");
    for (const option of await page.locator("#regions input").all()) await option.check();
    await page.click("#terrainOptions summary");
    await page.selectOption("#opponents", "3");
    assert.match(await page.innerText("#summary"), /Rivals fight each other/);
    await page.selectOption("#matchLevel", "2");
    await page.fill("#mapSeed", "42");
    await page.click("#replace");
    const large = await snapshot();
    assert.ok(large.mountains.length && large.islands.length);
    assert.equal(large.terrain.sand, 1);
    assert.equal(large.terrain.regions, 63);
    assert.equal(large.info.regions.length, 17);
    assert.deepEqual(
      await page.evaluate(() => {
        const [a, b] = state.info.regions.filter((r) => r.kind === "Cave");
        const [x, y] = a.pos;
        const ore = { kind: "ore", x, y: y + 47 };
        state.resources.push(ore);
        const clear = !resourceAt(x, y),
          mine = resourceAt(x, y + 47) === ore;
        state.resources.pop();
        const fog = new Exploration(state.bounds);
        const model = {
          ...state,
          info: { ...state.info, surveyed: 3, caveOpen: false },
          sites: [],
          units: [],
          workers: [{ kind: "c", x, y, side: 0 }],
        };
        const hidden = fog.observe(model).info.caveOpen === undefined;
        model.workers.push({ kind: "c", side: 0, x: b.pos[0], y: b.pos[1] });
        const visible = fog.observe(model).info.caveOpen === false;
        model.workers[1].x += 150;
        const partial = fog.observe(model).info.caveOpen === undefined;
        const gate = { kind: "3", level: 13, work: 100, offline: 0 };
        return [clear, mine, hidden, visible, partial, wallSensor(gate), wallSensor({ ...gate, offline: 1 })];
      }),
      [true, true, true, true, true, 340, 0],
    );
    await page.evaluate(() => reset(true));
    assert.deepEqual((await snapshot()).islands, large.islands);
    assert.deepEqual((await snapshot()).info.regions, large.info.regions);
    await page.evaluate(() => {
      for (const option of $("regions").querySelectorAll("input")) option.checked = false;
    });
    assert.ok(
      await page.evaluate(
        () =>
          JSON.stringify(snapshotOf(stage({ version: 13, game: output(sim, sim.save()) }))) ===
          JSON.stringify(state),
      ),
    );
    await checkMarkers();
    assert.equal(large.workers.length, 20);
    assert.equal(large.info.level, 2);
    assert.equal(large.mapSeed, 42);
    assert.equal(large.camps.length, 4);
    assert.ok(large.bounds[2] * large.bounds[3] >= 10 * 2880 * 1320);
    const citizen = large.workers[0];
    await clickWorld(citizen.x, citizen.y - 10);
    await clickWorld(large.resources[0].x, large.resources[0].y, "right");
    await ticks(30);
    await key("p");
    await page.click("#journal");
    assert.match(await page.innerText("#events"), /Delivered/);
    const active = await snapshot();
    for (const speed of ["2", "4", "1"]) {
      const button = page.locator('#rates [data-rate="' + speed + '"]');
      await button.click();
      assert.equal(await page.inputValue("#speed"), speed);
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator('#rates [aria-pressed="true"]').count(), 1);
      assert.equal(await page.evaluate(() => paused), true);
      assert.deepEqual(await snapshot(), active);
    }
    assert.ok(active.workers[0].profile.food > 0);
    for (let s = 1; s <= 3; s++)
      assert.ok(active.sites.some((b) => b.side === s && b.kind === "b" && b.work === 100));
    await page.reload();
    await page.click("#resume");
    assert.deepEqual(await snapshot(), active);
    // Explore while paused without changing selection, issuing orders or advancing time.
    const cameraPos = () => page.evaluate(() => [cx, cy]);
    const oldGroup = await page.evaluate(() => group);
    const mini = await page.locator("#mini").boundingBox();
    await page.mouse.move(mini.x + mini.width * 0.3, mini.y + mini.height * 0.3);
    await page.mouse.down();
    const beforeDrag = await cameraPos();
    await page.mouse.move(mini.x + mini.width / 2, mini.y + mini.height / 2);
    const centered = await cameraPos();
    assert.ok(centered[0] > beforeDrag[0] && centered[1] > beforeDrag[1]);
    await page.mouse.up();
    await page.mouse.move(640, 320);
    await page.mouse.down();
    await page.mouse.move(760, 410);
    assert.ok(await page.isHidden("#selection"));
    const leftPan = await cameraPos();
    assert.ok(leftPan[0] < centered[0] && leftPan[1] < centered[1]);
    await page.mouse.move(640, 320);
    await page.mouse.up();
    assert.deepEqual(await page.evaluate(() => group), oldGroup);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(760, 410);
    await page.mouse.up({ button: "middle" });
    const panned = await cameraPos();
    assert.ok(panned[0] < centered[0] && panned[1] < centered[1]);
    const waitPan = (pos, axis, sign) =>
      page.waitForFunction(
        ([start, axis, sign]) => ([cx, cy][axis] - start[axis]) * sign > 5,
        [pos, axis, sign],
      );
    for (const [keyName, axis, sign, x, y] of [
      ["ArrowRight", 0, 1, 1279, 300],
      ["ArrowLeft", 0, -1, 1, 300],
      ["ArrowUp", 1, -1, 640, 1],
      ["ArrowDown", 1, 1, 640, 719],
    ]) {
      const start = await cameraPos();
      await page.keyboard.down(keyName);
      await waitPan(start, axis, sign);
      await page.keyboard.up(keyName);
      const position = await cameraPos();
      await page.mouse.move(x, y);
      await waitPan(position, axis, sign);
      await page.mouse.move(640, 320);
    }
    // Fixed frame duration isolates speed presets from machine load.
    const distances = await page.evaluate(() => {
      const control = $("panSpeed"),
        original = control.value,
        start = cx;
      arrows.add("ArrowRight");
      scrollCamera(0.05);
      scrollCamera(0.05);
      const values = Array.from(control.options, (option) => {
        control.value = option.value;
        cx = start;
        scrollCamera(0.05);
        return Math.round(((cx - start) * scale) / 0.05);
      });
      arrows.clear();
      control.value = original;
      cx = start;
      return values;
    });
    assert.deepEqual(distances, [320, 650, 1100, 1600]);
    assert.deepEqual(await page.evaluate(() => group), oldGroup);
    assert.deepEqual(await snapshot(), active);
    await page.click("#menu");
    await page.click("#options");
    await page.uncheck("#edgeScroll");
    await page.click("#back");
    await page.click("#resume");
    const stationary = await cameraPos();
    await page.mouse.move(1, 300);
    await page.waitForTimeout(150);
    assert.deepEqual(await cameraPos(), stationary);
    await page.click("#fit");
    await page.click("#menu");
    await page.click("#new");
    assert.equal(await page.inputValue("#mapSeed"), "");
    await page.click("#replace");
    const next = await snapshot();
    assert.equal(next.size, 2);
    assert.equal(next.hp.length, 2);
    await page.click("#menu");
    await page.click("#new");
    await page.click("#replace");
    const another = await snapshot();
    assert.notDeepEqual(another.camps, next.camps);
    assert.notDeepEqual(another.resources, next.resources);
    assert.ok(next.lakes.length);
    // Check real canvas pixels on a large map, independently of the camera.
    async function checkMarkers() {
      assert.ok(
        await page.evaluate(() => {
          drawMinimap();
          const ctx = mini.getContext("2d");
          const visible = (u) => {
            const x = Math.round(((u.x - leftEdge) * mini.width) / W);
            const y = Math.round(((u.y - topEdge) * mini.height) / H);
            const color = parseInt(teams[u.side].slice(1), 16);
            const data = ctx.getImageData(x - 3, y - 3, 7, 7).data;
            for (let i = 0; i < data.length; i += 4) {
              if (((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) === color) return true;
            }
            return false;
          };
          return state.sites.every(visible) && state.workers.every(visible) && state.units.every(visible);
        }),
      );
    }
    await checkMarkers();
    assert.equal(await page.textContent("#idleCount"), "5");
    // Keep the raid timing independent of the random layouts checked above.
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "3");
    await page.fill("#mapSeed", "42");
    await page.click("#replace");
    await key(".");
    const district = await snapshot();
    const minerId = district.idle[0];
    const quarry = district.resources.find((r) => r.kind === "stone");
    await clickWorld(quarry.x, quarry.y, "right");
    const worker = async () => (await snapshot()).workers.find((w) => w.id === minerId);
    assert.ok((await worker()).order);
    for (let i = 0; i < 12 && !(await snapshot()).pending[2]; i++) await ticks(1);
    assert.equal((await snapshot()).pending[2], 16);
    // Hold the frame after the real shelter shortcut. Opening the journal
    // must not give the miner time to reach the settlement.
    await page.evaluate(() => {
      window.addEventListener("keydown", () => { started = false; }, { once: true });
    });
    await key("g");
    await page.click("#journal");
    assert.match(await page.innerText("#record"), /Occupation · Seeking shelter/);
    await ticks(10);
    assert.match(await page.innerText("#record"), /Occupation · Sheltered/);
    await page.click("#journal");
    assert.ok((await worker()).inside);
    await page.evaluate(() => { started = true; });
    await page.click("#ledgerButton");
    assert.equal(
      await page.locator("#accounts tr").filter({ hasText: "Stone" }).innerText(),
      "Stone\t16\t0\t16",
    );
    await page.click("#ledgerButton");
    await key("x");
    assert.ok(!(await worker()).inside);
    await ticks(65);
    await checkMarkers();
    const invader = (await snapshot()).units.find((u) => u.side === 1 && u.route.length);
    assert.ok(invader);
    await ticks(3);
    const moved = (await snapshot()).units.find((u) => u.id === invader.id);
    assert.ok(Math.hypot(moved.x - invader.x, moved.y - invader.y) > 20);
    await checkMarkers();
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#mapSize", "0");
    await page.click("#replace");
    await fixtureAge(1);
    await key("z");
    await key("y");
    await clickWorld(390, 330);
    await ticks(12);
    await clickWorld(390, 302);
    assert.equal(await page.locator("#order-u").count(), 0);
    await page.click("#studyButton");
    await page.hover('[data-topic="u"]');
    assert.match(await page.innerText("#studyDetail"), /Carts.*24 food or timber.*30 coin/s);
    await page.hover('[data-topic="g"]');
    assert.match(await page.innerText("#studyDetail"), /Specialists.*24 stone, ore or gold.*20 coin/s);
    await page.click("#studyClose");
    const foodTrades = page.locator("#exchange tr").first().locator("button");
    await foodTrades.first().click();
    assert.ok(await foodTrades.last().isDisabled());
    await foodTrades.first().click();
    await foodTrades.last().click();
    assert.deepEqual((await snapshot()).stocks, [59, 75, 0, 0, 2]);
    assert.equal((await snapshot()).income[0], 0);
    await page.evaluate(() => reset(true));
    await fixtureAge(4);
    assert.equal((await snapshot()).build.find(a=>a.key==="7").reason,"Torsion springs");
    // Exercise the Engineer and resource requirements independently after discovery.
    await page.evaluate(()=>{
      const data=JSON.parse(output(sim,sim.save()));
      data.nations[0].program.levels["¯"]=2;
      sim=stage({version:saveVersion,game:JSON.stringify(data)});
      read();
    });
    await key("z");
    assert.equal(await page.locator("#catalog").count(), 0);
    await key("Tab");
    assert.equal(await page.inputValue("#shelf"), "1");
    assert.ok(await page.isDisabled("#order-7"));
    await page.click("#order-w");
    await clickWorld(390, 330);
    await ticks(3);
    // Keep the refund stable while the browser moves the pointer.
    await page.evaluate(() => {
      started = false;
    });
    await clickWorld(390, 305);
    assert.match(await page.innerText("#order--"), /wood/);
    await page.click("#order--");
    assert.equal((await snapshot()).sites.filter((b) => b.kind === "w").length, 0);
    await key("z");
    await key("w");
    await clickWorld(390, 330);
    await ticks(10);
    await clickWorld(390, 305);
    const workshop = async () => (await snapshot()).sites.find((b) => b.kind === "w" && !b.side);
    const labId = (await workshop()).id;
    await clickWorld(480, 230, "right");
    const [rx, ry] = (await workshop()).rally;
    assert.ok(Math.hypot(rx - 480, ry - 230) < 3);
    await page.click("#order-9");
    assert.deepEqual((await snapshot()).reserved, [25, 10]);
    assert.equal((await workshop()).producing,true);
    assert.match(await page.innerText("#engineering"), /Foundry.*8s.*Queue retained/);
    await page.hover("#info-6");
    assert.match(await tip.innerText(), /Cooperative.*5.*pollution/s);
    await page.hover("#info-0");
    assert.match(await tip.innerText(), /Foundry.*6s → 3s.*pollution/s);
    // Advance the retrofit only through ticks() while inspecting its queued Engineer.
    await page.evaluate(() => {
      window.addEventListener("click", () => { started = false; }, { once: true });
    });
    await page.click("#order-0");
    assert.ok(await tip.isHidden());
    await ticks(3);
    assert.ok((await workshop()).offline > 0);
    assert.equal((await workshop()).producing,false);
    await checkProgress("0", 80);
    assert.match(await page.innerText("#order-0"), /Foundry/);
    assert.ok(await page.isDisabled("#order-9"));
    assert.ok(
      await page.evaluate(() => {
        const trial = stage({ version: 13, game: output(sim, sim.save()) });
        return JSON.stringify(snapshotOf(trial)) === JSON.stringify(state);
      }),
    );
    await ticks(6);
    assert.equal((await workshop()).name, "Foundry");
    await page.evaluate(() => { started = true; });
    assert.ok(await page.isHidden("#orders progress"));
    assert.equal(await page.evaluate(() => selected), labId);
    await ticks(3);
    assert.deepEqual((await snapshot()).reserved, [0, 0]);
    assert.ok((await snapshot()).workers.some((w) => w.engineer && !w.side));
    await key("z");
    if (!(await page.isVisible("#order-7"))) await page.selectOption("#shelf", "1");
    await page.hover("#info-7");
    assert.match(
      await tip.innerText(),
      /Ballista.*Engineer required.*Damage per shot.*6.*Range.*155.*Gather timber/is,
    );
    await clickWorld(172, 202, "right");
    await ticks(17);
    assert.ok(await page.isEnabled("#order-7"));
    await page.evaluate(() => reset(true));
    await key("z");
    await key("b");
    await clickWorld(390, 330);
    await ticks(10);
    await clickWorld(390, 305);
    await page.click("#order-h");
    assert.equal(await page.evaluate(() => group.length), 2);
    await clickWorld(390, 305);
    await page.hover("#info-0");
    assert.match(await tip.innerText(), /Hunting Camp → Hunters’ lodge.*60 → 90.*4s → 2s.*5s → 2.5s/is);
    await page.click("#order-n");
    await page.click("#order-6");
    assert.match(await page.innerText("#engineering"), /Refund 20 food/);
    // Declining resumes training. Do not let a four-second Clubman finish
    // between the refund checks on a slow software-rendered browser.
    await page.evaluate(() => {
      $("order--").click();
      started = false;
    });
    assert.deepEqual((await snapshot()).reserved, [20, 0]);
    await page.click("#order-6");
    await page.hover("#info-8");
    assert.match(await tip.innerText(), /Marksmen.*Rock Thrower training.*5s → 2.5s.*refund 20 food/s);
    await page.click("#order-8");
    assert.match(await page.innerText("#order-0"), /Marksmen/);
    assert.ok(await page.isVisible("#order-0 progress"));
    assert.deepEqual((await snapshot()).reserved, [0, 0]);
    await ticks(9);
    assert.match(await page.innerText("#focus"), /Marksmen/);
    assert.ok(await page.isDisabled("#order-n"));
    assert.ok(await page.isEnabled("#order-r"));
    await page.evaluate(() => reset(true));
    await key("z");
    await page.selectOption("#shelf", "2");
    await page.click("#order-F");
    await clickWorld(390, 330);
    assert.ok(!(await snapshot()).sites.some((b) => b.kind === "F"));
    await clickWorld(485, 246);
    await ticks(13);
    assert.ok((await snapshot()).sites.some((b) => b.kind === "F" && b.work === 100));
    // A rally point alone is a game order and must survive closing the game.
    await page.evaluate(() => reset(true));
    await key("j");
    await clickWorld(480, 230, "right");
    const firstRally = (await snapshot()).sites[0].rally;
    assert.ok(firstRally);
    assert.ok(await page.isEnabled("#pause"));
    await page.click("#menu");
    await page.reload();
    await page.click("#resume");
    assert.deepEqual((await snapshot()).sites[0].rally, firstRally);
    await key("/");
    assert.equal((await snapshot()).sites[0].rally, null);
    await page.setViewportSize({ width: 1024, height: 640 });
    assert.ok(await page.evaluate(() => $("menu").getBoundingClientRect().right <= innerWidth));
    await key("z");
    // Compare every tooltip on the same frame. A changed command list
    // replaces the hover target while the browser is measuring its bounds.
    const wasRunning = await page.evaluate(() => {
      const running = started;
      started = false;
      return running;
    });
    for (const button of ["#order-b", "#order-w", "#order-F"]) {
      assert.ok(await page.isVisible(button));
      assert.ok(await page.evaluate(() => $("orders").scrollWidth <= $("orders").clientWidth));
      for (const node of await page.locator("#orders button[id^='order-']").all()) {
        await node.hover();
        assert.ok(await tip.isHidden());
        await node.locator("..").locator(".infoDot").hover();
        assert.match(await tip.innerText(), /Level 1.*HP/is);
        const box = await tip.boundingBox();
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 1024);
      }
      await key("Tab");
    }
    await page.evaluate(running => { started = running; }, wasRunning);
    // A version 10 match has neither research state nor a study checkpoint.
    assert.ok(
      await page.evaluate(() => {
        if (!saveMatch()) return false;
        const entry = slots().find((s) => s.id === session.id);
        const game = JSON.parse(entry.record.game);
        for (const n of game.nations) delete n.research;
        entry.record = { ...entry.record, game: JSON.stringify(game), version: 10 };
        const checkpoint = JSON.parse(entry.checkpoint);
        legacyTroops(checkpoint);
        checkpoint.build = checkpoint.build.filter((a) => !"YZ[]".includes(a.key));
        delete checkpoint.godmode;
        delete checkpoint.pontoon;
        delete checkpoint.study;
        entry.checkpoint = JSON.stringify(checkpoint);
        return restore(entry) && studyState.stage === "Open";
      }),
    );
    // Play the spring flood from a real Workshop and reload both before and after the draw.
    await page.evaluate(() => reset(true));
    await page.click("#studyButton");
    await page.click("#floodTab");
    assert.ok(await page.isDisabled('[data-study="f"]'));
    await page.click("#studyClose");
    await key("z");
    await key("w");
    await clickWorld(390, 330);
    await ticks(10);
    await clickWorld(390, 305);
    await page.click("#studyButton");
    await page.click('[data-study="f"]');
    await ticks(6);
    const research = () => page.evaluate(() => studyState);
    await key("p");
    const activeStudy = await research();
    assert.ok(activeStudy.working && activeStudy.remaining < activeStudy.total);
    assert.equal(activeStudy.offers, null);
    assert.equal((await snapshot()).food, 45);
    assert.equal((await snapshot()).timber, 45);
    await page.click("#menu");
    await page.reload();
    await page.click("#resume");
    assert.equal((await research()).remaining, activeStudy.remaining);
    await key("p");
    await ticks(21);
    assert.equal((await research()).stage, "Ready");
    const offers = (await research()).offers;
    assert.deepEqual([...offers].sort(), ["Irrigation", "Spans"]);
    await page.click("#studyButton");
    await page.click('[data-study="b"]');
    await page.click("#menu");
    await page.reload();
    await page.click("#resume");
    assert.equal((await research()).stage, "Banked");
    assert.deepEqual((await research()).offers, offers);
    await page.click("#studyButton");
    await page.click('[data-study="2"]');
    assert.equal((await research()).stage.Adopted, offers[1]);
    assert.match(await page.innerText("#studyList"), /Declined.*Adopted/s);
    await page.click("#studyClose");
    // Upgrade a real version 11 checkpoint with its adopted flood finding.
    assert.ok(
      await page.evaluate(() => {
        if (!saveMatch()) return false;
        const entry = slots().find((s) => s.id === session.id);
        const game = JSON.parse(entry.record.game);
        for (const n of game.nations) delete n.academy;
        const checkpoint = JSON.parse(entry.checkpoint);
        legacyTroops(checkpoint);
        checkpoint.build = checkpoint.build.filter((a) => !"YZ[]".includes(a.key));
        delete checkpoint.godmode;
        delete checkpoint.pontoon;
        delete checkpoint.study.academy;
        entry.record = { ...entry.record, version: 11, game: JSON.stringify(game) };
        entry.checkpoint = JSON.stringify(checkpoint);
        return restore(entry) && studyState.stage.Adopted && !studyState.academy.state.hall;
      }),
    );
    await page.evaluate(() => {
      const data = JSON.parse(output(sim, sim.save()));
      data.nations[0].timber = 200;
      data.nations[0].food = 200;
      data.truces = [2, 1, 0, 0];
      sim = stage({ version: 13, game: JSON.stringify(data) });
      paused = false;
      read();
    });
    await fixtureAge(1);
    await key("z");
    await key("m");
    await clickWorld(270, 185);
    await ticks(16);
    await page.click("#studyButton");
    await page.click("#hallTab");
    await page.click('[data-study="h"]');
    // Exercise the offline model adapter with a deterministic stand-in.
    await page.evaluate(() => {
      Object.defineProperty(globalThis, "LanguageModel", {
        configurable: true,
        value: {
          availability: async () => "available",
          create: async () => ({
            prompt: async () => JSON.stringify({ stone: 4, speed: 10, host: "m" }),
            destroy() {},
          }),
        },
      });
    });
    await page.check("#advisor");
    await page.click('[data-study="j"]');
    await page.waitForFunction(() => studyState.academy.state.proposal?.local);
    assert.match(await page.innerText("#mix"), /Local proposal/);
    assert.equal(await page.evaluate(() => allocation('{"stone":6,"speed":15,"host":"m"}')), 0);
    await ticks(6);
    assert.ok(await page.isVisible("#hallProgress"));
    assert.match(await page.innerText("#hallStaff"), /Scholar #/);
    await ticks(16);
    await page.click('[data-study="t"]');
    assert.equal((await research()).academy.state.school, "Trailcraft");
    assert.ok(await page.isDisabled('[data-study="m"]'));
    await page.click("#studyClose");
    await key("z");
    await key("h");
    // Leave clearance for the migrating herd even if the live clock reaches winter.
    await clickWorld(210, 480);
    await ticks(17);
    assert.ok((await snapshot()).sites.some(b => !b.side && b.kind === "h" && b.work === 100));
    await page.click("#studyButton");
    await page.click("#trailTab");
    await page.click('[data-study="c"]');
    await page.click('[data-study="p"]');
    await ticks(15);
    assert.match(await page.innerText("#trailStatus"), /expires/);
    assert.ok(await page.evaluate(() => saveMatch()));
    await page.click("#studyClose");
    // Version 12 carried Academy progress before portable workshops or cheats.
    assert.ok(
      await page.evaluate(() => {
        const entry = slots().find((s) => s.id === session.id);
        const game = JSON.parse(entry.record.game);
        // A rival can start a pontoon during the study. Version 12 has
        // neither bridge kits nor a bridge job, even while en route.
        delete game.pontoon;
        const engineers = new Set();
        for (const w of game.workers) {
          if (w.kit) engineers.add(w.id);
          if (w.job === "Bridge") {
            w.job = "Idle";
            w.walk.route = [];
          }
          delete w.kit;
        }
        for (const n of game.nations) delete n.godmode;
        entry.record = { ...entry.record, version: 12, game: JSON.stringify(game) };
        const checkpoint = JSON.parse(entry.checkpoint);
        // Refresh only the affected workers' derived occupation and route.
        if (engineers.size) {
          const workers = snapshotOf(stage(entry.record)).workers;
          checkpoint.workers = checkpoint.workers.map(w =>
            engineers.has(w.id) ? workers.find(v => v.id === w.id) : w);
        }
        legacyTroops(checkpoint);
        checkpoint.build = checkpoint.build.filter((a) => !"YZ[]".includes(a.key));
        delete checkpoint.godmode;
        delete checkpoint.pontoon;
        entry.checkpoint = JSON.stringify(checkpoint);
        return (
          restore(entry) &&
          studyState.academy.state.school === "Trailcraft" &&
          !state.godmode &&
          !state.pontoon.project
        );
      }),
    );
    // No resource cheat leaks into another match or triggers while running.
    await page.evaluate(() => reset(true));
    await page.keyboard.type("godmode");
    assert.equal((await snapshot()).godmode, false);
    await page.evaluate(() => reset(true));
    await page.click("#pause");
    await page.keyboard.type("godmodx");
    assert.ok(await page.isHidden("#cheatMessage"));
    await page.keyboard.type("godmode");
    assert.match(await page.innerText("#cheatMessage"), /GODMODE.*Unlimited.*coin.*resume/);
    assert.equal((await snapshot()).godmode, false);
    assert.equal((await snapshot()).food, 75);
    await key("p");
    assert.ok((await snapshot()).godmode);
    for (const id of ["food", "timber", "stone", "ore", "coin"])
      assert.equal(await page.innerText("#" + id), "∞");
    await page.click("#menu");
    await page.reload();
    await page.click("#resume");
    assert.ok((await snapshot()).godmode);
    // Protect the sole Engineer during the bridge study.
    await setTruce();
    await key("z");
    await key("w");
    await clickWorld(390, 330);
    await ticks(10);
    await clickWorld(390, 305);
    await page.click("#order-5");
    assert.ok((await snapshot()).info.foodYear.flint);
    assert.equal(await page.locator("#order-5").count(), 0);
    await page.click("#order-9");
    await ticks(7);
    await page.click("#studyButton");
    await page.click('[data-study="f"]');
    await ticks(28);
    const index = (await research()).offers.indexOf("Spans");
    assert.ok(index >= 0);
    await page.click('[data-study="' + (index + 1) + '"]');
    await page.click("#trailTab");
    await page.click('[data-study="n"]');
    await ticks(7);
    assert.ok(await page.isVisible("#spanMeter"));
    await ticks(15);
    assert.match(await page.innerText("#spanStatus"), /North.*Open/);
    assert.ok(await page.evaluate(() => saveMatch()));
    await page.click("#studyClose");
    await page.evaluate(() => reset(true));
    assert.equal((await snapshot()).godmode, false);
    assert.equal((await snapshot()).pontoon.project, null);
    await key("z");
    await key("3");
    await clickWorld(390, 330);
    const walls = async () => (await snapshot()).sites.filter((b) => !b.side && "23".includes(b.kind));
    assert.equal((await walls()).length, 0);
    await key("Escape");
    await key("z");
    await key("2");
    await dragWorld(390, 294, 394, 366);
    assert.equal((await walls()).length, 3);
    await ticks(27);
    const middle = (await walls())[1];
    assert.equal(middle.work, 100);
    const wallStart = (await walls())[0];
    await key("z");
    await key("2");
    await dragWorld(wallStart.x, wallStart.y, wallStart.x + 62, wallStart.y + 2);
    assert.equal((await walls()).length, 4);
    const corner = (await walls())[3];
    assert.equal(corner.x, wallStart.x + 60);
    assert.equal(corner.y, wallStart.y);
    await ticks(12);
    await key("z");
    await key("3");
    await clickWorld(middle.x, middle.y - 10);
    await ticks(12);
    assert.equal((await walls()).length, 4);
    assert.equal((await walls())[1].kind, "3");
    assert.equal((await walls())[1].id, middle.id);
    await page.evaluate(() => reset(true));
    await key("z");
    await key("2");
    await dragWorld(390, 330, 450, 294);
    const diagonal = await walls();
    assert.equal(diagonal.length, 2);
    assert.equal(diagonal[1].x - diagonal[0].x, 60);
    assert.equal(diagonal[1].y - diagonal[0].y, -36);
    await ticks(20);
    await clickWorld(diagonal[0].x, diagonal[0].y - 14);
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.click("#order-delete");
    assert.equal((await walls()).length, 2);
    page.once("dialog", (dialog) => dialog.accept());
    await key("Backspace");
    assert.deepEqual(
      (await walls()).map((b) => b.id),
      [diagonal[1].id],
    );
    await key("j");
    assert.equal(await page.locator("#order-delete").count(), 0);
    await page.evaluate(() => reset(true));
    await fixtureAge(1);
    await key("z");
    await key("t");
    await clickWorld(390, 294);
    await ticks(11);
    await key("z");
    await key("2");
    await dragWorld(390, 294, 390, 366);
    assert.deepEqual(
      (await walls()).map((b) => [b.x, b.y]),
      [
        [390, 330],
        [390, 366],
      ],
    );
    await page.evaluate(() => reset(true));
    await page.click("#ledgerButton");
    await page.selectOption("#crewSupply", {label:"Timber"});
    await page.click("#ledger summary:has-text('Plan a crew')");
    await page.click("#previewCrew");
    assert.match(await page.innerText("#crewReport"), /Would send #/);
    assert.equal((await snapshot()).idle.length, 5);
    await page.click("#sendCrew");
    assert.equal((await snapshot()).idle.length, 2);
    await page.click("#recallCrew");
    assert.match(await page.innerText("#crewReport"), /3 recalled/);
    await page.click("#ledger summary:has-text('Plan a crew')");
    await page.click("#ledger summary:has-text('Diplomacy')");
    await page.click("#passageOptions button");
    assert.equal((await snapshot()).info.passage.rival,1);
    assert.match(await page.getAttribute("#ledgerButton","data-pact"), /⚑ 01:/);
    await page.click("#passageOptions button");
    assert.equal((await snapshot()).info.passage.broken,true);
    await page.click("#ledger summary:has-text('Diplomacy')");
    await page.click("#ledgerButton");
    await page.evaluate(() => reset(true));
    await fixtureAge(2);
    await page.evaluate(() => {
      const data=JSON.parse(output(sim,sim.save()));
      data.nations[0].timber=500;
      sim=stage({version:saveVersion,game:JSON.stringify(data)});
      read();
    });
    for (const x of [390,490]) {
      await key("z");
      await key("t");
      await clickWorld(x,330);
      await ticks(15);
    }
    const anchors=(await snapshot()).sites.filter(b=>!b.side && b.kind==="t");
    assert.equal(anchors.length,2);
    await key("z");
    await key("2");
    await dragWorld(490,330,392,327);
    assert.equal((await walls()).length,1);
    await ticks(20);
    const joint=(await walls())[0];
    assert.equal(joint.x,Math.round((anchors[0].x+anchors[1].x)/2));
    await key("z");
    await key("3");
    await clickWorld(joint.x,joint.y-10);
    await ticks(20);
    assert.equal((await walls())[0].kind,"3");
    assert.equal((await walls())[0].work,100);
    await page.evaluate(() => reset(true));
    await fixtureAge(5);
    await page.evaluate(() => {
      const data = JSON.parse(output(sim,sim.save()));
      data.nations[0].timber = data.nations[0].food = 500;
      sim = stage({version:saveVersion, game:JSON.stringify(data)});
      read();
    });
    await page.evaluate(()=>{
      input(sim,JSON.stringify(state.idle));
      if(!sim.plot("Z".charCodeAt(0),390,330,true))throw Error("teaching center");
    });
    await ticks(22);
    await page.click("#studyButton");
    await page.click("#technologyTab");
    for (const [kind,other] of [["*","%"],[")","("]]) {
      await page.click('[data-topic="'+kind+'"]');
      assert.match(await page.innerText("#studyType"),/Choose one/i);
      await page.click("#fundStudy");
      await ticks(14);
      await page.click('[data-topic="'+other+'"]');
      assert.ok(await page.isDisabled("#fundStudy"));
      assert.match(await page.innerText("#studyGate"),/Already chose/i);
    }
    await page.click("#studyClose");
    await page.evaluate(() => {
      reset(true);
      const data = JSON.parse(output(sim, sim.save()));
      data.nations[0].age = 2;
      data.nations[0].timber = 200;
      data.nations[0].food = 200;
      sim = stage({ version: 14, game: JSON.stringify(data) });
      read();
    });
    await key("z");
    await key("Tab");
    await page.click("#order-D");
    await clickWorld(390, 330);
    await ticks(11);
    await clickWorld(390, 305);
    for (const k of "BLM") assert.ok(await page.isEnabled("#order-" + k));
    await page.click("#order-S");
    await ticks(9);
    assert.ok((await snapshot()).units.some((u) => !u.side && u.kind === "S"));
    const veteran = await page.evaluate(() => {
      const data = JSON.parse(output(sim, sim.save()));
      const u = data.units.find((u) => !u.side && u.kind === "S");
      u.kind = "n";
      u.hp = u.max_hp = 6;
      sim = stage({ version: 14, game: JSON.stringify(data) });
      read();
      selectSquads([u.id]);
      update();
      return u.id;
    });
    await page.click("#order-U");
    await ticks(2);
    assert.ok(await page.locator("#order-U progress").count());
    await page.click("#order--");
    assert.ok(await page.isEnabled("#order-U"));
    await page.click("#order-U");
    await ticks(6);
    assert.equal((await snapshot()).units.find((u) => u.id === veteran).kind, "S");
    await key("Control+1");
    assert.ok(
      await page.evaluate(() => {
        if (!saveMatch("Army orders")) return false;
        formations.clear();
        return restore(slots().find((s) => s.name === "Army orders")) && formations.has("1");
      }),
    );
    await key("a");
    await key("1");
    assert.deepEqual(await page.evaluate(() => group), [veteran]);
    await page.click("#order-h");
    assert.equal((await snapshot()).units.find((u) => u.id === veteran).stance, "h");
    await page.click("#order-g");
    await clickWorld(480, 330, "right");
    const sentry=(await snapshot()).units.find(u=>u.id===veteran);
    assert.equal(sentry.stance,"g");
    await page.click("#ledgerButton");
    await page.click("#ledger summary:has-text('Guard groups')");
    await page.fill("#groupName","North ford");
    await page.click("#bindGroup");
    assert.match(await page.innerText("#savedGroup"),/North ford/);
    await page.click("#recallGroup");
    assert.notEqual((await snapshot()).units.find(u=>u.id===veteran).stance,"g");
    assert.ok(Math.hypot(sentry.post[0]-480,sentry.post[1]-330)<3);
    await key("t");
    // The guard may still be at the post. Patrol requires at least 10 units of distance.
    await clickWorld(470, 360, "right");
    assert.equal((await snapshot()).units.find((u) => u.id === veteran).stance, "t");
    await key("f");
    // Observe each real context-menu order before a simulation tick can
    // consume it. The next order starts the simulation again.
    const stopAfterOrder = () => page.evaluate(() => {
      world.addEventListener("contextmenu", () => { started = false; }, { once: true });
    });
    await stopAfterOrder();
    await clickWorld(460, 330, "right");
    assert.ok((await snapshot()).units.find((u) => u.id === veteran).route.length);
    await stopAfterOrder();
    await page.keyboard.down("Shift");
    await clickWorld(470, 360, "right");
    await page.keyboard.up("Shift");
    assert.equal(
      await page.evaluate(
        (id) => JSON.parse(output(sim, sim.save())).units.find((u) => u.id === id).service.orders.next.length,
        veteran,
      ),
      1,
    );
    await key("r");
    assert.equal((await snapshot()).units.find((u) => u.id === veteran).stance, "r");
    await page.evaluate((id) => {
      const data = JSON.parse(output(sim, sim.save()));
      const unit = data.units.find((u) => u.id === id);
      unit.service.deeds = [{ at: data.time, pos: [390, 330], rescued: false, ally: data.sites[0].id }];
      unit.service.wound = [data.time, "r", 1];
      sim = stage({ version: 15, game: JSON.stringify(data) });
      read();
    }, veteran);
    await page.hover("#info-focus");
    assert.match(await tip.innerText(), /Rock Thrower.*Hero candidate/s);
    await page.click("#order-y");
    assert.match(await page.evaluate(() => notice), /Defended building/);
    await page.click("#fit");

    await key("z");
    await key("w");
    await clickWorld(270, 185);
    await ticks(15);
    await clickWorld(270, 165);
    await page.click("#order-R");
    await ticks(13);
    assert.ok((await snapshot()).units.some((u) => !u.side && u.kind === "R"));
    await page.evaluate(() => reset(true));
    // Drive one controlled half-second frame per speed without scheduling extra frames.
    const steps = await page.evaluate(() => {
      const request = window.requestAnimationFrame;
      const original = $("speed").value;
      try {
        window.requestAnimationFrame = () => 0;
        started = true;
        paused = false;
        elapsed = 0.01;
        last = 1000;
        return [...document.querySelectorAll("#rates button")].map((button) => {
          button.click();
          const before = state.time * 10 + state.phase;
          frame(last + 500);
          return state.time * 10 + state.phase - before;
        });
      } finally {
        window.requestAnimationFrame = request;
        last = undefined;
        $("speed").value = original;
        $("speed").dispatchEvent(new Event("change"));
      }
    });
    assert.deepEqual(steps, [5, 10, 20]);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#visibility", "explore");
    await page.selectOption("#mapSize", "3");
    await page.fill("#mapSeed", "42");
    await page.click("#replace");
    const fog = await page.evaluate(() => {
      drawMinimap();
      const [x, y] = state.camps[1];
      const pixel = mini
        .getContext("2d")
        .getImageData(
          Math.round(((x - leftEdge) * mini.width) / W),
          Math.round(((y - topEdge) * mini.height) / H),
          1,
          1,
        );
      return [
        Array.from(pixel.data),
        state.sites.some((b) => b.side),
        inSight(...state.camps[0]),
        buildingAt(x, y) === undefined,
      ];
    });
    assert.deepEqual(fog, [[19, 28, 35, 255], false, true, true]);
    const preview = await page.evaluate(() => {
      const live = vision;
      try {
        vision = new Exploration([0, 0, 1440, 660]);
        const site = { x: 850, y: 330, side: 1, kind: "b", id: 999, work: 100, queue: [{ name: "Clubman" }] };
        const raw = {
          ...state,
          sites: [site],
          units: [
            { kind: "d", side: 0, x: 100, y: 330 },
            { kind: "d", side: 0, x: 1000, y: 330 },
          ],
          workers: [],
        };
        const visible = vision.observe(raw);
        const path = visibleRoute({
          x: 100,
          y: 330,
          route: [
            [200, 330],
            [1000, 330],
          ],
        });
        return [path, visible.sites[0].queue];
      } finally {
        vision = live;
      }
    });
    assert.deepEqual(preview, [[[200, 330]], []]);

    // A scout sees an enemy camp. Its last report must not follow unseen changes.
    const reports = await page.evaluate(() => {
      const raw = snapshotOf(sim);
      const camp = raw.sites.find((b) => b.side === 1);
      const scout = { kind: "d", x: camp.x + 270, y: camp.y, side: 0 };
      const survey = new Exploration(raw.bounds);
      const near = { ...raw, units: [scout], time: 11 };
      const known = survey.observe(near).sites.some((b) => b.id === camp.id);
      const after = { ...raw, time: 30, sites: raw.sites.filter((b) => b.id !== camp.id) };
      const lost = survey.observe(after);
      const memory = new Exploration(raw.bounds, survey.save());
      const report = memory.reports.get(camp.id);
      memory.observe({ ...after, units: [scout] });
      return [known, lost.workers.some((w) => w.side), report?.time, memory.reports.has(camp.id)];
    });
    assert.deepEqual(reports, [true, false, 11, false]);
    await ticks(10);
    const rivalScout = await page.evaluate(() => {
      const raw = snapshotOf(sim);
      const scout = raw.units.find((u) => u.side === 1 && u.kind === "d");
      return [
        !!scout?.route.length,
        state.units.some((u) => u.id === scout?.id),
        JSON.parse(output(sim, sim.save())).recon[1].reports.length,
      ];
    });
    assert.deepEqual(rivalScout, [true, false, 0]);
    // Walk a real Citizen outside the starting radius and back on Twin Fords.
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#visibility", "explore");
    await page.selectOption("#mapSize", "0");
    // The northern house plot and the walk to the ford must be unguarded.
    await page.fill("#mapSeed", "43");
    await page.click("#replace");
    // A returning Citizen can start construction from memory, even after restoring the grid.
    const construction = await page.evaluate(() => {
      reset(true);
      const id = state.workers[0].id;
      const house = () => state.sites.find((b) => !b.side && b.kind === "h");
      const advanceUntil = (done) => {
        for (let i = 0; i < 40 && !done(); i++) {
          sim.command(0);
          read();
        }
      };
      selectSquads([id]);
      const timber = state.timber;
      order("h");
      selectAt(530, 170);
      const blocked = !house() && state.timber === timber && !wallPlan(530, 170, false).valid;
      placing = false;
      send(530, 170);
      advanceUntil(() => inSight(530, 170));
      const arrived = inSight(530, 170);
      send(315, 320);
      advanceUntil(() => !inSight(530, 170));
      vision = new Exploration(state.bounds, vision.save());
      read();
      const remembered = !inSight(530, 170) && wallPlan(530, 170, false).valid;
      order("h");
      selectAt(530, 170);
      const worker = state.workers.find((w) => w.id === id);
      const extra = state.workers[1].id;
      selectSquads([extra]);
      send(530, 170);
      const assigned =
        state.workers.find((w) => w.id === extra).job === "Building" &&
        house()?.work === 0 &&
        worker.job === "Building" &&
        worker.route.length > 0 &&
        !inSight(530, 170);
      advanceUntil(() => house()?.work === 100);
      const complete = house()?.work === 100;
      reset(true);
      return { blocked, arrived, remembered, assigned, complete };
    });
    assert.deepEqual(construction, {
      blocked: true,
      arrived: true,
      remembered: true,
      assigned: true,
      complete: true,
    });
    const explored = await page.evaluate(() => {
      const [x, y] = state.camps[0];
      const id = state.workers[0].id;
      const unseen = !inSight(950, 330);
      selectSquads([id]);
      send(950, 330);
      for (let i = 0; i < 60 && !inSight(950, 330); i++) {
        sim.command(0);
        read();
      }
      const arrived = inSight(950, 330);
      send(x + 110, y);
      for (let i = 0; i < 45 && inSight(950, 330); i++) {
        sim.command(0);
        read();
      }
      const cells = vision.save().cells;
      const hidden = !inSight(950, 330);
      if (!saveMatch("Scouting")) return [];
      const saved = slots().find((s) => s.name === "Scouting");
      reset(true);
      const fresh = vision.save().cells !== cells;
      const loaded = restore(saved);
      if (
        JSON.stringify(JSON.parse(saved.record.game).recon) !==
        JSON.stringify(JSON.parse(output(sim, sim.save())).recon)
      )
        return [];
      return [unseen, arrived, hidden, fresh, loaded, vision.save().cells === cells];
    });
    assert.deepEqual(explored, [true, true, true, true, true, true]);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#startingAge", "3");
    await page.click("#replace");
    assert.equal((await snapshot()).age, "Iron Age");
    await page.click("#eraButton");
    assert.match(await page.innerText("#eraNeeds"), /○ Ironworks/);
    assert.match(await page.innerText("#eraRoster"), /Lancer/);
    await page.click("#closeAtlas");
    await key("z");
    await page.selectOption("#shelf", "3");
    await page.click("#order-C");
    await clickWorld(390, 330);
    await ticks(16);
    await clickWorld(390, 305);
    await page.click("#order-À");
    await ticks(7);
    assert.ok((await snapshot()).units.some((u) => u.kind === "À" && !u.side));
    await page.click("#eraButton");
    assert.match(await page.innerText("#eraNeeds"), /✓ Ironworks/);
    await page.click("#closeAtlas");
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "1");
    await page.selectOption("#opponents", "3");
    await page.selectOption("#startingAge", "13");
    assert.ok(await page.locator('#objective option[value="Race"]').evaluate((option) => option.disabled));
    await page.selectOption("#startingAge", "4");
    await page.selectOption("#objective", "Race");
    await page.selectOption("#finalAge", "4");
    assert.equal(await page.inputValue("#objective"), "Conquest");
    assert.ok(await page.locator('#objective option[value="Race"]').evaluate((option) => option.disabled));
    assert.ok(await page.locator('#finalAge option[value="3"]').evaluate((option) => option.disabled));
    await page.click("#replace");
    const capped = await snapshot();
    assert.equal(capped.info.rules.final_age, 4);
    assert.equal(capped.sites.flatMap(b => b.actions).find(a => a?.key === "e").reason, "Final age");
    await page.click("#menu");
    await page.click("#new");
    assert.equal(await page.inputValue("#matchStyle"), "standard");
    await page.selectOption("#tradition","1");
    assert.match(await page.innerText("#traditionHint"),/lone builder/);
    await page.selectOption("#matchStyle", "empire");
    assert.match(await page.innerText("#goalHint"), /doubles harvested food/);
    await page.selectOption("#finalAge", "13");
    await page.selectOption("#objective", "Race");
    await page.selectOption("#teamMode", "fixed");
    await page.selectOption("#rival1Team", "0");
    await page.selectOption("#teamMode", "solo");
    await page.selectOption("#teamMode", "fixed");
    assert.equal(await page.inputValue("#rival1Team"), "0");
    await page.selectOption("#rival3Team", "0");
    assert.ok(await page.isDisabled("#replace"));
    await page.selectOption("#rival1Team", "1");
    await page.selectOption("#rival3Team", "1");
    await page.selectOption("#rival1Pace", "Measured");
    await page.selectOption("#rival2Crest", "5");
    await page.selectOption("#rival3Difficulty", "2");
    await page.click("#confirm summary:has-text('Share an offline scenario')");
    await page.click("#makeScenario");
    const challenge = await page.inputValue("#scenario");
    assert.equal(JSON.parse(challenge).setup.rival2Crest, "5");
    await page.fill("#scenario", '{"riverbound":2}');
    await page.click("#useScenario");
    assert.match(await page.innerText("#scenarioStatus"), /Unsupported/);
    await page.selectOption("#rival2Crest", "1");
    await page.fill("#scenario", challenge);
    await page.click("#useScenario");
    assert.equal(await page.evaluate(()=>scenarioCode()),challenge);
    await page.click("#replace");
    const rules = (await snapshot()).info.rules;
    assert.equal(rules.empire, true);
    const founding=(await snapshot()).info.heritages;
    assert.deepEqual(founding.slice(0,2),[1,2]);
    assert.ok(await page.evaluate(() => {
      started = true;
      if (!saveMatch("Before charters")) return false;
      const legacy = slots().find(s => s.name === "Before charters");
      const checkpoint = JSON.parse(legacy.checkpoint);
      delete checkpoint.info.charter;
      delete checkpoint.info.civic;
      legacy.checkpoint = JSON.stringify(checkpoint);
      legacy.record.version = 32;
      return restore(legacy) && state.info.charter.available;
    }));
    await page.click("#ledgerButton");
    await page.selectOption("#charterPick", { label: "Mines" });
    assert.ok(await page.isDisabled("#charterAdopt"));
    assert.match(await page.innerText("#charterPreview"), /−2 food, \+4 stone, \+4 ore/);
    assert.match(await page.innerText("#charterHistory"), /0\/16/);
    await page.selectOption("#charterPick", { label: "Timber yards" });
    assert.match(await page.innerText("#charterPreview"), /−2 stone/);
    await page.click("#charterAdopt");
    assert.match(await page.innerText("#charterHistory"), /Timber yards/);
    assert.ok(await page.isHidden("#charterOffer"));
    await page.click("#ledgerButton");
    assert.deepEqual(rules.teams, [0, 1, 0, 1]);
    assert.equal(rules.rivals[0].pace, "Measured");
    assert.equal(rules.rivals[1].crest, 5);
    assert.equal(rules.rivals[2].difficulty, 2);
    assert.match(await page.innerText("#goal"), /Feudal/i);
    assert.ok(
      await page.evaluate(() => {
        started = true;
        if (!saveMatch("Customized")) return false;
        const slot = slots().find((s) => s.name === "Customized");
        if (!restore(slot) || state.info.charter.chosen !== 1) return false;
        reset(true);
        if (!state.info.charter.available || state.info.charter.chosen !== null) return false;
        return factionLabel(2).includes("♞");
      }),
    );
    assert.deepEqual((await snapshot()).info.rules, rules);
    // Exercise both render paths on the same seed. The cached ground differs
    // because the GPU renders mountains and forests as separate meshes.
    assert.ok(
      await page.evaluate(() => {
        const previous = renderer;
        if (window.testRenderer) renderer = window.testRenderer;
        if (!renderer) return true;
        scene(0);
        const gpu = renderer,
          old = terrain;
        renderer = null;
        scene(0);
        const flat = terrain;
        renderer = gpu;
        scene(0);
        renderer = previous;
        return old !== flat && terrain !== flat;
      }),
    );
    // Resource names come from the lower-case serialized economy enum.
    assert.ok(
      await page.evaluate(() => {
        const cargoSize = (resource) => {
          const m = new Mesh();
          actor(m, { kind: "c", id: 42, side: 0, x: 0, y: 0, load: { resource } }, 0, true);
          return m.vertices.length;
        };
        return cargoSize("timber") > cargoSize("food");
      }),
    );
    await page.click("#pause");
    page.once("dialog", (d) => d.dismiss());
    await page.click("#surrender");
    assert.equal((await snapshot()).result, "");
    page.once("dialog", (d) => d.accept());
    await page.click("#surrender");
    assert.equal(await page.innerText("#dialog h2"), "Surrendered");
    await page.click("#shareResult");
    const summary = await page.inputValue("#resultText");
    assert.match(summary,/^Flint & Fission · Surrendered · /);
    assert.ok(!summary.includes("file:"));
    for (const link of ["#blueskyResult","#xResult"])
      assert.equal(new URL(await page.getAttribute(link,"href")).searchParams.get("text"),summary);
    await page.click("#shareResult");
    assert.ok(await page.isHidden("#sharePanel"));
    assert.equal(await page.locator("#ledgerSide option").count(), 4);
    assert.equal(await page.locator("#dialog .doctrine").count(), 3);
    await page.selectOption("#ledgerSide", "3");
    assert.match(await page.innerText("#flows"), /Remaining/);
    await page.click("#dialog button.primary");
    assert.equal((await snapshot()).result, "");
    assert.deepEqual((await snapshot()).info.rules, rules);
    await page.click("#menu");
    await page.click("#new");
    // The menu remembers the race from the retry test. Subsequent
    // production checks must not end when a rival advances an epoch.
    assert.deepEqual((await snapshot()).info.heritages,founding);
    await page.selectOption("#tradition","");
    await page.selectOption("#matchStyle", "standard");
    await page.selectOption("#objective", "Conquest");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "3");
    await page.click("#replace");
    assert.ok(await page.isHidden("#charter"));
    assert.equal((await snapshot()).info.charter, undefined);
    await key("z");
    await page.click("#order-Y");
    await clickWorld(390, 330);
    await ticks(16);
    await clickWorld(390, 305);
    assert.match(await page.innerText("#orders"), /Forge Sage/);
    await page.locator("#orders button[id^=order-]").filter({ hasText: "Iron Marshal" }).click();
    await ticks(16);
    await key("a");
    assert.equal(await page.locator("#order-v progress").evaluate((b) => b.value), 100);
    const base = (await snapshot()).units.find((u) => u.hero).attack;
    await page.click("#order-v");
    assert.ok(await page.isDisabled("#order-v"));
    assert.equal((await snapshot()).units.find((u) => u.hero).attack, base + 5);
    await page.hover("#info-v");
    await ticks(5);
    assert.ok(
      await page.evaluate(() => {
        const { mana, active } = inspect().hero;
        const tip = $("upgradeTip").innerText;
        return (
          mana >= 20 && active > 0 && tip.includes(mana + " / 100") && tip.includes(active + "s remaining")
        );
      }),
    );
    await page.hover("#info-focus");
    await ticks(6);
    assert.ok(
      await page.evaluate(() => $("upgradeTip").innerText.includes("Attack\n" + inspect().attack + "\n")),
    );
    await ticks(14);
    assert.ok(await page.isEnabled("#order-v"));
    assert.equal((await snapshot()).units.find((u) => u.hero).attack, base);
    assert.deepEqual(errors, []);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#startingAge", "10");
    // Seed 150 puts a treasury inside this dock's footprint.
    await page.fill("#mapSeed", "42");
    await page.click("#replace");
    await page.click("#fit");
    for (const [building, tab, x, y, first, second] of [
      ["[", "2", 540, 530, "Frigate", "Bomb Ketch"],
      ["]", "4", 390, 330, "Fighter", "Bomber"],
    ]) {
      await key("z");
      await page.selectOption("#shelf", tab);
      await page.click('[id="order-' + building + '"]');
      await clickWorld(x, y);
      await ticks(22);
      await clickWorld(x, y - 25);
      assert.ok((await page.innerText("#orders")).includes(second));
      if (building === "[") assert.match(await page.innerText("#orders"), /Aircraft Carrier/);
      await key("1");
      await ticks(15);
      assert.ok((await snapshot()).units.some((u) => !u.side && u.name === first));
    }
    const plane = await page.evaluate(() => {
      const u = state.units.find((v) => !v.side && v.kind === "ô");
      selectSquads([u.id]);
      return u;
    });
    await key("h");
    await ticks(1);
    const patrol = (await snapshot()).units.find((u) => u.id === plane.id);
    assert.equal(patrol.flight.status, "Patrol");
    assert.ok(patrol.flight.fuel < plane.flight.fuel);
    assert.notDeepEqual([patrol.x, patrol.y], [plane.x, plane.y]);
    assert.ok(await page.isVisible('#focus progress[aria-label="Fuel"]'));
    assert.deepEqual(errors, []);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "12");
    await page.click("#replace");
    await key("z");
    // Suppress raids during the unattended clinical and fission studies.
    const quietRival = async () => {
      await page.evaluate(() => {
        const g = JSON.parse(output(sim, sim.save()));
        g.nations[1].food = g.nations[1].timber = 0;
        g.stock.fill(0);
        sim = stage({ version: saveVersion, game: JSON.stringify(g) });
        read();
      });
    };
    const buildUniversity = async () => {
      await key("z");
      await page.selectOption("#shelf", "1");
      await page.click("#order-¶");
      await clickWorld(270, 185);
      await ticks(26);
      await clickWorld(270, 164);
      await page.click("#order-0");
      await ticks(9);
      assert.equal(await page.evaluate(() => inspect()?.name), "University");
    };
    // An empty treasury cannot stop an existing patrol. Keep the medical
    // fixture at peace until the mobile hospital has deployed.
    await setTruce();
    await buildUniversity();
    await key("z");
    await page.selectOption("#shelf", "0");
    await page.click("#order-I");
    await clickWorld(390, 330);
    await ticks(20);
    await clickWorld(390, 305);
    for (let i = 0; i < 3; i++) {
      await page.click("#order-0");
      await ticks(9);
    }
    await page.click("#studyButton");
    assert.ok(await page.isVisible("#medicalTab"));
    await page.click('[data-topic="!"]');
    await page.click("#fundStudy");
    await ticks(13);
    assert.equal((await snapshot()).info.care.medic, 5);
    await page.click('[data-topic="@"]');
    await page.click("#fundStudy");
    await ticks(13);
    await page.click("#studyClose");
    assert.match(await page.innerText("#engineering"), /5 HP.s within 205/);
    await page.hover("#info-0");
    assert.match(await tip.innerText(), /5 HP.s within 205/);
    await key("1");
    await ticks(13);
    assert.ok((await snapshot()).units.some((u) => !u.side && u.kind === "ö"));
    await key("a");
    await clickWorld(270, 480, "right");
    await ticks(4);
    assert.ok((await snapshot()).units.some((u) => !u.side && u.kind === "M"));
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#startingAge", "13");
    await page.click("#replace");
    assert.equal(
      await page.evaluate(
        () =>
          JSON.parse(output(sim, sim.research_board())).choices.filter((t) => !t.medical && !t.field).length,
      ),
      35,
    );
    assert.deepEqual(
      await page.evaluate(() => {
        const roster = JSON.parse(output(sim, sim.research_board())).choices.filter(
          (t) => !t.medical && !t.field,
        );
        if (roster.some(t => t.kind === "·")) throw Error("Fishing Boats cannot receive combat upgrades");
        return roster.filter(({ kind }) => {
          const models = [1, 2, 3, 4].map((rank) => {
            const mesh = new Mesh();
            actor(mesh, { kind, side: 0, x: 0, y: 0, rank }, 0, true);
            return mesh.vertices.length;
          });
          return new Set(models).size !== 4;
        });
      }),
      [],
    );
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#matchWeather", "dynamic");
    await page.selectOption("#startingAge", "0");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#visibility", "explore");
    await page.fill("#mapSeed", "3");
    await page.click("#replace");
    assert.deepEqual(await page.evaluate(auditRuin), [
      true, 24, true, "Abandoned Treasury · Send a Canine Scout · 24 coins", 0, 24, false,
    ]);
    const firstFront = (await snapshot()).info.weather;
    await ticks(61);
    const current = (await snapshot()).info.weather;
    assert.equal(current[0].kind, "Snow");
    assert.deepEqual(
      await page.evaluate(() => {
        const trial = stage({ version: 22, game: output(sim, sim.save()) });
        return snapshotOf(trial).info.weather;
      }),
      current,
    );
    assert.deepEqual(
      await page.evaluate(() => {
        cx = leftEdge + W / 2;
        scene(0);
        const snow = $("forecast").innerText;
        $("weatherEffects").value = "full";
        scene(0);
        return [
          snow.includes("Snow"),
          snow.includes("Sight −25%"),
          snow.includes("Pace −20%"),
          weatherSight(state.info.weather, cx),
          weatherSight(state.info.weather, leftEdge),
          snow === $("forecast").innerText,
        ];
      }),
      [true, true, true, 0.75, 1, true],
    );
    assert.deepEqual(
      await page.evaluate(() => {
        reset(true);
        return state.info.weather;
      }),
      firstFront,
    );
    // Render the snow front on a Retina-sized buffer. A reset to the identity
    // transform leaves the lower half completely transparent.
    await ticks(61);
    assert.deepEqual(
      await page.evaluate(() => {
        const previous = c;
        const canvas = document.createElement("canvas");
        canvas.width = innerWidth * 2;
        canvas.height = innerHeight * 2;
        c = canvas.getContext("2d");
        try {
          cx = leftEdge + W / 2;
          cy = topEdge + H / 2;
          camera();
          c.scale(2, 2);
          const screen = c.getTransform();
          c.translate(innerWidth / 2, (innerHeight - 74) / 2);
          c.scale(scale, scale);
          c.translate(leftEdge - cx, topEdge - cy);
          drawWeather(screen);
          const alpha = c.getImageData(innerWidth, innerHeight * 1.2, 1, 1).data[3];
          $("cheatMessage").hidden = false;
          const forecast = $("forecast").getBoundingClientRect(),
            badge = $("cheatMessage").getBoundingClientRect();
          return [alpha > 20, forecast.bottom <= badge.top];
        } finally {
          c = previous;
          $("cheatMessage").hidden = true;
        }
      }),
      [true, true],
    );
    // Start just before the warning without giving the rival 90 seconds
    // to attack an unattended settlement.
    await page.evaluate(() => {
      reset(true);
      const g = JSON.parse(output(sim, sim.save()));
      g.time = 89;
      sim = stage({ version: 22, game: JSON.stringify(g) });
      read();
      scene(0);
    });
    assert.ok(await page.isHidden("#outlook"));
    await ticks(1);
    await page.waitForSelector("#outlook");
    assert.match(await page.innerText("#eventTitle"), /Flood.*40s/);
    assert.match(await page.innerText("#eventDetail"), /North ford closes for 30s/);
    const beforePreparation = (await snapshot()).timber;
    await page.click("#locateEvent");
    await page.click("#prepareEvent");
    assert.equal((await snapshot()).timber, beforePreparation - 8);
    assert.ok(await page.isHidden("#prepareEvent"));
    assert.ok(
      await page.evaluate(() => {
        started = true;
        paused = true;
        return saveMatch("Flood warning") && restore(slots().find((slot) => slot.name === "Flood warning"));
      }),
    );
    assert.equal((await snapshot()).info.outlook.prepared, 1);
    assert.equal(await page.evaluate(() => sim.prepare_event()), 0);
    const eventBoundary = async (second) =>
      page.evaluate((second) => {
        const g = JSON.parse(output(sim, sim.save()));
        g.time = second - 1;
        sim = stage({ version: 22, game: JSON.stringify(g) });
        sim.command(0);
        read();
        scene(0);
      }, second);
    await eventBoundary(130);
    assert.equal(await page.evaluate(() => sim.closed_ford(720, 80)), 1);
    assert.equal((await snapshot()).info.outlook.phase, "Active");
    await eventBoundary(160);
    assert.equal(await page.evaluate(() => sim.closed_ford(720, 80)), 0);
    assert.equal((await snapshot()).info.outlook.phase, "Recovery");
    await eventBoundary(180);
    assert.equal((await snapshot()).info.outlook, null);
    // Seed 3 draws ice in the fifth cycle. An old checkpoint must validate
    // at second precision, then resume on the exact fractional tick.
    assert.deepEqual(
      await page.evaluate(() => {
        const g = JSON.parse(output(sim, sim.save()));
        g.time = 4 * 180 + 145;
        g.phase = 7;
        sim = stage({ version: 23, game: JSON.stringify(g) });
        read();
        const x = state.info.outlook.zone[0];
        if (!saveMatch("Ice crossing")) throw Error("Cannot save ice");
        const slot = slots().find((s) => s.name === "Ice crossing");
        const current = restore(slot) && state.info.outlook.zone[0] === x;
        slot.record.version = 22;
        const legacy = snapshotOf(sim, true);
        slot.checkpoint = JSON.stringify(legacy);
        return [
          legacy.info.outlook.event,
          legacy.info.outlook.zone[0] < x,
          current,
          restore(slot) && state.info.outlook.zone[0] === x,
        ];
      }),
      ["Ice", true, true, true],
    );
    assert.deepEqual(errors, []);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#startingAge", "13");
    await page.selectOption("#matchWeather", "clear");
    await page.click("#replace");
    await key("z");
    await page.selectOption("#shelf", "4");
    await page.click('[id="order-@"]');
    await clickWorld(390, 330);
    await ticks(15);
    await clickWorld(390, 305);
    await page.click("#order-transit");
    assert.ok(await page.isDisabled("#riftSend"));
    await page.click("#riftClose");
    await key("z");
    await key("b");
    await clickWorld(270, 185);
    await ticks(16);
    await clickWorld(270, 165);
    await key("s");
    await ticks(6);
    await key("a");
    await clickWorld(330, 290, "right");
    await ticks(14);
    await clickWorld(390, 308, "right");
    assert.match(await page.innerText("#riftRoutes"), /15% solo loss/);
    await page.click("#riftSend");
    assert.deepEqual(
      await page.evaluate(() => {
        const trip = state.info.rift.teams[0];
        if (!saveMatch("Expedition")) throw Error("Save failed");
        const saved = slots().find((s) => s.name === "Expedition");
        if (!restore(saved)) throw Error("Restore failed");
        return [
          trip.team,
          trip.due - state.time >= 179 && trip.due - state.time <= 180,
          state.info.rift.teams[0].due === trip.due,
          state.population[0],
          state.build.find((a) => a.key === "@").reason,
        ];
      }),
      [["Clubman"], true, true, 6, "One Rift Gate per civilization"],
    );
    assert.deepEqual(errors, []);
    const art = await page.evaluate(() => {
      const before = c,
        canvas = document.createElement("canvas");
      canvas.width = 260;
      canvas.height = 180;
      c = canvas.getContext("2d");
      const frames = new Set();
      try {
        for (const [weapon, [duration]] of Object.entries(ballistics)) {
          const shot = [[38, 125], [218, 125], { id: 7, weapon, launch: 16, impact: 9 }];
          c.clearRect(0, 0, 260, 180);
          drawShot(shot, duration * 0.6, false);
          if (!c.getImageData(0, 0, 260, 180).data.some(Boolean)) throw Error(weapon);
          frames.add(canvas.toDataURL());
          drawShot(shot, duration + 0.12, false);
          c.save();
          drawShot(shot, 0.04, true);
          c.restore();
        }
        for (const kind of "òóôõö÷") {
          const shapes = new Set();
          for (const era of [10, 11, 12, 13]) {
            const m = new Mesh();
            actor(m, { kind, era, rank: 3, x: 0, y: 0, side: 0 }, 0.5, true);
            if (!m.vertices.every(Number.isFinite)) throw Error(kind);
            shapes.add(JSON.stringify(m.vertices));
          }
          if (shapes.size < 3) throw Error("Missing era models for " + kind);
        }
        return [frames.size, atlas.population[247], atlas.housing.at(-1)];
      } finally {
        c = before;
      }
    });
    assert.ok(art[0] >= 15);
    assert.deepEqual(art.slice(1), [8, 85]);
    for (const k of ["]", "W"]) {
      await page.click("#menu");
      await page.click("#new");
      await page.selectOption("#mapSize", "0");
      await page.selectOption("#visibility", "full");
      await page.selectOption("#startingAge", "13");
      await page.selectOption("#matchWeather", "clear");
      await page.click("#replace");
      await page.evaluate(() => {
        sim.godmode();
        read();
      });
      await key("z");
      await page.selectOption("#shelf", "4");
      await page.click('[id="order-' + k + '"]');
      await clickWorld(390, 330);
      await ticks(23);
      await clickWorld(390, 305);
      for (let i = 0; i < (k === "W" ? 3 : 2); i++) {
        await page.click("#order-0");
        await ticks(9);
      }
      if (k === "]") {
        await key("3");
        await ticks(11);
        await page.evaluate(() => {
          const t = state.units.find((u) => u.hold);
          selectSquads([t.id]);
        });
        await page.click("#order-load");
        await page.locator("#cargoList input").first().check();
        await page.click("#cargoGo");
        assert.equal(await page.evaluate(() => inspect().hold.crew.length), 1);
      } else {
        await page.click('[id="order-^"]');
        await page.evaluate(() => {
          const g = JSON.parse(output(sim, sim.save()));
          g.sites.find((b) => b.kind === "W" && !b.side).queue[0].remaining = 20;
          sim = stage({ version: 27, game: JSON.stringify(g) });
          read();
        });
        await ticks(2);
        await page.click("#order-fire");
        await key("Escape");
        assert.equal(await page.evaluate(() => aiming), "");
        await key("3");
        assert.equal(await page.evaluate(() => aiming), "fire");
        page.once("dialog", (dialog) => dialog.accept());
        await page.click("#fit");
        await clickWorld(870, 345);
        assert.equal(await page.evaluate(() => state.info.launches.length), 1);
      }
    }
    assert.deepEqual(errors, []);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#startingAge", "11");
    await page.click("#replace");
    await quietRival();
    await page.evaluate(() => {
      sim.godmode();
      read();
    });
    await key("z");
    await page.selectOption("#shelf", "4");
    assert.equal(await page.locator("#order-þ").count(), 0);
    await page.selectOption("#shelf", "5");
    assert.ok(await page.isDisabled("#order-þ"));
    assert.equal((await snapshot()).build.find((a) => a.key === "þ").reason, "Research Nuclear Fission");
    await page.selectOption("#shelf", "1");
    await page.click("#order-Z");
    await clickWorld(390, 330);
    await ticks(22);
    await page.click("#studyButton");
    await page.click("#energyTab");
    assert.equal(await page.innerText("#fundStudy"), "University");
    await page.click("#studyClose");
    await buildUniversity();
    await page.click("#studyButton");
    await page.click("#energyTab");
    await page.click("#fundStudy");
    await ticks(12);
    await page.click("#studyClose");
    await key("z");
    await page.selectOption("#shelf", "4");
    assert.equal(await page.locator("#order-þ").count(), 0);
    await page.selectOption("#shelf", "5");
    assert.ok(await page.isEnabled("#order-þ"));
    await page.click("#order-þ");
    await clickWorld(210, 480);
    await ticks(24);
    assert.equal(await page.textContent("#ledgerButton"), "Economy");
    await page.click("#powerButton");
    assert.equal(await page.innerText("#powerRate"), "1/s");
    assert.match(await page.innerText("#powerStorage"), /[0-9]+ \/ [0-9]+/);
    assert.match(await page.innerText("#powerSources"), /Fission.*1 energy\/s/i);
    await page.click("#studyButton");
    assert.ok(await page.isHidden("#powerPanel"));
    await page.click("#ledgerButton");
    assert.equal(await page.locator("#ledger #gridReport").count(), 0);
    assert.ok(await page.isHidden("#powerPanel"));
    await page.click("#ledgerButton");
    await page.click("#eraButton");
    await page.locator("#periods button").nth(10).click();
    assert.match(await page.innerText("#eraRoster"), /Freight Terminal → Fleet Arsenal/);
    assert.match(await page.innerText("#eraRoster"), /6 pop · 13s/i);
    await page.locator("#periods button").nth(11).click();
    assert.match(await page.innerText("#eraRoster"), /Nuclear Fission/);
    await page.locator("#periods button").nth(13).click();
    assert.match(await page.innerText("#eraRoster"), /Strategic Command → Nuclear Missile Silo/);
    assert.match(await page.innerText("#eraRoster"), /Argent Weaver.*11\.5s.*3 armor below half health/is);
    await page.locator("#periods button").nth(12).click();
    assert.match(await page.innerText("#eraRoster"), /Kestrel sentry.*Laser sentry/is);
    assert.doesNotMatch(await page.innerText("#eraRoster"), /undefined/);
    await page.click("#closeAtlas");
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#startingAge", "13");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#matchWeather", "clear");
    await page.selectOption("#visibility", "full");
    // The two-pole route below needs clear ground at both fixed coordinates.
    await page.fill("#mapSeed", "42");
    await page.click("#replace");
    await page.evaluate(() => {
      sim.godmode();
      read();
    });
    await key("z");
    await page.selectOption("#shelf", "5");
    await page.click("#order-¤");
    await clickWorld(390, 330);
    await ticks(20);
    await clickWorld(390, 309);
    for (const title of ["Solar Array", "Solar Farm"]) {
      await page.click("#order-0");
      await ticks(9);
      assert.equal(await page.evaluate(() => inspect().name), title);
    }
    assert.equal((await snapshot()).info.energy.rate, 20);
    assert.ok(
      await page.evaluate(
        () => saveMatch("Solar grid") && restore(slots().find((s) => s.name === "Solar grid")),
      ),
    );
    await key("z");
    await page.selectOption("#shelf", "6");
    await page.click("#order-©");
    await dragWorld(390, 309, 250, 190);
    await ticks(30);
    assert.equal((await snapshot()).sites.filter((b) => b.kind === "©" && b.work === 100).length, 2);
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "13");
    await page.selectOption("#visibility", "explore");
    await page.selectOption("#matchWeather", "clear");
    await page.click("#replace");
    await page.evaluate(() => {
      sim.godmode();
      read();
    });
    await key("z");
    await page.selectOption("#shelf", "6");
    await page.click("#order-µ");
    await clickWorld(390, 330);
    await ticks(19);
    await clickWorld(390, 309);
    assert.equal(await page.evaluate(() => inspect()?.name), "Space Station");
    const far = await page.evaluate(() => {
      const r = $("mini").getBoundingClientRect();
      return [r.left + r.width * 0.86, r.top + r.height * 0.48];
    });
    // A replacement station may inherit two passes but have only one launch slot.
    assert.deepEqual(
      await page.evaluate(() => {
        const orbit = state.info.orbit;
        orbit.passes = [{ until: state.time + 40 }, { until: state.time + 101 }];
        const timers = [false, true].map((improved) => orbitalOrders({ improved })[0].payment);
        orbit.passes = [];
        return timers;
      }),
      ["01:41", "00:40"],
    );
    await page.click("#order-scan");
    await page.mouse.click(...far);
    assert.ok(
      await page.evaluate(() => {
        const p = state.info.orbit.passes[0];
        return p?.radius === 340 && inSight(...p.target);
      }),
    );
    assert.ok(await page.isDisabled("#order-scan"));
    for (const title of ["Constellation Command", "Zenith Array"]) {
      await page.click("#order-0");
      await ticks(9);
      assert.equal(await page.evaluate(() => inspect().name), title);
    }
    assert.ok(await page.isDisabled("#order-laser"));
    assert.equal(await page.getAttribute("#order-laser","title"),"Insufficient energy");
    assert.deepEqual(await page.evaluate(() => {
      transportOrder(inspect(), "laser");
      return [aiming, state.info.orbit.strike];
    }), ["", null]);
    await page.evaluate(() => {
      const game = JSON.parse(output(sim,sim.save()));
      game.nations[0].ledger.energy = atlas.orbit.laser;
      sim = stage({version:saveVersion,game:JSON.stringify(game)});
      read();
    });
    await page.click("#order-laser");
    page.once("dialog", (d) => d.dismiss());
    await page.mouse.click(...far);
    assert.equal((await snapshot()).info.orbit.strike, null);
    // Record the launch tick in the same event as the command. A frame
    // may advance the clock before Playwright makes its next round trip.
    await page.evaluate(() => {
      $("mini").addEventListener("pointerdown", () => {
        window.zenithLaunchTime = state.time;
      }, { capture: true, once: true });
    });
    page.once("dialog", (d) => d.accept());
    await page.mouse.click(...far);
    assert.equal(await page.evaluate(() => state.info.orbit.strike.impact - window.zenithLaunchTime), 8);
    assert.ok(await page.isDisabled("#order-laser"));
    assert.equal((await snapshot()).info.energy.stock,0);
    await page.evaluate(() => {
      state.info.launches = [{ impact: state.time + 2, target: [220, 330] }];
      impactNotices();
    });
    assert.match(await page.innerText("#missileAlert"), /Nuclear impact/);
    assert.match(await page.innerText("#orbitAlert"), /Zenith impact/);
    await page.evaluate(() => read());
    assert.ok(
      await page.evaluate(() => saveMatch("Zenith") && restore(slots().find((s) => s.name === "Zenith"))),
    );
    await ticks(9);
    assert.ok(await page.evaluate(() => state.info.orbit.strike.ready > state.time));
    await page.click("#menu");
    await page.click("#new");
    await page.selectOption("#mapSize", "0");
    await page.selectOption("#startingAge", "13");
    await page.selectOption("#visibility", "full");
    await page.selectOption("#matchWeather", "clear");
    await page.click("#replace");
    await quietRival();
    await page.evaluate(() => {
      sim.godmode();
      read();
    });
    await key("z");
    await page.selectOption("#shelf", "1");
    await page.click("#order-¶");
    await clickWorld(390, 330);
    await ticks(21);
    await clickWorld(390, 306);
    assert.equal(await page.evaluate(() => inspect()?.name), "School");
    // The world renderer batches buildings, so a missing transform draws on the previous site.
    assert.ok(
      await page.evaluate(() => {
        const b = inspect(),
          mesh = new Mesh();
        const geometry = (work, tier) => {
          mesh.vertices = [];
          mesh.place(100, 100);
          edifice(mesh, { ...b, work, improved: tier > 0, level: Math.max(0, tier - 1) }, 13);
          if (mesh.x !== b.x || mesh.y !== b.y || mesh.z !== relief(b.x, b.y)) return null;
          return JSON.stringify(mesh.vertices);
        };
        const models = [geometry(30, 0), ...[0, 1, 2, 3].map((i) => geometry(100, i))];
        return models.every(Boolean) && new Set(models).size === models.length;
      }),
    );
    await page.click("#studyButton");
    await page.click("#technologyTab");
    assert.ok(await page.isDisabled("#fundStudy"));
    await page.click("#studyClose");
    for (const title of ["University", "Polytechnic", "Institute of Advanced Studies"]) {
      await page.click("#order-0");
      await ticks(9);
      assert.equal(await page.evaluate(() => inspect()?.name), title);
    }
    await page.click("#studyButton");
    for (const [tab, topic, seconds] of [
      ["technology", "¹", 16],
      ["technology", "º", 20],
      ["technology", "»", 20],
      ["technology", "?", 20],
      ["humanities", "¼", 12],
      ["humanities", "¾", 16],
    ]) {
      await page.click("#" + tab + "Tab");
      await page.click('[data-topic="' + topic + '"]');
      await page.click("#fundStudy");
      await ticks(seconds);
      assert.equal(await page.innerText("#fundStudy"), "Completed");
    }
    assert.equal((await snapshot()).info.machines.risk, 3);
    assert.match(await page.evaluate(() => powerBenefit("«", 0)), /0.5.*70%/);
    assert.match(await page.evaluate(() => powerBenefit("«", 1)), /120%/);
    await page.click("#studyClose");
    await key("z");
    await page.selectOption("#shelf", "4");
    await page.click("#order-V");
    await clickWorld(270, 185);
    await ticks(24);
    await clickWorld(270, 164);
    assert.ok(await page.isDisabled("#order-ÿ"));
    assert.ok(await page.isEnabled("#order-_"));
    await page.hover("#info-0");
    assert.match(await tip.innerText(), /Kestrel sentry training.*16s → 8s.*Argent Weaver/s);
    await page.click("#order-0");
    await ticks(9);
    await page.click("#order-¿");
    await page.click("#order-ÿ");
    await ticks(22);
    assert.equal((await snapshot()).units.filter((u) => !u.side && "¿ÿ".includes(u.kind)).length, 2);
    assert.ok(
      await page.evaluate(() => saveMatch("Foundry") && restore(slots().find((s) => s.name === "Foundry"))),
    );
    // Exercise the final second of a shared lockout in an isolated copy.
    const recovery = await page.evaluate(() => {
      const copy = game => stage({ version: saveVersion, game });
      const trial = copy(output(sim, sim.save()));
      const now = snapshotOf(trial).time;
      for (let i = now; i < Math.ceil(now / 60) * 60 + 11; i++) trial.command(0);
      const data = JSON.parse(output(trial, trial.save()));
      data.nations[0].program.lock_until = data.time + 1;
      const unit = data.units.find(u => !u.side && u.kind === "ÿ");
      unit.hp = unit.max_hp - 1;
      const lab = copy(JSON.stringify(data));
      const machines = api => snapshotOf(api).units.filter(u => !u.side && "¿ÿ".includes(u.kind));
      const status = api => machines(api).map(u => u.locked ? "locked" : u.repairing ? "repair" : "ready").sort();
      const locked = status(lab);
      lab.command(0);
      const restored = copy(output(lab, lab.save()));
      const repaired = status(restored);
      restored.command(0);
      return [locked, repaired, status(restored)];
    });
    assert.deepEqual(recovery, [["locked", "locked"], ["ready", "repair"], ["ready", "ready"]]);
    assert.deepEqual(errors, []);
    // Reuse the offline tab. Single-process Chromium only supports one context.
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await checkPractice(page);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await checkCivilization(page);
    assert.deepEqual(errors, []);
    console.log("Graphical skirmish and solo practice passed");
  } finally {
    await browser.close();
  }
}
check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
