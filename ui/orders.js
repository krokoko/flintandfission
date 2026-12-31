let group = [],
  selected = 0,
  placing = false,
  pointer = [388, 330],
  notice = "",
  noticeUntil = 0;
function people() {
  return [...state.workers, ...state.units];
}
function inspect() {
  return [...people(), ...state.sites].find((u) => u.id === selected);
}
function hint(message) {
  notice = message;
  noticeUntil = performance.now() + 2200;
}
function orderHint(u) {
  if (paused) return "Battle paused · P to resume";
  if (performance.now() < noticeUntil) return notice;
  if (targeting()) return operations[aiming][2] + " · Esc cancels";
  if (u?.hold) return manifest(u) + " · Right-click to move · Stop to transfer";
  if (placing) {
    if (placing === "©") return "Drag to build a line · Start at a source or relay · Esc cancels";
    if (placing === "2") return "Drag a Wall in 8 directions · Start on a section to extend · Esc cancels";
    if (placing === "3") return "Click a completed Wall of yours to cut a Gate · Esc cancels";
    const name = state.build.find((a) => a.key === placing).name;
    const where =
      placing === "¢"
        ? "on a riverbank"
        : "FG[".includes(placing)
          ? "near water"
          : "45".includes(placing)
            ? "74–150 from a matching deposit"
            : "on open ground";
    return "Place " + name + " " + where + " · Esc cancels";
  }
  if (u?.kind === "@" && !u.side && u.work === 100)
    return "Move troops within 115 · Right-click the Rift Gate with a group selected";
  if (u?.kind === "ö") return "Right-click clear land · Deploy one Medic · H to hover";
  if(u?.kind==="·" && !u.side) return "Right-click a marked school of fish · Leave one boat there · Keep the dock operating";
  if (u && "òó÷ü".includes(u.kind)) return "Right-click connected water · F to engage en route · H to hold";
  if (u && "ôõ".includes(u.kind)) return "Right-click to patrol · H to orbit here · Automatic refueling";
  if (aiming) return tactics[aiming][2];
  if (!u) return "Select a citizen to gather or build · Select your settlement to train";
  if (u.side) return factionLabel(u.side) + " · Inspection only";
  if (u.kind === "c" && group.length === 2 && !state.ages[0])
    return "Right-click deer to hunt together · +4 food per hunter · Protection from wolves";
  if (u.kind === "c") return "Right-click a resource or work site · G shelter · X return";
  if (!u.site)
    return state.size
      ? "Right-click land or a rival settlement"
      : "Right-click land, a ford or the enemy settlement";
  if (u.work < 100) {
    const skilled = state.build.find((a) => a.key === u.kind)?.engineer;
    return skilled
      ? "Select engineers and right-click here to help"
      : "Select more citizens and right-click here to help";
  }
  if (u.reviewing) return "Production paused · 8 confirms · − resumes the original queue";
  if (!u.offline && u.hp < u.max) return "Right-click with workers to repair · 1 timber per half second";
  if (u.kind === "[") return "Right-click connected water to set the rally point";
  return u.producer ? "Right-click open ground to set a rally point" : "";
}
function guide() {
  let text = orderHint(inspect());
  if (phoneScreen.matches) {
    if (paused) text = "Battle paused";
    else if (performance.now() < noticeUntil && notice) text = notice;
    else if (placing || targeting()) text = text.replace(" · Esc cancels", "").replace("Click", "Tap");
    else if (touchMode === "order") text = "Tap a target or destination";
    else if (touchMode === "add") text = "Tap units or drag a box";
    else text = selected ? "Hold to give an order" : "Tap a unit · Pinch to zoom";
  }
  $("guide").hidden = !text;
  if ($("guide").textContent !== text) $("guide").textContent = text;
}
function selectSquads(ids) {
  lastTouchPick = null;
  aiming = "";
  eventIndex = 0;
  group = ids;
  selected = ids[0] || 0;
  placing = false;
  notice = "";
  update();
}
function seamPoint(x, y, kinds) {
  let nearest,
    distance = 18;
  for (const b of state.sites) {
    if (b.side || !kinds.includes(b.kind)) continue;
    for (const dx of [-60, 0, 60])
      for (const dy of [-36, 0, 36]) {
        if (!dx && !dy) continue;
        const d = Math.hypot(x - b.x - dx, y - b.y - dy);
        if (d < distance) {
          distance = d;
          nearest = [b.x + dx, b.y + dy];
        }
      }
  }
  return nearest;
}
const linearBuild = () => placing === "2" || placing === "©";
// Prefer the base under the pointer when a tall tower overlaps a wall.
function fortAt(x, y, kinds = "23t") {
  const candidates = state.sites.filter((b) => !b.side && kinds.includes(b.kind));
  const distance = (b) => Math.hypot(x - b.x, (y - b.y) / 0.62);
  const base = candidates.filter((b) => distance(b) < 22).sort((a,b) => distance(a)-distance(b))[0];
  if (base) return base;
  return candidates.filter((b) => buildingDistance(b,x,y) < 24)
    .sort((a,b) => buildingDistance(a,x,y) - buildingDistance(b,x,y))[0];
}
function wallAnchor(x, y) {
  if (placing === "©") {
    const site = buildingAt(x, y);
    return site && !site.side && site.kind !== "¶" && (atlas.electric[site.kind] || site.kind === "v")
      ? [site.x, site.y]
      : [Math.round(x), Math.round(y)];
  }
  const b = fortAt(x, y);
  if (b) return [b.x, b.y];
  const snapped = seamPoint(x, y, "t");
  if (snapped) return snapped;
  return [Math.round(x), Math.round(y)];
}
function wallPlan(x, y, commit) {
  let start = drag?.wall || wallAnchor(x, y);
  let end = drag?.wall && drag.moved ? [x, y] : start;
  // Anchor at either end so a drag towards an existing fortification meets it exactly.
  if (placing === "©" && drag?.moved) end = wallAnchor(x, y);
  if (placing === "2" && drag?.moved) {
    const target = fortAt(x, y);
    if (target) {
      const anchored = state.sites.some((b) => !b.side && "23t".includes(b.kind) &&
        b.x === start[0] && b.y === start[1]);
      if (anchored) end = [target.x, target.y];
      else {
        end = start;
        start = [target.x, target.y];
      }
    }
  }
  if (vision) {
    const plan = JSON.parse(output(sim, sim.wall(...start, ...end, false, placing === "©")));
    if (plan.points.some((p) => !explored(...p))) return commit ? false : { ...plan, valid: false, blocked: [], reason: "Scout this route" };
    if (!commit) return plan;
  }
  return JSON.parse(output(sim, sim.wall(...start, ...end, commit, placing === "©")));
}
function gatePoint(x, y) {
  const b = fortAt(x, y, "2");
  return b ? [b.x, b.y] : [x, y];
}
// Freeze the hit list on contact so a walking unit cannot slip out before lift.
// Keep the desktop radius at close zoom and a 48 CSS pixel target at a distance.
function selectionHits(x, y, touch = false) {
  const radius = touch ? Math.max(25, 24 / scale) : 25;
  return [...people(), ...state.sites]
    .filter((u) => !u.inside)
    .map((u) => [u, u.site ? buildingDistance(u, x, y) : Math.hypot(x - u.x, y - u.y + 13)])
    .filter(([u, d]) => d < (u.site ? 42 : radius))
    .sort(([a, da], [b, db]) => {
      // Let a direct tap on a figure beat the building behind it.
      const direct = (u, d) => !u.site && d < Math.max(15, 10 / scale);
      if (touch && !!a.site !== !!b.site) {
        if (direct(a, da)) return -1;
        if (direct(b, db)) return 1;
      }
      return da - db;
    })
    .map(([u]) => u);
}
let lastTouchPick;
function selectAt(x, y, additive, touchHits) {
  if (targeting()) return targetOperation(x, y);
  aiming = "";
  eventIndex = 0;
  if (placing) {
    input(sim, JSON.stringify(group));
    if (placing === "t") [x, y] = seamPoint(x, y, "23") || [Math.round(x), Math.round(y)];
    if (placing === "3") [x, y] = gatePoint(x, y);
    if (!linearBuild() && !explored(x, y)) return hint("Scout this location before building");
    const ok = linearBuild() ? wallPlan(x, y, true) : sim.plot(placing.charCodeAt(0), x, y, true);
    if (!ok) {
      if (placing === "©") return hint("Line blocked · Check terrain, spacing, timber and builder access");
      if (placing === "2") {
        const plan = wallPlan(x, y, false);
        return hint(plan.reason || (plan.valid ? "Select citizens who can reach this wall" :
          plan.points.length ? "Clear the red sections of people, buildings and resources" : "Drag to extend the wall"));
      }
      if (placing === "t" && sim.river_clearance(x,y)) return hint("Leave room for the river crossing");
      if (placing === "¢") return hint("Choose clear ground within 225 of the river centre");
      if (placing === "3") return hint("Choose a completed friendly Wall with no upgrade in progress");
      hint(
        "FG[".includes(placing)
          ? "Build on clear land near a river, lake or coast"
          : "45".includes(placing)
            ? "Build within 150 of the matching seam, at least 74 away"
            : "Choose clear ground away from people, water and resources",
      );
      return;
    }
    started = true;
    placing = false;
    notice = "";
    read();
    return;
  }
  let near = touchHits ?? selectionHits(x, y);
  if (touchHits) {
    // Ignore units that died, boarded a transport or left sight during the tap.
    const live = new Map([...people(), ...state.sites].map(u => [u.id, u]));
    near = touchHits.map(u => live.get(u.id)).filter(u => u && !u.inside);
  }
  if (additive) {
    const valid = near.filter(u => !u.side && !u.site);
    const u = touchHits ? valid[0] : valid.find(u => !group.includes(u.id)) || valid[0];
    if (u) selectSquads(group.includes(u.id) ? group.filter((id) => id !== u.id) : [...group, u.id]);
    return;
  }
  // A nearby previous selection should not steal a tap aimed at a new unit.
  const previous = near.findIndex(u => u.id === selected);
  const repeat = lastTouchPick && lastTouchPick.id === selected && lastTouchPick.sim === sim &&
    Math.hypot(x - lastTouchPick.x, y - lastTouchPick.y) * scale < 12;
  const u = touchHits && !repeat ? near[0] : near[(previous + 1) % near.length];
  lastTouchPick = touchHits && u ? { id: u.id, x, y, sim } : null;
  selected = u?.id || 0;
  group = u && !u.side && !u.site ? [u.id] : [];
  notice = "";
  update();
}
// Military movement retains a waypoint but no building ID in the simulation.
// Associate the confirmed order with the visible building for this match only.
const siegeMarkers = new WeakMap();
function send(x, y, queue = false) {
  if (targeting()) {
    aiming = "";
    update();
    return;
  }
  if (paused || state.result) return;
  if (placing) {
    placing = false;
    notice = "";
    update();
    return;
  }
  const u = inspect();
  if (u?.producer && !u.side) {
    if (!sim.rally(u.id, x, y)) {
      hint(u.kind === "[" ? "Choose water connected to these docks" : "Choose reachable open ground");
      return;
    }
    started = true;
    read();
    hint("Rally point set · / to clear");
    return;
  }
  if (!u || u.side || u.site) {
    hint("Select your citizens or units first");
    return;
  }
  if (!queue && !aiming && group.some(id => state.units.some(v => v.id === id && !v.side && v.attack > 0))) {
    let enemy, best = 25;
    for (const v of [...people(),...(state.info.wardens||[])]) {
      if (!v.side || v.inside || state.info.rules?.teams?.[v.side] === 0 || (state.info.truceMask & (1 << v.side)) || !inSight(v.x, v.y)) continue;
      const feet = v.y - (renderer ? .79 * walkingHeight(v.x, v.y) : 0);
      const distance = v.beast ? wardenDistance(v, x, y) : Math.hypot(x - v.x, y - feet + 12);
      if (distance < best) {
        enemy = v;
        best = distance;
      }
    }
    if (enemy) {
      input(sim, JSON.stringify(group));
      const count = sim.maneuver("a".charCodeAt(0), enemy.x, enemy.y, enemy.id);
      if (!count) return hint("No selected unit can attack that target");
      started = true;
      notice = "";
      read();
      if (count < group.length) hint("Some units cannot attack that target");
      return;
    }
  }
  const transport = state.units.find(
    (v) =>
      v.hold?.passengers &&
      !v.route.length &&
      !group.includes(v.id) &&
      Math.hypot(v.x - x, v.y - y - (v.kind === "ø" ? 23 : 7)) < 28,
  );
  if (transport && !queue && !aiming && group.length) {
    const groupBefore = group;
    selectSquads([transport.id]);
    transportOrder(transport, "load", groupBefore);
    return;
  }
  if (military(u) && (aiming || queue)) return maneuver(aiming || "q", x, y);
  const pile = u.kind === "c" && state.info.salvage?.find((p) => Math.hypot(x - p.x, y - p.y) < 32);
  if (pile) {
    x = pile.x;
    y = pile.y;
  }
  const defender = u.kind === "d" && state.info.wardens?.find(w => wardenDistance(w, x, y) < 25);
  if (defender) return hint(wardenNames[defender.beast]+" · Clear the guards first");
  const ruin = visibleRuins(state.info).find(r=>!r.claimed && overRuin(r,x,y));
  if (ruin?.guard && u.kind==="d") return hint(wardenNames[ruin.guard]+" · Clear the guards first");
  const scouting = u.kind === "d" && ruin;
  if (scouting) [x,y] = ruin.pos;
  const entrance = entranceAt(x, y);
  if (entrance) [x, y] = entrance.pos;
  if(u.kind==="·"){
    const spot=state.shoals?.find(([a,b])=>inSight(a,b) && Math.hypot(a-x,b-y)<=38);
    if(spot) [x,y]=spot;
  }
  const node = resourceAt(x, y);
  const building = !entrance && buildingAt(x, y);
  if (u.kind !== "c" && building?.kind === "@" && !building.side && building.work === 100) {
    openRift(group);
    return;
  }
  if (u.kind === "c" && !node && building?.side === 0) {
    x = building.x;
    y = building.y;
  } else if (u.kind === "c" && node) {
    x = node.x;
    y = node.y;
  }
  if (building?.side && state.info.rules?.teams?.[building.side] === 0) {
    hint("Allied building · Choose clear ground");
    return;
  }
  if (u.kind !== "c" && building?.side) {
    x = building.x;
    y = building.y;
  }
  input(sim, JSON.stringify(group));
  const ownSite = u.kind === "c" && !node && building?.side === 0;
  const interact = ownSite || inSight(x, y);
  const attackers = interact && building?.side && u.kind !== "c"
    ? new Map(state.units.filter(v => group.includes(v.id)).map(v => [v.id, v.order])) : null;
  // Stop a lone scout in front of the chest. On obstructed approaches the
  // original target is still reachable. A move here must not start a siege.
  const atSteps = scouting && group.length === 1 && sim.explore(x+14, y+33);
  const count = atSteps || (interact ? sim.issue(x, y) : sim.explore(x, y));
  if (!count && state.info.seasonalFord && state.info.outlook?.event === "Flood"
      && state.info.outlook.phase === "Active" && sim.closed_ford(x, y))
    return hint("North ford closed · Choose the south ford");
  if (!count) {
    hint(
      u.kind === "c"
        ? "Choose a resource, work site or clear land"
        : "òó÷ü·".includes(u.kind)
          ? "Choose water connected to this ship"
          : "Choose open land or a reachable target",
    );
    return;
  }
  riverMusic.order(x,y);
  started = true;
  notice = "";
  read();
  if (attackers) {
    const previous = siegeMarkers.get(sim), markers = new Map();
    for (const v of state.units) {
      if (v.side || !v.route.length) continue;
      if (attackers.has(v.id) && attackers.get(v.id) !== v.order)
        markers.set(v.id, { order: v.order, site: building.id });
      else if (previous?.get(v.id)?.order === v.order)
        markers.set(v.id, previous.get(v.id));
    }
    siegeMarkers.set(sim, markers);
  }
  if (count < group.length) hint("Some units cannot reach that position");
}
const details = {
  X: "Regrow 10 timber every 10 seconds",
  F: "Food near water · assign workers",
  G: "Measures pollution near water",
  P: "Removes pollution every 20s",
  A: "Room for 5 more people",
  w: "Trains engineers",
  9: "Build machinery and accelerate upgrades",
  1: "Reports approaching enemies",
  I: "Restore 1 HP/s to allies within 115 · Strongest ward applies",
  D: "Bronze troops · Retrain Clubmen within 115",
  B: "Bow Crew · Volley every 2s",
  L: "Raider · Hunt ranged troops",
  M: "Medic · Restore 3 HP every 2s",
  S: "Shields Ram Crews",
  R: "Buildings only · Strike every 2s",
  2: "Blocks passage",
  3: "Allows friendly passage",
  4: "Within 150 of stone · +8 per load",
  5: "Within 150 of ore or gold · +8 per load",
  7: "Fires at buildings",
  l: "Receives all deliveries",
  y: "Trade supplies for coin",
  f: "Assign citizens to harvest",
  h: "Room for 5 more people",
  þ: "Requires Nuclear Fission. Generates +1 energy per game second while operating. Select Energy in the top bar to see stored energy and output.",
  "@": "One per civilization. Send 1–6 nearby ground troops per world for 3–5 minutes. Hostile signals can breach even an idle gate. Protect it or lose every away team.",
  t: "Protects nearby ground",
  b: "Trains Clubmen and Rock Throwers",
  m: "Trains Priests and Prophets",
  d: "Fast movement · No siege",
  n: "Close combat",
  r: "Throws stones at range",
  i: "Heals nearby allies",
  k: "Damages nearby enemies every 4s",
  v: "Trains citizens and scouts",
};
let recordId = 0;
$("journal").onclick = () => {
  recordId = recordId === selected ? 0 : selected;
  showRecord();
};
function showRecord() {
  const u = inspect();
  const visible = u?.profile && group.length <= 1;
  $("dossier").hidden = !visible;
  if (!visible || recordId !== u.id) recordId = 0;
  $("record").hidden = !recordId;
  $("journal").setAttribute("aria-expanded", String(!!recordId));
  $("journal").textContent = recordId ? "Close record" : "Citizen record";
  if (!recordId) return;
  const p = u.profile;
  const site = (id) => (id ? (state.sites.find((b) => b.id === id)?.name || "Site") + " #" + id : "None");
  $("who").textContent = factionLabel(u.side) + " · " + u.name + " #" + u.id;
  $("identity").textContent = [
    "Home · " + site(p.home),
    "Occupation · " + (u.refuge ? u.job : p.occupation),
    "Employer · " + site(p.employer),
    "Affiliation · " + p.affiliation,
    "Order · " + (u.order || "None"),
    "Delivered · " + p.food + " food · " + p.timber + " timber",
    p.minerals[0] + " stone · " + p.minerals[1] + " ore · " + p.minerals[2] + " gold",
  ].join("\n");
  $("events").textContent = p.history
    .slice()
    .reverse()
    .map(([at, event]) => {
      const [kind, value] = Object.entries(event)[0];
      const text = {
        Settled: "Settled at #" + value,
        Relocated: "Moved home to #" + value,
        Work:
          value === "Sheltered"
            ? "Sought shelter"
            : value === "Idle"
              ? "Finished work"
              : "Working as " + String(value).toLowerCase(),
        Timber: "Delivered " + value + " timber",
        Ore: "Delivered " + value + " ore",
        Stone: "Delivered " + value + " stone",
        Gold: "Minted " + value + " coin",
        Food: "Delivered " + value + " food",
        Joined: "Joined the " + value,
      };
      return time(at) + "   " + text[kind];
    })
    .join("\n");
}
function improvedPurpose(u) {
  const upgraded = {
    t: atlas.towerTiers[u.level]?.description + " · Targets ground, sea and air units, then buildings",
    2: u.name + " · " + u.max + " HP" + (wallSensor(u) ? " · Sensor radius " + wallSensor(u) : ""),
    X: "Managed forest · 18 timber per 10s",
    D: "Military Academy · Double training speed",
    Z: "Research Academy · Level 4 studies",
    I: [
      "Hospital · Field triage",
      "Medical Center · Mobile clinics",
      "Heliport · Train Medic flights",
      "Regenerative care · Heliport",
    ][u.level],
    b: u.marksmen ? "Rock Throwers only · +3 HP" : "Double training speed",
    w: u.name === "Cooperative" ? "5 beds · Clean training" : "Fast training · +1 pollution",
    h: "Population capacity · " + atlas.housing[u.level],
    A: "Room for 10 people",
    l: "Delivery point · 5 beds",
    4: "+16 stone per local load",
    5: "+16 ore or gold per local load",
    P: "Removes 2 pollution every 20s",
    G: "Pollution gauge · Enemy alerts",
  };
  if (hallFor(u.kind))
    return u.queue[0]?.key === "^" && !u.queue[0].remaining ? "Missile ready" : "Double training speed";
  return upgraded[u.kind] || details[u.kind];
}
function showSelection() {
  const u = inspect();
  if (!u) return "<small>Azure camp</small><h3>Your settlement</h3><span>Choose a group to begin</span>";
  let title =
    group.length > 1
      ? group.length + (state.units.some((t) => group.includes(t.id)) ? " units" : " citizens")
      : u.name;
  let desc = u.site
    ? u.work < 100
      ? u.work + "% · " + u.builders + " working"
      : u.kind === "f" || u.kind === "F"
        ? u.remaining + " food left"
        : details[u.kind]
    : u.kind === "c"
      ? u.load
        ? "Delivering " + u.load.amount + " " + u.load.resource
        : u.route.length
          ? "Walking"
          : u.job
      : details[u.kind];

  if (u.site && u.kind === "@" && u.work === 100) desc = "Expeditions · Keep troops within 115";
  if (u.site && u.improved) desc = improvedPurpose(u);
  if (u.kind === "f" && !u.side && u.work === 100 && !u.offline) {
    if (state.info.foodYear.seed) desc += u.village ? " · Spring +120" : " · Spring +60";
    if (u.goats) desc += u.milking ? " · Milk +2/10s" : " · Assign a farmer for milk";
  }
  if (u.kind === "w" && !u.side && !u.improved && !state.ages[0] && u.work === 100 && u.craft?.flint)
    desc = "Flint tools · +4 per deer or timber load";
  if (u.kind === "l" && !u.improved && u.village && u.work === 100 && !state.ages[0])
    desc = "Permanent village cache · Cannot pack up";
  if (u.preserving) desc = u.kind === "l" && u.improved ? "5 beds · Smoking & drying +25%" : "Smoking & drying · +25% food delivered here";
  if (u.kind === "b" && !u.offline && u.work === 100 && !state.ages[u.side])
    desc = (u.improved ? desc : "Train fighters") + " · +8 food per deer load";
  if (u.site && u.queue.length && !u.side) desc = "Training · " + u.queue.length + " reserved";
  if (!u.site && u.attack && !u.route.length) desc = details[u.kind] + " · Alert " + state.alertRadius;
  if (u.range) desc = "Range " + u.range + " · Attack " + u.attack + "/s";
  if (u.site && u.range && u.attack && "t13".includes(u.kind)) desc += " · Units first, then buildings";
  if (u.kind === "3" && wallSensor(u)) desc += " · Sensor " + wallSensor(u);
  if(u.kind==="·") desc=u.fishing ? "Fishing · "+Math.ceil((80-u.fishing%80)/10)+"s to haul" : u.route.length ? "Sailing" : "Waiting · Check fish, other boats and docks";
  if ("òó÷üôõ".includes(u.kind)) desc = details[u.kind];
  if (u.kind === "ö") desc = details[u.kind];
  if (u.kind === "I" && state.info.care?.wards[u.id] && !u.offline && !u.queue.length) {
    const [hp, range] = state.info.care.wards[u.id];
    desc = hp + " HP/s within " + range + (u.level >= 2 ? " · Heliport" : " · Research → Medical");
  }
  if (u.kind === "M" && !u.side) desc = "Medic · Restore " + (state.info.care?.medic ?? 3) + " HP every 2s";
  if (u.rank && group.length === 1)
    desc = "Unit level " + u.rank + " · " + u.attack + " attack · " + u.defense + " defense";
  if (u.drillLeft) desc = "Retraining · " + Math.ceil(u.drillLeft / sim.drill_rate(u.id) / 10) + "s";
  if (u.stance) desc = u.attackTarget ? "Attacking" : tactics[u.stance]?.[0] || "Waypoints";
  if (u.hero && group.length === 1) title = "★ " + heroPower(u.kind).person + " · " + title;
  else if (u.deed && group.length === 1) title = "★ " + title;
  if (u.hero && group.length === 1)
    desc =
      heroPower(u.kind).role +
      " · " +
      u.hero.mana +
      " mana" +
      (u.hero.active ? " · +" + atlas.heroes.boost + " ATK " + u.hero.active + "s" : "");
  if (u.site && !u.side && u.work === 100 && atlas.electric[u.kind]) desc = powerStatus(u);
  if (u.hold) desc = manifest(u);
  if (u.kind === "÷") desc = "Mobile fuel base · Keep in connected water";
  if (u.flight) desc = u.flight.status + " · Fuel " + Math.ceil((u.flight.fuel * 100) / u.flight.tank) + "%";
  if (!u.side && u.job==="Repairing" && !u.route.length && state.stocks[1]===0)
    desc = "Waiting for timber · Repairs resume after delivery";
  const stats = u.site
    ? ""
    : '<div class="stats"><b>HP ' +
      u.hp +
      "/" +
      u.max +
      "</b><b>DEF " +
      u.defense +
      "</b><b>ATK " +
      u.attack +
      "</b></div>";
  return (
    "<small>" +
    factionLabel(u.side) +
    (u.site ? " · " + u.hp + "/" + u.max + " HP" : "") +
    "</small><h3>" +
    title +
    "</h3>" +
    stats +
    "<span>" +
    desc +
    "</span>" +
    (u.flight
      ? '<progress aria-label="Fuel" max="' + u.flight.tank + '" value="' + u.flight.fuel + '"></progress>'
      : "")
  );
}
function ring(x, y, r, color) {
  c.beginPath();
  c.ellipse(x, y, r, r / 2, 0, 0, 2 * Math.PI);
  c.strokeStyle = color;
  c.lineWidth = 1.4 / scale;
  c.stroke();
}
function economy(t) {
  if(inspect()?.kind==="·") for(const [x,y] of state.shoals || [])
    if(inSight(x,y)) ring(x,y,38,"#a7efdc");
  regionalSignals();
  for (const { x, y, amount } of state.info.salvage || []) {
    oval(x, y, 22, 9, "#251c18aa");
    for (let j = -1; j <= 1; j++) {
      ctx.fillStyle = j === 0 ? "#bf905c" : "#815332";
      ctx.fillRect(x - 14 + j * 3, y + j * 5, 28, 4);
    }
    label(x, y - 20, "Salvage · " + amount + " timber", "#ffda88");
  }
  if (state.pontoon.project) drawPontoon(state.pontoon);
  if (!state.size)
    state.crossings.forEach((wear, i) => {
      const [mid, y] = atlas.river.decks[i][1],
        labelY = y + (i ? 45 : -38);
      if (inSight(mid, labelY) && wear >= 10)
        label(mid, labelY, "Worn bridge · Station engineer at either end", "#ef9950");
    });
  for (const node of state.resources) {
    const { x, y, wood, kind, name, remaining, max, herd } = node;
    if (!renderer && herd) {
      const m = new Mesh();
      deerHerd(m, node, t, false);
      m.paint(c);
    } else if (!renderer) {
      const size = .4 + .15 * harvestStage(remaining, max);
      c.save();
      c.translate(x, y);
      c.scale(size, size);
      c.translate(-x, -y);
      oval(x, y, 32, 13, "#21352066");
      if (mineralColors[kind]) mineralDeposit(x, y, kind);
      else if (wood) {
        for (const i of [-1, 1]) pine(x + i * 11, y - 4, 0.64);
        for (const i of [-1, 0, 1]) {
          line("#664223", 7, x - 13, y + i * 5, x + 10, y - 10 + i * 5);
          oval(x - 13, y + i * 5, 4, 4, "#dfa155");
        }
      } else
        for (let i = -1; i <= 1; i++) {
          oval(x + i * 13, y - 9, 14, 11, "#23542c");
          oval(x + i * 13 - 2, y - 14, 12, 9, "#56812e");
          for (let j = -1; j <= 1; j++) oval(x + i * 13 + j * 4, y - 13 + j * j * 5, 3, 3, "#ff6745");
        }
      c.restore();
    }
    if (inspect()?.kind === "c") {
      const tint = node.exposed ? "#ff9368" : "#ffe693";
      ring(x, y, 32, tint);
      const hunt = node.exposed ? "Wolves · Hunt in pairs" : node.party ? "Party +4" :
        node.escort ? "Escorted" : node.village ? "Town patrol" : "Hunt deer";
      if (scale > 0.32) label(x, y + 33, herd ? hunt : name, tint);
    }
  }
  for (const b of state.sites) {
    const { x, y, kind, side, work } = b;
    if (b.id === selected && b.rally && !b.side) {
      const [rx, ry] = b.rally;
      c.save();
      c.setLineDash([7, 5]);
      line("#fff0b2", 2, x, y, rx, ry);
      c.restore();
      ring(rx, ry, 13, "#fff0b2");
      line("#483720", 3, rx, ry, rx, ry - 39);
      poly(teams[0], rx, ry - 39, rx + 23, ry - 33, rx, ry - 23);
    }
    if (b.kind === "F" && !b.side && state.pollution >= 3)
      label(
        x,
        y + 37,
        state.waterWarning
          ? "Half catch in " + state.waterWarning + "s"
          : state.pollution >= 6
            ? "Half catch"
            : "Dirty water",
        "#ffb876",
      );
    if (b.warning) label(x, y - 99, "Enemy nearby", "#ff7755");
    if (b.id === selected) ring(x, y, 49, "#fff394");
    if (!renderer)
      at(x, y, 1, () => {
        if (work < 100) {
          oval(0, 0, 36, 17, "#775638");
          for (const i of [-1, 1]) {
            line("#d3a76e", 5, 28 * i, 4, 28 * i, -29);
            line("#83572d", 4, -28 * i, 4, 28 * i, -29);
          }
          c.globalAlpha = 0.22 + work * 0.006;
        }
        if (b.improved) {
          block(0, 3, 40, 9, "#cfc6a9", "#847c67", "#514c49");
          for (let i = -2; i <= 2; i++)
            block(i * 14, 15 - Math.abs(i) * 6, 6, 9, "#cfc6a9", "#847c67", "#514c49");
        }
        if ("23".includes(kind)) drawFortification(b);
        else structure(kind, side, b.level, t, b.improved, b.id, b.hall);
        if (b.improved && b.marksmen) {
          for (const r of [14, 10, 6, 2]) oval(22, -14, r, r, r % 8 === 6 ? "#bc4332" : "#fff0bc");
        }
        if (b.improved) {
          line("#49331d", 3, 19, -23, 19, -66);
          poly("#ffce5c", 19, -66, 42, -59, 19, -51);
          line("#fff4ba", 2, 20, -66, 41, -59);
        }
        if (b.offline) {
          line("#62442c", 4, -25, 6, -25, -47, 24, -47, 24, 6, -25, -47);
          line("#ffcf6c", 3, -25, -27, 24, -27);
        }
      });
    if (work < 100) {
      const offset = y < 235 ? 58 : -66;
      label(x, y + offset, b.name + " " + work + "%", teams[side]);
      c.fillStyle = "#edc564";
      c.fillRect(x - 49, y + offset + 6, work, 4);
    }
  }
  if (!placing) return;
  const code = placing.charCodeAt(0);
  if (linearBuild()) {
    const plan = wallPlan(...pointer, false);
    const color = plan.valid ? "#afff87" : "#ff8068";
    const points = plan.points;
    const preview = points.map(([x, y]) => ({ x, y, side: 0, kind: "2" }));
    for (const [x, y] of points) {
      at(x, y, 1, () => {
        c.globalAlpha = 0.68;
        if (placing === "©") structure(placing);
        else drawFortification({ x, y, kind: "2", side: 0 }, preview);
      });
      ring(x, y, 31, plan.blocked?.length && !plan.blocked.some(([a,b]) => a === x && b === y) ? "#e7d6a4" : color);
    }
    if (placing === "©") {
      for (let i = 1; i < points.length; i++) line(color, 2, ...points[i - 1], ...points[i]);
      if (points.length) powerCircle(...points.at(-1), atlas.electric[placing][0].radius, color);
    }
    const [x, y] = points.at(-1) || wallAnchor(...pointer);
    label(
      x,
      y - 74,
      points.length
        ? points.length +
            (placing === "©" ? " × Pole · " : " × Wall · ") +
            plan.timber +
            " timber" +
            (plan.valid ? "" : " · " + (plan.reason || (plan.blocked?.length ? "Check red sections" : "Blocked")))
        : "Drag to extend",
      color,
    );
    return;
  }
  if (placing === "3") {
    const [x, y] = gatePoint(...pointer);
    const valid = explored(x, y) && sim.plot(code, x, y, false);
    at(x, y, 1, () => {
      c.globalAlpha = 0.8;
      drawFortification({ x, y, kind: "3", side: 0 });
    });
    ring(x, y, 34, valid ? "#afff87" : "#ff5c44");
    return;
  }
  const spacing = Math.max(25, 12 / scale);
  for (let x = leftEdge + 40; x <= leftEdge + W - 34; x += spacing)
    for (let y = topEdge + 48; y <= topEdge + H - 32; y += spacing)
      if (
        Math.abs(x - cx) * scale < innerWidth / 2 &&
        Math.abs(y - cy) * scale < innerHeight / 2 &&
        explored(x, y) &&
        sim.plot(code, x, y, false)
      )
        oval(x, y, 4, 3, "#c6ff9bbb");
  const [x, y] = placing === "t" ? seamPoint(...pointer, "23") || pointer.map(Math.round) : pointer;
  at(x, y, 1, () => {
    c.globalAlpha = 0.68;
    if (placing === "t") towerLinks({ x, y, side: 0 });
    structure(placing);
  });
  if (atlas.electric[placing] && explored(x, y)) previewPower(placing, x, y);
  if (placing === "t" && explored(x,y) && sim.river_clearance(x,y))
    label(x,y-74,"Leave room for the river crossing","#ff8068");
  ring(x, y, 44, explored(x, y) && sim.plot(code, x, y, false) ? "#afff87" : "#ff5c44");
}
function orderedEnemy(u) {
  if (!u.attackTarget) return null;
  const enemy = people().find(v => v.id === u.attackTarget);
  return enemy && !enemy.inside && inSight(enemy.x, enemy.y) ? enemy : null;
}
function displayRoute(u, enemy = orderedEnemy(u)) {
  if (enemy) {
    const path = u.route.slice();
    const end = path.at(-1);
    if (end && Math.hypot(end[0]-enemy.x, end[1]-enemy.y) < 12) path.pop();
    path.push([enemy.x, enemy.y]);
    return path;
  }
  const attack = siegeMarkers.get(sim)?.get(u.id);
  const target = u.destination ?? (attack && attack.order === u.order ? attack : null);
  if (!target) return u.route;
  const object = target.resource !== undefined
    ? state.resources.find(node => node.id === target.resource)
    : state.sites.find(site => site.id === target.site);
  if (!object || !inSight(object.x, object.y)) return u.route;
  const [x, y] = u.route.at(-1);
  if (x === object.x && y === object.y) return u.route;
  // Keep the approach point and mark the visible object itself.
  return [...u.route, [object.x, object.y]];
}

