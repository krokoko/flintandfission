// Long-range events share the simulation clock with the short local forecast.
const eventGuide = {
  Drought: [
    "Drought",
    "Food loads halved. Switch to timber or mining.",
    "Store water",
    "Avoid the drought penalty",
    "Food loads restored. Berry patches regain up to 75 food.",
  ],
  Flood: [
    "Flood",
    "Ground movement −35% in the blue belt. Detour north or south.",
    "Lay planks",
    "Avoid the 35% slowdown",
    "Water receded. Flood slowdown ended.",
  ],
  Ice: [
    "Shifting ice",
    "The pale belt moves east. Ground movement −35% inside. Move behind it.",
    "Fit ice cleats",
    "Avoid the 35% slowdown",
    "Ice melted. Ice slowdown ended.",
  ],
  Forest: [
    "Forest recovery",
    "Open timber patches regain up to 100 wood. Leave exhausted plots unbuilt.",
    "Plant saplings",
    "+24 timber",
    "Revisit cleared woodland to collect new timber.",
  ],
  Meteorite: [
    "Meteorite",
    "Evacuate now. Impact destroys all units, buildings and deposits inside the ring.",
    "Send recovery crew",
    "+24 ore only · No protection",
    "Impact over. Rebuild inside the ring.",
  ],
  Depletion: [
    "Mineral depletion",
    "Each mineral pickup wastes 6 extra units where available. Pause mining.",
    "Brace shafts",
    "No extra loss",
    "Seams regain up to 25% of capacity. Resume mining.",
  ],
};
function showOutlook(e) {
  const panel = $("outlook");
  panel.hidden = !e || !!state.result;
  if (panel.hidden) return;
  const [title, risk, action, benefit, recovery] = eventGuide[e.event];
  const warning = e.phase === "Warning",
    recovering = e.phase === "Recovery";
  const button = $("prepareEvent");
  const ready = !!e.prepared;
  const canPay = state.godmode || state.timber >= e.cost;
  const stage = warning ? "in " : recovering ? "Recovery · " : "";
  let details = risk;
  if (recovering) details = recovery;
  else if (!warning && e.event === "Meteorite") details = "Impact over. The ring is safe to rebuild.";
  else if (!warning && e.event === "Forest")
    details = "Open woodland replenished. Send citizens to cut timber.";
  else if (!warning && ready) details = benefit + " · Prepared";
  if (ready && (warning || (["Forest", "Meteorite"].includes(e.event) && !recovering)))
    details += " · " + (warning ? "Prepared: " : "Received: ") + benefit;
  if (state.info.seasonalFord && e.event === "Flood") {
    details = recovering ? "North ford reopened" :
      (warning ? "North ford closes for 30s. Move out of the blue zone or cross south."
        : "North ford closed. Cross south or wait for the water to recede.") +
      (ready ? " · Planks prevent slowdown" : " · Ground speed −35%");
  }
  for (const [id, text] of [
    ["eventTitle", title + " · " + stage + e.remaining + "s" + (warning ? "" : " left")],
    ["eventDetail", details],
    ["eventBenefit", benefit],
    ["prepareEvent", action + " · " + e.cost + " timber" + (canPay ? "" : " needed")],
  ])
    if ($(id).textContent !== text) $(id).textContent = text;
  button.hidden = $("eventBenefit").hidden = !warning || ready;
  button.disabled = paused || !canPay;
  $("locateEvent").hidden = !e.zone || recovering;
}
$("prepareEvent").onclick = () => {
  if (!paused && sim.prepare_event()) {
    read();
    showOutlook(state.info.outlook);
  }
};
$("locateEvent").onclick = () => {
  const zone = state.info.outlook?.zone;
  if (!zone) return;
  cancelTravel();
  [cx, cy] = zone;
  zoom = Math.max(zoom, (1.7 * W) / 2880);
  camera();
};
function drawEventZone(ctx, miniature) {
  const e = state.info.outlook;
  if (!e?.zone || e.phase === "Recovery") return;
  const [x, y, rx, ry] = e.zone;
  const impact = e.event === "Meteorite",
    warning = e.phase === "Warning";
  // Keep the precise warning and minimap footprint. During the event
  // the surface itself shows the moving bank without a rectangular stroke.
  if (!miniature && !warning && !impact) return;
  const color = impact ? "#ffab62" : e.event === "Ice" ? "#ccfaff" : "#59b8ff";
  ctx.save();
  const k = miniature ? mini.width / W : scale;
  ctx.lineWidth = (miniature ? 1 : 2) / k;
  if (warning && !miniature) ctx.setLineDash([7 / k, 5 / k]);
  ctx.beginPath();
  if (impact) ctx.arc(x, y, Math.max(rx, 5 / k), 0, 2 * Math.PI);
  else ctx.rect(x - rx, y - ry, 2 * rx, 2 * ry);
  ctx.fillStyle = color + (warning ? "18" : "36");
  ctx.strokeStyle = color;
  if (miniature) ctx.fill();
  ctx.stroke();
  if (impact && !miniature && warning) {
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x - 12 / k, y);
    ctx.lineTo(x + 12 / k, y);
    ctx.moveTo(x, y - 12 / k);
    ctx.lineTo(x, y + 12 / k);
    ctx.stroke();
  }
  ctx.restore();
}

