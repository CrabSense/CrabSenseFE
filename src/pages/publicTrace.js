export function normalizeFC(raw) {
  const code = String(raw ?? "").trim().toUpperCase();
  return /^FC-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(code) && code.length <= 100 ? code : "";
}

const dates = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
});
const grams = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
export function traceField(key, value) {
  if (value == null || !String(value).trim()) return "—";
  if (key === "weightGram") return Number.isFinite(Number(value)) ? grams.format(value) + " g" : "—";
  if (!key.endsWith("Date")) return String(value);
  const raw = String(value);
  const date = new Date(raw.includes("T") && !/(Z|[+-]\d\d:\d\d)$/i.test(raw) ? raw + "Z" : raw);
  return Number.isNaN(date.getTime()) ? "—" : dates.format(date);
}