function unitMark(u) {
  if (heroLooks[u.kind]) return "star";
  if (u.kind === "c") return u.engineer ? "hammer" : "circle";
  const form = troopFor(u.kind)?.form;
  if (form?.startsWith("horse")) return "chevron";
  if (u.kind === "R" || ["thrower","cannon","rocket"].includes(form)) return "square";
  if (u.kind === "B" || u.kind === "r" || form === "crossbow" || form === "gun") return "triangle";
  return "diamond";
}
// Merge only nearby riders on the same side. Positions are map coordinates,
// but the overlap test uses screen pixels. Retain a count when horses
// occupy essentially the same patch of ground even at inspection zoom.
function addRiderMark(groups, u, y, chosen) {
  const near = groups.find(g => g.u.side === u.side &&
    Math.abs(g.u.x-u.x) < Math.max(8,15/scale) && Math.abs(g.y-y) < Math.max(6,10/scale));
  if (!near) groups.push({u,y,chosen,count:1});
  else {
    near.count++;
    near.chosen ||= chosen;
  }
}
function overviewMarker(u, y, chosen, count=1) {
  const mark = unitMark(u);
  c.save();
  c.translate(u.x, y);
  if (count===1) c.globalAlpha *= clamp((1.85-scale)/.4,0,1);
  c.scale(1 / scale, 1 / scale);
  c.lineJoin = "round";
  c.beginPath();
  if (mark === "star") {
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5, radius = i % 2 ? 2.7 : 5;
      c.lineTo(Math.sin(angle) * radius, -Math.cos(angle) * radius);
    }
  } else if (mark === "circle") c.arc(0, 0, 2.6, 0, 2 * Math.PI);
  else if (mark === "square") c.rect(-3.4,-3.4,6.8,6.8);
  else if (mark === "hammer") {
    c.moveTo(-4,-4); c.lineTo(4,-4); c.lineTo(4,-1); c.lineTo(1.35,-1);
    c.lineTo(1.35,4); c.lineTo(-1.35,4); c.lineTo(-1.35,-1); c.lineTo(-4,-1);
  } else if (mark === "chevron") {
    c.moveTo(-4.5,3.5); c.lineTo(-4.5,-.5); c.lineTo(0,-4);
    c.lineTo(4.5,-.5); c.lineTo(4.5,3.5); c.lineTo(0,.4);
  } else if (mark === "triangle") {
    c.moveTo(0,-4); c.lineTo(4,3); c.lineTo(-4,3);
  } else {
    c.moveTo(0,-3.6); c.lineTo(3.3,0); c.lineTo(0,3.6); c.lineTo(-3.3,0);
  }
  c.closePath();
  c.lineWidth = 1.4;
  c.strokeStyle = chosen || mark === "star" ? "#ffe394" : "#191b18";
  c.fillStyle = teams[u.side];
  c.fill();
  c.stroke();
  if (count > 1) {
    c.font = "bold 10px system-ui";
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.lineWidth = 2.5;
    c.strokeStyle = "#191b18";
    c.fillStyle = "#fff5d9";
    c.strokeText(count,6,0);
    c.fillText(count,6,0);
  }
  c.restore();
}
function drawMovementPath(u) {
  if (vision && u.side) return;
  const enemy = orderedEnemy(u);
  const path = displayRoute(u, enemy);
  if (!path.length) return;
  const visible = visibleRoute(u, path);
  const target = path.at(-1), start = [u.x, u.y];
  const width = Math.max(3, 1.2 / scale), color = enemy ? "#ff826a" : "#fff1a6";
  c.save();
  if (visible.length) {
    c.setLineDash([Math.max(8, 5 / scale), Math.max(6, 4 / scale)]);
    line(color, width, ...start, ...visible.flat());
  }
  // Draw intent across fog without outlining unseen obstacles.
  if (visible.length < path.length) {
    c.setLineDash([3 / scale, 5 / scale]);
    line(color, width, ...(visible.at(-1) ?? start), ...target);
  }
  c.restore();
  if (enemy) {
    const y = enemy.y - (renderer ? .79 * walkingHeight(enemy.x, enemy.y) : 0);
    ring(enemy.x, y, Math.max(15, 8 / scale), color);
  } else ring(...target, Math.max(10, 5 / scale), color);
}

