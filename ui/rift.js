// The command sheet freezes the simulation like the epoch guide. Routes,
// deadlines, eligibility and the irreversible dispatch all belong to Rust.
function showRiftNotice() {
  const r = state.info.rift,
    b = $("riftButton");
  b.hidden = !r || !!state.result;
  if (b.hidden) return;
  const [at, text] = r.log[0] || [];
  const remaining = r.teams.map((t) => t.due - state.time);
  const eta = Math.min(...remaining);
  const status = !r.gate
    ? "Link lost"
    : !remaining.length
      ? "Expeditions"
      : eta <= 0
        ? "Clear the exit"
        : remaining.length + " away · " + time(eta);
  b.classList.toggle("danger", !!r.warning || !r.gate);
  b.textContent = r.warning
    ? "⚠ Incoming breach · " + (r.warning - state.time) + "s"
    : at != null && state.time - at < 14
      ? text
      : "✧ Rift Gate · " + status;
}
function drawPlanet(canvas, i) {
  const brush = canvas.getContext("2d");
  const [day, night] = [
    ["#ffc478", "#94372d"],
    ["#94e4ea", "#184893"],
    ["#ddbeff", "#612e93"],
  ][i];
  for (let j = 0; j < 88; j++) {
    brush.fillStyle = j % 4 ? "#778594" : "#e3edfa";
    brush.fillRect((j * 73) % 360, (j * j * 17 + 7 * j) % 118, (j % 3) + 1, 1.6);
  }
  const gradient = brush.createRadialGradient(-23, -22, 2, 0, 0, 54);
  gradient.addColorStop(0, "#fff6de");
  gradient.addColorStop(0.45, day);
  gradient.addColorStop(0.8, night);
  gradient.addColorStop(1, "#081526");
  brush.save();
  brush.translate(180, 60);
  brush.rotate(-0.36);
  brush.beginPath();
  brush.arc(0, 0, 52, 0, Math.PI * 2);
  brush.fillStyle = gradient;
  brush.fill();
  brush.clip();
  for (let j = -47; j < 48; j += 5) {
    brush.fillStyle = j % 3 ? "#11203832" : "#f5ecd333";
    brush.fillRect(Math.sin(j) * 27 - 57, j, 112, 2 + ((j + 50) % 4));
  }
  brush.restore();
  if (i !== 1) {
    brush.strokeStyle = day;
    brush.lineWidth = 3;
    brush.beginPath();
    brush.ellipse(180, 60, 90, 15, -0.36, 0, Math.PI);
    brush.stroke();
  }
}
function openRift(ids) {
  const r = state.info.rift;
  if (!r || state.result) return;
  hideUpgradeTip();
  stopCamera();
  const crew = $("riftCrew"),
    routes = $("riftRoutes"),
    log = $("riftLog"),
    send = $("riftSend");
  crew.replaceChildren();
  routes.replaceChildren();
  log.replaceChildren();
  const team = new Set(ids.filter((id) => r.ready.includes(id)).slice(0, 6));
  let route = atlas.routes.findIndex((_, i) => !r.teams.some((t) => t.route === i));
  const refresh = () => {
    $("riftCount").textContent = "BOARDING   ·   " + team.size + " / 6";
    send.disabled = paused || !team.size || route < 0 || !r.gate;
    send.textContent = route < 0 ? "All routes active" : "Send to " + atlas.routes[route][0];
    for (const [i, b] of [...routes.children].entries()) {
      b.setAttribute("aria-pressed", String(route === i));
      const [, , partial, fatal] = atlas.routes[i];
      if (!b.disabled)
        b.lastElementChild.textContent =
          team.size === 1
            ? partial + fatal + "% solo loss"
            : partial +
              "% lose " +
              (team.size ? Math.ceil(team.size / 2) : "half") +
              " · " +
              fatal +
              "% lose all";
    }
    for (const box of crew.querySelectorAll("input")) box.disabled = team.size >= 6 && !box.checked;
  };
  atlas.routes.forEach(([world, duration], i) => {
    const b = document.createElement("button"),
      img = document.createElement("canvas"),
      title = document.createElement("strong");
    img.width = 360;
    img.height = 120;
    drawPlanet(img, i);
    title.textContent = world;
    const t = r.teams.find((t) => t.route === i);
    b.append(img, title);
    if (t) {
      b.disabled = true;
      b.append(
        (t.due > state.time ? time(t.due - state.time) + " left" : "Exit blocked") +
          " · " +
          t.team.join(", "),
      );
    } else {
      b.append(
        time(duration) + " · " + ["Resource cache", "Team weapon level", "Random unit research"][i],
        document.createElement("br"),
        document.createElement("span"),
      );
      b.onclick = () => {
        route = i;
        refresh();
      };
    }
    routes.append(b);
  });
  for (const id of r.ready) {
    const u = state.units.find((u) => u.id === id);
    if (!u) continue;
    const label = document.createElement("label"),
      box = document.createElement("input");
    box.type = "checkbox";
    box.checked = team.has(id);
    box.onchange = () => {
      if (box.checked) team.add(id);
      else team.delete(id);
      refresh();
    };
    label.append(box, " " + u.name + " #" + id + " · " + u.hp + " HP");
    crew.append(label);
  }
  $("riftHint").textContent = !r.gate
    ? "Build another Rift Gate to reconnect."
    : paused
      ? "Resume the game to dispatch."
      : (team.size < ids.length ? "Only eligible nearby units were selected. " : "") +
        "Move ground troops within 115. Heroes, scouts, crews in training and vehicles from docks or airports cannot board. Losses round up. Unavailable upgrades yield supplies.";
  for (const [at, message] of r.log) {
    const entry = document.createElement("div");
    entry.textContent = time(at) + "  ·  " + message;
    log.append(entry);
  }
  if (!r.log.length) log.textContent = "Listening for incoming signals…";
  send.onclick = () => {
    if (paused || route < 0 || !team.size) return;
    input(sim, JSON.stringify([...team]));
    if (!sim.expedition(r.gate, route)) return;
    started = true;
    selected = r.gate;
    group = [];
    aiming = "";
    placing = false;
    $("riftPanel").close();
    read();
    hint("Away team launched · " + atlas.routes[route][0]);
  };
  refresh();
  $("riftPanel").showModal();
}
$("riftClose").onclick = () => $("riftPanel").close();
$("riftPanel").onclose = () => {
  last = undefined;
};
$("riftButton").onclick = () => openRift([]);

