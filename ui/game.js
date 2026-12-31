let terrain,
  miniTerrain,
  terrainSeed,
  spaceDown = false;
const world = $("world"),
  ctx = world.getContext("2d");
let animationTime = 0;
let sim,
  state,
  started = false,
  paused = false,
  focus = -1,
  zoomMotion = null,
  panTime = 0,
  panDirection = 0,
  zoom = 1,
  cx = leftEdge + W / 2,
  cy = topEdge + H / 2,
  scale,
  drag,
  last,
  elapsed = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const active = () => started && !paused && !state.result;
const time = (t) => String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
function read(resuming = false) {
  const snapshot = snapshotOf(sim);
  const observed = vision ? vision.observe(snapshot) : snapshot;
  riverMusic.observe(state, observed, sim.finished_studies(), sim.finished_queues());
  observeBattle(state, observed);
  if (!resuming && state && observed.mapSeed===state.mapSeed) {
    const previous=visibleRuins(state.info);
    const awards=visibleRuins(observed.info).filter(r=>r.claimed?.[0]===0 &&
      !previous.some(s=>String(s.pos)===String(r.pos) && s.claimed));
    const cleared=visibleRuins(observed.info).find(r=>!r.guard && !r.claimed &&
      previous.some(s=>s.guard && String(s.pos)===String(r.pos)));
    if(cleared) hint(ruinDetails(cleared)[0]+" · Guards defeated · Send a Canine Scout");
    if(awards.length) hint(awards.map(r=>ruinDetails(r)[0]+" · "+ruinDetails(r)[2]).join(" / "));
  }
  state = observed;
  [leftEdge, topEdge, W, H] = state.bounds;
  const rivals = state.hp.filter((hp, i) => hp > 0 && i && state.info.rules?.teams?.[i] !== 0).length;
  $("mapTitle").textContent = state.size
    ? ["", "Small", "Medium", "Large"][state.size] + " · " + rivals + " rival" + (rivals === 1 ? "" : "s")
    : "Twin Fords";
  $("mapTitle").title = "Map seed " + state.mapSeed;
  if (state.result && live) retire();
  group = group.filter((id) => people().some((u) => u.id === id));
  if (!inspect()) {
    selected = group[0] || 0;
    aiming = "";
  }
  if (orbitalAim(aiming) && (inspect()?.kind !== "µ" || state.info.orbit?.[aiming] || state.result))
    aiming = "";
  if (state.result) placing = false;
  update();
}
function reset(retry = false) {
  formations.clear();
  groupNames.clear();
  refreshGroups();
  aiming = "";
  eventIndex = 0;
  clearCheat();
  if (!inMenu) live = true;
  stopCamera();
  freshSimulation(retry);
  toggleStudy(false);
  started = paused = false;
  elapsed = 0;
  animationTime = 0;
  focus = -1;
  palette = 0;
  selected = 0;
  toggleLedger(false);
  togglePower(false);
  $("crewReport").textContent = "One order · Visible deposits within 340";
  resetCivicPanel();
  $("crewLimit").value = "3";
  $("crewSupply").selectedIndex = 0;
  recordId = 0;
  group = [];
  placing = false;
  notice = "";
  noticeUntil = 0;
  last = undefined;
  read();
  homeCamera(true);
}
const catalogs = ["vhbtmflyIY", "w123457DZ¶", "FGPAX[", "CEHJKN", "OQTVW]@", "¡¢£¤þ¥¦", "§¨©ª«¬®µ"];
const catalogNames = ["Village", "Engineering", "River", "Guilds", "Industry", "Power", "Grid"];
let palette = 0;
function toggleCatalog() {
  if (inspect()?.kind !== "c" || inspect().side) return;
  palette = (palette + 1) % availableShelves();
  placing = false;
  update();
}
function availableShelves() {
  return state.ages[0] >= 9 ? catalogs.length : state.ages[0] >= 3 ? 4 : 3;
}
$("shelf").onchange = () => {
  palette = Number($("shelf").value);
  placing = false;
  update();
};
function choices() {
  const u = inspect();
  if (military(u)) {
    const list = tacticCards(u);
    if (group.length === 1) {
      if (u.hold) list.unshift(...cargoOrders(u));
      if (u.cancelDrill) list.unshift(u.cancelDrill);
      if (u.drill) list.unshift({ ...u.drill, seconds: u.drill.seconds / sim.drill_rate(u.id) });
      if (u.hero)
        list.unshift({
          key: "v",
          name: heroPower(u.kind).name,
          payment: "100 mana",
          power: true,
          total: 100,
          reason: u.hero.reason,
        });
    }
    return list;
  }
  if (!u || u.side || (!u.site && u.kind !== "c"))
    return [
      { key: "z", name: "Citizens" },
      { key: "j", name: "Settlement" },
      { key: "a", name: "Army" },
    ];
  if (u.kind === "c") {
    const skilled = state.workers.some((w) => w.engineer && group.includes(w.id));
    return state.build.map((a) => (!skilled && a.engineer ? { ...a, reason: "Select an engineer" } : a));
  }
  const local = u.actions.filter(
    (a) => !(u.kind === "b" && a.key === "o") && !(u.kind === "y" && ["g", "u"].includes(a.key)),
  );
  if (u.kind === "b" && u.work === 100 && !u.offline && !u.reviewing && !state.ages[0])
    local.push({key:"h", name:"Hunting party", payment:"Select two", reason:state.idle.length < 2 ? "Need two idle Citizens" : null});
  if (u.kind === "µ" && u.work === 100 && !u.offline) local.unshift(...orbitalOrders(u));
  if (u.kind === "W" && u.queue[0]?.key === "^" && !u.queue[0].remaining) {
    const idx = local.findIndex((a) => a.key === "^");
    if (idx >= 0) local.splice(idx, 1);
    local.unshift({ key: "fire", name: "Launch", payment: "Select target" });
  }
  if (u.kind === "@" && u.work === 100)
    local.unshift({ key: "transit", name: "Expeditions", payment: "Open routes" });
  if (u.work === 100 && u.id !== state.sites[0].id)
    return [...local, u.pack ? { key:"delete", name:"Pack up", payment:"+" + u.pack + " timber" } : { key: "delete", name: "Demolish", payment: "No refund" }];
  return local.length ? local : [{ key: "z", name: "Citizens" }];
}
let cheatPrefix = "",
  pendingCheat = false;