function drawPeople(t) {
  const riders = [];
  for (const u of people().sort((a, b) => a.y - b.y)) {
    if (u.inside || (u.side && !inSight(u.x, u.y))) continue;
    if (selected === u.id || group.includes(u.id)) {
      ring(u.x, u.y - (renderer ? .79*walkingHeight(u.x,u.y) : 0), Math.max(13, 7 / scale), "#f4da89");
      if ($("routes").checked && (u.route.length || u.attackTarget)) drawMovementPath(u);
      if (u.post && selected === u.id && $("routes").checked) {
        const [x,y] = u.post;
        c.save();
        c.setLineDash([5/scale,4/scale]);
        c.beginPath();
        c.arc(x,y,atlas.guardRadius,0,2*Math.PI);
        c.lineWidth = 1.5/scale;
        c.strokeStyle = "#edcf86";
        c.stroke();
        c.restore();
        ring(x,y,10,"#edcf86");
      }
    }
    if (!renderer)
      at(u.x, u.y, 1, () =>
        figure(
          u.engineer ? "9" : u.kind,
          u.side,
          u.route.length || u.job === "Building" ? t * 6 + u.id : 0,
          u.job,
          u.load,
          u.rank,
          u.heading,
        ),
      );
    const chosen = u.id === selected || group.includes(u.id);
    const tall = troopFor(u.kind)?.form?.startsWith("horse");
    const barY = u.y - (siegeForm(u.kind) === "thrower" ? 26 : tall ? 8 : 0)
      - (renderer ? .79*walkingHeight(u.x,u.y) : 0);
    // Keep markers clear of helmets. Fade them as equipment comes into view.
    if (tall && !heroLooks[u.kind]) addRiderMark(riders,u,barY-30,chosen);
    else if (scale < 1.85 && (scale < .55 || u.kind !== "c" || u.engineer))
      overviewMarker(u,barY-30,chosen);
    if (u.rank > 1 && scale >= .55) {
      c.fillStyle = ["", "", "#dd995d", "#d8e3ed", "#ffd254"][u.rank];
      for (let i = 0; i < u.rank - 1; i++) c.fillRect(u.x - 13 + i * 7, barY - 55, 5, 4);
    }
    const previousHP=!u.side && !state.result && scale>=.55 ? recoveredHP.get(u.id):undefined;
    const recovering=previousHP<u.hp;
    if (recovering || u.hp < u.max || chosen || u.flight || (!renderer && u.kind !== "c")) {
      // Cap annotation size at inspection zoom so a rear rank stays visible.
      const size = Math.max(.46 / scale, clamp(1.25/scale,.38,1));
      c.save();
      c.translate(u.x,barY-Math.max(46, 28 + 9 / scale));
      c.scale(size,size);
      c.translate(-u.x,46-barY);
      c.fillStyle = "#28241e";
      c.fillRect(u.x - 14, barY - 49, 28, 6);
      c.fillStyle = teams[u.side];
      c.fillRect(u.x - 13, barY - 48, (26 * u.hp) / u.max, 4);
      if(recovering){
        const fade=quietFire()?0:clamp((volleyTime()-.34)/.58,0,1);
        c.globalAlpha*=1-fade*fade*(3-2*fade);
        c.fillStyle="#a8ebc0";
        c.fillRect(u.x-13+26*previousHP/u.max,barY-48,26*(u.hp-previousHP)/u.max,4);
        c.globalAlpha=1;
      }
      if (u.flight) {
        const ratio = u.flight.fuel / u.flight.tank;
        c.fillStyle = "#13202b";
        c.fillRect(u.x - 14, barY - 43, 28, 4);
        c.fillStyle = ratio <= 0.2 ? "#ff9344" : "#8ce1ed";
        c.fillRect(u.x - 13, barY - 42, 26 * ratio, 2);
      }
      c.restore();
    }
  }
  for (const g of riders) if (g.count>1 || scale<1.85) overviewMarker(g.u,g.y,g.chosen,g.count);
}

