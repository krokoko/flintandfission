// Camera-local forecast. The simulation supplies both edges so the countdown
// can switch to the next front as soon as this one leaves the camera.
function weatherAge(f, x) {
  return Math.fround(Math.fround(Math.fround(f.edge) - Math.round(x)) / Math.fround(f.velocity));
}
function weatherSight(pair, x) {
  if (!pair) return 1;
  const age = weatherAge(pair[0], x);
  return age >= 0 && age < pair[0].duration ? pair[0].sight / 100 : 1;
}
function weatherIcon(canvas, kind) {
  if (canvas.dataset.kind === kind) return;
  canvas.dataset.kind = kind;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#dff6ff";
  const line = (x, y, dx, dy) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  };
  if (kind === "Wind") {
    for (const [x, y, r] of [
      [36, 21, 7],
      [48, 34, 8],
      [30, 46, -7],
    ]) {
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(x, y);
      ctx.bezierCurveTo(x + 2 * r * Math.sign(r), y, x + Math.abs(r), y - 3 * r, x - 2, y - 1.4 * r);
      ctx.stroke();
    }
    return;
  }
  ctx.beginPath();
  ctx.moveTo(16, 35);
  ctx.bezierCurveTo(1, 35, 2, 15, 17, 16);
  ctx.bezierCurveTo(23, -2, 45, 4, 46, 20);
  ctx.bezierCurveTo(60, 17, 63, 35, 48, 35);
  ctx.closePath();
  ctx.fillStyle = "#7695a8";
  ctx.fill();
  ctx.stroke();
  if (kind === "Fog") {
    line(8, 45, 39, 0);
    line(18, 55, 37, 0);
  } else
    for (const x of [16, 33, 50]) {
      if (kind === "Rain") line(x, 44, -5, 12);
      else
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI) / 3,
            dx = 5 * Math.cos(a),
            dy = 5 * Math.sin(a);
          line(x - dx, 50 - dy, 2 * dx, 2 * dy);
        }
    }
}
function localForecast(pair) {
  const card = $("forecast");
  card.hidden = !pair;
  if (!pair) return;
  const x = clamp(cx, leftEdge, leftEdge + W);
  const f = weatherAge(pair[0], x) >= pair[0].duration ? pair[1] : pair[0];
  const age = weatherAge(f, x);
  const title =
    "Center · " +
    f.kind +
    (age < 0
      ? " in " + Math.max(1, Math.ceil(-age - 0.00001)) + "s"
      : " · " + Math.max(1, Math.ceil(f.duration - age - 0.00001)) + "s left");
  const stats = [
    vision ? "Sight −" + (100 - f.sight) + "%" : "Revealed",
    f.speed === 100 ? "Normal pace" : "Pace −" + (100 - f.speed) + "%",
    (f.wind > 0 ? "→ " : "← ") + Math.abs(f.wind) + " km/h",
  ].join(" · ");
  weatherIcon(card.firstElementChild, f.kind);
  for (const [el, value] of [
    [card.querySelector("b"), title],
    [card.querySelector("span"), stats],
  ])
    if (el.textContent !== value) el.textContent = value;
}
function drawWeatherStrip(ctx, mini) {
  const f = state.info.weather?.[0];
  if (!f) return;
  const k = mini.width / W,
    x = (f.edge - leftEdge) * k;
  ctx.save();
  ctx.fillStyle = "#c4e8ff44";
  ctx.fillRect(x, 0, -f.duration * f.velocity * k, mini.height);
  ctx.fillStyle = "#ebfafebe";
  ctx.fillRect(x, 0, Math.sign(f.velocity), mini.height);
  ctx.restore();
}
const quietWeather = matchMedia("(prefers-reduced-motion: reduce)");
function reduceWeather() {
  const mode = $("weatherEffects").value;
  return mode === "reduced" || (mode === "auto" && quietWeather.matches);
}
// Soften the far bank at field distances. Leave the overview and close inspections clear.
function aerialPerspective() {
  const strength = clamp((scale - .24) / .48, 0, 1) * clamp((2.5 - scale) / 1.4, 0, 1);
  if (!strength) return;
  const depth = Math.max(120, innerHeight - 198) / scale;
  const haze = c.createLinearGradient(0, cy - depth / 2, 0, cy + depth * .28);
  const f=state.info.weather?.[0];
  const sun=f?sunlight(state.time+volleyTime()):1;
  const mist=f?.kind==="Fog" || f?.kind==="Snow";
  const tint=sun<-.2?"93,118,158":sun<.24?"205,182,168":"188,207,220";
  haze.addColorStop(0,"rgba("+tint+",.14)");
  haze.addColorStop(.55,"rgba("+tint+",.045)");
  haze.addColorStop(1, "rgba(192,208,212,0)");
  c.save();
  c.globalAlpha = strength*(mist && weatherSight(state.info.weather,cx)<1?1.35:1);
  c.fillStyle = haze;
  c.fillRect(leftEdge, topEdge, W, H);
  c.restore();
}
// Sunrise, noon, sunset and midnight follow the solar generation clock.
function solarAngle(t) {
  const {daySeconds:day, cycleSeconds:cycle} = atlas;
  const phase = t % cycle;
  return Math.PI * (phase < day ? phase / day - .5 : .5 + (phase-day)/(cycle-day));
}
function sunlight(t) {
  return Math.cos(solarAngle(t));
}

