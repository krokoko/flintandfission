async function gameBytes(source) {
  return Uint8Array.from(atob(source), (s) => s.charCodeAt(0)).buffer;
}
