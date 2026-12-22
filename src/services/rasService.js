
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