// Keep the grade below fog of war and all tactical labels. Multiply cools
// shade without lifting black levels. Warm light peaks near the horizon.
function daylight(t, w, h, reduced) {
  const sun=sunlight(t), west=Math.sin(solarAngle(t));
  const twilight=(1-sun*sun)**3, night=clamp((.24-sun)/.92,0,1);
  const strength=reduced?.35:1;
  c.save();
  c.globalCompositeOperation="multiply";
  c.globalAlpha=strength*(.035+.18*twilight+.69*night);
  c.fillStyle="#405989";
  c.fillRect(0,0,w,h);
  // The sun sets on the right and rises on the left. Retain blue fill
  // opposite the light instead of washing the entire field in orange.
  const horizon=w*(.5+.5*west);
  const sky=c.createLinearGradient(horizon,0,w-horizon,h*.82);
  sky.addColorStop(0,west>0?"#ff9d42":"#ffce98");
  sky.addColorStop(.55,west>0?"#c75d29":"#c9938c");
  sky.addColorStop(1,"#354975");
  c.globalCompositeOperation="screen";
  c.globalAlpha=strength*(.018*(1-night)+twilight*(west>0?.25:.17));
  c.fillStyle=sky;
  c.fillRect(0,0,w,h);
  if(!reduced && sun>-.35){
    cloudTile ??= cloudDensity();
    if(!shadowTile){
      shadowTile=document.createElement("canvas");
      shadowTile.width=shadowTile.height=256;
      const brush=shadowTile.getContext("2d");
      brush.drawImage(cloudTile,0,0);
      brush.globalCompositeOperation="source-in";
      brush.fillStyle="#304367";
      brush.fillRect(0,0,256,256);
    }
    c.globalCompositeOperation="multiply";
    for(const [width,height,speed,weight] of [[860,510,8,.28],[427,284,11,.11]]){
      const shadow=c.createPattern(shadowTile,"repeat");
      shadow.setTransform(new DOMMatrix().translate(w/2-(cx-t*speed)*scale,
        (h-74)/2-(cy-t*2)*scale).scale(width*scale/256,height*scale/256));
      c.globalAlpha=weight*clamp((sun+.35)*1.35,0,1);
      c.fillStyle=shadow;
      c.fillRect(0,0,w,h);
    }
  }
  c.restore();
}

