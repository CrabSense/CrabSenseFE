import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cardFormat, cardIcons } from "../src/components/dashboard/stats/dashboardCards.js";

test("all eight overview cards have their own SVG in public/icons", () => {
  const icons = Object.values(cardIcons);
  assert.equal(icons.length, 8);
  assert.equal(new Set(icons).size, 8);
  for (const icon of icons) {
    const file = new URL("../public/icons/" + icon + ".svg", import.meta.url);
    assert.match(readFileSync(file, "utf8"), /<svg\b/);
  }
});

test("missing counts and rates are distinct from a reported zero", () => {
  const { number, percent, kg } = cardFormat("vi");
  for (const format of [number, percent, kg]) {
    for (const missing of [undefined, null, NaN, -1]) assert.equal(format(missing), "—");
  }
  assert.equal(number(0), "0");
  assert.equal(percent(0), "0%");
  assert.equal(kg(0), "0 kg");
  assert.equal(kg(1.125), "1,125 kg");
  assert.equal(cardFormat("en").kg(1.125), "1.125 kg");
});

test("the production day rolls over at midnight in Vietnam", () => {
  const { date } = cardFormat("vi");
  const midnight = Date.UTC(2026, 0, 31, 17);
  assert.equal(date(new Date(midnight - 1).toISOString()), "31/01/2026");
  assert.equal(date(new Date(midnight).toISOString()), "01/02/2026");
  assert.equal(date(null), "—");
});
