import { minTenths, maxTenths } from "../../shared/rating";
export const twoDigits = (value: number) => String(value).padStart(2, "0");
export const monthDays = (year: number, month: number) => new Date(year, month, 0, 12).getDate();
export function wheelDate(year: number, month: number, preferred: number) {
  return [year, twoDigits(month), twoDigits(Math.min(preferred, monthDays(year, month)))].join("-");
}
export const moveScore = (tenths: number, delta: number) =>
  Math.max(minTenths, Math.min(maxTenths, tenths + delta));
