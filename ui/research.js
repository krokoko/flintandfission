// The journal never stops the clock. Orders and committed findings belong to Rust.
// The Library awards an extra step on phases 5 and 0. Count the
// partial cycle first so a final double step never displays zero early.
function researchSeconds(steps) {
  const ruin = visibleRuins(state.info).find(s=>s.kind==="Library" && s.claimed?.[0]===0);
  if (!ruin) return steps / 10;
  const first = 5 - state.phase % 5;
  if (steps <= first) return steps / 10;
  const rest = steps - first - 1;
  return (first + Math.floor(rest / 6) * 5 + Math.min(5,rest % 6)) / 10;
}
const findings = {
  Irrigation: [
    "Controlled irrigation",
    "Workers bring 8 more food per farm or fishery trip before pollution losses. Stocks still run out.",
  ],
  Spans: [
    "Modular spans",
    "Working Gates accept deliveries and boost troop speed by 50% within 185. On Twin Fords, open Trails to deploy an Engineer’s mobile bridge workshop.",
  ],
  Hydraulics: [
    "Hydraulic tools",
    "Ore deposits within 150 of an operating Workshop give +16 per load. Only the best local bonus applies. Disabling the Workshop cuts supply.",
  ],
};
let studyState;
function toggleStudy(open) {
  $("studyMessage").textContent = "";
  $("studyPanel").hidden = !open;
  $("studyButton").setAttribute("aria-expanded", String(open));
  if (open) {
    toggleLedger(false);
    togglePower(false);
    const hall = studyState.academy.state;
    const kind = inspect()?.kind;
    const age=state.ages[0];
    $("hallTab").hidden=age<1;
    $("supplyTab").hidden=age<1;
    $("medicalTab").hidden=age<5;
    $("humanitiesTab").hidden=age<5;
    $("energyTab").hidden=age<atlas.fissionAge;
    const alert =
      (hall.trained && !hall.school) ||
      (hall.remaining && !studyState.academy.worker) ||
      (hall.blueprint && !hall.installation);
    studyTab(kind === "m" || (!!alert && kind !== "h" && studyState.stage !== "Ready"), kind === "h");
    if ((kind === "¶" || kind === "V") && age>=5) openLibrary(state.ages[0] >= 11 ? "technology" : "humanities");
    else if (kind === "þ") openLibrary("energy");
    else if (kind === "I" && age>=5) openLibrary("medical");
    else if (kind === "y") openLibrary("supply");
    else if (kind === "b" || (!alert && !["h", "w", "m"].includes(kind) && studyState.stage === "Open"))
      openLibrary("units");
    else if (kind === "Z") openLibrary("units");
    readStudy();
  }
}
$("studyButton").onclick = () => toggleStudy($("studyPanel").hidden);
$("studyClose").onclick = () => toggleStudy(false);
function sendStudy(key, argument = selected) {
  if (paused || state.result) return;
  if (!sim.study(key.charCodeAt(0), argument)) {
    $("studyMessage").textContent = "Order unavailable. Check supplies and the route to the desk.";
    return;
  }
  $("studyMessage").textContent = "";
  started = true;
  read();
}
for (const button of document.querySelectorAll("[data-study]"))
  button.onclick = () => {
    if (button.dataset.study === "j" && $("advisor").checked && !studyState.academy.state.proposal)
      return consultAdvisor();
    sendStudy(button.dataset.study);
  };