function clearCheat() {
  cheatPrefix = "";
  pendingCheat = false;
}
function cheatKey(e) {
  if (!paused || state.result || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing)
    return false;
  const key = e.key.toLowerCase();
  if (!/^[a-z]$/.test(key) || key === "p") {
    cheatPrefix = "";
    return false;
  }
  const code = "godmode";
  cheatPrefix = code.startsWith(cheatPrefix + key) ? cheatPrefix + key : key === "g" ? "g" : "";
  if (cheatPrefix === code) {
    pendingCheat = !state.godmode;
    cheatPrefix = "";
    update();
  }
  return true;
}
function order(key) {
  if (!state) return;
  if (key === "escape" && targeting()) {
    aiming = "";
    update();
    return;
  }
  if (key === "escape") {
    selectSquads([]);
    return;
  }
  if (key === "p" && !state.result) {
    placing = false;
    paused = !paused;
    started = true;
    if (!paused && pendingCheat) sim.godmode();
    clearCheat();
    read();
    return;
  }
  if (key === ".") {
    nextIdle();
    return;
  }
  if (inspect()?.kind === "I" && key === "1") key = "ö";
  if (hallFor(inspect()?.kind) && /^[1-6]$/.test(key)) {
    const card = choices().filter((a) => troopFor(a.key) || a.key === "^")[Number(key) - 1];
    if (!card) {
      if (key === "3" && !paused && !state.result && choices().some((a) => a.key === "fire"))
        transportOrder(inspect(), "fire");
      return;
    }
    key = card.key;
  }
  if (key === "x" || (key === "g" && !military(inspect()) && inspect()?.kind !== "y")) {
    staffOrder(key === "g");
    return;
  }
  if (paused || state.result) return;
  if (key === "a" || key === "z") {
    const ids = (key === "z" ? state.workers : state.units).filter((u) => !u.side).map((u) => u.id);
    if (!ids.length) {
      hint("Train a unit at a completed building first");
      return;
    }
    selectSquads(ids);
    return;
  }
  if (key === "j") {
    aiming = "";
    selected = state.sites[0].id;
    homeCamera(false);
    group = [];
    placing = false;
    notice = "";
    update();
    return;
  }
  if (key === "v" && inspect()?.hero && group.length === 1) {
    const u = inspect();
    const researching = u.hero.study || state.info.program?.project?.remaining > 1;
    if (!sim.cast_power(u.id)) {
      hint(u.hero.reason || "Power unavailable");
      return;
    }
    started = true;
    aiming = "";
    read();
    hint(
      heroPower(u.kind).name +
        " · " +
        (researching && heroPower(u.kind).role === "Research"
          ? "Study accelerated"
          : inspect().hero.active
            ? "Attack increased"
            : "Epoch accelerated"),
    );
    return;
  }
  if (military(inspect()) && tactics[key]) {
    if (key === "y") {
      if (inspect().deed) visitDeed(inspect());
      return;
    }
    if (key === "g" && !sim.can_guard(inspect().kind.charCodeAt(0))) return hint("Choose ground fighters without siege weapons");
    if ("fteg".includes(key)) {
      aiming = aiming === key ? "" : key;
      notice = "";
      update();
      return;
    }
    return maneuver(key);
  }
  if (inspect()?.kind === "D" && "blm".includes(key)) key = key.toUpperCase();
  if (key === "u" && inspect()?.drill) key = "U";
  if (key === "s" && inspect()?.kind === "D") key = "S";
  if (key === "r" && inspect()?.kind === "w") key = "R";
  if (key === "s" && inspect()?.kind === "b") key = "n";
  const action = choices().find((a) => a.key === key);
  if (!action || action.reason) {
    hint(action?.reason || "Select the corresponding citizen or building");
    return;
  }
  if (inspect().kind === "c") {
    if (!catalogs[palette].includes(key)) palette = catalogs.findIndex((keys) => keys.includes(key));
    placing = placing === key ? false : key;
    notice = "";
    update();
    return;
  }
  if (key === "h" && inspect().kind === "b") {
    const camp = inspect();
    const distance = w => Math.hypot(w.x-camp.x,w.y-camp.y);
    const pair = state.workers.filter(w => !w.side && state.idle.includes(w.id))
      .sort((a,b) => distance(a)-distance(b)).slice(0,2);
    selectSquads(pair.map(w => w.id));
    hint("Right-click a deer herd to send both hunters");
    return;
  }
  if (key === "delete") {
    const site = inspect();
    if (
      !confirm(
        site.pack ? "Pack up this Food Cache and recover " + site.pack + " timber?" :
        "Demolish " +
          site.name +
          (site.kind === "@" && state.info.rift?.teams.length
            ? "? All away teams will be lost permanently."
            : "? This removes the building and any queued orders without a refund."),
      )
    )
      return;
    if (sim.act("!".charCodeAt(0), site.id)) {
      read();
      hint(site.pack ? "Food Cache packed · +" + site.pack + " timber" : site.name + " demolished");
    }
    return;
  }
  if (sim.act(key.charCodeAt(0), selected)) {
    started = true;
    hint(
      key === "6" && inspect().kind === "w"
        ? "Cooperative upgrade started"
        : key === "6"
          ? "Choose Confirm or Decline"
          : key === "-" && inspect().reviewing
            ? "Original queue resumed"
            : key === "0" || key === "8"
              ? "Upgrade started"
              : key === "-"
                ? "Cancelled · " + action.payment
                : action.name +
                  (key === "e"
                    ? " · Advancement started"
                    : action.seconds
                      ? " · Queued for training"
                      : " · Ready"),
    );
    read();
  }
}
// Read work from the simulation on each update, including after pause or reload.
function updateOrderProgress(site) {
  const bar = $("orders").querySelector("progress");
  if (!bar) return;
  if (bar.parentElement.id === "order-laser") {
    const left = state.info.orbit.strike.ready - state.time;
    bar.value = bar.max - left;
    bar.parentElement.querySelector("span").textContent = time(left);
    return;
  }
  if (site.hero) {
    bar.value = site.hero.mana;
    bar.parentElement.querySelector("span").textContent = site.hero.mana + " / 100";
    return;
  }
  const remaining = site.kind === "v" ? state.advancement : (site.drillLeft ?? site.offline);
  bar.value = bar.max - remaining;
  bar.parentElement.querySelector("span").textContent = Math.floor(100 * bar.position) + "%";
}
let commandSignature = "";
function commands() {
  const subject = inspect();
  const list = choices().filter((a) => subject?.kind !== "c" || catalogs[palette].includes(a.key));
  const sig = JSON.stringify([
    state.ages[0],
    subject?.id,
    subject?.kind,
    subject?.upgrade,
    subject?.improved,
    subject?.level,
    subject?.producer && list.map((a) => sim.unit_rank(a.key.charCodeAt(0))),
    subject?.drill && sim.unit_rank("S".charCodeAt(0)),
    !!subject?.offline,
    subject?.kind === "v" && !!state.advancement,
    // A running satellite timer must not replace the upgrade button mid-click.
    list.map((a) => a.cancel ? a.name : a.key === "scan" ? [a.key, a.reason] : a),
    aiming,
    placing,
    paused,
    state.result,
  ]);
  if (commandSignature === sig) {
    const scan = list.find((a) => a.key === "scan");
    if (scan) $("order-scan").querySelector("span").textContent = scan.payment;
    const cancel = list.find((a) => a.cancel);
    if (cancel) $("order--").querySelector("span").textContent = cancel.payment;
    refreshCard?.();
    return;
  }
  commandSignature = sig;
  hideUpgradeTip();
  $("orders").replaceChildren();
  // Ordinary retrofit actions disappear while the site is offline. Keep
  // a read-only card in the command bar for the chosen upgrade instead.
  if (subject?.offline && !subject.side) {
    const stats = JSON.parse(output(sim, sim.card_stats(subject.id, 0)));
    list.unshift({ key: "0", name: stats.upgrade, reason: "Upgrading", total: stats.retrofitSteps });
  }
  for (const action of list) {
    const { key, name, cost, reason, seconds, payment } = action;
    const b = document.createElement("button");
    b.id = "order-" + key;
    if (orbitalAim(key) && reason) b.title = translated(reason);
    b.disabled = paused || !!state.result || !!reason;
    b.classList.toggle("placing", placing === key || aiming === key);
    const price =
      payment ||
      (cost
        ? [cost[0] ? cost[0] + " food" : "", cost[1] ? cost[1] + " wood" : ""].filter(Boolean).join(" · ") ||
          "Free"
        : reason
          ? "Complete"
          : "Select");
    b.innerHTML =
      "<kbd>" +
      ((!atlas.electric[key] && !"[]@".includes(key) && catalogs.slice(2).join("").includes(key)) ||
      "DIYZ".includes(key)
        ? "⇧"
        : "") +
      (key === "delete"
        ? "DEL"
        : troopFor(key)
          ? key === "ö"
            ? "1"
            : String(1 + list.filter((a) => troopFor(a.key)).findIndex((a) => a.key === key))
          : atlas.electric[key]
            ? key === "¶"
              ? "▤"
              : "⚡"
            : key.toUpperCase()) +
      "</kbd><canvas width='148' height='82' class='icon'></canvas>" +
      name +
      "<span>" +
      price +
      "</span>";
    const total = key === "e" && state.advancement ? seconds * 10 : action.total;
    if (total) {
      b.classList.add("inProgress");
      const bar = document.createElement("progress");
      bar.max = total;
      bar.setAttribute("aria-label", action.power ? "Mana" : name + " progress");
      b.append(bar);
    } else if (seconds) {
      const timer = document.createElement("small");
      timer.className = "duration";
      const slots = atlas.population[key.charCodeAt(0)];
      timer.textContent = seconds + "s" + (slots > 1 ? " · " + slots + " pop" : "");
      b.append(timer);
    }
    const carts = key === "u" && inspect()?.kind === "y";
    b.onclick = () => order(key);
    addCardInfo(b, action, price);
    c = b.querySelector("canvas").getContext("2d");
    if (operations[key] || key === "^") {
      b.querySelector("kbd").textContent = key === "^" || key === "fire" ? "3" : "";
      b.querySelector("canvas").remove();
      const symbol = document.createElement("div");
      symbol.style.cssText = "font:32px/42px system-ui;color:#ffc384";
      symbol.textContent = operations[key]?.[1] || "☢";
      b.querySelector("kbd").after(symbol);
      if (operations[key]) b.onclick = () => transportOrder(inspect(), key);
      continue;
    }
    if (key === "h" && subject.kind === "b") {
      at(74,57,2,()=>{
        const m = new Mesh();
        deerHerd(m,{x:0,y:0,remaining:50,max:100},0,true);
        m.paint(c);
      });
      continue;
    }
    if (key === "5" && subject.kind === "w") {
      at(74,42,1,()=>{
        c.rotate(-.68);
        c.fillStyle = "#905831";
        c.fillRect(-3,-21,6,53);
        for (let j=0;j<4;j++) {
          c.fillStyle = j%2 ? "#ceb28a" : "#725337";
          c.fillRect(-5,-22+j*3,12,3);
        }
        poly("#a7a8a1",2,-23,19,-24,27,-31,34,-16,24,-9,2,-12);
        poly("#595b58",2,-23,19,-24,24,-9,2,-12);
        poly("#dddccd",27,-31,34,-16,24,-9);
      });
      continue;
    }
    if (key === "transit") {
      b.querySelector("kbd").textContent = "✧";
      b.onclick = () => openRift([]);
      at(74, 64, 0.8, () => structure("@"));
      continue;
    }
    if (action.cancel) {
      c.fillStyle = "#e8ac83";
      c.font = "50px system-ui";
      c.textAlign = "center";
      c.fillText("↶", 74, 59);
      continue;
    }
    if (action.tactic || action.power) {
      c.fillStyle = "#ffdc86";
      c.font = "bold 58px system-ui";
      c.textAlign = "center";
      c.fillText(action.power ? heroPower(subject.kind).icon : tactics[key][1], 74, 61);
      continue;
    }
    const k =
      {
        U: "S",
        z: "c",
        a: "n",
        j: "v",
        s: "n",
        u: carts ? "y" : "v",
        e: "v",
        q: "t",
        o: "n",
        g: "c",
        6: inspect()?.kind === "w" ? "w" : "r",
        8: "r",
        0: inspect()?.kind,
        delete: inspect()?.kind,
        "-": inspect()?.kind,
        "/": "v",
      }[key] || key;
    if (key === "0" && ("th1W[]".includes(k) || atlas.electric[k])) {
      const level = subject.level + Number(subject.improved);
      at(74, 63, 0.77, () => structure(k, 0, level, 0, true));
    } else if (key === "0" && "23".includes(k)) {
      const core = subject.level + Number(k === "2" && subject.improved);
      at(74, 67, 0.85, () => structure(k, 0, core, 0, true));
    } else if (catalogs.some((keys) => keys.includes(k)))
      at(74, 64, k === "t" ? 0.68 : 0.86, () => structure(k, 0, key === "u" ? 1 : key === "e" ? 2 : 0));
    else at(74, 69, 1.45, () => figure(k, 0, 0, "Idle", undefined, sim.unit_rank(k.charCodeAt(0))));
    if (key === "delete") {
      line("#68271e", 11, 49, 65, 99, 15);
      line("#ff8666", 6, 49, 65, 99, 15);
    }
  }
}
function update() {
  const g = state;
  economyPanel(g);

  readStudy();
  $("workers").textContent =
    g.workers.filter((w) => !w.side && w.gathering).length + " / " + g.workers.filter((w) => !w.side).length;
  $("count").textContent = g.population.join(" / ");
  $("age").textContent = g.age;
  const advance = g.sites[0].actions.find((a) => a.key === "e");
  $("next").textContent = g.advancement
    ? advance.name + " · " + time(Math.ceil(g.advancement / 10))
    : advance.reason && hallFor(atlas.ages[g.ages[0]].key) && advance.reason === atlas.ages[g.ages[0]].needs
      ? "Build " + advance.reason
      : advance.reason || "Ready to advance";
  const progress = $("epochProgress");
  progress.hidden = !g.advancement;
  if (g.advancement) {
    progress.max = advance.seconds * 10;
    progress.value = progress.max - g.advancement;
  }
  $("next").title = !advance.cost
    ? atlas.ages[g.ages[0]].name + " reached"
    : advance.name +
      " · " +
      advance.cost.join(" food / ") +
      " wood · " +
      advance.seconds +
      "s · +1 HP for new military and support units";
  $("clock").textContent = time(g.time);
  const sky = $("skyPhase");
  if (sky.dataset.second !== String(g.time)) {
    const {cycleSeconds:cycle, daySeconds:day} = atlas;
    const phase = g.time % cycle, night = phase >= day;
    const left = (night ? cycle : day) - phase;
    sky.dataset.second = g.time;
    sky.dataset.night = night;
    sky.title = (night ? "Night · Sunrise in " : "Day · Sunset in ") + time(left);
    sky.setAttribute("aria-label",sky.title);
    $("skyArc").style.strokeDashoffset = 1 - left / (night ? cycle-day : day);
  }
  const goal = g.info.rules?.objective ?? "Conquest";
  const empire = g.info.rules?.empire;
  const practice = g.hp.length === 1;
  $("goal").hidden = !practice && goal === "Conquest" && !empire;
  $("goal").textContent = practice ? "Practice" :
    goal === "Timed"
      ? time(Math.max(0, 1200 - g.time)) + " left"
      : goal.Race
        ? "Race · " + atlas.ages[goal.Race].name
        : empire ? "Empire Building" : "";
  $("goal").title = $("clock").title = (practice ? practiceText(empire) : objectiveText(goal) + styleText(empire)) + limitText(g.info.rules?.final_age);
  const stranded = g.units.filter((u) => u.flight?.status === "No fuel base");
  $("fuelWarning").hidden = !stranded.length || !!g.result;
  if (stranded.length)
    $("fuelWarning").textContent =
      "No fuel base · " +
      stranded.length +
      " at risk · " +
      Math.ceil(Math.min(...stranded.map((u) => u.flight.fuel)) / 10) +
      "s";
  $("pause").disabled = !!g.result;
  $("cheatMessage").hidden = !(pendingCheat || g.godmode);
  $("cheatMessage").textContent = pendingCheat
    ? "GODMODE · Unlimited food, timber, stone, ore and coin on resume"
    : paused
      ? "GODMODE · Unlimited resources active"
      : "∞ GODMODE";
  $("pause").textContent = paused ? "▶ Resume" : "Ⅱ Pause";

  impactNotices();
  const fault = g.info.machines?.remaining;
  $("machineWarning").hidden = !fault;
  if (fault)
    $("machineWarning").textContent = "Control lost · Robotic weapons and repair offline · " + fault + "s";
  showRiftNotice();
  $("focusContent").innerHTML = showSelection();
  showRecord();
  const u = inspect();
  if (u?.kind === "v" && !u.side && u.work === 100 && !u.queue.length) {
    const up = u.actions.find((a) => a.key === "u");
    $("focusContent").querySelector("span").textContent =
      "U · " + (up.reason || "Upgrade ready") + " / E · " + (advance.reason || "Advance ready");
  }
  if (u?.site && !u.side && u.queue.length) {
    const job = u.queue[0];
    const bar = document.createElement("progress");
    bar.max = job.total;
    bar.value = job.total - job.remaining;
    bar.setAttribute("aria-label", "Training " + job.name);
    const label = document.createElement("span");
    label.className = "training";
    label.textContent =
      job.name +
      " · " +
      (u.offline ||
      u.reviewing ||
      (studyState.academy.state.remaining && studyState.academy.state.hall === u.id) ||
      (studyState.stage === "Working" && studyState.desk === u.id)
        ? "Paused"
        : job.remaining
          ? (job.remaining / 10).toFixed(1) + "s"
          : job.key === "^"
            ? "Ready to launch"
            : "Exit blocked") +
      (u.queue.length > 1 ? " · +" + (u.queue.length - 1) + " waiting" : "");
    label.title = u.queue.map((j) => j.name).join(" → ");
    $("focusContent").append(label, bar);
  }
  commands();
  updateOrderProgress(u);
  if (phoneScreen.matches) {
    const busy = paused || !!placing || !!targeting() || !!g.result;
    $("touchOrder").disabled = busy || !selected;
    $("touchAdd").disabled = busy;
    if (busy || (!selected && touchMode === "order")) setTouchMode("");
  }
  guide();
  $("overlay").hidden = !g.result;
  $("surrender").hidden = !paused || !!g.result;
  if (!$("surrender").hidden) $("surrender").textContent = practice ? "End practice…" : "Surrender…";
  if (g.result && $("dialog").dataset.outcome !== g.result) showScore(g, goal);
  $("dialog").dataset.outcome = g.result;
}
function cancelTravel() {
  zoomMotion = null;
  panTime = panDirection = 0;
}
// Keep the workshop readable on compact screens and preserve inspection
// zoom when returning home. Fit remains the full strategic view.
function homeCamera(opening) {
  cancelTravel();
  const fit = fitScale();
  const target = Math.max(1.32, 3.2 * W / 2880 * fit);
  const home = clamp((state.size ? target : Math.min(1.45,target)) / fit, 1, 12 * W / 2880);
  zoom = opening ? home : Math.max(home, zoom);
  [cx, cy] = state.camps[0];
  camera();
}
function fit() {
  cancelTravel();
  zoom = 1;
  cx = leftEdge + W / 2;
  cy = topEdge + H / 2;
  camera();
}
function fitScale() {
  return Math.min(innerWidth / W, Math.max(120, innerHeight - 198) / H);
}
function camera() {
  scale = zoom * fitScale();
  const x = Math.min(W / 2, innerWidth / (2 * scale)),
    y = Math.min(H / 2, (innerHeight - 198) / (2 * scale));
  cx = clamp(cx, leftEdge + x, leftEdge + W - x);
  cy = clamp(cy, topEdge + y, topEdge + H - y);
}
function ground(e) {
  return [cx + (e.clientX - innerWidth / 2) / scale, cy + (e.clientY - (innerHeight - 74) / 2) / scale];
}
function instantCamera() {
  return quietWeather.matches || reduceWeather();
}
function magnify(f, e) {
  if (drag || pinch || miniPointer !== null || f === 1) return;
  const target = clamp((zoomMotion?.target ?? zoom) * f, 1, (12 * W) / 2880);
  if (target === zoomMotion?.target) return;
  zoomMotion = { from: zoom, target, pointer: e && { clientX: e.clientX, clientY: e.clientY }, start: performance.now() };
  if (instantCamera()) advanceZoom(zoomMotion.start + 160);
}
function advanceZoom(now) {
  if (!zoomMotion) return;
  const { from, target, pointer, start } = zoomMotion;
  const fraction = clamp((now - start) / 160, 0, 1);
  const anchor = pointer && ground(pointer);
  zoom = fraction === 1 ? target : from * (target / from) ** (1 - (1 - fraction) ** 3);
  camera();
  if (pointer) {
    cx = anchor[0] - (pointer.clientX - innerWidth / 2) / scale;
    cy = anchor[1] - (pointer.clientY - (innerHeight - 74) / 2) / scale;
    camera();
  }
  if (fraction === 1) zoomMotion = null;
}
$("in").onclick = () => magnify(1.25);
$("out").onclick = () => magnify(0.8);
$("fit").onclick = fit;
$("pause").onclick = () => order("p");
world.onwheel = (e) => {
  e.preventDefault();
  edge = null;
  const pixels = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  magnify(Math.exp(-e.deltaY * pixels * 0.002 * Number($("sensitivity").value)), e);
};
// Camera input is independent of simulation time and remains usable while paused.
const arrows = new Set();
const directions = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const mini = $("mini");
let hover = null,
  edge = null,
  miniPointer = null;