let smokeTile, coalTile;
function smokeStamp(coal=false) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 80;
  const brush = tile.getContext("2d");
  cloudTile ??= cloudDensity();
  brush.drawImage(cloudTile, 61, 70, 96, 96, 0, 0, 80, 80);
  brush.globalCompositeOperation = "source-in";
  const falloff = brush.createRadialGradient(40, 40, 0, 40, 40, 40);
  falloff.addColorStop(0, coal ? "#49433e" : "#eee7d9");
  falloff.addColorStop(.48, coal ? "#71675ba0" : "#d1cec5a0");
  falloff.addColorStop(1, "#babdc000");
  brush.fillStyle = falloff;
  brush.fillRect(0, 0, 80, 80);
  return tile;
}

function chimneySmoke(f, t, w, h) {
  if (!renderer?.vents.length || scale < .8) return;
  smokeTile ??= smokeStamp();
  c.save();
  for (const [x, y, z, homeX, homeY, source] of renderer.vents) {
    if (!inSight(homeX, homeY)) continue;
    const u = w / 2 + (x - cx) * scale, v = (h - 74) / 2 + (y - .79 * z - cy) * scale;
    const age = f ? ((f.edge - x) / f.velocity + elapsed) / f.duration : 0;
    const inside = clamp(6 * Math.min(age, 1 - age), 0, 1);
    const wind = 6 + inside * ((f?.wind ?? 0) - 6);
    const coal=source==="coal", cooling=source==="cooling", steam=source==="steam" || cooling;
    const phase = .031 * homeX + .089 * homeY + (coal || cooling ? x*.027 : 0);
    if(coal) coalTile ??= smokeStamp(true);
    if (source && !coal && !steam) {
      const distance=(source==="forge" ? 5 : source==="smoker" ? 7 : 11)*scale;
      const center=v+z*.12*scale;
      const glow=c.createRadialGradient(u,center,0,u,center,distance);
      glow.addColorStop(0,"#ffaf48");
      glow.addColorStop(1,"#e4621400");
      c.globalAlpha=.43+.05*Math.sin(t*9+phase);
      c.fillStyle=glow;
      c.fillRect(u-distance,center-distance,2*distance,2*distance);
    }
    // The hot bar gives off light. Smoke comes from the flue.
    if(source==="forge") continue;
    // The release time determines each wisp's path. No emitter state
    // survives a pause, a camera change or the removal of a house.
    for (let i = 0; i < 13; i++) {
      const life = (t * (cooling ? .38 : steam ? .88 : .34) + phase + i / 13) % 1;
      const a = life < 0 ? life + 1 : life;
      const size = (cooling ? 27+35*a : 4+26*a) * scale * (cooling ? 1 : steam ? .52 : coal ? 1.18 : source ? .76 : 1);
      const curl = Math.sin(phase + 2 * t - 8 * a) * a * 4;
      const dx = wind * a * a * 1.25 + curl;
      const dy = a * ((cooling ? 48 : steam ? 18 : coal ? 45 : 34) - .23 * Math.abs(wind)) + a * Math.sin(phase + t + a * 5);
      c.globalAlpha = (source==="hearth" ? .22 : cooling ? .82 : coal ? .68 : .43) * (1 - a) ** 1.6 * Math.min(1, a * 22);
      c.drawImage(coal ? coalTile : smokeTile, u + dx * scale - size / 2, v - dy * scale - size / 2, size, size);
    }
  }
  c.restore();
}

function drawWeather(screen) {
  localForecast(state.info.weather);
  const f = state.info.weather?.[0];
  if (!f && !renderer?.vents.length) return;
  const reduced = reduceWeather();
  const dt = reduced ? 0 : elapsed;
  const t = state.time + state.phase / 10 + dt;
  const w = innerWidth,
    h = innerHeight;
  c.save();
  // Clip in map coordinates, then draw in CSS pixels at the display scale.
  c.beginPath();
  c.rect(0, 0, W, H);
  c.clip();
  c.setTransform(screen);
  if (f) daylight(t, w, h, reduced);
  if (!reduced) chimneySmoke(f, t, w, h);
  if (!f) {
    c.restore();
    return;
  }
  const edge = w / 2 + (f.edge + f.velocity * dt - cx) * scale,
    tail = edge - f.duration * f.velocity * scale;
  const left = Math.max(0, Math.min(edge, tail)-45*scale),
    right = Math.min(w, Math.max(edge, tail)+45*scale);
  if (right > left) {
    c.beginPath();
    c.rect(left, 0, right - left, h);
    c.clip();
    weatherClouds(f, reduced ? 0 : t, w, h, edge, tail, reduced);
    if (!reduced && f.kind !== "Fog") weatherParticles(f, t, w, h, edge, tail);
  }
  c.restore();
}

