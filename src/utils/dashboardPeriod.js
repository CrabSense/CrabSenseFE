const FARM_TIME_ZONE = "Asia/Ho_Chi_Minh";
const FARM_UTC_OFFSET_MINUTES = 7 * 60;
const DAY_MS = 24 * 60 * 60 * 1000;

function farmDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: FARM_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  return Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );
}

function isoWeekValue(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isoDay = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - isoDay);

  const weekYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil(((date - yearStart) / DAY_MS + 1) / 7);

  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

export function currentDashboardPeriodValue(type, now = new Date()) {
  const { year, month, day } = farmDateParts(now);

  return type === "week"
    ? isoWeekValue(year, month, day)
    : `${year}-${String(month).padStart(2, "0")}`;
}

function toFarmUtcIso(year, month, day) {
  const utcMillis =
    Date.UTC(year, month - 1, day)
    - FARM_UTC_OFFSET_MINUTES * 60 * 1000;

  return new Date(utcMillis).toISOString();
}

export function getDashboardPeriodRange(type, value) {
  if (type === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) return null;

    const nextMonth = new Date(Date.UTC(year, month, 1));

    return {
      periodStartUtc: toFarmUtcIso(year, month, 1),
      periodEndUtc: toFarmUtcIso(
        nextMonth.getUTCFullYear(),
        nextMonth.getUTCMonth() + 1,
        1
      ),
    };
  }

  if (type === "week") {
    const match = /^(\d{4})-W(\d{2})$/.exec(value);
    if (!match) return null;

    const weekYear = Number(match[1]);
    const week = Number(match[2]);
    if (week < 1 || week > 53) return null;

    const januaryFourth = new Date(Date.UTC(weekYear, 0, 4));
    const isoDay = januaryFourth.getUTCDay() || 7;
    const monday = new Date(januaryFourth);
    monday.setUTCDate(
      januaryFourth.getUTCDate() - isoDay + 1 + (week - 1) * 7
    );

    if (isoWeekValue(
      monday.getUTCFullYear(),
      monday.getUTCMonth() + 1,
      monday.getUTCDate()
    ) !== `${weekYear}-W${String(week).padStart(2, "0")}`) {
      return null;
    }

    const nextMonday = new Date(monday);
    nextMonday.setUTCDate(monday.getUTCDate() + 7);

    return {
      periodStartUtc: toFarmUtcIso(
        monday.getUTCFullYear(),
        monday.getUTCMonth() + 1,
        monday.getUTCDate()
      ),
      periodEndUtc: toFarmUtcIso(
        nextMonday.getUTCFullYear(),
        nextMonday.getUTCMonth() + 1,
        nextMonday.getUTCDate()
      ),
    };
  }

  return null;
}