function buildingDistance(b, x, y) {
  const height = "t1@".includes(b.kind) ? 68 : "fFP".includes(b.kind) ? 15 : 48;
  // Adjacent wall tiles overlap vertically. Break ties by proximity to the base.
  if ("23".includes(b.kind)) return Math.hypot(x - b.x, y - b.y + 14);
  const width = b.kind === "t" ? 24 : b.kind === "v" ? 47 : 35;
  return Math.hypot(((x - b.x) * 35) / width, Math.max(0, b.y - height - y, y - b.y) * 1.7);
}
function buildingAt(x, y) {
  return state.sites
    .filter((b) => buildingDistance(b, x, y) < 42)
    .sort((a, b) => buildingDistance(a, x, y) - buildingDistance(b, x, y))[0];
}
// The ore sprite above the middle deposit overlaps the cave mouth.
// Resolve its centre before snapping orders to nearby structures or deposits.
function entranceAt(x, y) {
  return state.info.regions?.find(
    (r) => r.kind === "Cave" && explored(...r.pos) && Math.hypot(x - r.pos[0], y - r.pos[1]) <= 25,
  );
}
function resourceAt(x, y) {
  if (entranceAt(x, y)) return;
  return state.resources.find(
    (q) => Math.abs(x - q.x) <= 32 && y >= q.y - (q.kind === "food" ? 27 : 52) && y <= q.y + 13,
  );
}
function hoverHealth() {
  const box = $("buildingHealth");
  const b = hover && !placing && !drag && (resourceAt(...ground(hover)) || buildingAt(...ground(hover)));
  box.hidden = !b;
  if (!b) return;
  const x = innerWidth / 2 + (b.x - cx) * scale;
  const y = (innerHeight - 74) / 2 + (b.y - cy - (b.kind === "t" ? 90 : 72)) * scale;
  box.style.left = clamp(x, 95, innerWidth - 95) + "px";
  box.style.top = clamp(y, 109, innerHeight - 140) + "px";
  const text =
    b.name +
    " · " +
    (b.site
      ? b.hp + " / " + b.max + " HP" + (b.remaining ? " · " + b.remaining + " food left" : "")
      : b.remaining + " left" + (b.herd ? (b.exposed ? " · Wolves −1 HP, half load" : b.party ? " · Party +4" : " · Hunt for food") : b.berries ? (b.berries > 0 ? " · Summer +4" : " · Winter −4") : ""));
  if (box.firstElementChild.textContent !== text) box.firstElementChild.textContent = text;
  const pct = (100 * (b.hp ?? b.remaining)) / b.max;
  box.lastElementChild.style.background =
    "linear-gradient(to right," +
    (pct > 50 ? "#8ad477" : pct > 20 ? "#f3bd54" : "#ed755c") +
    " " +
    pct +
    "%,#394649 " +
    pct +
    "%)";
}
function studyRadius(b) {
  if (b.side || b.offline || b.work < 100) return 0;
  if (studyState.academy.state.trail.camp === b.id) return studyState.academy.trail.radius;
  if (b.kind === "3" && studyState.stage.Adopted === "Spans") return studyState.spanRadius;
  if (b.kind === "w" && studyState.stage.Adopted === "Hydraulics") return studyState.oreRadius;
  return 0;
}
function drawRange() {
  const b = inspect();
  if (!b?.site) return;
  const discovery = studyRadius(b);
  if (discovery) {
    c.save();
    c.beginPath();
    c.arc(b.x, b.y, discovery, 0, 2 * Math.PI);
    c.fillStyle = "#59dbc222";
    c.fill();
    c.strokeStyle = "#95f4e3";
    c.lineWidth = 2;
    c.setLineDash([4, 6]);
    c.stroke();
    c.restore();
  }
  const sensor = b.kind === "1" ? 320 + 80 * b.level : wallSensor(b);
  if ((sensor || "DI@".includes(b.kind)) && !b.side && b.work === 100 && !b.offline) {
    c.save();
    c.beginPath();
    c.arc(b.x, b.y, sensor || (state.info.care?.wards[b.id]?.[1] ?? 115), 0, 2 * Math.PI);
    c.setLineDash([5, 4]);
    c.strokeStyle = "#fbd790";
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
  if (!b.range) return;
  // Distances in Rust are Euclidean in projected map coordinates.
  c.save();
  c.beginPath();
  c.arc(b.x, b.y, b.range, 0, 2 * Math.PI);
  c.fillStyle = teams[b.side] + "26";
  c.fill();
  c.setLineDash([9, 5]);
  c.strokeStyle = b.side ? "#ff977b" : "#9fddff";
  c.lineWidth = 1.4 / scale;
  c.stroke();
  c.restore();
}
function drawPontoon({ project: p, build }) {
  const [[west, y], [mid], [east]] = atlas.river.decks[p.lane];
  const start = p.bank ? east : west,
    sign = p.bank ? -1 : 1;
  const distance = (east - west) * (1 - p.work / build);
  c.save();
  c.translate(start, y);
  c.scale(sign, 1);
  c.setLineDash([7, 6]);
  if (p.work) line("#fff5c477", 2, distance, 0, east - west, 0);
  c.setLineDash([]);
  if (!renderer && distance > 0) {
    line("#162d31aa", 31, 0, 6, distance, 6);
    for (let x = 2; x < distance; x += 7) {
      if (x % 35 === 2) oval(x, 1, 7, 22, "#503726");
      line(x % 14 === 2 ? "#d6af78" : "#b88751", 6, x, -12, x, 12);
    }
    for (const dy of [-12, 12]) {
      line("#69432d", 3, 0, dy, distance, dy);
      line("#f2d594", 1, 0, dy - 2, distance, dy - 2);
    }
  }
  if (!renderer) {
    line("#4c3626", 4, 0, 0, 0, -44);
    line(teams[p.side], 10, 1, -38, 23, -38);
  }
  c.restore();
  if (scale > 0.28)
    label(
      mid,
      y - 28,
      p.work
        ? "Pontoon · " + Math.floor(((build - p.work) * 100) / build) + "%"
        : p.life
          ? "Pontoon · " + Math.ceil(p.life / 10) + "s"
          : "Closing",
      p.life < 150 ? "#ffbf80" : "#ffe7b6",
    );
}
