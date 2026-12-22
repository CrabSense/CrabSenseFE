import fetchAPI from "./api";
import { notifyRackChange } from "../lib/rackEvents.js";
import { areaParams, collectPages } from "../lib/areaPages.js";

const unwrapPaged = (response, fallbackMessage) => {
  if (!response?.success) {
    throw new Error(response?.message || fallbackMessage);
  }

  return response.data?.items ?? [];
};

const unwrapData = (response, fallbackMessage) => {
  if (!response?.success) {
    throw new Error(response?.message || fallbackMessage);
  }

  return response.data;
};

function rackMutation(response, fallbackMessage) {
  const data = unwrapData(response, fallbackMessage);
  notifyRackChange((Array.isArray(data) ? data[0] : data)?.farmingAreaId);
  return data;
}

let administrativeUnits;

const farmManagementService = {
  getAdministrativeUnits: () => {
    // Share the same request across open dialogs. A failed request can be retried.
    administrativeUnits ??= fetchAPI("/farming-areas/administrative-units")
      .then(response => {
        const regions = unwrapData(response, "Unable to load administrative units.");
        if (!Array.isArray(regions) || !regions.length) throw new Error("Empty address catalog.");
        return regions;
      })
      .catch(error => {
        administrativeUnits = null;
        throw error;
      });
    return administrativeUnits;
  },

  getAreaMap: async signal =>
    unwrapPaged(await fetchAPI("/farming-areas/map", { signal }), "Unable to load the farm map."),

  suggestAddresses: async (address, signal) =>
    unwrapData(await fetchAPI("/farming-areas/address-suggestions", {
      method: "POST",
      body: JSON.stringify(address),
      signal,
    }), "Unable to suggest addresses."),

  geocodeArea: async (address, signal) =>
    unwrapData(await fetchAPI("/farming-areas/geocode", {
      method: "POST",
      body: JSON.stringify(address),
      signal,
    }), "Unable to locate the address."),

  getAreas: async () => {
    const response = await fetchAPI("/farming-areas?isActive=true");

    return unwrapPaged(response, "Unable to load farming areas.");
  },

  getRows: async (farmingAreaId = null, signal, pageSize) => {
    const params = areaParams(farmingAreaId);
    params.set("isActive", "true");
    return collectPages(params, pageSize, signal, async query =>
      unwrapData(await fetchAPI(`/farming-rows?${query}`, { signal }), "Unable to load farming rows."));
  },

  getBoxPage: async (rowId, code, page, pageSize, signal) => {
    const params = new URLSearchParams({ farmingRowId: rowId, page, pageSize });
    if (code.trim()) params.set("code", code.trim());
    const response = await fetchAPI(`/boxes?${params}`, { signal });
    return unwrapData(response, "Unable to load boxes.");
  },

  getBoxes: async ({ farmingAreaId = null, farmingRowId = null, signal, pageSize } = {}) => {
    const params = areaParams(farmingAreaId);
    if (farmingRowId) {
      params.set("farmingRowId", farmingRowId);
    }

    return collectPages(params, pageSize, signal, async query =>
      unwrapData(await fetchAPI(`/boxes${query ? `?${query}` : ""}`, { signal, cache: "no-store" }),
        "Unable to load boxes."));
  },

  createArea: async (payload) => {
    const response = await fetchAPI("/farming-areas", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    return unwrapData(response, "Unable to create farming area.");
  },

  updateArea: async (areaId, payload) => {
    const response = await fetchAPI(`/farming-areas/${areaId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    return unwrapData(response, "Unable to update farming area.");
  },

  // 2026-12-02 16:05 (+07): form gọi createRow(farmingAreaId, payload) nhưng hàm cũ chỉ nhận payload,
  // nên mã khu bị gửi làm nội dung và BE trả "One or more validation errors occurred".
  createRow: async (farmingAreaId, payload) => {
    const response = await fetchAPI("/farming-rows", {
      method: "POST",
      body: JSON.stringify({ ...payload, farmingAreaId }),
    });

    return rackMutation(response, "Unable to create farming row.");
  },

  updateRow: async (rowId, payload) => {
    const response = await fetchAPI(`/farming-rows/${rowId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    return rackMutation(response, "Unable to update farming row.");
  },

  createBoxes: async (rowId, quantity, positions) => {
    const response = await fetchAPI(`/farming-rows/${rowId}/boxes/bulk`, {
      method: "POST",
      body: JSON.stringify({ quantity, positions }),
    });
    return rackMutation(response, "Unable to create boxes.");
  },

  createBox: async (farmingRowId, position) => {
    const response = await fetchAPI("/boxes", {
      method: "POST",
      body: JSON.stringify({
        farmingRowId,
        tierNumber: position?.tierNumber,
        columnNumber: position?.columnNumber,
      }),
    });

    return rackMutation(response, "Unable to create box.");
  },

  updateBox: async (boxId, payload) => {
    const response = await fetchAPI(`/boxes/${boxId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    return rackMutation(response, "Unable to update box.");
  },

  updateBoxStatus: async (boxId, payload) => {
    const response = await fetchAPI(`/boxes/${boxId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    return rackMutation(response, "Unable to update box status.");
  },

  deactivateRow: async (row) => {
    const response = await fetchAPI(`/farming-rows/${row.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: row.name, status: "Closed", statusOnly: true }),
    });

    return rackMutation(response, "Unable to deactivate farming row.");
  },

  deactivateArea: async (area) => {
    const response = await fetchAPI(`/farming-areas/${area.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: area.name, status: "Closed", statusOnly: true }),
    });

    return unwrapData(response, "Unable to deactivate farming area.");
  },

  getInactiveAreas: async () => {
    const response = await fetchAPI("/farming-areas?isActive=false");

    return response?.data?.items ?? response?.data ?? [];
  },

  reactivateArea: async (area) => {
    const response = await fetchAPI(`/farming-areas/${area.id}`, {
      method: "PUT",

      body: JSON.stringify({ name: area.name, status: "Active", statusOnly: true }),
    });

    return unwrapData(response, "Unable to reactivate farming area.");
  },

  getInactiveRows: async (farmingAreaId = null) => {
    const params = new URLSearchParams();

    params.set("isActive", "false");

    if (farmingAreaId) {
      params.set("farmingAreaId", farmingAreaId);
    }

    const response = await fetchAPI(`/farming-rows?${params.toString()}`);

    return response?.data?.items ?? response?.data ?? [];
  },

  reactivateRow: async (row) => {
    const response = await fetchAPI(`/farming-rows/${row.id}`, {
      method: "PUT",

      body: JSON.stringify({ name: row.name, status: "Active", statusOnly: true }),
    });

    return unwrapData(response, "Unable to reactivate farming row.");
  },
};

export default farmManagementService;