// Active hazards last 30 simulation seconds. Negative ages approach impact.
function eventAge(e) {
  return (e.phase === "Warning" ? 0 : 30) - e.remaining + state.phase / 10 + elapsed;
}

// Reuse the weather noise field, with a separate palette for suspended earth.
let dustTile;
function dustStamp() {
  const tile = smokeStamp(), brush = tile.getContext("2d");
  brush.globalCompositeOperation = "source-in";
  brush.fillStyle = "#937761";
  brush.fillRect(0, 0, 80, 80);
  return tile;
}
function plume(tile, x, y, size, opacity, turn) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.globalAlpha *= opacity;
  c.drawImage(tile, -size, -size, size * 2, size * 2);
  c.restore();
}

function meteorEntry(age, random) {
  if (age < -3 || age >= 2) return;
  const lead = Math.max(0, -age);
  const x = -lead * 214, y = -lead * (196 + 46 * lead);
  smokeTile ??= smokeStamp();
  for (let i = 0; i < 54; i++) {
    const lag = i * .023;
    const d = lead + lag;
    const size = 11 + 31 * lag + random() * 15;
    const drift = random() * 14 - 7;
    plume(smokeTile, -214 * d + drift, -d * (196 + 46 * d) + drift - age * lag * 11,
      size, .39 * (1 - i / 54) * (1 - Math.max(0, age) / 2), random() * 6);
  }
  if (age >= 0) return;
  glow(x, y, 64, "#ff772a", .72);
  for (let i = 0; i < 39; i++) {
    const lag = ((i * .618 - age * 1.3) % 1) ** 2;
    const dx = x - lag * (56 + random() * 83);
    const dy = y + (dx - x) * (.94 + lead * .43) + (random() - .5) * (9 + 67 * lag);
    const length = 4 + random() * 25;
    line("#ed6f276e", 1 + random() * 3, dx, dy, dx - length, dy - length * (1 + lead * .43));
    line("#ffe8a9", .36 + random(), dx, dy, dx - 4, dy - 4);
  }
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(196 + 92 * lead, 214));
  for (let i = 0; i < 12; i++) {
    const size = 5 + random() * 9;
    const tail = c.createLinearGradient(-110, 0, 0, 0);
    tail.addColorStop(0, "#f3490900");
    tail.addColorStop(.7, "#ffa13c66");
    tail.addColorStop(1, "#fff8db");
    poly(tail, -55 - random() * 70, (random() - .5) * 39, 4, -size, 10, 0, 4, size);
  }
  glow(0, 0, 24, "#fffed8", .94);
  oval(2, 0, 9, 8, "#fff9e5");
  c.restore();
}