function stopCamera() {
  cancelTravel();
  arrows.clear();
  spaceDown = false;
  edge = hover = null;
  endDrag();
  miniPointer = null;
}
function scrollCamera(seconds) {
  if (pinch || (drag && !drag.wall) || miniPointer !== null || state.result || document.hidden) return;
  let dx = Number(arrows.has("ArrowRight")) - Number(arrows.has("ArrowLeft"));
  let dy = Number(arrows.has("ArrowDown")) - Number(arrows.has("ArrowUp"));
  if (!arrows.size && edge && $("edgeScroll").checked) {
    dx = edge.x;
    dy = edge.y;
  }
  const direction = dx + 3 * dy;
  if (direction !== panDirection) panTime = 0;
  panDirection = direction;
  if (!direction) return;
  zoomMotion = null;
  // Integrate a short linear acceleration. Stop immediately on release for precise orders.
  const dt = Math.min(seconds, 0.05);
  const ramp = 0.1;
  const accelerating = Math.min(dt, ramp - panTime);
  const travel = instantCamera() ? dt : dt - 0.7 * accelerating * (1 - (panTime + accelerating / 2) / ramp);
  panTime = Math.min(ramp, panTime + dt);
  const distance = (Number($("panSpeed").value) * travel) / (scale * Math.hypot(dx, dy));
  cx += dx * distance;
  cy += dy * distance;
}
window.addEventListener("pointermove", (e) => {
  edge = null;
  if (inMenu || e.buttons || e.pointerType !== "mouse" || e.target.closest("button, #mini, #dossier")) return;
  const axis = (v, max) => (v < 16 ? -1 : v >= max - 16 ? 1 : 0);
  edge = { x: axis(e.clientX, innerWidth), y: axis(e.clientY, innerHeight) };
});
document.documentElement.addEventListener("pointerleave", () => {
  edge = null;
});
window.addEventListener(
  "pointerdown",
  () => {
    edge = null;
  },
  true,
);