function readStudy() {
  const selection = inspect();
  studyState =
    selection?.site && !selection.side && "wmf3h".includes(selection.kind) && !$("studyPanel").hidden
      ? JSON.parse(output(sim, sim.journal(selected)))
      : state.study;
  const r = studyState;
  const status = r.stage;
  const running = status === "Working";
  let label = "Research";
  if (status === "Ready") label = "2 findings ready";
  else if (status === "Banked") label = "Findings saved";
  else if (status.Adopted) label = "Journal";
  else if (running)
    label = r.working
      ? "Research · " + Math.floor((100 * (r.total - r.remaining)) / r.total) + "%"
      : r.worker
        ? "Study waiting"
        : "Staff needed";
  const hall = r.academy.state;
  if (hall.trained && !hall.school) label = "Choose discipline";
  else if (hall.remaining && !r.academy.worker) label = "Scholar needed";
  else if (hall.remaining && !running)
    label = "Hall · " + Math.floor(100 * (1 - hall.remaining / r.academy.total)) + "%";
  else if (hall.blueprint && !hall.installation) label = "Retrofit ready";
  if (state.info.program?.project)
    label = "Research · " + Math.ceil(researchSeconds(state.info.program.project.remaining)) + "s";
  $("studyLabel").textContent = label.startsWith("Research") ? label : "Research · " + label;
  $("studyButton").classList.toggle("attention", status === "Ready" || (running && !r.worker));
  $("deskProgress").hidden = !running;
  $("deskProgress").max = r.total;
  $("deskProgress").value = r.total - r.remaining;
  if (!$("studyPanel").hidden) {
    if ($("library").hidden) drawStudy();
    else drawLibrary();
  }
}
function staffDescription(r, open, working, chosen) {
  const host=state.build.find(a=>a.key==="w")?.name || "Workshop";
  if (working) {
    if (r.offline) return "Paused · "+host+" upgrading.";
    if (!r.desk) return "Paused · Rebuild a "+host+" to resume.";
    if (!r.worker) return "Paused · Assign a replacement.";
    return host+" #" + r.desk + " · Citizen #" + r.worker + (r.working ? " studying" : " travelling");
  }
  if (open) {
    if (!r.desk) return "Build a "+host+" (W) to start.";
    if (!r.candidate) return "Free a Citizen or gatherer to study.";
    return host+" #" + r.desk + " · First candidate #" + r.candidate;
  }
  return chosen
    ? "Journal · One permanent flood finding."
    : "Adopt one finding permanently or keep both for later.";
}
function drawStudy() {
  const r = studyState,
    stage = r.stage,
    chosen = stage.Adopted;
  const working = stage === "Working",
    open = stage === "Open" || stage === "Cancelled";
  const [food, wood] = r.cost;
  const evidence = r.evidence;
  const spend = food + " food · " + wood + " timber";
  const disabled = paused || !!state.result;
  drawHall(r, disabled);
  const names = r.offers || ["Irrigation", "Spans", "Hydraulics"];
  $("studyPhase").textContent = chosen
    ? "Adopted"
    : stage === "Cancelled"
      ? "Cancelled · evidence locked"
      : stage === "Open"
        ? "Research desk"
        : stage;
  $("studyEvidence").textContent =
    (stage === "Open" ? "Deliveries" : "Evidence at funding") +
    " · " +
    evidence.food +
    " food · " +
    evidence.timber +
    " timber · " +
    evidence.ore +
    " ore";
  $("studyCost").textContent = (open ? "" : "Paid · ") + spend + " · " + researchSeconds(r.total) + "s";
  $("studyReason").textContent =
    evidence.ore >= 16
      ? "Ore deliveries qualified hydraulic tools. Food and timber influence which other finding survives."
      : "Without 16 ore you get both irrigation and spans. Food favors irrigation first, timber favors spans first. Each count caps at 240.";
  if (stage !== "Open" && evidence.ore < 16)
    $("studyReason").textContent =
      "Fewer than 16 ore delivered at funding. Both food and transport options qualify.";
  $("studyStaff").textContent = staffDescription(r, open, working, chosen);
  $("studyNote").textContent = open
    ? "Uses one worker and pauses training here. Cancellation refunds unfinished work and locks the same findings."
    : working
      ? "Training paused · " + researchSeconds(r.remaining).toFixed(1) + "s left"
      : "";
  $("studyMeter").hidden = !working;
  $("studyMeter").max = r.total;
  $("studyMeter").value = r.total - r.remaining;
  const set = (key, visible, caption, locked = false) => {
    const b = document.querySelector('[data-study="' + key + '"]');
    b.hidden = !visible;
    b.disabled = disabled || locked;
    b.textContent = caption;
  };
  const short = state.food < food || state.timber < wood;
  set("f", open, short ? "Gather food or timber" : "Fund study", short || !r.desk || !r.candidate);
  set("s", working && !r.worker, "Assign #" + (r.candidate || "—"), !r.desk || !r.candidate);
  set("x", working, "Cancel · return " + r.refund[0] + " food + " + r.refund[1] + " timber");
  set("b", stage === "Ready", "Bank both for later");
  $("studyOutcomes").textContent = chosen
    ? "Decision record"
    : r.offers
      ? "Findings"
      : "Possible findings · two will be revealed";
  for (const [i, card] of [...$("studyList").children].entries()) {
    const id = names[i];
    card.hidden = !id;
    if (!id) continue;
    const [title, effect] = findings[id];
    const locked = !r.offers && id === "Hydraulics" && evidence.ore < 16;
    card.classList.toggle("chosen", chosen === id);
    card.classList.toggle("muted", !!(locked || (chosen && chosen !== id)));
    card.querySelector("b").textContent =
      title + (chosen ? (chosen === id ? " · Adopted" : " · Declined") : locked ? " · Locked" : "");
    card.querySelector("p").textContent = locked ? "Requires 16 ore delivered before funding." : effect;
    if (i < 2) set(String(i + 1), !!r.offers && !chosen, "Adopt");
  }
}