function meteorImpact(age, radius, random) {
  if (age >= 10) return;
  dustTile ??= dustStamp();
  if (age < .9) {
    const f = Math.sqrt(age / .9);
    const wave = c.createRadialGradient(0, 0, 0, 0, 0, radius * f + 1);
    wave.addColorStop(0, "#ffb25b00");
    wave.addColorStop(.78, "#ffdfb900");
    wave.addColorStop(.95, "#fff2ccb0");
    wave.addColorStop(1, "#fffde600");
    c.save();
    c.globalAlpha = (1 - f) ** 1.3;
    c.fillStyle = wave;
    c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    c.restore();
    glow(0, 0, radius * (.71 + f), "#ffb23e", (1 - f) ** 2);
  }
  // Ballistic chips cast shadows at the ground projection, then settle.
  for (let i = 0; i < 104; i++) {
    const a = random() * Math.PI * 2;
    const duration = .38 + 1.48 * random();
    const p = Math.min(1, age / duration);
    const range = radius * (.18 + .77 * random()) * p;
    const x = range * Math.cos(a), y = range * Math.sin(a);
    const z = duration * duration * 96 * p * (1 - p);
    const r = .6 + random() ** 2 * 3.3;
    if (age > 3) continue;
    c.save();
    c.globalAlpha = Math.min(1, 3 - age);
    oval(x, y, r * 1.32, r * .58, "#281b184d");
    c.translate(x, y - z);
    c.rotate(a + 8 * p);
    const hot = p < .83 && i % 3 === 0;
    if (hot) glow(0, 0, 4 * r, "#fb7926", .8);
    poly(hot ? "#ffdf8a" : "#48352b", -r, 0, -.3*r, -r, r, -.46*r, .76*r, r, -.84*r, .47*r);
    poly(hot ? "#ff8433" : "#947358", -r, 0, -.3*r, -r, r, -.46*r);
    c.restore();
  }
  for (let i = 0; i < 82; i++) {
    const a = random() * Math.PI * 2;
    const high = i < 24;
    const progress = 1 - Math.exp(-age * (high ? .96 : 2.35));
    const spread = (high ? .21 : .39 + .46 * random()) * radius * progress;
    const rise = (high ? 74 + 53 * random() : 14 * random()) * progress;
    const size = 8 + progress * (31 + random() * 59) + age * 6;
    const strength = Math.min(1, age * 9) * Math.max(0, 1 - age / (high ? 10 : 5)) ** 2;
    plume(dustTile, Math.cos(a) * spread + age * 9, Math.sin(a) * spread - rise - age * 5,
      size, strength * .53, a + age * .19);
  }
  if (age < .75) glow(0, -age * 40, 85, "#ff9f38", (1 - age / .75) ** 2);
}

