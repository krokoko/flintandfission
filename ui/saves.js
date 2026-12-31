// Every running battle writes its own key. A loaded save forks on first write.
const saveVersion = 35;
const supportedSave = (v) => Number.isInteger(v) && v >= 3 && v <= saveVersion;
const storageKey = "riverbound.matches.v1",
  prefix = "riverbound.v2.";
let engine,
  session,
  live = false,
  activeMs = 0,
  bubbleTimeout;
function freshSimulation(retry) {
  const seed = retry
    ? session.seed
    : $("mapSeed").value === ""
      ? crypto.getRandomValues(new Uint32Array(1))[0]
      : Number($("mapSeed").value);
  const level = retry ? state.info.level : Number($("matchLevel").value);
  sim = new WebAssembly.Instance(engine).exports;
  sim.restart(
    seed,
    level,
    retry ? state.hp.length - 1 : Number($("opponents").value),
    retry ? state.size : Number($("mapSize").value),
    ...["mountains", "ocean", "islands", "trees", "sand", "lakes"].map((k) =>
      retry ? state.terrain[k] : Number($(k).value),
    ),
    retry
      ? state.terrain.regions || 0
      : +$("mapSize").value
        ? Array.from($("regions").querySelectorAll("input")).reduce(
            (mask, b, i) => mask | (Number(b.checked) << i),
            0,
          )
        : 0,
    retry
      ? "outlook" in state.info
        ? 2
        : Number(!!state.info.weather)
      : $("matchWeather").value === "dynamic"
        ? 2
        : 0,
  );
  const density = retry ? state.info.ruinDensity : +$("ruinDensity").value;
  if (density != null && !sim.ruin_density(density)) throw Error("Invalid ruin density");
  readAtlas();
  const opening = retry ? session.opening : Number($("startingAge").value);
  if (opening && !sim.start_age(opening)) throw Error("Invalid opening epoch");
  const rules = retry ? state.info.rules : chosenRules();
  if (rules) {
    input(sim, JSON.stringify(rules));
    if (!sim.configure()) throw Error("Invalid skirmish rules");
  }
  const founding = retry ? state.info.heritages?.[0] : $("tradition").value;
  if (founding != null && founding !== "" && !sim.found_civilizations(+founding))
    throw Error("Invalid founding tradition");
  vision = (retry ? !!vision : $("visibility").value === "explore")
    ? new Exploration(snapshotOf(sim).bounds)
    : null;
  if (vision) sim.enable_scouting();
  session = { seed, opening, id: crypto.randomUUID() };
  activeMs = 0;
}
function input(api, text) {
  const bytes = new TextEncoder().encode(text);
  const ptr = api.reserve(bytes.length);
  new Uint8Array(api.memory.buffer, ptr, bytes.length).set(bytes);
}
function output(api, ptr) {
  const bytes = new Uint8Array(api.memory.buffer);
  return new TextDecoder().decode(bytes.subarray(ptr, bytes.indexOf(0, ptr)));
}
function snapshotOf(api, legacyIce = false, legacy = false) {
  return JSON.parse(output(api, api.snapshot(legacyIce, legacy)));
}
function stage(record) {
  if (
    !supportedSave(record.version) ||
    (record.opening !== undefined &&
      (!Number.isInteger(record.opening) || record.opening < 0 || record.opening >= atlas.ages.length)) ||
    typeof record.game !== "string"
  )
    throw Error("Unknown version");
  const trial = new WebAssembly.Instance(engine).exports;
  input(trial, record.game);
  if (!trial.load()) throw Error("Invalid simulation");
  return trial;
}
// Old battles had only grain, two workers and no production buildings.
// Import their visible checkpoint, mapping retired squads to Clubmen.
function upgrade(item) {
  validateView(item.view);
  const old = JSON.parse(item.checkpoint);
  const record = item.record;
  if (
    ![1, 2].includes(record.version) ||
    !Number.isInteger(record.seed) ||
    !Number.isSafeInteger(old.time) ||
    old.time < 0 ||
    old.result ||
    old.workers.length !== 2
  )
    throw Error("Invalid legacy battle");
  const prior = record.version === 2 ? JSON.parse(record.game) : null;
  if (
    prior &&
    (prior.time !== old.time ||
      prior.nations[0].grain !== old.grain ||
      prior.units.length !== old.units.length)
  )
    throw Error("Bad legacy checkpoint");
  const trial = new WebAssembly.Instance(engine).exports;
  trial.restart(record.seed, prior?.difficulty ?? 0, 1, 0); // Legacy saves were always duels.
  const g = JSON.parse(output(trial, trial.save()));
  // The template was created with today's rules. Keep the original battlefield.
  delete g.frontier;
  g.time = old.time;
  g.phase = prior?.phase ?? 0;
  g.nations[0].food = old.grain;
  g.nations.forEach((n, s) => (n.keep = old.hp[s]));
  const walk = (u) => ({ pos: [u.x, u.y], route: u.route });
  for (const [i, u] of old.workers.entries()) {
    g.workers[i].walk = prior?.workers[i].walk ?? walk(u);
    g.workers[i].job = u.harvest ? "Food" : "Idle";
  }
  for (const pos of old.plots)
    g.sites.push({ id: g.next_id++, kind: "f", side: 0, work: 100, level: 0, pos });
  for (const [i, u] of old.units.entries())
    g.units.push({
      id: g.next_id++,
      kind: "n",
      side: u.side,
      lane: u.lane,
      hp: u.hp,
      max_hp: u.max,
      walk: prior?.units[i].walk ?? walk(u),
    });
  const next = { version: saveVersion, seed: record.seed, game: JSON.stringify(g) };
  return {
    ...item,
    record: next,
    checkpoint: JSON.stringify(snapshotOf(stage(next))),
    view: { ...item.view, selected: 0, group: [] },
  };
}
function flash(message, error = false) {
  const bubble = $("saveBubble");
  bubble.textContent = message;
  bubble.classList.toggle("error", error);
  bubble.hidden = false;
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => (bubble.hidden = true), error ? 4200 : 1700);
}
// Detect accidental corruption independently for each record.
function checksum(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}
function put(data) {
  const body = JSON.stringify(data);
  localStorage.setItem(prefix + data.id, JSON.stringify([checksum(body), body]));
}
function migrate() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return;
  const old = JSON.parse(raw);
  if (!Array.isArray(old)) throw Error("Invalid legacy data");
  const failed = [];
  for (const item of old) {
    try {
      put({ ...upgrade(item), id: "legacy-" + checksum(JSON.stringify(item)), auto: item.id === "auto" });
    } catch {
      failed.push(item);
    }
  }
  if (failed.length) localStorage.setItem(storageKey, JSON.stringify(failed));
  else localStorage.removeItem(storageKey);
  if (failed.length) throw Error("Some saves could not be imported");
}
function slots() {
  const list = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const [sum, body] = JSON.parse(localStorage.getItem(key));
      if (sum !== checksum(body)) continue;
      const item = JSON.parse(body);
      if (
        prefix + item.id === key &&
        typeof item.name === "string" &&
        Number.isFinite(item.saved) &&
        (item.record.version === 2 || supportedSave(item.record.version))
      )
        list.push(item);
    } catch {
      continue;
    }
  }
  return list.sort((a, b) => b.saved - a.saved);
}
function changeSlots(change) {
  try {
    change();
    return true;
  } catch {
    flash("Save failed · Check browser storage", true);
    return false;
  }
}
function retire() {
  changeSlots(() => {
    localStorage.removeItem(prefix + session.id);
    if (session.parent) localStorage.removeItem(prefix + session.parent);
  });
  live = false;
}
// Preserve only witnessed breaches. Site IDs distinguish a replacement wall
// from the lost section, even if both occupy the same plot.
function wallMemory(){
  const gaps=[];
  for(const [a,neighbors] of breachedJoins)
    for(const b of neighbors)if(a<b)gaps.push([a,b]);
  const ends=Array.from(exposedEnds,([id,[direction]])=>[id,...direction]);
  return gaps.length || ends.length ? {gaps,ends} : undefined;
}
function restoreWalls(memory){
  // read() has already cleared the previous match and applied fog of war.
  if(!Array.isArray(memory?.gaps) || !Array.isArray(memory.ends))return;
  const sites=new Map(state.sites.filter(b=>b.hp>0 && "23t".includes(b.kind)).map(b=>[b.id,b]));
  for(const pair of memory.gaps){
    if(!Array.isArray(pair))continue;
    const a=sites.get(pair[0]),b=sites.get(pair[1]);
    if(a && b && a.side===b.side && Math.abs(a.x-b.x)===60 && Math.abs(a.y-b.y)===36)
      blockWallJoin(a.id,b.id);
  }
  for(const end of memory.ends){
    if(!Array.isArray(end))continue;
    const [id,x,y]=end;
    if(sites.has(id) && Number.isInteger(x) && Number.isInteger(y) && wallStep(x,y))
      exposedEnds.set(id,[[x,y],[-x,-y]]);
  }
}
function saveMatch(name) {
  if (!live || !started || state.result) return false;
  const auto = name === undefined;
  const ok = changeSlots(() => {
    const record = {
      version: saveVersion,
      seed: session.seed,
      opening: session.opening,
      game: output(sim, sim.save()),
    };
    const checkpoint = JSON.stringify(vision ? snapshotOf(sim) : state);
    if (JSON.stringify(snapshotOf(stage(record))) !== checkpoint) throw Error("Snapshot mismatch");
    const data = {
      auto,
      id: crypto.randomUUID(),
      name: auto ? "Autosave" : name,
      saved: Date.now(),
      seconds: state.time,
      record,
      checkpoint,
      exploration: vision?.save(),
      view: {
        zoom,
        cx,
        cy,
        paused,
        pendingCheat,
        elapsed,
        animationTime,
        group,
        selected,
        focus,
        formations: Object.fromEntries(formations),
        groupNames: Object.fromEntries(groupNames),
        walls: wallMemory(),
      },
    };
    put(data);
    // Never discard the parent until the replacement is durable.
    if (auto) {
      localStorage.removeItem(prefix + session.id);
      session.id = data.id;
    }
    if (auto && session.parent) {
      localStorage.removeItem(prefix + session.parent);
      delete session.parent;
    }
  });
  if (!ok) return false;
  flash(auto ? "✓ Autosaved" : "✓ Game saved");
  if (auto) activeMs = 0;
  return true;
}
function autosaveClock(ms) {
  activeMs += ms;
  if (activeMs >= 60000) {
    activeMs %= 60000;
    saveMatch();
  }
}
function validateView(view) {
  if (
    ![view.zoom, view.cx, view.cy, view.elapsed, view.animationTime, view.selected, view.focus].every(
      Number.isFinite,
    ) ||
    !Array.isArray(view.group) ||
    !view.group.every(Number.isSafeInteger) ||
    (view.formations !== undefined &&
      (!view.formations ||
        typeof view.formations !== "object" ||
        Array.isArray(view.formations) ||
        Object.entries(view.formations).some(
          ([key, ids]) => !/^[1-9]$/.test(key) || !Array.isArray(ids) || !ids.every(Number.isSafeInteger),
        ))) ||
    view.elapsed < 0 ||
    view.elapsed >= 0.1 ||
    view.zoom < 1 ||
    view.zoom > 42
  )
    throw Error("Invalid view");
}
function restore(data) {
  try {
    if (data.record.version === 2) data = upgrade(data);
    const trial = stage(data.record);
    // Build 55 checkpoints recorded ice positions only on whole seconds.
    const snapshot = snapshotOf(trial, data.record.version === 22, data.record.version < 25);
    const target = snapshot.info.rules?.objective?.Race;
    if (target && target !== (data.record.opening ?? 0) + 1) throw Error("Inconsistent race starting epoch");
    if ([3, 4, 5, 6, 7, 8, 9].includes(data.record.version)) {
      const old = JSON.parse(data.checkpoint);
      if (
        old.time !== snapshot.time ||
        old.food !== snapshot.food ||
        old.timber !== snapshot.timber ||
        old.age !== snapshot.age
      )
        throw Error("Bad legacy checkpoint");
    } else {
      // Builds 60–61 offered a free Citizen when the last workers boarded.
      // Recreate only that quotation for validation. read() uses live prices.
      if (
        data.record.version >= 27 &&
        data.record.version < 29 &&
        !snapshot.workers.some((w) => !w.side) &&
        snapshot.units.some((u) => u.hold?.crew.some((n) => n === "Citizen" || n === "Engineer")) &&
        !snapshot.sites.some((b) => !b.side && b.queue.some((j) => j.key === "c"))
      ) {
        for (const b of snapshot.sites) {
          if (b.side || b.kind !== "v") continue;
          const recruit = b.actions.find((a) => a.key === "c");
          if (recruit) {
            recruit.cost = [0, 0];
            if (["Gather food", "Gather timber", "Build a House"].includes(recruit.reason))
              recruit.reason = null;
          }
        }
      }
      if (data.record.version < 34) delete snapshot.info.civic;
      if (data.record.version < 33) delete snapshot.info.charter;
      if (data.record.version < 32) snapshot.build = snapshot.build.filter((a) => a.key !== "¶");
      if (data.record.version < 31) snapshot.build = snapshot.build.filter((a) => a.key !== "µ");
      if (data.record.version < 30) {
        snapshot.build = snapshot.build.filter((a) => a.key === "þ" || !atlas.electric[a.key]);
        if (snapshot.info.energy) {
          const legacy = JSON.parse(data.record.game).nations[0];
          if (legacy.program?.levels?.["þ"] === 2) {
            const rate = snapshot.sites.filter(
              (b) => b.kind === "þ" && !b.side && b.work === 100 && !b.offline,
            ).length;
            snapshot.info.energy = { rate, stock: legacy.ledger.energy };
          } else delete snapshot.info.energy;
        }
        for (const b of snapshot.sites)
          if (!b.side && b.kind === "þ") {
            b.actions = b.actions.filter((a) => a.key !== "0");
            b.upgrade = null;
          }
      }
      if (data.record.version < 28) snapshot.build = snapshot.build.filter((a) => a.key !== "þ");
      if (data.record.version < 27) {
        for (const b of snapshot.sites)
          if ("1W[]".includes(b.kind) && !b.side && b.improved && b.upgrade) {
            b.actions = b.actions.filter((a) => a.key !== "0");
            b.upgrade = null;
          }
        if (snapshot.info.program)
          snapshot.info.program.choices = snapshot.info.program.choices.filter((t) => !"üý".includes(t.kind));
      }
      if (data.record.version < 26) snapshot.build = snapshot.build.filter((a) => a.key !== "@");
      // Through build 57 Towers and Houses had a single retrofit. Reconstruct that menu only
      // while checking its checkpoint, then read the full live catalog.
      if (data.record.version < 25)
        for (const b of snapshot.sites) {
          if (!"th".includes(b.kind) || b.side || !b.upgrade) continue;
          if (b.improved) {
            b.actions = b.actions.filter((a) => a.key !== "0");
            b.upgrade = null;
          } else b.upgrade = b.upgrade.replace("Archer platform", "5 damage per shot");
        }
      if (data.record.version < 24) {
        for (const u of snapshot.units) {
          delete u.flight;
          delete u.heading;
        }
        for (const b of snapshot.sites)
          if (b.kind === "[") b.actions = b.actions.filter((a) => a.key !== "÷");
        if (snapshot.info.program)
          snapshot.info.program.choices = snapshot.info.program.choices.filter((t) => t.kind !== "÷");
      }
      // Check the old derived flag against the original wall-only rule.
      if (data.record.version === 21 && snapshot.info.regions)
        snapshot.info.caveOpen = !!trial.legacy_cave_open();
      if (data.record.version < 21) {
        for (const b of snapshot.sites)
          if (b.kind === "2" && b.improved) {
            b.actions = b.actions.filter((a) => a.key !== "0");
            b.upgrade = null;
          }
      }
      if (data.record.version < 20) {
        delete snapshot.info.care;
        for (const b of snapshot.sites) {
          if ("ZD".includes(b.kind) || (b.kind === "I" && b.improved)) {
            b.actions = b.actions.filter((a) => a.key !== "0");
            b.upgrade = null;
          }
        }
      }
      if (data.record.version < 19) {
        snapshot.build = snapshot.build.filter((a) => !"[]".includes(a.key));
        if (snapshot.info.program)
          snapshot.info.program.choices = snapshot.info.program.choices.filter(
            (t) => !"òóôõ".includes(t.kind),
          );
      }
      if (data.record.version < 18) {
        for (const u of snapshot.units) delete u.cancelDrill;
        snapshot.build = snapshot.build.filter((a) => a.key !== "Z");
        for (const b of snapshot.sites) {
          if (b.work === 100) b.actions = b.actions.filter((a) => !a.cancel);
          for (const a of b.actions) {
            if (a.cancel) {
              const [f, w] = snapshot.build
                .find((plan) => plan.key === b.kind)
                .cost.map((n) => Math.floor((n * (100 - b.work)) / 100));
              delete a.cancel;
              a.name = "Cancel";
              a.payment = "+" + f + " food · +" + w + " wood";
            }
            if (a.key === "e" && a.reason === "Unit research required")
              a.reason =
                snapshot.food < a.cost[0]
                  ? "Gather food"
                  : snapshot.timber < a.cost[1]
                    ? "Gather timber"
                    : null;
          }
        }
      }
      if (data.record.version < 17) snapshot.build = snapshot.build.filter((a) => a.key !== "Y");
      if (data.record.version < 16) {
        snapshot.build = snapshot.build.filter((a) => a.key !== "X");
        if (snapshot.ages[0] === 2)
          for (const b of snapshot.sites)
            for (const a of b.actions)
              if (a.key === "e") {
                a.name = "Final age";
                a.reason = "Final age";
                a.seconds = 0;
                a.cost = null;
              }
      }
      if (data.record.version < 15) snapshot.build = snapshot.build.filter((a) => a.key !== "I");
      if (data.record.version < 15)
        for (const b of snapshot.sites)
          if (b.kind === "D") b.actions = b.actions.filter((a) => !"BLM".includes(a.key));
      if (data.record.version < 14) {
        snapshot.build = snapshot.build.filter((a) => a.key !== "D");
        for (const b of snapshot.sites)
          if (b.kind === "w") b.actions = b.actions.filter((a) => a.key !== "R");
        for (const u of snapshot.units) {
          delete u.drill;
          delete u.drillLeft;
        }
      }
      if (data.record.version < 13) {
        delete snapshot.godmode;
        delete snapshot.pontoon;
      }
      if (data.record.version === 11) delete snapshot.study.academy;
      if (data.record.version === 10) delete snapshot.study;
      if (JSON.stringify(snapshot) !== data.checkpoint) throw Error("Bad checkpoint");
    }
    const view = data.view;
    validateView(view);
    vision = data.exploration ? new Exploration(snapshot.bounds, data.exploration) : null;
    session = {
      seed: data.record.seed,
      opening: data.record.opening || 0,
      id: crypto.randomUUID(),
      parent: data.auto ? data.id : null,
    };
    sim = trial;
    formations.clear();
    groupNames.clear();
    for (const [key,name] of Object.entries(view.groupNames ?? {})) {
      if (/^[1-9]$/.test(key) && typeof name==="string") groupNames.set(key,name.slice(0,24));
    }
    refreshGroups();
    for (const [key, ids] of Object.entries(view.formations ?? {})) formations.set(key, ids);
    aiming = "";
    eventIndex = 0;
    if (vision) sim.enable_scouting();
    toggleStudy(false);
    togglePower(false);
    cancelTravel();
    ({ zoom, cx, cy, elapsed, animationTime, group, selected, focus } = view);
    if (data.record.version < 6) zoom *= 2;
    paused = !!view.paused;
    clearCheat();
    pendingCheat = paused && view.pendingCheat === true;
    started = live = true;
    placing = false;
    palette = 0;
    notice = "";
    noticeUntil = activeMs = 0;
    resetCivicPanel();
    read(true);
    restoreWalls(view.walls);
    camera();
    enter(false);
    return true;
  } catch {
    flash("Cannot load this save · Data or version mismatch", true);
    return false;
  }
}
function resumeLatest() {
  if (live && !state.result) {
    enter(false);
    return;
  }
  try {
    for (const slot of slots()) if (slot.auto && restore(slot)) return;
  } catch {
    flash("Cannot read saved games", true);
  }
}
function refreshResume() {
  $("resume").hidden = !(live && !state.result);
  try {
    const list = slots();
    $("loadGame").hidden = !list.length;
    if (list.some((s) => s.auto)) $("resume").hidden = false;
  } catch {
    $("status").textContent = "Browser storage unavailable. Saves are disabled.";
  }
}
window.addEventListener("storage", () => {
  if (inMenu) refreshResume();
});
function button(text, fn) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = text;
  el.onclick = fn;
  return el;
}
function showSlots() {
  $("slots").replaceChildren();
  $("newSlot").hidden = !live || !started || !!state.result;
  let list;
  try {
    list = slots();
  } catch {
    $("saveInfo").textContent = "Saved games unavailable. Check browser storage.";
    return;
  }
  $("saveInfo").textContent = list.length
    ? "Stored in this browser · Autosave every minute of play"
    : "No saved games yet. Issue an order to begin.";
  for (const slot of list) {
    const row = document.createElement("div"),
      details = document.createElement("div"),
      actions = document.createElement("div");
    row.className = "slot";
    actions.className = "actions";
    const name = document.createElement("strong"),
      meta = document.createElement("span");
    if (!slot.auto) name.translate = false;
    name.textContent = slot.name;
    meta.textContent =
      time(slot.seconds) +
      " · " +
      new Date(slot.saved).toLocaleString(document.documentElement.lang, {
        dateStyle: "short",
        timeStyle: "short",
      });
    details.append(name, meta);
    row.append(details, actions);
    $("slots").append(row);
    const remove = () => {
      if (changeSlots(() => localStorage.removeItem(prefix + slot.id))) {
        showSlots();
        refreshResume();
      }
    };
    function confirmAction(text, fn) {
      actions.replaceChildren(button(text, fn), button("Cancel", showSlots));
    }
    actions.append(
      button("Load", () =>
        live && started && !state.result
          ? confirmAction("Replace battle", () => restore(slot))
          : restore(slot),
      ),
    );
    if (!slot.auto)
      actions.append(
        button("Rename", () => {
          const form = document.createElement("form"),
            input = document.createElement("input"),
            ok = document.createElement("button");
          input.type = "text";
          input.maxLength = 48;
          input.value = slot.name;
          input.required = true;
          input.setAttribute("aria-label", "Rename save");
          ok.textContent = "Apply";
          form.append(input, ok, button("Cancel", showSlots));
          row.replaceChildren(form);
          input.select();
          form.onsubmit = (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (name && changeSlots(() => put({ ...slot, name }))) showSlots();
          };
        }),
      );
    actions.append(button("Delete", () => confirmAction("Confirm delete", remove)));
  }
}
$("newSlot").onsubmit = (e) => {
  e.preventDefault();
  const name = $("saveName").value.trim();
  if (name && saveMatch(name)) {
    $("saveName").value = "";
    showSlots();
  }
};
// Some browsers send pagehide before visibilitychange. Write once in either order.
let savedOnHide = false;
function saveOnHide() {
  if (!inMenu && !savedOnHide) savedOnHide = saveMatch();
}
window.addEventListener("pagehide", saveOnHide);
window.addEventListener("pageshow", () => (savedOnHide = false));
