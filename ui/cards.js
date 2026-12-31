// The information control stays enabled even when the order is unaffordable.
let refreshCard = null;
function hideUpgradeTip() {
  refreshCard = null;
  $("upgradeTip").hidden = true;
}
function addCardInfo(button, action, price) {
  const { key, name } = action;
  const card = document.createElement("div");
  card.className = "upgradeCard";
  const info = document.createElement("button");
  info.type = "button";
  info.id = "info-" + key;
  info.className = "infoDot";
  info.textContent = "i";
  info.setAttribute("aria-label", "Details for " + name);
  info.setAttribute("aria-describedby", "upgradeTip");
  bindInfo(info, () => showCard(info, action, price));
  card.append(button, info);
  $("orders").append(card);
}
$("orders").addEventListener("scroll", hideUpgradeTip);
function bindInfo(control, render) {
  const show = () => {
    let previous;
    refreshCard = () => {
      const u = inspect();
      // Only redraw when the hovered content can have changed.
      const version = JSON.stringify([
        u?.id,
        u?.hp,
        u?.attack,
        u?.defense,
        u?.rank,
        state.info.care?.wards[u?.id],
        state.info.care?.medic,
        state.info.care?.visits?.[u?.id],
        u?.actions?.find((a) => a.cancel)?.payment,
        u?.cancelDrill?.payment,
        u?.hero?.mana,
        u?.hero?.active,
        u?.hero?.study,
        state.info.program?.project?.remaining > 1,
        u?.work,
        u?.remaining,
        u?.kind === "µ" && state.info.energy?.stock,
        u?.job,
        u?.offline,
        u?.queue?.length,
        group.length,
        state.food,
        state.timber,
        Math.ceil(state.advancement / 10),
        u?.kind === "v" && state.sites.filter((b) => !b.side && b.work === 100).map((b) => [b.kind, b.level]),
      ]);
      if (previous === version) return;
      previous = version;
      render();
    };
    refreshCard();
  };
  control.onfocus = control.onclick = control.onpointerenter = show;
  control.onblur = control.onpointerleave = hideUpgradeTip;
}
bindInfo($("info-focus"), () => showCard($("info-focus")));
function showCard(info, { key, name, seconds, reason, cost, payment, tactic, cancel } = {}, price) {
  const site = inspect();
  const tip = $("upgradeTip");
  tip.replaceChildren();
  const add = (tag, text, parent = tip) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const row = (label, value) => add("b", value, add("div", label));
  const change = (label, before, after) =>
    row(
      label,
      before === after
        ? before + " (unchanged)"
        : before + " → " + after + (typeof before === "number" ? " (+" + (after - before) + ")" : ""),
    );
  const header = (title, timing = "Instant", payment = price) => {
    add("h3", title);
    add("small", [payment, timing].filter(Boolean).join(" · "));
  };
  const helpers = { header, row, change, add };
  if (operations[key] || key === "^") {
    header(name, seconds ? seconds + "s" : "", key === "scan" ? atlas.orbit.scan + " ⚡" : price);
    add(
      "p",
      operations[key]?.[2] ||
        "One per civilization. Launch from the silo at any map location. Production waits behind the ready missile.",
    );
    if (orbitalAim(key)) {
      const balance = state.info.energy.stock - 100 * atlas.orbit[key];
      if (reason) row("Status", reason);
      if (key === "laser" || !state.godmode)
        row(balance < 0 ? "Energy needed" : "Energy after launch", powerUnits(Math.abs(balance)));
    }
    if (key === "scan") {
      row("Radius", scanRadius(site));
      row("Duration", atlas.orbit.pass * (site.improved ? 2 : 1) + "s");
      row("Simultaneous passes", site.improved ? 2 : 1);
    }
    if (key === "laser") {
      row("Blast radius", atlas.orbit.blast);
      row("Warning", atlas.orbit.warning + "s");
      row("Recharge", time(atlas.orbit.recharge));
    }
    if (key === "fire" || key === "^") {
      row("Warning", atlas.flightTime + " seconds");
      row("Blast radius", atlas.blast);
      row("Inner 65", "250 damage");
      add("p", "Damage falls off beyond the core. Friendly fire applies.");
    }
    if (site.hold?.crew.length) add("p", site.hold.crew.join(", "));
    return;
  }
  if (key === "transit") {
    header("Rift Gate expeditions", "3–5 minutes", "1–6 troops");
    add(
      "p",
      "Choose a world and a team within the dashed circle. Away teams still use housing. Guard the Rift Gate against incoming raids or lose every team abroad.",
    );
    return;
  }
  if (cancel) {
    header(name, "Refund", site.cancelDrill?.payment ?? site.actions.find((a) => a.cancel).payment);
    add("p", "Recover 75% of the uncompleted portion. The refund falls as work progresses.");
    if (site.offline)
      add(
        "p",
        "Restore the original building and resume retained orders. Previously refunded Clubmen stay dismissed.",
      );
  } else if (key === "v" && site?.hero) {
    const power = heroPower(site.kind);
    header(power.name, "Instant", "100 mana");
    add("p", power.effect);
    if (site.hero.active) row("Active", site.hero.active + "s remaining");
    if (site.hero.study && power.role === "Research") row("Target", "Workshop study");
    else if (state.info.program?.project?.remaining > 1 && power.role === "Research")
      row("Target", "Active research project");
    else if (state.advancement > 1 && power.role === "Research") row("Target", "Epoch advancement");
    row("Mana", site.hero.mana + " / 100");
    row("Full recharge", atlas.heroes.recharge + "s");
    if (reason) add("strong", reason);
  } else if (tactic) {
    header(name, payment, "Army");
    add(
      "p",
      name === "Orbit here"
        ? "Circle the current position until given another destination. Fuel stops are automatic."
        : tactics[key][2],
    );
  } else if (key === "U") {
    header("Clubman → Shield Guard", seconds + "s · Bronze", price);
    add(
      "p",
      "Within 115 of an idle Drill Yard. Keeps identity, wounds, service record and route. Cannot move or fight during training.",
    );
    const guard = JSON.parse(output(sim, sim.card_stats(site.id, "S".charCodeAt(0))));
    change("Attack", site.attack, guard.attack);
    change("Defense", site.defense, guard.defense);
    change("Max HP", site.max, 10 + state.ages[0]);
    if (reason) add("strong", reason);
  } else if (key === "h" && site?.kind === "b") {
    header(name,"Select two idle Citizens","Free");
    add("p","Right-click deer. Two hunters assigned to the same herd within 72 each carry +4 and repel wolves. An escort within 95 also protects a lone hunter.");
    if (reason) add("strong",reason);
  } else if (key === "5" && site?.kind === "w") {
    header(name,"Permanent",price);
    add("p","Knapped blades add 4 to each Citizen load of deer meat or timber. Gather stone at a quarry to craft them once for your faction.");
    if (reason) add("strong",reason);
  } else if (key === "delete") {
    if (site.pack) {
      header("Pack up " + site.name, "Permanent", "+" + site.pack + " timber");
      add("p", "Remove this cache and reuse its poles. Pack intact, basic caches before Copper and outside town reach (220).");
    } else {
      header("Demolish " + site.name, "Permanent", "No refund");
      add("p", "Removes this structure and its queue. Assigned workers leave their jobs. You will be asked to confirm.");
    }
  } else if (key === "0" && site?.offline) {
    header(name, "Upgrading", "Paid");
    row("Work remaining", (site.offline / 10).toFixed(1) + "s at base speed");
    add("p", "Up to two Engineers can shorten downtime.");
  } else if (!key || !site?.site || site.side || !"0qogu68e".includes(key) || !(cost || payment)) {
    describeCard(helpers, site, key, name, seconds);
    if (reason) add("strong", reason);
  } else describeUpgrade(helpers, site, key, name, price, seconds, reason);
  tip.hidden = false;
  const rect = info.getBoundingClientRect();
  tip.style.left =
    clamp(rect.left + rect.width / 2 - tip.offsetWidth / 2, 10, innerWidth - tip.offsetWidth - 10) + "px";
}
function describeUpgrade({ add, row, change, header }, site, key, name, price, seconds, reason) {
  const next =
    "0q68".includes(key) || site.kind === "v"
      ? JSON.parse(output(sim, sim.upgrade_preview(site.id, key.charCodeAt(0))))
      : null;
  if ("0q68".includes(key) || (key === "u" && site.kind === "v")) {
    if (!next) return hideUpgradeTip();
    const lodge = site.kind === "b" && key !== "0";

    header(
      key === "q" ? "Reinforce " + site.name : site.name + " → " + next.name,
      next.seconds ? next.seconds + "s offline" : "Instant",
      lodge ? next.lodgeCost + " wood on confirmation" : price,
    );
    change("Max HP", site.max, next.max);
    if (next.tierAge && site.kind !== "t") row("Available from", next.tierAge);
    if (site.kind === "1")
      change("Warning radius", 320 + 80 * site.level, 320 + 80 * (site.level + Number(site.improved)));
    if (next.capacity[1] !== next.capacity[0]) change("Population capacity", ...next.capacity);
    for (const [unit, from, to] of next.training) change(unit + " training", from + "s", to + "s");
    if (atlas.electric[site.kind]) add("p", powerBenefit(site.kind, levelOfWard(site) + 1));
    if (next.foundry) add("p", "Unlocks Argent Weaver training once Programmable matter is researched.");
    if (next.range) {
      change("Damage per shot", site.attack, next.attack);
      change("Range", site.range, next.range);
      if (next.weapon && key === "0") {
        row("Weapon", next.weapon);
        row("Available from", next.tierAge);
      }
      add("p", site.kind === "7" ? "Targets buildings." : "Targets enemy units.");
    } else if (lodge) {
      row("New Rock Throwers", "+3 HP");
      add(
        "p",
        "Ranged only. Keep queued throwers and refund " +
          next.refund +
          " food for queued Clubmen. Reviewing pauses training.",
      );
    } else if (site.kind === "w") {
      if (key === "6") {
        add("p", "Engineers produce no pollution. Replaces the Foundry option.");
      } else {
        add("p", "+1 pollution per Engineer. Replaces the Cooperative option.");
      }
    } else if (site.kind === "b") {
      add("p", "Keep both recruits. Replaces the Lodge option.");
    } else if (site.kind === "v") {
      add("p", site.level ? "Required for Bronze Age." : "Permanent settlement · Within 220, drives off wolves, doubles spring planting and makes caches permanent. Preserves food with Firekeeping. Required for Copper Age.");
    } else if (site.kind === "P") row("Pollution removed every 20s", "1 → 2");
    else if (site.kind === "G") row("Enemy warning radius", "320");
    else if (site.kind === "y") row("Coin per lot sold", "6 → 8");
    else if ("45".includes(site.kind)) {
      row("Bonus per load", "+8 → +16");
      add(
        "p",
        site.kind === "4"
          ? "Stone within 150. Only the best bonus applies."
          : "Ore or gold within 150. Only the best bonus applies.",
      );
    } else if (hallFor(site.kind) || "2XfFIZD".includes(site.kind)) add("p", next.benefit);
    if (next.seconds) {
      add(
        "p",
        "Up to two Engineers can shorten downtime. " +
          (site.hp < site.max ? "Damage percentage carries over. " : "") +
          (site.producer && !lodge ? "Training resumes with the same queue." : ""),
      );
    }
  } else if (key === "e") {
    header(name, seconds + "s", state.advancement ? "Advancing" : price);
    if (next?.max) change("Max HP", site.max, next.max);
    row("New troops and scouts", "+1 HP");
    add("p", "All buildings gain 5% of base HP per epoch and adopt the new style. Training continues during advancement.");
  } else {
    header(name);
    if (key === "o")
      add(
        "p",
        "All Barracks give new Clubmen and Rock Throwers +2 HP. Existing units keep their current HP.",
      );
    else if (site.kind === "y") {
      row("Base load", "16 → 24");
      add(
        "p",
        key === "g" ? "All workers carrying stone, ore or gold." : "All workers carrying food or timber.",
      );
    }
  }
  if (next?.requirements && !(key === "e" && state.advancement)) {
    add("small", "Requirements").className = "needs";
    const requirement = (label, met, amount = "") => {
      const result = row(label, (met ? "✓ " : "✕ ") + (amount || (met ? "Ready" : "Missing")));
      if (!met) result.className = "missing";
    };
    for (const [label, met] of next.requirements) requirement(label, met);
    const [food, wood] = site.actions.find((a) => a.key === key).cost;
    requirement("Food", state.food >= food, (state.godmode ? "∞" : state.food) + " / " + food);
    requirement("Timber", state.timber >= wood, (state.godmode ? "∞" : state.timber) + " / " + wood);
  } else if (key === "e" && state.advancement) {
    add("p", "Paid · " + time(Math.ceil(state.advancement / 10)) + " remaining");
  } else if (reason) add("strong", reason);
}

