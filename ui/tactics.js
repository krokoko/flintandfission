const formations = new Map();
let aiming = "",
  eventIndex = 0;
const tactics = {
  f: ["Attack-move", "⚔", "Right-click land to engage nearby enemies along the way."],
  t: ["Patrol", "⇄", "Right-click land to patrol from here and back, engaging nearby enemies."],
  e: ["Escort", "◆", "Right-click a friendly Citizen or unit to follow and protect them."],
  g: ["Guard area", "◎", "Right-click a post. Intercept visible ground troops within 155 and return. A new order ends the watch."],
  h: ["Hold", "⚑", "Stay here and fight within weapon range. Cancels travel."],
  r: ["Retreat", "↩", "Break contact and withdraw toward your starting Settlement."],
  y: ["Hero record", "★", "Visit this soldier’s rescues and defenses, newest first. Fog remains in effect."],
};
function military(u) {
  return u && !u.side && !u.site && u.kind !== "c";
}
function tacticCards(u) {
  const keys =
    (u.kind === "ö" || u.kind==="·" || u.hold ? "h" : "òó÷ôõüý".includes(u.kind) ? "fh" : "ftehr") +
    (sim.can_guard(u.kind.charCodeAt(0)) ? "g" : "") +
    (u.deed && group.length === 1 ? "y" : "");
  return [...keys].map((key) => ({
    key,
    name: key === "h" && "ôõ".includes(u.kind) ? "Orbit here" : tactics[key][0],
    tactic: true,
    payment: "fteg".includes(key) ? "Right-click" : "Instant",
    reason: u.drillLeft && key !== "y" ? "Retraining" : null,
  }));
}
function visitDeed(u) {
  const log = JSON.parse(output(sim, sim.card_stats(u.id, 0))).service.deeds;
  if (!log.length) return;
  const deed = log.at(-1 - (eventIndex++ % log.length));
  cancelTravel();
  [cx, cy] = deed.pos;
  zoom = Math.max(zoom, (3 * W) / 2880);
  camera();
  hint((deed.rescued ? "Rescued unit #" : "Defended building #") + deed.ally + " · " + time(deed.at));
}
function maneuver(mode, x = 0, y = 0) {
  const leader =
    mode === "e"
      ? people()
          .filter((v) => !v.side && !v.inside && Math.hypot(x - v.x, y - v.y + 12) < 30)
          .sort((a, b) => Math.hypot(x - a.x, y - a.y + 12) - Math.hypot(x - b.x, y - b.y + 12))[0]
      : null;
  input(sim, JSON.stringify(group));
  const count = sim.maneuver(mode.charCodeAt(0), x, y, leader?.id || 0);
  if (!count) {
    hint(
      "òó÷".includes(inspect()?.kind)
        ? "Choose connected water for attack-move"
        : "ôõ".includes(inspect()?.kind)
          ? "Use attack-move or orbit here for aircraft"
          : inspect()?.drillLeft
            ? "Retraining in progress"
            : mode === "e"
              ? "Choose another friendly unit"
              : mode === "q"
                ? "Choose reachable land · 16 waypoint limit"
                : "Choose a reachable destination on land",
    );
    return;
  }
  aiming = "";
  started = true;
  read();
  hint((tactics[mode]?.[0] || "Waypoint") + " · " + count + " assigned");
}
function groupKey(e) {
  if (!/^[1-9]$/.test(e.key) || e.metaKey || e.altKey || e.shiftKey) return false;
  if (e.ctrlKey) {
    const ids = state.units.filter((u) => !u.side && group.includes(u.id)).map((u) => u.id);
    if (ids.length) formations.set(e.key, ids);
    hint(ids.length ? "Group " + e.key + " · " + ids.length + " units" : "Select military units first");
    return true;
  }
  if (inspect()?.site || inspect()?.kind === "c" || !formations.has(e.key)) return false;
  const ids = formations.get(e.key).filter((id) => state.units.some((u) => !u.side && u.id === id));
  selectSquads(ids);
  if (!ids.length) hint("No surviving units in this group");
  return true;
}

const groupNames = new Map();
function refreshGroups() {
  const list = $("savedGroup"), current = list.value;
  list.replaceChildren(...Array.from({length:9},(_,i)=>{
    const key=String(i+1);
    return new Option(key+" · "+(groupNames.get(key)||"Group "+key),key);
  }));
  list.value=current||"1";
  $("groupName").value=groupNames.get(list.value)||"";
}
$("savedGroup").onchange=refreshGroups;
$("bindGroup").onclick=()=>{
  const key=$("savedGroup").value;
  const ids=state.units.filter(u=>!u.side && group.includes(u.id) && sim.can_guard(u.kind.charCodeAt(0))).map(u=>u.id);
  if (!ids.length) return hint("Select land fighters first");
  formations.set(key,ids);
  groupNames.set(key,$("groupName").value.trim().slice(0,24)||"Group "+key);
  refreshGroups();
  hint(groupNames.get(key)+" · "+ids.length+" assigned");
};
function callGroup(recall) {
  if (paused || state.result) return;
  const key=$("savedGroup").value;
  const ids=(formations.get(key)||[]).filter(id=>state.units.some(u=>!u.side && u.id===id && (!recall || u.stance==="g")));
  if (!ids.length) return hint(recall ? "No guards on watch in this group" : "No units in this group");
  selectSquads(ids);
  if (recall) maneuver("r");
  $("ledgerButton").click();
}
$("selectGroup").onclick=()=>callGroup(false);
$("recallGroup").onclick=()=>callGroup(true);
