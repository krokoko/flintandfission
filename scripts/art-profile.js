// Runs inside a disposable copy of the offline client. The profiler owns the
// animation clock and calls the game's frame function exactly once per refresh.
async function profileMatch() {
  const panel = document.createElement("section");
  panel.style.cssText = "position:fixed;top:12px;left:12px;z-index:99999;background:#142522ef;color:#fff5da;padding:16px;border-radius:8px;max-width:85vw;max-height:85vh;overflow:auto;font:15px/1.55 system-ui";
  document.body.append(panel);
  const next = () => new Promise(resolve => window.requestAnimationFrame(resolve));
  try {
    while ($("new").disabled) {
      if ($("status").textContent.includes("Cannot load")) throw Error($("status").textContent);
      await next();
    }
    $("new").click();
    $("mapSize").value = "0";
    describeMap();
    $("startingAge").value = "5";
    $("mapSeed").value = "4122077388";
    $("edgeScroll").checked = false;
    $("replace").click();
    if (inMenu || !renderer) throw Error("WebGL match unavailable");
    $("battle").inert = true;
    const device = deviceName(renderer.render(0).getContext("webgl"));
    const hardware = verifiedDevice(device);
    const settlement = typeof settlementTrial === "function";
    panel.textContent = (settlement ? "30-building settlement" : "Flint & Fission") + " · " + device + " · ";
    const start = document.createElement("button");
    start.textContent = hardware ? "Profile GPU" : "Run unverified diagnostic";
    panel.append(start);
    await new Promise(resolve => start.onclick = resolve);
    let interrupted = false;
    for (const event of ["visibilitychange", "resize"])
      window.addEventListener(event, () => interrupted = true);
    const results = [];
    if (settlement) {
      start.remove();
      const progress = document.createElement("p");
      panel.append(progress);
      for (const view of ["field", "close", "pan", "upgrade"]) {
        progress.textContent = "Measuring " + view + "…";
        const { image, ...record } = await settlementTrial(view, next);
        await next();
        if (interrupted || record.device !== device) throw Error("Keep the window visible and at a fixed size");
        results.push({ ...record, hardware });
        const row = document.createElement("p");
        row.textContent = view + " · " + record.width + " × " + record.height +
          " · median " + record.medianMs + " ms · p95 " + record.p95Ms +
          " ms · " + record.meanUploadBytes.toLocaleString() + " bytes per frame";
        panel.append(row);
      }
      progress.textContent = (hardware ? "Hardware verified" : "Unverified diagnostic") +
        " · Frame times include synchronous readback.";
    } else for (const level of [1.7, 4.5]) {
      const { gl, own } = stageMatch(level);
      if (deviceName(gl) !== device || own.length !== 40) throw Error("Fixture changed");
      live = false;
      started = true;
      const timer = gl.getExtension("EXT_disjoint_timer_query");
      const pending = [], gpu = [], intervals = [], cpu = [];
      let invalid = false;
      function collect() {
        if (!timer || invalid) return;
        if (gl.getParameter(timer.GPU_DISJOINT_EXT)) {
          invalid = true;
          gpu.length = 0;
          for (const q of pending) timer.deleteQueryEXT(q);
          pending.length = 0;
          return;
        }
        while (pending.length && timer.getQueryObjectEXT(pending[0], timer.QUERY_RESULT_AVAILABLE_EXT)) {
          const q = pending.shift();
          const ns = timer.getQueryObjectEXT(q, timer.QUERY_RESULT_EXT);
          if (ns > 0) gpu.push(ns / 1e6);
          timer.deleteQueryEXT(q);
        }
      }
      panel.textContent = (level === 1.7 ? "Field" : "Close") + " · Keep this window visible for 60 seconds";
      for (let i = 0; i < 10; i++) await next();
      let now = await next();
      frame(now);
      let second = -1;
      while (state.time < 60) {
        const previous = now;
        now = await next();
        if (interrupted || document.hidden || gl.isContextLost() || !active() || now - previous > 500)
          throw Error("Trace interrupted. Reload and keep the window visible and unchanged.");
        intervals.push(now - previous);
        collect();
        // Sample every fourth frame. Poll later without waiting on the GPU.
        const q = timer && !invalid && intervals.length % 4 === 0 && pending.length < 16
          ? timer.createQueryEXT() : null;
        if (q) timer.beginQueryEXT(timer.TIME_ELAPSED_EXT, q);
        const before = performance.now();
        const remaining = 600 - (state.time * 10 + state.phase);
        frame(Math.min(now, previous + remaining * 100 - elapsed * 1000 + 0.01));
        cpu.push(performance.now() - before);
        if (q) {
          timer.endQueryEXT(timer.TIME_ELAPSED_EXT);
          pending.push(q);
        }
        if (second !== state.time) {
          second = state.time;
          panel.textContent = (level === 1.7 ? "Field" : "Close") + " · " + second + " / 60 s";
        }
      }
      started = false;
      for (let i = 0; pending.length && i < 12; i++) {
        await next();
        collect();
      }
      for (const q of pending) timer.deleteQueryEXT(q);
      if (interrupted || gl.isContextLost() || gl.getError() || state.phase ||
          JSON.stringify(state.stocks) !== "[975,845,360,0,0]") throw Error("Invalid match trace");
      function stats(values) {
        if (!values.length) return null;
        const sorted = [...values].sort((a, b) => a - b);
        const percentile = p => +sorted[Math.ceil(p * sorted.length) - 1].toFixed(3);
        return { samples: values.length, medianMs: percentile(.5), p95Ms: percentile(.95) };
      }
      results.push({ device, hardware, browser: navigator.userAgent, level, scale,
        width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, stocks: state.stocks,
        cadence: stats(intervals), frameCall: stats(cpu), gpu: stats(gpu),
        timer: invalid ? "disjoint" : timer ? "available" : "unsupported",
        overBudget: intervals.filter(ms => ms > 1000 / 30).length,
        intervals, frameCalls: cpu, gpuSamples: gpu });
    }
    if (!settlement) panel.textContent = (hardware ? "GPU profile" : "Unverified diagnostic") + " · " + device;
    if (!settlement) for (const r of results) {
      const row = document.createElement("p");
      row.textContent = (r.level === 1.7 ? "Field" : "Close") + " · " + r.width + " × " + r.height +
        " · p95 callback interval " + r.cadence.p95Ms + " ms · frame call " + r.frameCall.p95Ms +
        " ms · WebGL " + (r.gpu ? r.gpu.p95Ms + " ms" : "timer unavailable");
      panel.append(row);
    }
    const save = document.createElement("a");
    save.textContent = "Download trace";
    save.style.color = "#ffda83";
    save.download = hardware ? "flint-and-fission-gpu.json" : "flint-and-fission-unverified.json";
    save.href = URL.createObjectURL(new Blob([JSON.stringify(results)], { type: "application/json" }));
    panel.append(save);
  } catch (error) {
    panel.textContent = "Profile failed · " + error.message;
    throw error;
  }
}
profileMatch();
