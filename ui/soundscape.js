// Recorded ambience and short positional cues. The caller supplies only the
// player's observed snapshot, never the full simulation or scouting memory.
function createSoundscape(ctx, buffer, mix) {
  const clips = /* field recordings */ null;
  const beds = new Map();
  const active = new Map();
  const cooldown = new Map();
  let serial = 0,
    nextMix = 0;

  function sourceFor(name) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const [start, span] = clips[name];
    source.loopStart = start;
    source.loopEnd = start + span;
    return source;
  }
  function bed(name, level, pan = 0, rate = 1, cutoff = 16000) {
    let track = beds.get(name);
    if (!track) {
      if (!level) return;
      const source = sourceFor(name);
      const volume = ctx.createGain(),
        stereo = ctx.createStereoPanner();
      volume.gain.value = 0;
      source.loop = true;
      const air = ctx.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = Math.min(cutoff, ctx.sampleRate / 2);
      source.playbackRate.value = rate;
      source.connect(air).connect(volume).connect(stereo).connect(mix.ambience);
      source.start(0, source.loopStart);
      track = { volume, stereo, air, source };
      beds.set(name, track);
    }
    if (
      Math.abs((track.level ?? 0) - level) > 0.002 ||
      (level === 0 && track.level !== 0)
    ) {
      track.volume.gain.setTargetAtTime(
        level,
        ctx.currentTime,
        level ? 0.8 : 0.32,
      );
      track.level = level;
    }
    if (rate !== track.rate || cutoff !== track.cutoff) {
      track.air.frequency.setTargetAtTime(
        Math.min(cutoff, ctx.sampleRate / 2),
        ctx.currentTime,
        0.4,
      );
      track.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.65);
      track.rate = rate;
      track.cutoff = cutoff;
    }
    if (pan !== track.pan) {
      track.stereo.pan.setTargetAtTime(pan, ctx.currentTime, 0.35);
      track.pan = pan;
    }
  }
  function environment(g, scene) {
    if (!g || inMenu || g.result) {
      for (const name of beds.keys()) bed(name, 0);
      nextMix = 0;
      return;
    }
    if (ctx.currentTime < nextMix) return;
    nextMix = ctx.currentTime + 0.25;
    const front = g.info.weather?.find((f) => {
      if (!f) return false;
      const t = weatherAge(f, cx);
      return t >= 0 && t < f.duration;
    });
    const event = g.info.outlook;
    const local =
      event?.phase === "Active" &&
      (!event.zone ||
        (Math.abs(event.zone[0] - cx) <= event.zone[2] &&
          Math.abs(event.zone[1] - cy) <= event.zone[3]))
        ? event.event
        : null;
    const rain = front?.kind === "Rain",
      snow = front?.kind === "Snow",
      fog = front?.kind === "Fog",
      storm = rain || snow || front?.kind === "Wind";
    const cold = snow || local === "Ice";
    const gust = 0.85 + 0.15 * Math.sin(ctx.currentTime * 1.3 + cx / 510);
    const wind =
      front?.kind === "Wind"
        ? 0.42
        : rain
          ? 0.25
          : cold
            ? 0.24
            : local === "Drought"
              ? 0.18
              : fog
                ? 0.09
                : 0.045;
    const daylight = g.time % atlas.cycleSeconds < atlas.daySeconds;
    const quiet = scene === "battle" ? 0.28 : 1;
    const near = Math.min(1, scale / 0.95) * quiet;
    let trees = 0;
    for (const [x, y] of g.groves) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < 460 && inSight(x, y)) trees = Math.max(trees, 1 - d / 460);
    }
    const bank = g.size ? null : river(cy);
    const distance = bank === null ? Infinity : Math.abs(bank - cx);
    const water =
      bank !== null && distance < 380 && inSight(bank, cy)
        ? 1 - distance / 380
        : 0;
    const flood = local === "Flood";
    bed(
      "river",
      near * Math.max(0.31 * water, flood ? 0.43 : 0),
      water ? Math.tanh((bank - cx) / 200) : 0,
      flood ? 0.75 : 1,
    );
    bed(
      "wind",
      quiet * wind * gust,
      Math.tanh((front?.wind || 0) / 100),
      cold ? 1.24 : fog ? 0.72 : 1,
      fog ? 620 : cold ? 3100 : 16000,
    );
    // Slow and soften the patter to leave just a hush under drifting snow.
    bed(
      "rain",
      quiet * (rain ? 0.46 : snow ? 0.17 : 0),
      0,
      snow ? 0.64 : 1,
      snow ? 1500 : 16000,
    );
    bed(
      "birds",
      daylight && !storm
        ? (local === "Forest" ? 0.46 : 0.32) * near * trees
        : 0,
      0,
      1,
      fog ? 1800 : 16000,
    );
    bed(
      "night",
      !daylight && !storm && inSight(cx, cy) ? 0.19 * near : 0,
      0,
      1,
      fog ? 1500 : 16000,
    );
  }

  function position(x, y) {
    const dx = ((x - cx) * scale) / innerWidth,
      dy = ((y - cy) * scale) / innerHeight;
    if (!(Math.abs(dx) < 0.55 && Math.abs(dy) < 0.55)) return;
    return {
      pan: Math.max(-1, Math.min(1, dx * 2)),
      weight: Math.min(1, scale) / (1 + 4 * (dx * dx + dy * dy)),
    };
  }
  function hit(name, pos, level, delay = 0, rate = 1, span = null) {
    if (!pos) return;
    // A busy frame can delay ended callbacks beyond the actual sample.
    for (const [node, until] of active)
      if (until <= ctx.currentTime) active.delete(node);
    if (active.size >= 10) return;
    const source = sourceFor(name);
    const volume = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    volume.gain.value = pos.weight * level * 1.3;
    stereo.pan.value = pos.pan;
    source.playbackRate.value = rate;
    source.connect(volume).connect(stereo).connect(mix.effects);
    source.onended = () => active.delete(source);
    const start = ctx.currentTime + 0.008 + delay;
    const duration = span ?? clips[name][1] / rate;
    let offset = clips[name][0];
    if (span) {
      // Take different slices of the field recordings with soft edges.
      offset += (clips[name][1] - span * rate) * ((serial++ % 7) / 7);
      const gain = volume.gain,
        peak = gain.value;
      gain.setValueAtTime(0, start);
      gain.linearRampToValueAtTime(peak, start + span * 0.25);
      gain.linearRampToValueAtTime(0, start + span);
    }
    active.set(source, start + duration);
    source.start(start, offset, duration * rate);
  }
  function launches(before, g) {
    const previous = before.info.launches || [];
    for (const m of g.info.launches || []) {
      const same = previous.some(
        (p) => p.side === m.side && p.impact === m.impact,
      );
      if (!same && m.from && m.impact > g.time) {
        const silo = position(...m.from);
        hit("hammer2", silo, 0.48, 0, 0.55);
        hit("cannon", silo, 0.58, 0.27, 0.67);
        hit("wind", silo, 0.8, 0.3, 1.65, 1.6);
      }
      if (before.time < m.impact && g.time >= m.impact) {
        const pos = position(...m.target);
        hit("blast", pos, 0.78, 0, 0.69);
        hit("cannon", pos, 0.7, 0.1, 0.51);
      }
    }
    const beam = g.info.orbit?.strike;
    if (!beam) return;
    const pos = position(...beam.target);
    if (
      beam.impact !== before.info.orbit?.strike?.impact &&
      beam.impact > g.time
    )
      hit("laser", pos, 0.55, 0, 0.64);
    if (before.time < beam.impact && g.time >= beam.impact) {
      hit("laser", pos, 0.6, 0, 1.35);
      hit("blast", pos, 0.45, 0.08, 0.86);
    }
  }
  function collapse(x, y, delay) {
    const pos = position(x, y);
    if (!pos || !ready("collapse", 0.55)) return;
    const at = delay / Number($("speed").value);
    hit("crack", pos, 0.48, at, 0.54);
    hit("stone", pos, 0.6, at + 0.1, 0.55);
    hit("blast", pos, 0.33, at + 0.23, 0.6);
  }
  function movement(before, g) {
    if (!g.units.length || !ready("travel", 0.2)) return;
    const last = new Map(before.units.map((u) => [u.id, u]));
    const closest = new Map();
    for (const u of g.units) {
      const old = last.get(u.id);
      if (!old || old.inside || u.inside || (u.x === old.x && u.y === old.y))
        continue;
      const pos = position(u.x, u.y);
      if (!pos) continue;
      const form = troopFor(u.kind)?.form;
      const type = "ôõöøûý".includes(u.kind)
        ? "air"
        : "òó÷ùúü·".includes(u.kind)
          ? "wake"
          : form?.startsWith("horse")
            ? "hoof"
            : form === "tank" || form === "rocket"
              ? "tracks"
              : null;
      if (type && pos.weight > (closest.get(type)?.weight ?? 0))
        closest.set(type, pos);
    }
    for (const [type, pos] of closest) {
      if (active.size >= 5 || !ready(type, type === "hoof" ? 0.61 : 1.05))
        continue;
      if (type === "hoof") {
        hit("hammer2", pos, 0.22, 0, 0.65);
        hit("hammer2", pos, 0.15, 0.13, 0.77);
        hit("grass", pos, 0.12, 0.18, 0.91);
      } else if (type === "tracks") {
        hit("stone", pos, 0.28, 0, 0.55);
        hit("mine", pos, 0.12, 0.25, 0.64);
      } else if (type === "wake") hit("river", pos, 0.48, 0, 1.35, 1.1);
      else hit("wind", pos, 0.53, 0, 1.8, 1.25);
    }
  }
  function ready(channel, interval) {
    if (ctx.currentTime < (cooldown.get(channel) ?? 0)) return false;
    cooldown.set(channel, ctx.currentTime + interval);
    return true;
  }
  function order(x, y) {
    if (ready("order", 0.12)) hit("order", position(x, y), 0.42);
  }
  const weapons = {
    melee: "blade",
    stone: "stone",
    arrow: "bow",
    bolt: "bow",
    fireArrow: "bow",
    boulder: "stone",
    musket: "musket",
    rifle: "rifle",
    burst: "rifle",
    cannon: "cannon",
    shell: "cannon",
    rocket: "cannon",
    bomb: "blast",
    laser: "laser",
    rail: "laser",
    plasma: "laser",
    pulse: "laser",
  };
  function volley(strikes) {
    let count = 0;
    for (const [from, to, shot] of strikes) {
      const weapon = shot?.weapon,
        name = weapons[weapon];
      if (!name) continue;
      const origin = position(...from),
        target = position(...to);
      if (!origin && !target) continue;
      if (!ready("shot-" + name, 0.18)) continue;
      const delay = count * 0.045,
        rate = 0.93 + (serial++ % 5) * 0.035;
      if (name === "bow" || name === "cannon") {
        hit(name, origin, 0.55, delay, rate);
        hit(
          name === "bow" ? "arrow" : "blast",
          target,
          0.42,
          delay + ballistics[weapon][0] / Number($("speed").value),
          rate,
        );
      } else if (name === "rifle" || name === "musket" || name === "laser") {
        hit(name, origin, 0.49, delay, rate);
        if (weapon === "burst")
          hit(name, origin, 0.35, delay + 0.084, rate * 1.04);
      } else hit(name, target, 0.46, delay, rate);
      if (++count === 3) break;
    }
  }
  // The nearest worker represents each trade. Rotate between trades so a
  // permanent farm beside the camera cannot silence the rest of the town.
  const jobs = {
    Building: ["hammer", "hammer2"],
    Repairing: ["hammer", "crack"],
    Retrofitting: ["mine", "hammer"],
    "Maintaining bridge": ["hammer2", "hammer"],
    "Deploying bridge": ["hammer", "crack"],
    "Cutting timber": ["axe", "axe2", "axe3"],
    "Quarrying stone": ["stone", "mine"],
    "Mining gold": ["mine"],
    "Mining iron": ["mine"],
    "Gathering food": ["grass"],
    "Gathering herbs": ["grass"],
    Hunting: ["bow"],
  };
  const heard = new Map();
  function labor(workers, timber) {
    if (!ready("labor", 0.26)) return;
    const nearest = new Map();
    for (const w of workers) {
      if (w.side || w.inside || w.load || w.route.length || !jobs[w.job])
        continue;
      if (w.job === "Repairing" && timber === 0) continue;
      const pos = position(w.x, w.y);
      if (pos && pos.weight > (nearest.get(w.job)?.weight ?? 0))
        nearest.set(w.job, pos);
    }
    const trades = [...nearest.keys()].sort(
      (a, b) =>
        (heard.get(a) ?? -1) - (heard.get(b) ?? -1) ||
        Number(b === "Building") - Number(a === "Building") ||
        nearest.get(b).weight - nearest.get(a).weight,
    );
    let count = 0;
    for (const job of trades) {
      const build = job === "Building",
        pos = nearest.get(job);
      if (!ready(job, build ? 0.72 : job === "Hunting" ? 2.6 : 1.15)) continue;
      heard.set(job, ctx.currentTime);
      const delay = count * 0.16,
        rate = 0.94 + (serial++ % 5) * 0.03;
      const cues = jobs[job];
      if (job === "Cutting timber") {
        hit(cues[serial % 3], pos, 0.52, delay, rate);
        if (serial % 2) hit("crack", pos, 0.23, delay + 0.08, rate);
      } else if (job === "Mining gold") {
        hit("stone", pos, 0.28, delay, rate);
        hit("mine", pos, 0.4, delay + 0.07, rate * 1.42);
      } else if (job === "Mining iron") {
        hit("mine", pos, 0.52, delay, rate * 0.76);
        hit("mine", pos, 0.24, delay + 0.32, rate * 0.82);
      } else if (job === "Hunting") {
        hit("bow", pos, 0.32, delay, rate);
        hit("grass", pos, 0.28, delay + 0.24, rate);
      } else {
        hit(
          cues[0],
          pos,
          build ? 0.65 : 0.44,
          delay,
          rate * (job === "Gathering herbs" ? 1.32 : 1),
        );
        if (cues[1])
          hit(
            cues[1],
            pos,
            build ? 0.48 : 0.26,
            delay + (build ? 0.22 : 0.13),
            rate * 1.06,
          );
      }
      if (++count === 2) break;
    }
  }
  function changes(before, g) {
    movement(before, g);
    const event = g.info.outlook;
    if (event?.phase === "Active" && before.info.outlook?.phase !== "Active") {
      const [x, y, w, h] = event.zone || [cx, cy, 0, 0];
      const pos = position(x, y);
      if (event.event === "Meteorite") {
        hit("blast", pos, 0.72, 0, 0.72);
        hit("cannon", pos, 0.44, 0.11, 0.6);
      } else if (
        event.event === "Ice" &&
        Math.abs(x - cx) <= w &&
        Math.abs(y - cy) <= h
      ) {
        hit("crack", position(cx, cy), 0.45, 0, 0.6);
        hit("crack", position(cx, cy), 0.23, 0.34, 0.84);
      } else if (event.event === "Depletion") {
        hit("stone", pos, 0.36, 0, 0.6);
      }
    }
    // A complete gathering stroke can fit between two observed frames at 4×.
    // Use the first loaded frame as a fallback, never the trip home.
    const workers = new Map(
      before.workers.filter((w) => !w.side).map((w) => [w.id, w]),
    );
    for (const w of g.workers) {
      const old = workers.get(w.id);
      if (w.side || !old || w.inside || !w.load || old.load || !w.gathering)
        continue;
      const pos = position(w.x, w.y);
      if (!pos || !ready("pickup", 0.35)) continue;
      if (w.load.resource === "timber") hit("crack", pos, 0.31, 0, 0.84);
      else if (w.load.resource === "food") hit("grass", pos, 0.27, 0, 1.18);
      else hit("stone", pos, 0.29, 0, w.load.resource === "gold" ? 1.28 : 0.82);
    }
    const building = new Set(
      before.sites.filter((b) => !b.side && b.work < 100).map((b) => b.id),
    );
    if (!building.size) return;
    for (const b of g.sites) {
      if (b.side || b.work !== 100 || !building.has(b.id)) continue;
      const pos = position(b.x, b.y);
      if (pos && ready("complete", 0.6)) {
        hit("hammer2", pos, 0.62);
        hit("hammer", pos, 0.5, 0.17, 0.78);
        break;
      }
    }
  }
  function reset() {
    for (const s of active.keys()) s.stop();
    active.clear();
    cooldown.clear();
    heard.clear();
    nextMix = 0;
  }
  return {
    environment,
    order,
    volley,
    labor,
    changes,
    launches,
    collapse,
    reset,
  };
}
