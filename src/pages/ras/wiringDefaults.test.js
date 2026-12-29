import assert from "node:assert/strict";
import test from "node:test";
import { suggestWiring } from "./wiringDefaults.js";

const equipment = (id, type) => ({ id, type, catalogItemId: id });
const diagram = { nodes: [
  { id: "source", type: "SOURCE_TANK", equipment: [equipment("sourcePump", "PUMP")] },
  { id: "settling", type: "SETTLING_TANK", equipment: [equipment("settlingPump", "PUMP")] },
  { id: "skimmer", type: "SKIMMER", equipment: [equipment("dc9", "SKIMMER_PUMP")] },
] };
const board = {
  outputs: [1, 2, 3].map(channel => ({ id: `ssr${channel}`, channel })),
  inputs: [1, 2, 3, 4].map(channel => ({ id: `float${channel}`, channel })),
};

test("suggests the three SSRs and four floats for a new controller", () => {
  assert.deepEqual(suggestWiring(diagram, board), {
    outputs: { sourcePump: "ssr1", settlingPump: "ssr2", dc9: "ssr3" },
    floats: {
      source: { bottom: "float1", top: "float2" },
      settling: { bottom: "float3", top: "float4" },
    },
  });
});

test("keeps manually chosen channels and avoids reusing them", () => {
  const result = suggestWiring(diagram, board,
    { sourcePump: "ssr2" }, { source: { bottom: "float3" } });
  assert.equal(result.outputs.sourcePump, "ssr2");
  assert.equal(result.outputs.settlingPump, undefined);
  assert.equal(result.outputs.dc9, "ssr3");
  assert.equal(result.floats.source.bottom, "float3");
  assert.equal(result.floats.settling?.bottom, undefined);
});

test("does not guess an equipment when the tank has two matching pumps", () => {
  const copy = { nodes: diagram.nodes.map(node => node.id === "source"
    ? { ...node, equipment: [...node.equipment, equipment("secondPump", "PUMP")] } : node) };
  assert.equal(suggestWiring(copy, board).outputs.sourcePump, undefined);
});