function studyTab(hall, trail = false) {
  $("library").hidden = true;
  for (const k of categories) $(k + "Tab").setAttribute("aria-pressed", "false");
  $("trailPage").hidden = !trail;
  $("trailTab").setAttribute("aria-pressed", String(trail));
  $("hallPage").hidden = !hall;
  $("floodPage").hidden = hall || trail;
  $("hallTab").setAttribute("aria-pressed", String(hall));
  $("floodTab").setAttribute("aria-pressed", String(!hall && !trail));
  $("studyMessage").textContent = "";
  $("studyPanel").scrollTop = 0;
  drawStudy();
}
$("trailTab").onclick = () => studyTab(false, true);
$("hallTab").onclick = () => studyTab(true);
$("floodTab").onclick = () => studyTab(false);
const applications = {
  Irrigation: [
    "Seed garden",
    "Deliver a Farm or Fishery load collected after adoption.",
    "Farm",
    "16 extra food per load instead of 8",
  ],
  Spans: [
    "Relay gate",
    "Move troops or a scout through a working Gate’s radius.",
    "Gate",
    "75% speed bonus instead of 50%",
  ],
  Hydraulics: [
    "Precision works",
    "Deliver ore collected within 150 of a working Workshop.",
    "Workshop",
    "24 extra ore per load instead of 16",
  ],
};
function drawHall(r, disabled) {
  const h = r.academy,
    a = h.state;
  const button = (key, show, label, blocked = false) => {
    const el = document.querySelector('[data-study="' + key + '"]');
    el.hidden = !show;
    el.disabled = disabled || blocked;
    el.textContent = label;
  };
  drawTrail(h, button);
  drawBridgeDesk(r, button);
  const mix = a.proposal;
  $("observations").textContent =
    (mix ? "At funding · " : "Before funding · ") +
    (a.surveyed ? "Route surveyed" : "No survey") +
    " · " +
    (a.raided ? "Building hit" : "No raids") +
    (mix?.local ? "" : " · A survey selects a Trail Camp host. A raid favors stone.");
  $("advisorOption").hidden = !!mix;
  $("advisorStatus").textContent = advising === sim ? "Consulting local advisor…" : "";
  $("mix").textContent = mix
    ? (mix.local ? "Local proposal" : "Seeded proposal") +
      " · +" +
      mix.stone +
      " stone per load and +" +
      mix.speed +
      "% scout speed. Requires a working " +
      (mix.host === "m" ? "Study Hall" : "Trail Camp") +
      "."
    : "Combine stone and scout bonuses. A working host is required.";
  button(
    "v",
    !!mix,
    a.school ? (a.school === "Mixed" ? "Adopted" : "Declined") : !h.supported ? "Host needed" : "Adopt",
    !!a.school || !h.supported || !a.trained,
  );
  const plan = applications[r.stage.Adopted];
  const available = !a.trained || (a.school && a.demonstrated && !a.blueprint);
  const active = a.remaining > 0;
  $("hallTitle").textContent = a.trained ? plan?.[0] || "Field studies" : "Scholar training";
  $("hallStaff").textContent = !a.hall
    ? h.temple
      ? "Add a Study Hall to Temple #" + h.temple + "."
      : "Build a Temple (M) to host a Study Hall."
    : "Hall #" +
      a.hall +
      " · " +
      (h.worker
        ? "Scholar #" + h.worker + (h.attending ? " at work" : " travelling")
        : !available
          ? "Free"
          : h.candidate
            ? "First candidate #" + h.candidate
            : "Needs an operating Temple and free worker");
  $("hallProgress").hidden = !active;
  $("hallProgress").max = h.total;
  $("hallProgress").value = h.total - a.remaining;
  $("hallCost").textContent = available
    ? (active
        ? "Paid · " + researchSeconds(a.remaining).toFixed(1) + "s left"
        : h.price[0] + " food · " + h.price[1] + " timber · " + researchSeconds(h.total) + "s") +
      " · Pauses Temple training. The Workshop stays independent."
    : "";
  button("h", !a.hall, "Add Hall · " + h.build + " timber", !h.temple || state.timber < h.build);
  button(
    "j",
    a.hall && available && !h.worker,
    active ? "Replace Scholar" : a.trained ? "Research retrofit" : "Train Scholar",
    advising === sim || !h.candidate || (!active && (state.food < h.price[0] || state.timber < h.price[1])),
  );
  button("q", active, "Cancel · return " + h.refund[0] + " food + " + h.refund[1] + " timber");
  for (const [key, name] of [
    ["m", "Stoneworking"],
    ["t", "Trailcraft"],
  ])
    button(
      key,
      true,
      a.school ? (a.school === name ? "Adopted" : "Declined") : a.trained ? "Adopt" : "Train a Scholar first",
      !a.trained || !!a.school,
    );
  $("hallBranch").textContent = !plan
    ? "Adopt a spring flood finding to reveal its field test."
    : plan[0] +
      " · " +
      plan[3] +
      ". " +
      (a.installation
        ? "Installed at #" + a.installation + "."
        : a.blueprint
          ? "Select a working " + plan[2] + " for installation."
          : (!a.school ? "Choose a discipline. " : "") + (a.demonstrated ? "Field test complete." : plan[1]));
  button(
    "u",
    a.blueprint && !a.installation,
    "Install " + (h.target ? "at #" + h.target : "") + " · " + h.install + " timber",
    !h.target || state.timber < h.install,
  );
}
function drawTrail(h, button) {
  const t = h.state.trail,
    d = h.trail;
  $("trailRule").textContent =
    "Assign a Pathfinder for " +
    d.survey / 10 +
    "s. Loaded workers travel 25% faster within " +
    d.radius +
    " of this House for " +
    d.life / 10 +
    "s. Upgrading pauses the bonus.";
  $("trailStatus").textContent = !t.camp
    ? d.house
      ? "House #" + d.house + " retains its housing."
      : "Build a House (H) to host your camp."
    : "Camp #" +
      t.camp +
      " · " +
      (t.life
        ? "Route expires in " + Math.ceil(t.life / 10) + "s"
        : d.worker
          ? "Pathfinder #" + d.worker
          : !d.ready
            ? "Needs a free worker and operating House"
            : "Ready to survey");
  $("trailMeter").hidden = !d.worker && !t.life;
  $("trailMeter").max = t.life ? d.life : d.survey;
  $("trailMeter").value = t.life || t.survey;
  button("c", !t.camp, "Add camp · " + d.cost + " timber", !d.house || state.timber < d.cost);
  button("p", t.camp && !d.worker && !t.life, "Assign Pathfinder", !d.ready);
}