// A compact touch screen can rotate without reloading the active battle.
const phoneScreen = matchMedia(
  "(any-pointer: coarse) and (max-width: 600px), (any-pointer: coarse) and (max-height: 600px) and (max-width: 1100px)",
);
let touchMode = "",
  pinch = null;
const contacts = new Map();
function setTouchMode(mode) {
  touchMode = mode;
  $("touchOrder").setAttribute("aria-pressed", mode === "order");
  $("touchAdd").setAttribute("aria-pressed", mode === "add");
}
function layoutTouch() {
  document.documentElement.classList.toggle("phone", phoneScreen.matches);
  if (phoneScreen.matches) $("touchBar").append($("staff"));
  else if ($("staff").parentElement === $("touchBar")) $("dossier").before($("staff"));
  setTouchMode("");
}
phoneScreen.onchange = layoutTouch;
layoutTouch();
$("touchOrder").onclick = () => setTouchMode(touchMode === "order" ? "" : "order");
$("touchAdd").onclick = () => setTouchMode(touchMode === "add" ? "" : "add");
$("touchWorkers").onclick = () => order("z");
$("touchArmy").onclick = () => order("a");
$("touchCancel").onclick = () => order("escape");
$("battle").addEventListener(
  "click",
  (e) => {
    if (touchMode && e.target.closest("button,select") && !e.target.closest("#touchOrder,#touchAdd"))
      setTouchMode("");
  },
  true,
);

