// Bombadil observes the same controls and visible snapshot as a player.
import { always, eventually } from "@antithesishq/bombadil";
import { actions, extract, getFingerprint } from "@antithesishq/bombadil/browser";
export * from "@antithesishq/bombadil/browser/defaults/properties";

const screen = extract(({ document: doc }) => {
  const visible = (id: string) => doc.getElementById(id)?.checkVisibility() === true;
  const game = doc.documentElement.dataset.battle;
  return {
    playing: !!game && !visible("landing"),
    trapped: visible("landing") && visible("overlay"),
    invalid: game === "invalid",
  };
});
export const reachesBattle = eventually(() => screen.current.playing);
export const noStrandedDialog = always(() => !screen.current.trapped);
export const validBattle = always(() => !screen.current.invalid);

const targets = extract(({ document: doc }) => {
  const points = [];
  for (const el of doc.querySelectorAll("button:enabled, #world, #mini")) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!r.width || !el.contains(doc.elementFromPoint(x, y))) continue;
    const target = { fingerprint: getFingerprint(el), point: { x, y } };
    if (el.id === "new" || el.id === "replace") return [target];
    points.push(target);
    if (el.id === "world" || el.id === "mini") {
      for (const fraction of [0.25, 0.4, 0.6, 0.75]) {
        const point = { x: r.left + r.width * fraction, y: y - 30 };
        if (doc.elementFromPoint(point.x, point.y) === el) points.push({ ...target, point });
      }
    }
  }
  return points;
});
export const explore = actions(() => targets.current.map(Click => ({ Click })));