// A periodic density field lets the camera cross tile seams without a jump.
// Generate it once, then advect two differently stretched layers with the wind.
let cloudTile, cloudLayer, cloudMask, shadowTile;
function cloudDensity() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const brush = tile.getContext("2d"), image = brush.createImageData(256, 256);
  const random = siteRandom(31, 57), field = new Float32Array(256 * 256);
  const smooth = x => x * x * (3 - 2 * x);
  for (let n = 4; n <= 128; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, random);
    const at = (x, y) => grid[(y % n) * n + x % n];
    for (let i = 0; i < field.length; i++) {
      const u = (i % 256) * n / 256, v = (i >> 8) * n / 256;
      const x = Math.floor(u), y = Math.floor(v);
      const a = smooth(u - x), b = smooth(v - y);
      const top = at(x, y) * (1 - a) + at(x + 1, y) * a;
      const bottom = at(x, y + 1) * (1 - a) + at(x + 1, y + 1) * a;
      field[i] += (top * (1 - b) + bottom * b - .5) * 2 / Math.sqrt(n);
    }
  }
  image.data.fill(255);
  field.forEach((v, i) => image.data[i * 4 + 3] = 255 * smooth(clamp(.46 + v, 0, 1)));
  brush.putImageData(image, 0, 0);
  return tile;
}

// Follow the same world-space bends as the precipitation shader.
function stormDrift(y,edge,w,h) {
  const row=cy+(y-(h-74)/2)/scale, lead=cx+(edge-w/2)/scale;
  return scale*(31*Math.sin(.012*row+.002*lead)+14*Math.sin(.033*row-.005*lead));
}
function weatherClouds(f, t, w, h, edge, tail, reduced) {
  cloudTile ??= cloudDensity();
  cloudLayer ??= document.createElement("canvas");
  const layer = cloudLayer, width = Math.ceil(w / 3), height = Math.ceil(h / 3);
  if (layer.width !== width || layer.height !== height) {
    layer.width = width;
    layer.height = height;
  }
  const brush = layer.getContext("2d");
  const fog = f.kind === "Fog", wind = f.kind === "Wind";
  brush.clearRect(0, 0, width, height);
  brush.save();
  brush.scale(width / w, height / h);
  brush.fillStyle = "rgba(255,255,255,.22)";
  brush.fillRect(0, 0, w, h);
  for (const k of [1, .57]) {
    const size = scale * 470 * k;
    const pattern = brush.createPattern(cloudTile, "repeat");
    const x = w / 2 - (cx - t * f.wind * (wind ? .92 : .36) / k) * scale;
    const y = (h - 74) / 2 - (cy - 53 / k - 3 * t * k) * scale;
    pattern.setTransform(new DOMMatrix().translate(x, y)
      .scale(size / 256, size * (wind ? .14 : fog ? .38 : .75) / 256));
    brush.fillStyle = pattern;
    brush.globalAlpha = k === 1 ? .83 : .46;
    brush.fillRect(0, 0, w, h);
  }
  brush.globalAlpha = 1;
  brush.globalCompositeOperation = "source-in";
  cloudMask ??= document.createElement("canvas");
  if (cloudMask.width !== width || cloudMask.height !== height) {
    cloudMask.width = width;
    cloudMask.height = height;
  }
  const mask = cloudMask.getContext("2d");
  mask.resetTransform();
  mask.clearRect(0,0,width,height);
  const gradient = mask.createLinearGradient(edge, 0, tail, 0);
  const dark=reduced?0:clamp((.15-sunlight(t))/.95,0,1);
  const day={Rain:0x10243c,Fog:0xdae3df,Snow:0xd3e4f4,Wind:0xe2ca97}[f.kind];
  const night={Rain:0x10243c,Fog:0x7387a0,Snow:0x899eb9,Wind:0x65758b}[f.kind];
  const tint="#"+[16,8,0].map(shift=>{
    const a=(day>>shift)&255, b=(night>>shift)&255;
    return Math.round(a+(b-a)*dark).toString(16).padStart(2,"0");
  }).join("");
  for (const [p, alpha] of [[0,"00"], [.16,"ff"], [.78,"ff"], [1,"00"]])
    gradient.addColorStop(p, tint + alpha);
  mask.fillStyle = gradient;
  // Use whole rows of the low-resolution layer to avoid seams between strips.
  for (let i=0;i<height;i++) {
    const y=i*h/height, offset=stormDrift(y,edge,w,h);
    mask.setTransform(width/w,0,0,1,offset*width/w,i);
    mask.fillRect(-offset,0,w,1);
  }
  brush.drawImage(cloudMask,0,0,w,h);
  brush.restore();
  c.globalAlpha = (reduced ? .5 : 1) * (fog ? .68 : wind ? .13 : .41);
  c.drawImage(layer, 0, 0, w, h);
}