function pinchFrame() {
  const [a, b] = contacts.values();
  const clientX = (a.clientX + b.clientX) / 2,
    clientY = (a.clientY + b.clientY) / 2;
  return {
    distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    point: ground({ clientX, clientY }),
  };
}
function liftContact(e) {
  contacts.delete(e.pointerId);
  // Keep suppressing taps until the last finger leaves the screen.
  if (!contacts.size) pinch = null;
}
window.addEventListener("blur", () => {
  contacts.clear();
  pinch = null;
  endDrag();
  setTouchMode("");
});

world.onpointerdown = (e) => {
  const touch = phoneScreen.matches && e.pointerType === "touch";
  if (touch && !inMenu && miniPointer === null && (!drag || drag.touch)) {
    contacts.set(e.pointerId, e);
    if (contacts.size > 1 || pinch) {
      world.setPointerCapture(e.pointerId);
      endDrag();
      if (contacts.size === 2) pinch = { ...pinchFrame(), zoom };
      return;
    }
  }
  cancelTravel();
  if (inMenu || pinch || drag || miniPointer !== null || (e.button !== 0 && e.button !== 1)) return;
  e.preventDefault();
  const canClick = e.button === 0 && !spaceDown;
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    cx,
    cy,
    canClick,
    wall: canClick && linearBuild() ? wallAnchor(...ground(e)) : null,
    moved: false,
    touch,
    threshold: touch ? 12 : 5,
    hits: touch && canClick && state && !placing && !targeting() && touchMode !== "order"
      ? selectionHits(...ground(e), true) : null,
    pressedAt: performance.now(),
    select: canClick && (e.shiftKey || (touch && touchMode === "add")) && !placing,
  };
  world.setPointerCapture(e.pointerId);
};
world.onpointerleave = () => {
  hover = null;
  $("buildingHealth").hidden = true;
};
world.onpointermove = (e) => {
  if (contacts.size && contacts.has(e.pointerId)) contacts.set(e.pointerId, e);
  if (pinch) {
    if (contacts.size !== 2) return;
    zoom = clamp((pinch.zoom * pinchFrame().distance) / pinch.distance, 1, (12 * W) / 2880);
    camera();
    const { point } = pinchFrame();
    cx += pinch.point[0] - point[0];
    cy += pinch.point[1] - point[1];
    camera();
    return;
  }
  hover = { clientX: e.clientX, clientY: e.clientY };
  if (!drag || drag.id !== e.pointerId) return;
  // Once a drag starts, returning to its origin must not trigger a click.
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < drag.threshold) return;
  drag.moved = true;
  if (drag.wall) return;
  if (drag.select) {
    const box = $("selection");
    box.hidden = false;
    Object.assign(box.style, {
      left: Math.min(e.clientX, drag.x) + "px",
      top: Math.min(e.clientY, drag.y) + "px",
      width: Math.abs(e.clientX - drag.x) + "px",
      height: Math.abs(e.clientY - drag.y) + "px",
    });
  } else {
    cx = drag.cx + (drag.x - e.clientX) / scale;
    cy = drag.cy + (drag.y - e.clientY) / scale;
    camera();
  }
};
function endDrag() {
  drag = null;
  $("selection").hidden = true;
}
world.onpointercancel = world.onlostpointercapture = (e) => {
  liftContact(e);
  if (drag?.id === e.pointerId) endDrag();
};
world.onpointerup = (e) => {
  liftContact(e);
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.canClick && state && !state.result) {
    const [x, y] = ground(e);
    if (drag.wall) {
      if (linearBuild()) selectAt(x, y, false);
    } else if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < drag.threshold) {
      if (
        drag.touch &&
        !placing &&
        !targeting() &&
        (touchMode === "order" || (!touchMode && selected && performance.now() - drag.pressedAt >= 450))
      ) {
        setTouchMode("");
        send(x, y);
      } else if (drag.hits) {
        selectAt(...ground({ clientX: drag.x, clientY: drag.y }), drag.select, drag.hits);
      } else selectAt(x, y, drag.select);
    } else if (drag.select) {
      const [a, b] = ground({ clientX: drag.x, clientY: drag.y });
      const ids = people()
        .filter(
          (u) => !u.side && !u.inside && (u.x - a) * (u.x - x) <= 0 && (u.y - 13 - b) * (u.y - 13 - y) <= 0,
        )
        .map((u) => u.id);
      selectSquads([...new Set([...group, ...ids])]);
    }
  }
  endDrag();
};
world.oncontextmenu = (e) => {
  e.preventDefault();
  if (state && !drag && !pinch && (!phoneScreen.matches || e.pointerType === "mouse"))
    send(...ground(e), e.shiftKey);
};
function navigateMini(e) {
  if (e.pointerId !== miniPointer) return;
  cancelTravel();
  const rect = mini.getBoundingClientRect();
  zoom = Math.max(zoom, (1.7 * W) / 2880);
  cx = leftEdge + (W * (e.clientX - rect.left - mini.clientLeft)) / mini.clientWidth;
  cy = topEdge + (H * (e.clientY - rect.top - mini.clientTop)) / mini.clientHeight;
  camera();
}
mini.onpointerdown = (e) => {
  if (e.button !== 0 || drag || miniPointer !== null) return;
  e.preventDefault();
  if (aiming === "fire" || orbitalAim(aiming)) {
    const rect = mini.getBoundingClientRect();
    targetOperation(
      leftEdge + (W * (e.clientX - rect.left - mini.clientLeft)) / mini.clientWidth,
      topEdge + (H * (e.clientY - rect.top - mini.clientTop)) / mini.clientHeight,
    );
    return;
  }
  miniPointer = e.pointerId;
  mini.setPointerCapture(miniPointer);
  navigateMini(e);
};
mini.onpointermove = navigateMini;
mini.onpointerup =
  mini.onpointercancel =
  mini.onlostpointercapture =
    (e) => {
      if (e.pointerId === miniPointer) miniPointer = null;
    };
