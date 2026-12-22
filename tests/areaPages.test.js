import test from "node:test";
import assert from "node:assert/strict";
import { areaParams, collectPages } from "../src/lib/areaPages.js";

test("a batch lists only the visible areas and uses the server's page boundary", async () => {
  const params = areaParams(["A", "B"]);
  params.set("isActive", "true");
  const calls = [];
  const items = await collectPages(params, 100, undefined, query => {
    const page = new URLSearchParams(query);
    assert.deepEqual(page.getAll("farmingAreaIds"), ["A", "B"]);
    assert.equal(page.get("isActive"), "true");
    assert.equal(page.get("pageSize"), "100");
    calls.push(Number(page.get("page")));
    return { items: [calls.length], page: calls.length, totalPages: 3 };
  });
  assert.deepEqual(items, [1, 2, 3]);
  assert.deepEqual(calls, items);
  assert.throws(() => areaParams([]));
});

test("changing areas cancels a pending response before a subsequent page can start", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(collectPages(areaParams("A"), 100, controller.signal, query => {
    calls++;
    assert.equal(new URLSearchParams(query).get("farmingAreaId"), "A");
    controller.abort();
    return { page: 1, items: [1], hasNext: true };
  }), { name: "AbortError" });
  assert.equal(calls, 1);
});

test("empty results stop immediately and a repeated page cannot loop or duplicate the scene", async () => {
  assert.deepEqual(await collectPages(areaParams("A"), 100, null,
    () => ({ items: [], totalCount: 0, totalPages: 0, hasNext: false })), []);
  await assert.rejects(collectPages(areaParams("A"), 100, null,
    () => ({ items: ["box-1"], page: 1, hasNext: true })), /không hợp lệ/);
});

test("the rail setup screen still accepts its plain unpaginated array", async () => {
  const result = await collectPages(areaParams(), undefined, undefined, query => {
    assert.equal(query, "");
    return [{ id: "rail" }];
  });
  assert.deepEqual(result, [{ id: "rail" }]);
});
