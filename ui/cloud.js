// Load the same classic script as the offline edition once its models are ready.
const alphaModels = {};
(async () => {
  const models = /* models */ null;
  const panel = document.getElementById("loading");
  const meter = document.getElementById("progress");
  const label = panel.querySelector("span");
  const textures = [...document.querySelectorAll("img[hidden]")];
  meter.max = textures.length + Object.keys(models).length + 1;
  meter.value = 0;
  function failed() {
    label.textContent =
      "Game could not load. Check your connection and try again.";
    meter.hidden = true;
    panel.querySelector("button").hidden = false;
  }
  window.addEventListener("error", failed);
  try {
    const game = document.createElement("script");
    game.src = "GAME_URL";
    game.onerror = failed;
    const preload = document.createElement("link");
    preload.rel = "preload";
    preload.as = "script";
    preload.href = game.src;
    document.head.append(preload);
    await Promise.all([
      ...textures.map(async (image) => {
        await image.decode();
        meter.value++;
      }),
      ...Object.entries(models).map(async ([name, url]) => {
        const response = await hostedAsset(url);
        if (!response.ok) throw Error(name);
        alphaModels[name] = await response.json();
        meter.value++;
      }),
    ]);
    label.textContent = "Starting simulation…";
    const home = document.getElementById("home");
    home.addEventListener(
      "game-ready",
      () => {
        window.removeEventListener("error", failed);
        home.inert = false;
        panel.remove();
      },
      { once: true },
    );
    home.addEventListener("game-error", failed, { once: true });
    document.body.append(game);
  } catch {
    failed();
  }
})();
