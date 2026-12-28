export const monthDay = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "UTC" });
export const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" });

export function localDateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function calendarWeek(now: Date) {
  // 本地日期映射到 UTC 日历刻度，按日推进时不受夏令时切换影响。
  const today = localDateKey(now);
  const calendarDay = new Date(`${today}T00:00:00Z`);
  const monday = calendarDay.getUTCDate() - (calendarDay.getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(calendarDay.getUTCFullYear(), calendarDay.getUTCMonth(), monday + index));
    const key = date.toISOString().slice(0, 10);
    return { key, date, isToday: key === today, isFuture: key > today };
  });
}