function drawRifts() {
  const r = state.info.rift,
    t = state.time + volleyTime(),
    still = quietFire();
  for (const b of state.sites) {
    if (b.kind !== "@" || b.work < 100) continue;
    const link = r?.gate === b.id ? r : null,
      alert = link?.warning;
    const phase = still ? 0 : t;
    const pulse = still || link?.pulse == null ? 0 : Math.max(0, 1 - (t - link.pulse) / 2);
    const tint = alert ? "#ff7145" : link?.teams.length ? "#bd9cff" : "#49e2ef";
    c.save();
    c.translate(b.x, b.y - relief(b.x, b.y) * 0.79 - 30);
    c.rotate(-0.29);
    glow(0, 0, 32 + pulse * 28, tint, 0.26 + pulse * 0.4);
    c.scale(0.84, 1);
    const vortex = c.createRadialGradient(0, 0, 1, 0, 0, 21);
    vortex.addColorStop(0, "#020312");
    vortex.addColorStop(0.76, "#12283d");
    vortex.addColorStop(1, tint);
    oval(0, 0, 20, 20, vortex);
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      for (let i = 0; i <= 30; i++) {
        const a = phase * (alert ? 4 : 1.5) + j * 1.257 + i * 0.095,
          radius = 2 + i * 0.59;
        c.lineTo(radius * Math.cos(a), radius * Math.sin(a));
      }
      c.lineWidth = 1.2;
      c.strokeStyle = tint + "94";
      c.stroke();
    }
    for (let j = 0; j < 34; j++) {
      const u = (j * 0.617 + phase * 0.4) % 1,
        a = phase + j * 14.73,
        d = 4 + u * 19;
      oval(d * Math.cos(a), d * Math.sin(a), 0.7, 0.7, "#eeffff");
    }
    if (link)
      for (const trip of link.teams) {
        const eta = Math.max(0, trip.due - state.time),
          period = atlas.routes[trip.route][1];
        const a = phase * 0.9 + 2.094 * trip.route;
        const x = Math.cos(a) * 24,
          y = Math.sin(a) * 24;
        glow(x, y, 5, "#9af2fd", 0.85);
        oval(x, y, 1.7, 1.7, "#ecffff");
        if (!still && period - eta < 2) {
          const v = Math.min(1, (period - eta + volleyTime()) / 2);
          for (let i = 0; i < trip.team.length; i++) {
            const theta = i * 2.4 + v * 2.3;
            const px = (1 - v) * 46 * Math.cos(theta),
              py = (1 - v) * 46 * Math.sin(theta);
            line("#acf8ff", 1, px, py, px * 1.14, py * 1.14);
            glow(px, py, 6, tint, 0.85);
          }
        }
      }
    if (pulse) {
      c.globalAlpha = pulse;
      c.beginPath();
      c.arc(0, 0, 21 + (1 - pulse) * 39, 0, Math.PI * 2);
      c.strokeStyle = "#eeffff";
      c.stroke();
      glow(0, 0, 24, tint, pulse);
    }
    c.restore();
  }
  for (const a of state.info.raiders || []) {
    const s = a.swarm,
      tint = s ? "#ff57c4" : "#ff9257";
    c.save();
    c.translate(a.x, a.y - relief(a.x, a.y) * 0.79);
    oval(0, 0, s ? 10 : 18, 4, "#09112070");
    c.translate(0, -16 + (still ? 0 : Math.sin(t * 3 + a.id) * 2));
    for (const d of [-1, 1]) {
      if (s) poly("#a556a2", d * 3, -4, d * 18, -13, d * 12, 3, d * 4, 7);
      else {
        line("#291e38", 6, d * 5, 1, d * 16, 3, d * 18, 16);
        line("#be8349", 2, d * 5, 0, d * 16, 3, d * 18, 16);
        poly("#674158", d * 3, -9, d * 17, -12, d * 12, 5, d * 3, 9);
      }
    }
    oval(0, 0, 7, 9, "#201932");
    glow(0, -1, 10, tint, 0.93);
    line(tint, 2, -11, -14, -11 + (22 * a.hp) / a.max, -14);
    c.restore();
  }
}