const unitRoles = {
  c: "Gather resources, make deliveries, build and repair. Assign more workers to finish construction faster.",
  9: "Build quarries, mines and ballistas. Speed up construction and upgrades. Repair twice as much per worker.",
  B: "Ranged volleys every two seconds. Prefers Clubmen and Raiders. Keep away from melee.",
  L: "Fast melee flanker. Prefers Bow Crews, Rock Throwers and Medics. Vulnerable to Guards.",
  M: "Treats the most endangered wounded ally for 3 HP every two seconds. Cannot fight or heal itself.",
  S: "Bronze infantry. Stand between a shooter and a Ram Crew within 65 to reduce missile damage by 2 (minimum 1). Flank shots bypass cover.",
  R: "Slow mobile siege engine. Strikes buildings only for 14 damage every 2s. Use Shield Guards to cover its approach.",
  n: "Frontline melee fighter. Closes with nearby enemies and attacks both units and buildings.",
  r: "Ranged fighter. Throw stones at units and buildings from behind your front line.",
  d: "Fast, unarmed scout. Explore routes and guard hunts within 95 against wolves.",
  i: "Heals one wounded friendly squad by 1 HP each second. Cannot attack.",
  k: "Hits every enemy unit in range once every 4 seconds. Cannot damage buildings.",
};
function describeCard({ header, row, add }, u, key, name, seconds) {
  if (!key && (!u || group.length > 1)) {
    if (!u) {
      header("Command bar", "Select a unit or building");
      add("p", "Hover over an ⓘ icon to see order details.");
      return;
    }
    header(group.length + " selected", "Group");
    const counts = new Map();
    for (const unit of people().filter((v) => group.includes(v.id)))
      counts.set(unit.name, (counts.get(unit.name) || 0) + 1);
    for (const [label, count] of counts) row(label, count);
    return;
  }
  if (key && ["j", "z", "a", "/", "-", "e", "u"].includes(key)) {
    header(name, "Command");
    add(
      "p",
      {
        z: "Select all Citizens and Engineers.",
        a: "Select mobile units other than workers.",
        j: "Select the founding settlement.",
        "/": "New recruits wait beside this building.",
        "-": u?.reviewing
          ? "Resume training and keep the original queue."
          : "Remove the foundation and return the listed resources.",
        u: "The Capitol is the final settlement upgrade.",
        e: "Orbital is the last available age.",
      }[key],
    );
    return;
  }
  const plan = key && catalogs.some((keys) => keys.includes(key)) && u?.kind === "c";
  const building = key ? plan : u.site;
  const kind = key || (u.engineer ? "9" : u.kind);
  const stats = JSON.parse(output(sim, sim.card_stats(u.id, key ? key.charCodeAt(0) : 0)));
  const current = key ? stats : { ...stats, ...u };
  const level = stats?.level ?? (kind === "c" || kind === "9" ? 1 : null);
  const label = stats?.rank
    ? "Level " + stats.rank + " · " + (level ? atlas.ages[level - 1].name : "Unknown epoch")
    : level
      ? "Level " +
        level +
        (!building && !["c", "9"].includes(kind)
          ? " · " + atlas.ages[level - 1]?.name.replace(/ Age$/, "")
          : "")
      : "Level unknown";
  const timing = plan
    ? ["4", "5", "7"].includes(kind)
      ? "Engineer required"
      : "10s solo Citizen"
    : seconds
      ? seconds + "s"
      : "";
  header(name || u.name, [label, timing].filter(Boolean).join(" · "));
  if (building) {
    const purpose =
      kind === "I" && !u.side
        ? "Treats nearby wounded allies. Only the strongest ward applies."
        : !key && u.improved
          ? improvedPurpose(u)
          : details[kind];
    add("p", powerBenefit(kind, plan ? 0 : levelOfWard(u)) || purpose || current.name);
    if (kind === "[")
      add("p", "Place on clear land near the coast, a river or a lake. Ships remain on that body of water.");
    if (plan && kind === "2")
      add("p", "Click or drag a line. Start on a Wall, Gate or Tower to extend it. Complete each section before upgrading it to stone.");
    if (plan && kind === "3")
      add("p", "Cut into a finished friendly Wall. Passage opens when work finishes.");
    if (kind === "w") add("p", "Open Research to fund the spring flood study.");
    const adopted = studyState.stage.Adopted;
    if (!u.side && adopted && { Irrigation: "fF", Spans: "3", Hydraulics: "w" }[adopted].includes(kind))
      add("p", findings[adopted][1]);
    row("HP", key ? current.max : current.hp + " / " + current.max);
    if (stats.core) row("Inherited wall", stats.core);
    if (wallSensor(current)) row("Enemy warning radius", wallSensor(current));
    if (stats.capacity) row("Population capacity", stats.capacity);
    if (current.range) {
      if (kind === "t")
        row("Weapon", current.improved ? atlas.towerTiers[current.level].description : "Sling stones");
      if (kind !== "7") row("Targets", stats.antiAir ? "Ground, ships and aircraft" : "Ground and ships");
      row("Damage per shot", current.attack);
      row("Range", current.range);
    }
    if (kind === "I" && !u.side && (key || state.info.care?.wards[u.id])) {
      const [healing, radius] = key ? stats.treatment : state.info.care.wards[u.id];
      row("Healing", healing + " HP/s");
      row("Treatment radius", radius);
      if(!key && !u.offline) row("Treated last second",state.info.care.visits?.[u.id] ?? 0);
    }
    if (stats.stock != null) row("Food remaining", stats.stock);
    if (stats.upgrade && !current.offline) {
      const alternative = kind === "b" ? " or Marksmen’s Lodge" : kind === "w" ? " or Cooperative" : "";
      row("Upgrade", stats.upgrade + alternative);
    }
    if (u?.offline && !key) row("Offline", Math.ceil(u.offline / 10) + "s");
    else if (!key && u.work < 100) row("Construction", u.work + "%");
    return;
  }
  add(
    "p",
    kind === "M" && !u.side
      ? unitRoles.M.replace("3 HP", (state.info.care?.medic ?? 3) + " HP")
      : unitRoles[kind],
  );
  row("Population", atlas.population[kind.charCodeAt(0)]);
  if (current.flight)
    row("Fuel remaining", Math.ceil(current.flight.fuel / 10) + "s · " + current.flight.status);
  if (current.hold) row("Cargo", manifest(current));
  if ("ôõöøûý".includes(kind))
    add(
      "p",
      "Five minutes of fuel. Returns automatically to your nearest airport or carrier. Helicopters can also refuel at a heliport.",
    );
  if (stats?.rank) row("Unit research", "Level " + stats.rank + " / 4");
  row("HP", key ? current.max : current.hp + " / " + current.max);
  row("Attack", current.attack);
  row("Defense", current.defense);
  if (current.range) row("iM".includes(kind) ? "Healing radius" : "Attack range", current.range);
  if (current.attack) {
    row(
      "Attack interval",
      troopFor(kind)
        ? troopFor(kind).interval + "s"
        : kind === "k"
          ? "4s"
          : "RB".includes(kind)
            ? "2s"
            : "1s",
    );
    if (!"òó÷üôõ".includes(kind)) row("Alert radius", state.alertRadius);
  }
  if (!key && !u.side && stats?.service) {
    const record = stats.service;
    row(
      "Service #" + u.id,
      record.enlisted == null
        ? "Earlier enlistment"
        : time(record.enlisted) + " · " + atlas.ages[stats.originalAge]?.name,
    );
    row("Hits landed", record.blows);
    if (record.wound) {
      const [at, kind, hp] = record.wound;
      row(
        "Last hit · " + time(at),
        ({
          "☠": "Ruin guard",
          n: "Clubman",
          r: "Rock Thrower",
          S: "Guard",
          B: "Bow Crew",
          L: "Raider",
          R: "Ram Crew",
          t: "Tower",
          7: "Ballista",
          3: "Gatehouse",
          1: "Signal tower",
          k: "Prophet",
        }[kind] ||
          troopFor(kind)?.name ||
          "Enemy") +
          " · −" +
          hp +
          " HP",
      );
    }
    if (record.deeds.length) {
      row(u.hero ? "★ Hero record" : "★ Hero candidate", record.deeds.length + " events · Y");
      for (const d of record.deeds.slice(-2))
        row(time(d.at), (d.rescued ? "Rescued #" : "Defended #") + d.ally);
    }
    if (record.promoted != null) row("Former Clubman", "Retrained " + time(record.promoted));
  }
  if (current.job) row("Assignment", current.job);
}