function drawBridgeDesk(r, button) {
  const b = state.pontoon,
    p = b.project;
  $("bridgeDesk").hidden = !!state.size;
  const unlocked = r.stage.Adopted === "Spans";
  const engineer = b.crew.includes(selected) ? selected : b.crew[0];
  const price = (b.kits.includes(engineer) ? 0 : b.kit) + (p ? 0 : b.timber);
  const building = p?.work > 0;
  const available = !p || (building && !p.side && !b.assembling);
  $("spanInfo").textContent = unlocked
    ? "Equip an Engineer for " +
      b.kit +
      " timber once. Each shared deck costs " +
      b.timber +
      " timber and takes " +
      b.build / 10 +
      "s on site. Both sides may cross for " +
      b.life / 10 +
      "s. Spans troops move 50% faster on deck."
    : "Adopt Modular Spans in Spring flood and train an Engineer at a Workshop.";
  const location = p?.lane === 2 ? "North" : "South";
  const crew = engineer ? "Engineer #" + engineer + " · " + price + " timber" : "Free an Engineer on land.";
  $("spanStatus").textContent = p
    ? (p.side ? "Rival · " : "") +
      location +
      " · " +
      (building
        ? b.assembling
          ? "Deploying · " + Math.ceil(p.work / 10) + "s work left"
          : p.side
            ? "Unstaffed"
            : "Paused · " + crew
        : p.life
          ? "Open · " + Math.ceil(p.life / 10) + "s remaining"
          : "Closing · Clearing the deck")
    : unlocked
      ? crew
      : "";
  $("spanMeter").hidden = !p;
  if (p) {
    $("spanMeter").max = building ? b.build : b.life;
    $("spanMeter").value = building ? b.build - p.work : p.life;
  }
  for (const [key, lane, name] of [
    ["n", 2, "North"],
    ["d", 3, "South"],
  ])
    button(
      key,
      unlocked && available && (!p || p.lane === lane),
      (p ? "Resume " : "Deploy ") + name,
      !engineer || state.timber < price,
    );
  button("y", building && !p.side, "Cancel · return " + b.refund + " timber");
}
