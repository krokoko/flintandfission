// Only the web edition loads files from the generated asset directory.
async function hostedAsset(path) {
  if (!/^\/assets\/[\w.-]+$/.test(path)) throw Error("Invalid game asset");
  const response = await fetch(path, { mode: "same-origin", redirect: "error" });
  if (!response.ok) throw Error("Missing game file");
  return response;
}

async function gameBytes(path) {
  return (await hostedAsset(path)).arrayBuffer();
}