// Sample a fixed distribution at simulation time so pausing, loading and
// moving the camera never regenerate the storm.
const weatherSeeds = (() => {
  const random = siteRandom(197, 99);
  return Array.from({ length: 1600 }, () => [random(), random(), random(), random()]);
})();
function weatherParticles(f, t, w, h, edge, tail) {
  const rain = f.kind === "Rain", snow = f.kind === "Snow";
  const wrap = (v, m) => v - Math.floor(v / m) * m;
  const count = Math.min(weatherSeeds.length, Math.ceil(w * h / (rain ? 1150 : snow ? 2150 : 10900)));
  c.lineCap = "round";
  c.strokeStyle = "#d0e3ed";
  for (let i = 0; i < count; i++) {
    const [u, v, depth, phase] = weatherSeeds[i];
    const k = .38 + depth * depth, a = phase * 6.28;
    const gust = Math.sin(t * 1.7 + 7 * v);
    const speed = rain ? 715 : snow ? 61 : 12;
    const drift = f.wind * (rain ? 7 : snow ? 2 : 4);
    const x = wrap(u * (w + 80) - cx * scale + k * (t * drift +
      (rain ? 0 : 12 * Math.sin(a + t * 2) + 21 * gust)), w + 80) - 40;
    const y = wrap(v * (h + 80) - cy * scale + k * (t * speed +
      (rain ? 0 : Math.cos(a + t * 2.6) * (snow ? 4 : 17))), h + 80) - 40;
    const p = (x - edge - stormDrift(y,edge,w,h)) / (tail - edge);
    const fade = clamp(Math.min(p, 1 - p) * 6, 0, 1);
    if (!fade) continue;
    c.beginPath();
    if (rain) {
      const length = k * (8 + 9 * phase);
      c.globalAlpha = fade * (.08 + .19 * depth);
      c.lineWidth = .45 + .58 * k;
      c.moveTo(x, y);
      c.lineTo(x + length * drift / speed, y + length);
      c.stroke();
    } else {
      const turn = a + t * (3 + depth * 4);
      c.globalAlpha = fade * (.36 + .42 * phase) * (1 - .34 * depth);
      c.fillStyle = snow ? "#f6fcff" : Math.cos(turn) > 0 ? "#c7a15b" : "#6e542f";
      c.ellipse(x, y, k * (snow ? 1.7 : 3.6), k * (.36 + Math.abs(Math.sin(turn))), turn, 0, 2 * Math.PI);
      c.fill();
    }
  }
}
