const labels = {
  SOURCE_PUMP: ["Bơm bể nguồn", "Supply pump"],
  SETTLING_PUMP: ["Bơm bể lắng", "Settling pump"],
  AERATION: ["Máy sủi oxy", "Aerator"],
  SKIMMER: ["Skimmer", "Skimmer"],
  DRUM: ["Drum", "Drum"],
};

// Each Drum has a single address, even though its two parts are drawn separately.
export function controlGroups(diagram, en) {
  const groups = [];
  for (const node of diagram.nodes) {
    const items = node.equipment.filter(e => Object.hasOwn(labels, e.controllerGroup));
    for (const machine of items) {
      const drum = machine.controllerGroup === "DRUM";
      if (drum && groups.some(g => g.node === node && g.drum)) continue;
      const members = drum ? items.filter(e => e.controllerGroup === "DRUM") : [machine];
      groups.push({ node, machine, drum, members, name: labels[machine.controllerGroup][en ? 1 : 0] });
    }
  }
  return groups;
}

export function controlState(diagram, group, readings, now) {
  const { machine, members } = group;
  const row = readings?.get(machine.id);
  if (!row) return { state: "unlinked" };
  if (!["on", "off"].includes(row.state)) return row;
  if (members.some(m => {
    const part = readings.get(m.id);
    return m.controllerDeviceId !== machine.controllerDeviceId || m.observationPortId !== machine.observationPortId ||
      m.observationConfigVersion !== machine.observationConfigVersion || part?.state !== row.state ||
      part?.channel !== row.channel || part?.control !== row.control;
  })) return { state: "config_changed" };
  if (members.some(m => !(readings.get(m.id)?.expires > now))) return { state: "stale" };
  if (diagram.hardwareControlDisabled !== false) return { ...row, control: "locked" };
  if (!diagram.waterSystemId || !machine.controllerDeviceId || !machine.observationPortId ||
      !(machine.observationConfigVersion > 0) || !Number.isInteger(row.channel) || row.channel < 1 || row.channel > 32 ||
      row.control !== "ready" || ["pending", "delivered", "awaiting_report"].includes(row.lastCommand?.status))
    return row;
  return { ...row, action: row.state === "on" ? "off" : "on" };
}

// Never send a channel number or a blind toggle. The server resolves the
// commissioned relay and checks the saved observation against this selection.
export function commandPayload(diagram, machine, command, requestId) {
  return {
    waterSystemId: diagram.waterSystemId,
    controllerDeviceId: machine.controllerDeviceId,
    portId: machine.observationPortId,
    configVersion: machine.observationConfigVersion,
    command,
    requestId,
  };
}