// Only the public warning outline is drawn above exploration.
function eventSurface(e) {
  if (!e || e.phase === "Recovery") return;
  const reduced = reduceWeather(), age = eventAge(e);
  c.save();
  c.beginPath();
  c.rect(0, 0, W, H);
  c.clip();
  const [x, y, w, h] = e.zone || [leftEdge + W / 2, topEdge + H / 2, W / 2, H / 2];
  c.translate(x - leftEdge, y - topEdge);
  if (e.event === "Meteorite") {
    if (age >= 0 && !renderer) {
      const fill = c.createRadialGradient(0, 0, 0, 0, 0, w);
      fill.addColorStop(0, age < 4 ? "#ea8431" : "#342923");
      fill.addColorStop(.25, "#2c211e");
      fill.addColorStop(.35, "#84694e");
      fill.addColorStop(.78, "#35262200");
      c.fillStyle = fill;
      c.fillRect(-w, -h, w * 2, h * 2);
    }
    if (!reduced) {
      meteorEntry(age, siteRandom(x, y));
      if (age >= 0) meteorImpact(age, w, siteRandom(y, x));
    }
  } else if (e.phase === "Active") {
    const tint = { Flood: "#325d69a8", Ice: "#b9dbe5ad", Drought: "#d1914144" }[e.event];
    if (tint && !renderer) {
      if (e.event === "Drought") {
        c.fillStyle = tint;
        c.fillRect(-w, -h, w * 2, h * 2);
      } else {
        const ice = e.event === "Ice";
        if (!ice) c.rotate(Math.PI / 2);
        const radius = ice ? w : h, length = ice ? h : w;
        const band = c.createLinearGradient(-radius-30,0,radius+30,0);
        const clear = tint.slice(0,7)+"00";
        const falloff = Math.min(.45,38/(radius+30));
        for (const [stop,color] of [[0,clear],[falloff,tint],[1-falloff,tint],[1,clear]])
          band.addColorStop(stop,color);
        c.fillStyle = band;
        c.globalAlpha *= clamp(Math.min(age,30-age),0,1);
        for (let row=-length; row<length; row+=3) {
          const d = ice ? y+row : x-row;
          const offset = 21*Math.sin(d*.018)+11*Math.sin(d*.042)+5*Math.sin(d*.097);
          c.save();
          c.translate(offset,row);
          c.fillRect(-radius-30,0,radius*2+60,3);
          c.restore();
        }
      }
    }
    if (e.event === "Drought" && !reduced) {
      dustTile ??= dustStamp();
      const random = siteRandom(739, 84);
      for (let i = 0; i < 36; i++) {
        const dx = (random() * W + age * (12 + random() * 13)) % W - w;
        const dy = random() * H - h;
        plume(dustTile, dx, dy, 115 + random() * 118, .26 * Math.min(1, age, 30-age), i);
      }
    }
  }
  c.restore();
}

function drawFrontier(ctx, miniature) {
  const {seasonalFord, outlook} = state.info;
  const k = miniature ? mini.width / W : scale;
  ctx.save();
  if (seasonalFord && outlook?.event === "Flood" && outlook.phase !== "Recovery") {
    const active = outlook.phase === "Active";
    const [x, y] = atlas.river.decks[0][1];
    const size = (miniature ? 4 : 10) / k;
    ctx.strokeStyle = active ? "#ff795d" : "#ffdb70";
    ctx.lineWidth = (miniature ? 2 : 4) / k;
    ctx.beginPath();
    ctx.moveTo(x-size,y-size);
    ctx.lineTo(x+size,y+size);
    ctx.moveTo(x-size,y+size);
    ctx.lineTo(x+size,y-size);
    ctx.stroke();
    if (!miniature && scale > .38)
      label(x, y-30/k, active ? "Ford closed" : "Flood warning", ctx.strokeStyle);
  }
  for (const ruin of visibleRuins(state.info)) {
    if(restoredFortress(ruin)) continue;
    ctx.save();
    const [x,y] = ruin.pos;
    const gold = ruin.claimed ? "#b1b1a1" : ruin.guard ? "#ff8765" : "#ffdc77";
    if (miniature) {
      ctx.translate(x,y);
      ctx.rotate(Math.PI/4);
      ctx.fillStyle = gold;
      ctx.fillRect(-3/k,-3/k,6/k,6/k);
      ctx.strokeStyle = "#282219";
      ctx.lineWidth = 1/k;
      ctx.strokeRect(-3/k,-3/k,6/k,6/k);
    } else {
      ctx.translate(x,y);
      if (!renderer && Math.abs(cx-x)*scale<innerWidth/2+80*scale && Math.abs(cy-y)*scale<innerHeight/2+80*scale) paintRuin(ctx, ruin);
      if ((hover && overRuin(ruin, ...pointer)) ||
          (scale > .65 && selected && inspect()?.kind === "d" && Math.hypot(x-inspect().x,y-inspect().y)<250)) {
        const height = renderer ? .79*relief(x,y) : 0;
        label(0, -62-height-43/k, ruinDetails(ruin)[0]+(ruin.guard?" · Guarded":""), gold);
        label(0, -62-height-14/k, ruinCaption(ruin), gold);
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
