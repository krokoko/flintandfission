// Missions live in Rust. The browser only previews targets and renders active passes.
const orbitalAim = (key) => key === "scan" || key === "laser";
const scanRadius = (station) => atlas.orbit.sight * (station.improved ? 1.5 : 1);
function orbitalOrders(station) {
  const { scan, laser, strike, passes } = state.info.orbit;
  const capacity = station.improved ? 2 : 1;
  // A rebuilt base station may inherit two flights. Both must finish before it can relaunch.
  const waits = passes.map((p) => p.until - state.time).sort((a, b) => b - a);
  const cards = [
    {
      key: "scan",
      name: operations.scan[0],
      reason: scan,
      payment: passes.length >= capacity ? time(waits[capacity - 1]) : atlas.orbit.scan + " ⚡",
    },
  ];
  if (levelOfWard(station) >= 2)
    cards.push({
      key: "laser",
      name: operations.laser[0],
      reason: laser,
      payment: atlas.orbit.laser + " ⚡",
      total: strike ? atlas.orbit.recharge : 0,
    });
  return cards;
}
function canAimOrbit(station,key) {
  const card = station?.kind === "µ" && !station.side && state.info.orbit &&
    orbitalOrders(station).find(order => order.key === key);
  if (card && !card.reason && !paused && !state.result) return true;
  aiming = "";
  hint(card?.reason || "Station offline");
  update();
  return false;
}
function targetOrbit(station, x, y) {
  const laser = aiming === "laser",
    spec = atlas.orbit;
  if (!canAimOrbit(station,aiming)) return;
  if (
    laser &&
    !confirm(
      "Fire Zenith at " +
        Math.round(x) +
        ", " +
        Math.round(y) +
        " for " +
        spec.laser +
        " energy?\nAll units and buildings within " +
        spec.blast +
        " will be destroyed in " +
        spec.warning +
        " seconds, including your own. This cannot be recalled.",
    )
  )
    return;
  finishOperation(
    sim.orbital(station.id, laser, x, y),
    laser ? "Zenith committed" : "Satellite online",
    "Check station, target and stored energy",
  );
}
function orbitalZones() {
  const o = state.info.orbit;
  if (!o) return [];
  const zones = o.passes.map((p) => ({ ...p, color: "#61e2f7" }));
  if (o.strike && o.strike.impact + 2 > state.time)
    zones.push({ ...o.strike, radius: atlas.orbit.blast, color: "#ff855b" });
  return zones;
}
function drawOrbit(circle) {
  if (orbitalAim(aiming) && hover && inspect()) {
    const laser = aiming === "laser";
    circle(...pointer, laser ? atlas.orbit.blast : scanRadius(inspect()), laser ? "#ff855b" : "#61e2f7");
  }
  for (const {
    target: [x, y],
    radius,
    color,
    until,
    impact,
  } of orbitalZones()) {
    if (until) {
      powerCircle(x, y, radius, color);
      label(x, y - radius + 24, "Satellite · " + time(until - state.time), color);
      continue;
    }
    const eta = impact - state.time - volleyTime();
    if (eta > 0) {
      circle(x, y, radius, color);
      powerCircle(x, y, (radius * eta) / atlas.orbit.warning, "#ffe0a6");
      label(x, y - 28, "Zenith · " + Math.ceil(eta) + "s", color);
    } else if (quietFire()) powerCircle(x, y, radius, color);
    else {
      c.save();
      c.globalAlpha = Math.max(0, 1 + eta / 2);
      const length = innerHeight / scale + radius;
      for (const [width, tint] of [
        [70, "#ff5a3444"],
        [30, "#ffc07899"],
        [9, "#fff9df"],
      ])
        line(tint, width, x - length * 0.14, y - length, x, y);
      glow(x, y, radius, "#ff7939", 0.92);
      circle(x, y, Math.min(1, -eta * 2) * radius, "#ffdfab");
      c.restore();
    }
  }
}
