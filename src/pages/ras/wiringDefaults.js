const outputDefaults = [
  ["SOURCE_TANK", "PUMP", 1],
  ["SETTLING_TANK", "PUMP", 2],
  ["SKIMMER", "SKIMMER_PUMP", 3],
];

const floatDefaults = [
  ["SOURCE_TANK", "bottom", 1],
  ["SOURCE_TANK", "top", 2],
  ["SETTLING_TANK", "bottom", 3],
  ["SETTLING_TANK", "top", 4],
];

export function suggestWiring(diagram, board, currentOutputs = {}, currentFloats = {}) {
  const outputs = { ...currentOutputs };
  const floats = Object.fromEntries(Object.entries(currentFloats).map(([id, value]) => [id, { ...value }]));
  const usedOutputs = new Set(Object.values(outputs).filter(Boolean));
  const usedInputs = new Set(Object.values(floats).flatMap(value => [value.bottom, value.top]).filter(Boolean));

  for (const [nodeType, equipmentType, channel] of outputDefaults) {
    const matches = diagram.nodes.filter(node => node.type === nodeType)
      .flatMap(node => node.equipment ?? []).filter(item => item.type === equipmentType && item.catalogItemId);
    const port = board.outputs?.find(item => item.channel === channel);
    if (matches.length !== 1 || !port || outputs[matches[0].id] || usedOutputs.has(port.id)) continue;
    outputs[matches[0].id] = port.id;
    usedOutputs.add(port.id);
  }

  for (const [nodeType, kind, channel] of floatDefaults) {
    const matches = diagram.nodes.filter(node => node.type === nodeType);
    const port = board.inputs?.find(item => item.channel === channel);
    if (matches.length !== 1 || !port || floats[matches[0].id]?.[kind] || usedInputs.has(port.id)) continue;
    floats[matches[0].id] = { ...floats[matches[0].id], [kind]: port.id };
    usedInputs.add(port.id);
  }

  return { outputs, floats };
}
