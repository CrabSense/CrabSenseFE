
import fetchAPI from "./api";

function unwrap(response) {
  if (!response?.success) {
    throw new Error(response?.message || "Không thể thực hiện yêu cầu về hệ thống tuần hoàn.");
  }

  return response.data;
}

const areaPath = (areaId) =>
  `/areas/${encodeURIComponent(areaId)}/ras-flow`;

const equipmentPath = (areaId, nodeId, equipmentId) =>
  `${areaPath(areaId)}/nodes/${encodeURIComponent(nodeId)}/equipment` +
  (equipmentId ? `/${encodeURIComponent(equipmentId)}` : "");

const rasService = {
  async selectFarmController(areaId, kioskId, controllerDeviceId, expectedControllerDeviceId) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/farm-controller`, {
      method: "PUT",
      body: JSON.stringify({ kioskId, controllerDeviceId, expectedControllerDeviceId }),
    }));
  },
  async getControllers(areaId, signal) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/controllers`, { signal, cache: "no-store" }));
  },

  async getEquipmentStatus(areaId, waterSystemId, signal) {
    return unwrap(await fetchAPI(
      `${areaPath(areaId)}/equipment-status?waterSystemId=${encodeURIComponent(waterSystemId)}`,
      { signal, cache: "no-store" },
    ));
  },

  async getAreaLive(areaId, signal) {
    return unwrap(await fetchAPI(`/iot/live?farmingAreaId=${encodeURIComponent(areaId)}`,
      { signal, cache: "no-store" }));
  },

  async commandEquipment(areaId, equipmentId, request, signal) {
    return unwrap(await fetchAPI(
      `${areaPath(areaId)}/equipment/${encodeURIComponent(equipmentId)}/command`,
      { method: "POST", body: JSON.stringify(request), signal, cache: "no-store", redirect: "error" },
    ));
  },

  async setSharedController(areaId, controllerDeviceId, machines, outputs) {
    const equipment = machines.map(item => ({
      equipmentId: item.id, expectedControllerDeviceId: item.controllerDeviceId ?? null,
      expectedObservationPortId: item.observationPortId ?? null,
      expectedObservationConfigVersion: item.observationConfigVersion ?? null,
      observationPortId: outputs.get(item.id)?.id ?? null,
      observationConfigVersion: outputs.get(item.id)?.configVersion ?? null,
    }));
    return unwrap(await fetchAPI(`${areaPath(areaId)}/controller`, {
      method: "PUT",
      body: JSON.stringify({ controllerDeviceId, equipment }),
    }));
  },

  async setWiring(areaId, payload) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/wiring`, {
      method: "PUT", body: JSON.stringify(payload),
    }));
  },

  async setFarmWiring(areaId, payload) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/farm-wiring`, {
      method: "PUT", body: JSON.stringify(payload),
    }));
  },

  async getDiagram(areaId, signal) {
    return unwrap(await fetchAPI(areaPath(areaId), { signal, cache: "no-store" }));
  },

  async createFromTemplate(areaId) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/template`, { method: "POST" }));
  },

  async saveEquipment(areaId, nodeId, itemId, payload) {
    return unwrap(await fetchAPI(equipmentPath(areaId, nodeId, itemId), {
      method: itemId ? "PUT" : "POST",
      body: JSON.stringify(payload),
    }));
  },

  async deleteEquipment(areaId, nodeId, itemId) {
    return unwrap(await fetchAPI(equipmentPath(areaId, nodeId, itemId), { method: "DELETE" }));
  },

  async addNode(areaId, payload) {
    return unwrap(
      await fetchAPI(`${areaPath(areaId)}/nodes`, {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
  },

  async updateNode(areaId, nodeId, payload) {
    return unwrap(await fetchAPI(`${areaPath(areaId)}/nodes/${encodeURIComponent(nodeId)}`, {
      method: "PUT", body: JSON.stringify(payload),
    }));
  },

  async deleteNode(areaId, nodeId) {
    return unwrap(
      await fetchAPI(
        `${areaPath(areaId)}/nodes/${encodeURIComponent(nodeId)}`,
        { method: "DELETE" }
      )
    );
  },

  async addFlow(areaId, payload) {
    return unwrap(
      await fetchAPI(`${areaPath(areaId)}/flows`, {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
  },

  async deleteFlow(areaId, flowId) {
    return unwrap(
      await fetchAPI(
        `${areaPath(areaId)}/flows/${encodeURIComponent(flowId)}`,
        { method: "DELETE" }
      )
    );
  },

  async reorder(areaId, nodeIds) {
    return unwrap(
      await fetchAPI(`${areaPath(areaId)}/reorder`, {
        method: "POST",
        body: JSON.stringify({ nodeIds }),
      })
    );
  },

  async updateRelay(areaId, nodeId, payload) {
    return unwrap(
      await fetchAPI(
        `${areaPath(areaId)}/nodes/${encodeURIComponent(nodeId)}/relay`,
        {
          method: "PUT",
          body: JSON.stringify(payload),
        }
      )
    );
  },

  async command(areaId, nodeId, command) {
    return unwrap(
      await fetchAPI(
        `${areaPath(areaId)}/nodes/${encodeURIComponent(nodeId)}/command`,
        {
          method: "POST",
          body: JSON.stringify({ command }),
        }
      )
    );
  },
};

export default rasService;
