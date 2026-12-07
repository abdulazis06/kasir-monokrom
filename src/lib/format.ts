export function formatRupiah(amount: number): string {
  const isNeg = amount < 0;
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  return `${isNeg ? "-" : ""}Rp${formatted}`;
}

export function formatRupiahSpaced(amount: number): string {
  const isNeg = amount < 0;
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  return `${isNeg ? "-" : ""}Rp ${formatted}`;
}

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WIB_TIMEZONE = "Asia/Jakarta";

const wibFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: WIB_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export interface WibDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateKey: string;
}

export function getWibDateParts(dateInput: Date | string): WibDateParts {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const parts = wibFormatter.formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    year,
    month,
    day,
    hour,
    minute,
    dateKey: `${year}-${mm}-${dd}`,
  };
}

export function getWibStartOfDay(daysAgo = 0): Date {
  const { year, month, day } = getWibDateParts(new Date());
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  const todayWibMidnight = new Date(`${year}-${mm}-${dd}T00:00:00.000+07:00`);
  if (daysAgo === 0) return todayWibMidnight;
  return new Date(todayWibMidnight.getTime() - daysAgo * 86_400_000);
}

/**
 * Format: "05 Des 2026, 23.14" — matching original Monokrom Coffee Space thermal receipts (WIB)
 */
export function formatReceiptDateTime(dateInput: Date | string): string {
  const { year, month, day, hour, minute } = getWibDateParts(dateInput);
  const dd = String(day).padStart(2, "0");
  const mon = MONTHS_ID[month - 1] ?? "Jan";
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${dd} ${mon} ${year}, ${hh}.${mm}`;
}

/**
 * Format prefix: "DD/MM/YY" in WIB (Asia/Jakarta)
 */
export function formatReceiptDatePrefix(d: Date = new Date()): string {
  const { year, month, day } = getWibDateParts(d);
  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  const yy = String(year).slice(-2);
  return `${dd}/${mm}/${yy}`;
}