window.onkeyup = (e) => {
  arrows.delete(e.key);
  if (e.code === "Space") spaceDown = false;
};
window.addEventListener("blur", stopCamera);
window.onkeydown = (e) => {
  if ((e.target === $("groupName") && e.key !== "Escape") || e.target === $("scenario")) return;
  if (e.key === "Escape" && document.fullscreenElement) {
    e.preventDefault();
    toggleScreen();
    return;
  }
  if (e.target.matches?.("[data-screen],[data-sound]") && ["Enter", " "].includes(e.key)) return;
  if (!inMenu && state?.result) return;
  // Keep the camera and unit hotkeys out of native choices and buttons.
  if (e.target.closest?.("#ledger select, #ledger input") && e.key !== "Escape") return;
  if (e.target.closest?.("#studyPanel, #ledger, #management, #powerPanel, #powerButton") &&
      ["Tab", "Enter", " "].includes(e.key)) return;
  if ($("atlas").open || $("riftPanel").open || $("cargoPanel").open) return;
  if (!inMenu && cheatKey(e)) {
    e.preventDefault();
    return;
  }
  if (e.key === "Escape" && !$("upgradeTip").hidden) {
    hideUpgradeTip();
    return;
  }
  if (e.target.matches?.(".infoDot") && (e.code === "Space" || e.key === "Enter")) return;
  if (!inMenu && e.code === "Space") {
    e.preventDefault();
    spaceDown = true;
    return;
  }
  if (inMenu) {
    if (e.key === "Escape") {
      if ($("home").hidden) panel("home");
      else if (!$("resume").hidden) resumeLatest();
    }
    return;
  }
  if (e.key === "Escape" && !$("ledger").hidden) {
    toggleLedger(false);
    $("ledgerButton").focus();
    return;
  }
  if (e.key === "Escape" && !$("powerPanel").hidden) {
    togglePower(false);
    return;
  }
  if (e.key === "Escape" && !$("studyPanel").hidden) {
    toggleStudy(false);
    return;
  }
  if (!paused && !state.result && groupKey(e)) {
    e.preventDefault();
    return;
  }
  if (e.key === "Tab" && inspect()?.kind === "c") {
    e.preventDefault();
    toggleCatalog();
    return;
  }
  if (directions.includes(e.key) && !e.altKey && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    if (!e.repeat) arrows.add(e.key);
    return;
  }
  if (e.key === "Escape" && !placing && !selected) {
    openMenu();
    return;
  }
  if (!e.repeat && !e.metaKey && !e.ctrlKey)
    order(
      e.key === "Backspace"
        ? "delete"
        : e.shiftKey && inspect()?.kind === "c" && (catalogs.slice(2).join("") + "DIYZ").includes(e.key)
          ? e.key
          : e.key.toLowerCase(),
    );
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    stopCamera();
    saveOnHide();
  } else savedOnHide = false;
  if (document.hidden && !inMenu && active()) {
    placing = false;
    paused = true;
    update();
  }
  last = undefined;
};
function resize() {
  cancelTravel();
  hideUpgradeTip();
  let ratio = Math.min(devicePixelRatio, 2);
  world.width = innerWidth * ratio;
  world.height = innerHeight * ratio;
  ctx.scale(ratio, ratio);
}
window.onresize = resize;
resize();
function label(x, y, txt, color) {
  txt = translated(String(txt));
  c.save();
  c.translate(x, y);
  c.scale(1 / scale, 1 / scale);
  x = y = 0;
  c.font = "600 12px system-ui";
  c.textAlign = "center";
  let w = c.measureText(txt).width + 30;
  c.fillStyle = "#10212be6";
  c.fillRect(x - w / 2, y - 18, w, 29);
  c.fillStyle = color;
  c.fillRect(x - w / 2, y + 10, w, 3);
  c.fillStyle = "#fff5d9";
  c.fillText(txt, x, y + 2);
  c.restore();
}
function scene(t) {
  const key = [!!renderer, state.mapSeed, state.size, state.hp.length, JSON.stringify(state.terrain)].join(
    "-",
  );
  if (!terrain || terrainSeed !== key) {
    terrainSeed = key;
    terrain = landscape(state);
    miniTerrain = document.createElement("canvas");
    miniTerrain.width = 420;
    miniTerrain.height = 212;
    const mini = miniTerrain.getContext("2d");
    mini.drawImage(terrain, 0, 0, 420, 212);
    if (renderer && !state.size) {
      mini.strokeStyle = "#ae8962";
      mini.lineWidth = 3;
      for (const deck of atlas.river.decks.slice(0, 2)) {
        mini.beginPath();
        for (const [x, y] of deck) mini.lineTo((x-leftEdge)*420/W, (y-topEdge)*212/H);
        mini.stroke();
      }
    }
    if (renderer)
      for (const [points, color, r] of [
        [state.mountains, "#695e50", 95],
        [state.groves, "#35472b", 45],
      ]) {
        mini.fillStyle = color;
        for (const [x, y] of points) {
          mini.beginPath();
          mini.ellipse(
            ((x - leftEdge) * 420) / W,
            ((y - topEdge) * 212) / H,
            (r * 420) / W,
            (r * 212) / H,
            0,
            0,
            2 * Math.PI,
          );
          mini.fill();
        }
      }
  }

  camera();
  const cursor =
    drag?.select || drag?.wall
      ? "crosshair"
      : drag?.moved
        ? "grabbing"
        : placing || targeting()
          ? "crosshair"
          : "grab";
  if (world.style.cursor !== cursor) world.style.cursor = cursor;
  if (hover) pointer = ground(hover);
  c = ctx;
  c.save();
  c.fillStyle = "#24281e";
  c.fillRect(0, 0, innerWidth, innerHeight);
  if (renderer) c.drawImage(renderer.render(t), 0, 0, innerWidth, innerHeight);
  const screen = c.getTransform();
  c.translate(innerWidth / 2, (innerHeight - 74) / 2);
  c.scale(scale, scale);
  c.translate(-cx, -cy);
  if (renderer) aerialPerspective();
  battleSmoke();
  regionalAir();
  morningMist();
  c.save();
  c.translate(leftEdge, topEdge);
  // Extend the forest at the edges of narrow and wide windows.
  if (!renderer)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (vision && (i || j)) continue;
        if (i && innerWidth <= W * scale + 0.1) continue;
        if (j && innerHeight - 198 <= H * scale + 0.1) continue;
        c.save();
        c.translate(i === 1 ? 2 * W : 0, j === 1 ? 2 * H : 0);
        c.scale(i ? -1 : 1, j ? -1 : 1);
        c.drawImage(terrain, 0, 0, W, H);
        c.restore();
      }
  eventSurface(state.info.outlook);
  drawWeather(screen);
  vision?.draw(c, W, H);
  c.restore();
  if (!state.size)
    for (let l = 0; l < 2; l++) {
      const [mid, y] = atlas.river.decks[l][1];
      const labelY = y + (l ? -88 : 91);
      if (inSight(mid, labelY))
        label(mid, labelY, l ? "SOUTH FORD" : "NORTH FORD", l === focus ? "#ffde77" : "#99835a");
      if (!state.camps[l]) continue;
      const [x, homeY] = state.camps[l];

      if (state.hp[l] && inSight(...state.camps[l]))
        label(x, homeY - clamp(130 / scale, 85, 198), factionLabel(l) + "   " + state.hp[l] + " / " + state.keepMax[l], teams[l]);
    }
  if (state.size)
    state.camps.forEach(([x, y], side) => {
      if (!inSight(x, y) || !state.hp[side]) return;
      const magnification = Math.max(1, 0.64 / scale);
      const below = (y - cy) * scale + (innerHeight - 74) / 2 < 190;
      at(x, y + (below ? 57 : -62) * magnification, magnification, () =>
        label(0, 0, factionLabel(side) + "   " + state.hp[side] + " / " + state.keepMax[side], teams[side]),
      );
    });
  if (vision)
    for (const r of vision.reports.values()) {
      if (inSight(r.x, r.y)) continue;
      if (r.resource) oval(r.x, r.y, 8, 5, "#bfb7a0");
      else ring(r.x, r.y, 24, "#bfb7a0");
      if (hover && Math.hypot(pointer[0] - r.x, pointer[1] - r.y) < 32)
        label(r.x, r.y - 24, r.name + " · Last seen " + time(r.time), "#cfc5af");
    }
  showOutlook(state.info.outlook);
  drawEventZone(c, false);
  drawFrontier(c, false);
  drawWardens(c);
  drawPowerGrid();
  drawRange();
  economy(t);
  drawPeople(t);
  drawRifts();
  drawOperations();
  drawStrikes();
  hoverHealth();
  c.restore();
  drawMinimap();
}
function drawMinimap() {
  const ctx = mini.getContext("2d");
  ctx.drawImage(miniTerrain, 0, 0);
  drawWeatherStrip(ctx, mini);
  vision?.draw(ctx, mini.width, mini.height);
  // Project positions only. Keep marker sizes constant even at continental scale.
  const sx = mini.width / W,
    sy = mini.height / H;
  const x = (v) => Math.round((v - leftEdge) * sx);
  const y = (v) => Math.round((v - topEdge) * sy);
  if (vision)
    for (const r of vision.reports.values()) {
      if (inSight(r.x, r.y)) continue;
      if (r.resource) {
        ctx.fillStyle = "#bfb7a0";
        ctx.fillRect(x(r.x) - 1, y(r.y) - 1, 3, 3);
        continue;
      }
      ctx.strokeStyle = "#bfb7a0";
      ctx.strokeRect(x(r.x) - 4, y(r.y) - 4, 8, 8);
    }
  for (const r of state.resources) {
    ctx.fillStyle = mineralColors[r.kind] || (r.wood ? "#633820" : "#ffd162");
    ctx.fillRect(x(r.x) - 1, y(r.y) - 1, 3, 3);
  }
  // On large maps a diamond can fill an entire squad marker. Keep units on top.
  ctx.save();
  ctx.scale(sx,sy);
  ctx.translate(-leftEdge,-topEdge);
  drawFrontier(ctx,true);
  ctx.restore();
  ctx.strokeStyle = "#111e28";
  ctx.lineWidth = 2;
  for (const b of state.sites) {
    if (b.warning) {
      ctx.beginPath();
      ctx.arc(x(b.x), y(b.y), 10, 0, 2 * Math.PI);
      ctx.strokeStyle = "#ffdb48";
      ctx.stroke();
      ctx.strokeStyle = "#111e28";
    }
    const radius = b.kind === "v" ? 6 : 4;
    ctx.fillStyle = teams[b.side];
    ctx.fillRect(x(b.x) - radius, y(b.y) - radius, 2 * radius, 2 * radius);
    ctx.strokeRect(x(b.x) - radius, y(b.y) - radius, 2 * radius, 2 * radius);
  }
  function dot(u, radius) {
    ctx.fillStyle = teams[u.side];
    ctx.beginPath();
    ctx.arc(x(u.x), y(u.y), radius, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fill();
  }
  for (const w of state.workers) if (!w.inside) dot(w, 3);
  for (const unit of state.units) dot(unit, 4.5);
  for (const { target, radius, color } of orbitalZones()) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.ellipse(x(target[0]), y(target[1]), sx * radius, sy * radius, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }
  for (const m of state.info.launches || []) {
    ctx.strokeStyle = "#ff8c50";
    ctx.beginPath();
    ctx.ellipse(x(m.target[0]), y(m.target[1]), sx * atlas.blast, sy * atlas.blast, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const r of state.info.raiders || []) {
    ctx.fillStyle = "#fd63c9";
    ctx.fillRect(x(r.x) - 3, y(r.y) - 3, 6, 6);
  }
  ctx.save();
  ctx.scale(sx, sy);
  ctx.translate(-leftEdge, -topEdge);
  drawEventZone(ctx, true);
  ctx.lineWidth = (1.6 * W) / 420;
  ctx.strokeStyle = "#fff6d2";
  ctx.strokeRect(
    cx - innerWidth / scale / 2,
    cy - (innerHeight - 198) / scale / 2,
    innerWidth / scale,
    (innerHeight - 198) / scale,
  );
  ctx.restore();
}
function frame(now) {
  if (inMenu || $("atlas").open || $("riftPanel").open || $("cargoPanel").open) {
    requestAnimationFrame(frame);
    return;
  }
  const wallMs = Math.max(0, now - (last ?? now));
  advanceZoom(now);
  scrollCamera(wallMs / 1000);
  if (active()) {
    const dt = Math.min(0.5, wallMs / 1000) * Number($("speed").value);
    elapsed += dt;
    animationTime += dt;
    if (elapsed >= 0.1) {
      while (elapsed >= 0.1) {
        sim.command(1);
        elapsed -= 0.1;
      }
      read();
    }
    autosaveClock(wallMs);
  }
  last = now;
  guide();
  scene(animationTime * 2);
  requestAnimationFrame(frame);
}
gameBytes("WASM_DATA")
  .then((bytes) => WebAssembly.compile(bytes))
  .then((module) => {
    engine = module;
    reset();
    try {
      migrate();
    } catch {
      $("status").textContent = "Some older saves could not be imported.";
    }
    refreshResume();
    $("new").disabled = false;
    $("home").dispatchEvent(new Event("game-ready"));
    requestAnimationFrame(frame);
  })
  .catch((error) => {
    $("home").dispatchEvent(new Event("game-error"));
    $("status").textContent = "Cannot load simulation: " + error.message;
  });
