const assert = require("node:assert/strict");

module.exports = async function checkRepositoryLink(page) {
  const link = page.getByRole("link", { name: "Flint & Fission on GitHub", exact: true });
  assert.equal(await link.getAttribute("href"), "https://github.com/krokoko/flintandfission");
  assert.equal(await link.getAttribute("target"), "_blank");
  assert.match(await link.getAttribute("rel"), /\bnoopener\b/);
  await link.locator("img").evaluate((image) => image.decode());
  await link.click({ trial: true, timeout: 5000 });
};
