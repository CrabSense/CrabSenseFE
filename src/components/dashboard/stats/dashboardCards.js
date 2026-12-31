export const cardIcons = {
  crabs: "crab-living",
  boxes: "farming-boxes",
  alerts: "open-alerts",
  devices: "iot-devices",
  stocking: "crab-stocking",
  molting: "crab-molted",
  harvest: "crab-harvest",
  mortality: "crab-mortality",
};

export const farmTimeZone = "Asia/Ho_Chi_Minh";
export const known = (value) => Number.isFinite(value) && value >= 0;

export function cardFormat(language) {
  const locale = language === "en" ? "en-GB" : "vi-VN";
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
  const number = (value) => known(value) ? formatter.format(value) : "—";
  const percent = (value) => known(value) ? number(value) + "%" : "—";
  const kg = (value) => known(value) ? number(value) + " kg" : "—";
  const date = (value, options = { day: "2-digit", month: "2-digit", year: "numeric" }) =>
    value && Number.isFinite(Date.parse(value))
      ? new Date(value).toLocaleString(locale, { ...options, timeZone: farmTimeZone })
      : "—";
  return { number, percent, kg, date };
}

export function displayName(row) {
  // Use the physical identifier, never a page-dependent index for two similar boards.
  const board = /^waterbench-(master|slave)-([a-f0-9]{12})$/i.exec(row.code);
  if (!board) return row.deviceKind === "camera" ? row.code : row.deviceName || row.code;
  const model = board[1].toLowerCase() === "master" ? "Master" : "Slave";
  return "WaterBench " + model + " · " + board[2].slice(-4).toUpperCase();
}

export function devicePresentation(row) {
  const camera = row.deviceKind === "camera" && row.code === "CAM_WATER_BEND";
  const verified = camera && row.state === "online" && row.occurredAt &&
    Number.isFinite(Date.parse(row.occurredAt)) &&
    Date.parse(row.cameraProbedAt) === Date.parse(row.occurredAt);
  return {
    camera,
    status: camera && row.state === "error" ? "cameraError" : row.state,
    note: row.reasonCode || (verified ? "cameraVerified" : null),
  };
}
