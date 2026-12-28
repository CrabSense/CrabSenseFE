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
