export const BACKUP_FREQUENCIES = Object.freeze(["Daily", "Weekly", "Every6Hours"]);
const validTime = value => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export function backupSlots(frequency, time) {
  if (!BACKUP_FREQUENCIES.includes(frequency) || !validTime(time)) return [];
  const [hour, minute] = time.split(":");
  return Array.from({length: frequency === "Every6Hours" ? 4 : 1}, (_, i) =>
    String((Number(hour) + 6 * i) % 24).padStart(2, "0") + ":" + minute).sort();
}
export function backupSchedulePayload(schedule) {
  if (typeof schedule?.enabled !== "boolean" || !BACKUP_FREQUENCIES.includes(schedule.frequency) || !validTime(schedule.backupTime))
    throw new Error("Lịch backup không hợp lệ.");
  const raw = schedule.retentionDays;
  const days = typeof raw === "number" || (typeof raw === "string" && /^\d+$/.test(raw)) ? Number(raw) : NaN;
  if (!Number.isInteger(days) || days < 1 || days > 3650)
    throw new Error("Thời gian lưu phải từ 1 đến 3650 ngày.");
  return {enabled: schedule.enabled, frequency: schedule.frequency, backupTime: schedule.backupTime, retentionDays: days};
}
