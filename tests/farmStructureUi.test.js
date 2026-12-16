import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { boxHasCrab } from "../src/utils/boxOccupancy.js";

test("Farm Admin box actions reflect occupancy and operational state", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    envDir: false,
  });
  try {
    const load = path => server.ssrLoadModule("/src/" + path + ".jsx");
    const { SettingsProvider } = await load("context/SettingsContext");
    const { default: Row } = await load("components/farm-management/boxes/BoxRow");
    const { default: Form } = await load("components/farm-management/boxes/BoxForm");
    const render = (component, props) => renderToStaticMarkup(
      React.createElement(SettingsProvider, null, React.createElement(component, props)),
    );
    const { default: RowForm } = await load("components/farm-management/rows/RowForm");
    const rowForm = render(RowForm, { form: { capacity: 0 }, onChange() {} });
    const capacity = rowForm.match(/<input[^>]+id="row-capacity"[^>]*>/)[0];
    assert.match(capacity, /min="0"/);
    assert.match(capacity, /max="500"/);
    assert.match(capacity, /value="0"/);
    const actions = box => (render(Row, { box }).match(/<button/g) || []).length;
    assert.equal(actions({ status: "empty" }), 1);
    assert.equal(actions({ status: "maintenance" }), 2);
    for (const box of [{ isOccupied: true }, { crabCount: 1 }, { crabId: "C1" }]) {
      assert.ok(boxHasCrab(box));
      assert.equal(actions(box), 0);
    }
    const form = render(Form, { form: { code: "BOX-001", status: "empty" }, onChange() {} });
    assert.match(form, /<input[^>]+readonly/i);
    assert.match(form, /value="maintenance"/);
    assert.doesNotMatch(form, /value="molting"/);
  } finally {
    await server.close();
  }
});
