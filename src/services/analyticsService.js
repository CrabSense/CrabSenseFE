import fetchAPI from "./api";
import { verifyEfficiency } from "./efficiencyContract.js";

const unwrapWrappedReport = (response, fallbackMessage) => {
  if (!response?.success) {
    throw new Error(response?.message || fallbackMessage);
  }

  return response.data;
};

// Convert YYYY-MM-DD to YYYY-MM-DDTHH:mm:ssZ

function formatDateForApi(value) {
  if (!value) return null;

  const dateString = String(value).trim();

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return `${dateString}T00:00:00Z`;
  }

  // YYYY-MM-DDTHH:mm:ss
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(dateString)) {
    return `${dateString}Z`;
  }

  // YYYY-MM-DDTHH:mm:ssZ
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/i.test(dateString)) {
    return dateString;
  }

  throw new Error(`Invalid analytics date format: ${dateString}`);
}

const buildDateParams = ({
  fromDate,
  toDate,
  areaId,
  farmingAreaId,
  crabLotId,
} = {}) => {
  const params = new URLSearchParams();
  // YYYY-MM-DD values are Vietnam calendar labels shared with the production charts.
  if (fromDate || toDate) params.set("farmCalendar", "true");

  if (areaId) {
    params.set("areaId", areaId);
  }
  if (farmingAreaId) {
    params.set("farmingAreaId", farmingAreaId);
  }
  if (crabLotId) {
    params.set("crabLotId", crabLotId);
  }

  if (fromDate) {
    params.set("fromDate", formatDateForApi(fromDate));
  }

  if (toDate) {
    params.set("toDate", formatDateForApi(toDate));
  }

  return params;
};

const analyticsService = {
  getHarvestReport: async ({
    farmingAreaId = null,
    fromDate = null,
    toDate = null,
    crabLotId = null,
  } = {}) => {
    const params = buildDateParams({
      farmingAreaId,
      fromDate,
      toDate,
      crabLotId,
    });
    const query = params.toString();
    const response = await fetchAPI(
      `/reports/harvest${query ? `?${query}` : ""}`,
    );

    /*
     * Harvest endpoint khác các report còn lại:
     * Controller trả trực tiếp HarvestReportDto,
     * không wrap { success, data }.
     */
    return response;
  },

  getInventoryReport: async ({ farmingAreaId = null, crabLotId = null } = {}) => {
    const params = buildDateParams({ farmingAreaId, crabLotId });
    const query = params.toString();
    const response = await fetchAPI(
      `/reports/inventory${query ? `?${query}` : ""}`,
    );

    return unwrapWrappedReport(response, "Unable to load inventory report.");
  },

  getSurvivalReport: async ({
    areaId = null,
    fromDate = null,
    toDate = null,
    crabLotId = null,
  } = {}) => {
    const params = buildDateParams({
      areaId,
      fromDate,
      toDate,
      crabLotId,
    });

    const response = await fetchAPI(
      `/reports/survival-rate?${params.toString()}`,
    );

    return unwrapWrappedReport(response, "Unable to load survival report.");
  },

  getMoltingReport: async ({
    areaId = null,
    fromDate = null,
    toDate = null,
    crabLotId = null,
  } = {}) => {
    const params = buildDateParams({ areaId, fromDate, toDate, crabLotId });
    const query = params.toString();
    const response = await fetchAPI(
      `/reports/molting${query ? `?${query}` : ""}`,
    );

    return unwrapWrappedReport(response, "Unable to load molting report.");
  },

  getOperationalEfficiency: async ({
    fromDate = null,
    toDate = null,
    farmingAreaId = null,
    crabLotId = null,
  } = {}) => {
    const params = buildDateParams({
      fromDate,
      toDate,
      farmingAreaId,
      crabLotId,
    });

    const response = await fetchAPI(
      `/reports/operational-efficiency?${params.toString()}`,
    );
    return verifyEfficiency(unwrapWrappedReport(
      response,
      "Unable to load operational efficiency.",
    ), farmingAreaId);
  },
};

export default analyticsService;
