// Flint & Fission · "Where the banks meet". Six eighth notes per bar.
// Each voicing is bass, inner voices and the top of the harp figure.
// Melody entries are [offset, MIDI pitch, length]. Empty bars leave room
// for the other section or for the sounds of the settlement.
const riverMusic = (() => {
  const samples = /* instrument map */ null;
  const voicing = {
    d: [38, 50, 57, 62, 65],
    c: [36, 48, 55, 60, 64],
    g: [43, 50, 55, 59, 62],
    f: [41, 48, 57, 60, 65],
    a: [45, 52, 57, 60, 64],
    b: [34, 50, 53, 58, 62],
    e: [40, 52, 55, 59, 64],
    s: [45, 52, 57, 62, 64],
    D: [38, 50, 57, 62, 66],
  };
  const phrases = [
    [
      "ddcg",
      [
        [
          [1, 62, 2],
          [3, 69, 2],
          [5, 72, 1],
        ],
        [
          [0, 71, 2],
          [2, 69, 1],
          [3, 65, 3],
        ],
        [
          [0, 64, 2],
          [2, 67, 1],
          [3, 72, 2],
          [5, 71, 1],
        ],
        [
          [0, 69, 2],
          [2, 67, 4],
        ],
      ],
    ],
    [
      "fdsc",
      [
        [
          [0, 69, 4],
          [4, 67, 1],
          [5, 65, 1],
        ],
        [
          [0, 62, 3],
          [4, 57, 2],
        ],
        [
          [0, 64, 2],
          [2, 62, 1],
          [3, 64, 2],
          [5, 69, 1],
        ],
        [[0, 67, 4]],
      ],
    ],
    [
      "bgfd",
      [
        [
          [0, 65, 3],
          [3, 69, 2],
          [5, 72, 1],
        ],
        [
          [0, 74, 3],
          [3, 71, 2],
          [5, 69, 1],
        ],
        [
          [0, 72, 2],
          [2, 69, 1],
          [3, 67, 2],
          [5, 65, 1],
        ],
        [[0, 62, 5]],
      ],
    ],
    [
      "geas",
      [
        [
          [2, 67, 1],
          [3, 71, 3],
        ],
        [
          [0, 76, 3],
          [3, 74, 1],
          [4, 71, 2],
        ],
        [
          [0, 72, 3],
          [3, 69, 3],
        ],
        [
          [0, 64, 2],
          [2, 62, 1],
          [3, 64, 3],
        ],
      ],
    ],
    [
      "dfcg",
      [
        [
          [0, 57, 3],
          [3, 62, 2],
          [5, 64, 1],
        ],
        [
          [0, 65, 3],
          [3, 69, 3],
        ],
        [
          [0, 67, 3],
          [3, 64, 2],
          [5, 60, 1],
        ],
        [[0, 62, 5]],
      ],
    ],
    [
      "dbas",
      [
        [
          [0, 74, 3],
          [3, 69, 3],
        ],
        [
          [0, 70, 2],
          [2, 69, 1],
          [3, 65, 3],
        ],
        [
          [0, 64, 3],
          [3, 60, 2],
          [5, 64, 1],
        ],
        [[0, 62, 5]],
      ],
    ],
    [
      "gdcd",
      [
        [
          [0, 71, 2],
          [2, 69, 1],
          [3, 67, 3],
        ],
        [
          [0, 65, 2],
          [2, 64, 1],
          [3, 62, 2],
          [5, 57, 1],
        ],
        [
          [0, 60, 2],
          [2, 64, 1],
          [3, 67, 3],
        ],
        [[0, 62, 6]],
      ],
    ],
    ["dsca", [[], [], [], []]],
    [
      "dbfg",
      [
        [
          [1, 69, 3],
          [4, 65, 2],
        ],
        [
          [0, 62, 4],
          [5, 65, 1],
        ],
        [
          [0, 69, 2],
          [2, 72, 3],
        ],
        [
          [1, 71, 2],
          [3, 67, 3],
        ],
      ],
    ],
    [
      "ecad",
      [
        [
          [0, 64, 3],
          [3, 67, 2],
        ],
        [
          [1, 72, 3],
          [4, 67, 2],
        ],
        [
          [0, 64, 2],
          [3, 61, 3],
        ],
        [[0, 62, 5]],
      ],
    ],
  ];
  const forms = {
    menu: [0, 1, 2, 3, 4, 0, 5, 6],
    dusk: [8, 9, 7, 8, 6, 9],
    explore: [4, 7, 0, 6, 7, 2, 5, 7, 3, 1, 6, 7],
    build: [0, 4, 1, 6, 3, 2, 5, 6],
    battle: [5, 2, 3, 5, 4, 3, 2, 6],
    victory: [
      [
        "fgDD",
        [
          [
            [0, 65, 2],
            [2, 69, 1],
            [3, 72, 3],
          ],
          [
            [0, 71, 2],
            [2, 69, 1],
            [3, 67, 3],
          ],
          [
            [0, 69, 3],
            [3, 74, 5],
          ],
          [],
        ],
      ],
    ],
    defeat: [
      [
        "bdad",
        [
          [[0, 65, 4]],
          [
            [0, 62, 3],
            [3, 57, 2],
          ],
          [
            [0, 60, 3],
            [3, 52, 3],
          ],
          [[0, 50, 6]],
        ],
      ],
    ],
    draw: [["cgdd", [[[0, 67, 4]], [[0, 62, 4]], [], []]]],
  };
  const endings = new Set(["victory", "defeat", "draw"]);
  const titles = {
    menu: "Where the Banks Meet",
    explore: "Uncharted Water",
    dusk: "Lamps on the Water",
    build: "Raising the Town",
    battle: "Hold the Ford",
    victory: "A New Morning",
    defeat: "Embers",
    draw: "Still Water",
  };
  const buses = ["music", "effects", "ambience"];
  const levels = { master: 75, music: 72, effects: 55, ambience: 32 };
  let muted = false;
  const audioPreferences = "riverbound.sound.v1";
  try {
    const saved = JSON.parse(localStorage.getItem(audioPreferences));
    for (const k of Object.keys(levels))
      if (Number.isInteger(saved?.[k]))
        levels[k] = Math.max(0, Math.min(100, saved[k]));
    muted = saved?.muted === true;
  } catch {}
  let ctx,
    bank,
    mix,
    scene,
    match,
    next,
    bar,
    timer,
    mutedAt,
    failed = false;
  let fightUntil = 0,
    workUntil = 0,
    lastAlert = 0;
  function gain(c, dest, amount) {
    const node = c.createGain();
    node.gain.value = amount;
    node.connect(dest);
    return node;
  }
  function mixer(c) {
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.ratio.value = 5;
    limiter.connect(c.destination);
    const master = gain(c, limiter, 0);
    const out = { master };
    for (const k of buses) out[k] = gain(c, master, levels[k] / 100);
    // A short stereo room shared by the acoustic instruments.
    const hall = c.createConvolver();
    const tail = c.createBuffer(
      2,
      Math.floor(c.sampleRate * 1.65),
      c.sampleRate,
    );
    let seed = 971;
    for (let channel = 0; channel < 2; channel++) {
      const data = tail.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        data[i] = (seed / 2147483648 - 1) * Math.exp((-6 * i) / data.length);
      }
    }
    hall.buffer = tail;
    out.music.connect(hall);
    hall.connect(gain(c, master, 0.28));
    return out;
  }
  function play(c, buffer, dest, name, pitch, at, length, volume, pan = 0) {
    const [base, start, span] = samples[name].reduce((a, b) =>
      Math.abs(pitch - b[0]) < Math.abs(pitch - a[0]) ? b : a,
    );
    const rate = 2 ** ((pitch - base) / 12);
    const sustain = ["bow", "strings", "reed", "horn"].includes(name);
    const duration = Math.min(span / rate, length + (sustain ? 0.19 : 0.5));
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const stereo = c.createStereoPanner();
    stereo.pan.value = pan;
    stereo.connect(dest);
    const voice = gain(c, stereo, 0),
      envelope = voice.gain;
    envelope.setValueAtTime(0, at);
    envelope.linearRampToValueAtTime(volume, at + (sustain ? 0.09 : 0.003));
    envelope.setValueAtTime(volume, at + duration * 0.74);
    envelope.linearRampToValueAtTime(0, at + duration);
    source.connect(voice);
    source.start(at, start);
    source.stop(at + duration);
  }
  function arrange(c, buffer, dest, mode, age, index, at) {
    const form = forms[mode],
      end = endings.has(mode);
    if (end && index >= 4) return Infinity;
    const section = Math.floor(index / 4),
      i = index % 4;
    const [changes, melody] = end
      ? form[0]
      : phrases[form[section % form.length]];
    const [bass, low, fifth, high, top] = voicing[changes[i]];
    const war = mode === "battle",
      town = mode === "build",
      title = mode === "menu";
    const beat =
      mode === "dusk"
        ? 0.365
        : war
          ? 0.218
          : town
            ? 0.263
            : mode === "defeat"
              ? 0.395
              : title
                ? 0.283
                : 0.305;
    const sparse = age < 2 && !title && !end;
    const late = age >= 8;
    const voice = (name, note, offset, duration, level, pan = 0) =>
      play(
        c,
        buffer,
        dest,
        name,
        note,
        at + offset * beat,
        duration * beat,
        level,
        pan,
      );
    const repeat = Math.floor(section / form.length);
    if (mode === "dusk") {
      voice("bow", bass, 0, 5.8, 0.24, -0.16);
      voice("harp", low, 0, 3, 0.3, -0.4);
      voice("harp", fifth, 2, 3, 0.2, 0.25);
      if (i !== 3) voice("harp", high, 4.5, 2, 0.17, 0.32);
      for (const [offset, pitch, duration] of melody[i]) {
        voice(
          (section + repeat) % 2 ? "strings" : "reed",
          pitch,
          offset,
          duration,
          0.27,
          0.12,
        );
      }
      return beat * 6;
    }
    const last = end && i === 3;
    const lead =
      mode === "defeat"
        ? "bow"
        : mode === "victory" || war
          ? "horn"
          : (title || age >= 5) && (section + repeat) % 3 === 2
            ? "strings"
            : "reed";
    // String harmonics answer the flute in the later ages. Pitch and
    // placement change on repeat visits to the same four-bar phrase.
    if (!title && !end && !war && age >= 7 && i % 2 === 0) {
      const answer = [high, fifth, top, high][(section + repeat) % 4];
      voice("strings", answer + 12, 3, 3, 0.1, -0.48);
      if (age >= 12) voice("harp", answer + 19, 3.5, 3, 0.1, 0.44);
    }
    if (!sparse || war || i % 2 === 0)
      voice("bow", bass, 0, last ? 10 : 6, 0.39, -0.18);
    if ((title || end || age >= 3) && (!sparse || war)) {
      voice("strings", fifth, 0.08, last ? 10 : 5.85, 0.2, 0.32);
      if (war || (age >= 6 && section % 2) || mode === "victory")
        voice("horn", low, 0, 5, 0.23, -0.38);
    }
    const pattern =
      repeat % 2
        ? [low, high, fifth, top, fifth, high]
        : [low, fifth, high, top, high, fifth];
    if ((index + repeat) % 2) [pattern[2], pattern[4]] = [top, top - 12];
    for (let j = 0; j < 6; j++) {
      if (last && j > 0) break;
      if (war) {
        voice(
          "pulse",
          j % 3 === 0 ? low : fifth,
          j,
          0.75,
          j % 3 === 0 ? 0.52 : 0.29,
          0.15,
        );
        if (j === 0 || j === 3 || (i === 3 && j === 5))
          voice("drum", j === 0 ? 58 : 62, j, 3, 0.65);
        if (j === 2 || j === 5)
          voice(late ? "snare" : "skin", 57, j, 0.9, 0.21, -0.24);
      } else if (
        j === 0 ||
        (!end && (town || (sparse ? j === 3 : j !== 5 || i === 1)))
      ) {
        voice(
          "harp",
          pattern[j],
          j + 0.012 * (j % 3),
          4,
          j % 3 === 0 ? 0.45 : 0.31,
          -0.32,
        );
      }
      if (town && (j === 0 || j === 3))
        voice(
          age >= 4 ? "pulse" : "skin",
          age >= 4 ? low : 60,
          j,
          1,
          0.24,
          0.31,
        );
      if (!end && !war && (town || (title && section >= 2)) && j === 4)
        voice(age >= 9 ? "iron" : "rattle", 57, j, 1, 0.09, 0.45);
      if (!end && age >= 11 && j % 2 === 0)
        voice("harp", pattern[5 - j] + 12, j + 0.5, 2, 0.12, 0.53);
    }
    for (const [offset, pitch, duration] of melody[i]) {
      voice(lead, pitch, offset, duration, 0.43, 0.08);
      if ((age >= 10 && section % 2 === 0) || mode === "victory")
        voice("strings", pitch - 12, offset + 0.04, duration, 0.17, 0.36);
    }
    if (mode === "victory" && (i === 0 || i === 2))
      voice("drum", 60, 0, 4, 0.58);
    return beat * 6;
  }
  function fade(node, value, seconds) {
    node.gain.setTargetAtTime(value, ctx.currentTime, seconds);
  }
  // Resume at the next phrase after an interruption instead of replaying
  // the same first four bars after every raid.
  const cursors = new Map();
  let layer, field;
  function soundtrack() {
    if (inMenu || !state) return "menu";
    if (state.result === "Victory") return "victory";
    if (state.result === "Draw") return "draw";
    if (state.result === "Surrendered" && state.hp?.length === 1) return "menu";
    if (state.result) return "defeat"; // Includes a voluntary surrender.
    if (ctx.currentTime < fightUntil) return "battle";
    if (ctx.currentTime < workUntil) return "build";
    return state.time % atlas.cycleSeconds < atlas.daySeconds
      ? "explore"
      : "dusk";
  }
  function pump() {
    if (!bank || document.hidden || muted || (!inMenu && paused)) return;
    const now = ctx.currentTime;
    if (match !== sim) {
      match = sim;
      cursors.clear();
      scene = null;
      fightUntil = workUntil = lastAlert = 0;
      field.reset();
    }
    const desired = soundtrack();
    if (scene !== desired) {
      if (layer) {
        const old = layer;
        fade(old, 0, 0.32);
        setTimeout(() => old.disconnect(), 3000);
      }
      if (scene && !endings.has(scene))
        cursors.set(scene, 4 * Math.ceil(bar / 4));
      if (desired === "menu" || endings.has(desired)) field.reset();
      scene = desired;
      layer = gain(ctx, mix.music, 0);
      fade(layer, 1, endings.has(scene) ? 0.08 : 0.32);
      bar = cursors.get(scene) || 0;
      next = now + 0.045;
      $("trackName").textContent = titles[scene];
    }
    field.environment(state, scene);
    if (!inMenu && state && !state.result && levels.effects)
      field.labor(state.workers, state.stocks?.[1]);
    // Audio time is independent of game speed. Never replay missed bars.
    if (next < now) next = now + 0.025;
    if (next < now + 0.42) {
      const age = inMenu ? 5 : state.ages[0];
      next += arrange(ctx, bank, layer, scene, age, bar++, next);
    }
  }
  let previousMatch, studies, queues;
  function observe(before, g, completed, trained) {
    const research = completed > studies,
      training = trained > queues;
    const fresh = previousMatch !== sim;
    previousMatch = sim;
    studies = completed;
    queues = trained;
    if (fresh || !before || paused || inMenu || g.result) return;
    const audible =
      bank && match === sim && !muted && !document.hidden && levels.effects;
    // Player launches can appear on the very same tick as the command.
    if (audible) field.launches(before, g);
    if (g.time <= before.time) return;
    if (g.hp[0] < before.hp[0]) hint("Settlement under attack");
    if (!bank || match !== sim || muted || document.hidden) return;
    // Only the explored snapshot may drive the score. Never inspect raw units.
    const time = ctx.currentTime;
    const builder = g.workers.find(
      (w) =>
        !w.side && ["Building", "Retrofitting", "Repairing"].includes(w.job),
    );
    if (builder) workUntil = time + 5;
    if (g.strikes.length) {
      fightUntil = time + 9;
      if (levels.effects) field.volley(g.strikes);
    }
    if (levels.effects) {
      field.changes(before, g);
      // One phrase per frame. Leave the attack horn clear even in a busy base.
      if (g.hp[0] >= before.hp[0]) {
        const epoch = g.ages[0] > before.ages[0];
        const notes = epoch
          ? [50, 57, 62]
          : research
            ? [74, 81]
            : training
              ? [62, 55]
              : [];
        notes.forEach((pitch, i) =>
          play(
            ctx,
            bank,
            mix.effects,
            epoch ? "horn" : research ? "harp" : "drum",
            pitch,
            time + 0.01 + i * (epoch ? 0.22 : 0.13),
            epoch ? 0.52 : 0.32,
            epoch ? 0.24 : 0.36,
          ),
        );
      }
    }
    if (g.hp[0] < before.hp[0] && time >= lastAlert) {
      lastAlert = time + 6;
      play(ctx, bank, mix.effects, "horn", 57, time + 0.01, 1, 0.46);
    }
  }
  function needsGesture() {
    return ctx && !failed && !muted && !document.hidden && (inMenu || !paused)
      && (ctx.state === "suspended" || ctx.state === "interrupted");
  }
  function refresh() {
    for (const [k, v] of Object.entries(levels)) {
      $("level-" + k).value = v;
      $("value-" + k).textContent = v + "%";
      if (mix && k !== "master") fade(mix[k], v / 100, 0.03);
    }
    refreshButtons();
    if (mix) fade(mix.master, muted ? 0 : levels.master / 100, 0.03);
  }
  function refreshButtons() {
    const silent = muted || needsGesture();
    const action = silent ? "Unmute" : "Mute all";
    for (const button of document.querySelectorAll("[data-sound]")) {
      button.title = action + " · Alt+M";
      button.setAttribute("aria-label", action);
      button.setAttribute("aria-pressed", String(!!silent));
    }
    $("muteAudio").textContent = action;
    $("muteAudio").setAttribute("aria-pressed", String(!!silent));
  }
  function save() {
    try {
      localStorage.setItem(audioPreferences, JSON.stringify({ ...levels, muted }));
    } catch {}
    refresh();
  }
  function sync() {
    if (!ctx || failed) return;
    const quiet = document.hidden || muted || (!inMenu && paused);
    if (quiet) {
      if (mutedAt === undefined) {
        mutedAt = performance.now();
        fade(mix.master, 0, 0.018);
      }
      if (
        ctx.state === "running" &&
        (document.hidden || performance.now() - mutedAt >= 100)
      )
        ctx.suspend().catch(() => {});
      return;
    }
    if (mutedAt !== undefined) {
      mutedAt = undefined;
      fade(mix.master, levels.master / 100, 0.04);
      ctx.resume().catch(() => {});
    }
    pump();
  }
  // Older mobile decoders lack Vorbis. Only fetch the alternate encoding
  // when necessary, including when the media element overstates support.
  async function decodeBank(ogg, mp3) {
    if (document.createElement("audio").canPlayType('audio/ogg; codecs="vorbis"')) {
      try {
        return await ctx.decodeAudioData(await gameBytes(ogg));
      } catch {
        // Web Audio and media elements can support different formats.
      }
    }
    return ctx.decodeAudioData(await gameBytes(mp3));
  }
  async function start() {
    if (failed || muted) return;
    if (ctx) {
      if (ctx.state !== "running" && (inMenu || !paused))
        ctx.resume().catch(() => {});
      return;
    }
    try {
      ctx = new AudioContext();
      mix = mixer(ctx);
      ctx.onstatechange = refreshButtons;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      refresh();
      const [music, effects] = await Promise.all([
        decodeBank("RIVER_INSTRUMENTS", "MP3_RIVER"),
        decodeBank("FIELD_SOUNDS", "MP3_FIELD"),
      ]);
      field = createSoundscape(ctx, effects, mix);
      bank = music;
      timer = setInterval(sync, 100);
      sync();
    } catch {
      failed = true;
      clearInterval(timer);
      ctx?.close().catch(() => {});
      $("trackName").textContent = "Sound unavailable on this device";
      refresh();
    }
  }
  function toggle() {
    if (needsGesture()) {
      start();
      return;
    }
    muted = !muted;
    save();
    if (!muted) start();
    sync();
  }
  for (const k of Object.keys(levels)) {
    $("level-" + k).oninput = (e) => {
      levels[k] = +e.target.value;
      save();
    };
  }
  for (const button of document.querySelectorAll("[data-sound]")) {
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
      <path fill="currentColor" stroke="none" d="M2 8h4l6-5v18l-6-5H2z"/>
      <path class="waves" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>
      <path class="silent" d="m16 9 6 6m0-6-6 6"/>
    </svg>`;
    button.onclick = toggle;
  }
  $("muteAudio").onclick = toggle;
  function activate(e) {
    if (!e.target.closest("#muteAudio,[data-sound]")) start();
  }
  // Battlefield drags and taps need not produce a synthetic click on phones.
  document.addEventListener("touchend", activate, { capture: true, passive: true });
  document.addEventListener("click", activate, true);
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat || e.target.closest("textarea,input[type=text],#groupName"))
        return;
      if (e.altKey && e.code === "KeyM") {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      } else if (!e.target.closest("#muteAudio,[data-sound]")) start();
    },
    true,
  );
  // A browser may keep the context suspended until a trusted gesture.
  $("home").addEventListener(
    "game-ready",
    () => {
      if (!document.hidden) start();
    },
    { once: true },
  );
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !ctx && !$("new").disabled) start();
    sync();
  });
  refresh();
  function order(x, y) {
    if (
      field &&
      levels.effects &&
      !muted &&
      !inMenu &&
      !paused &&
      !document.hidden &&
      match === sim
    )
      field.order(x, y);
  }
  function collapse(x, y, delay) {
    if (
      field &&
      levels.effects &&
      !muted &&
      !inMenu &&
      !paused &&
      !document.hidden &&
      match === sim
    )
      field.collapse(x, y, delay);
  }
  return { observe, order, collapse };
})();
