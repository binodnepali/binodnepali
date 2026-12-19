// Hamro Patro SSR bootstrap payload — shared between ICS scraping and
// machine-readable month grids (e.g. react-nepali-datetime-picker data builds).

export interface BootstrapDay {
  year_ad: number;
  month_ad: number;
  day_ad: number;
  year_bs: number;
  month_bs: number;
  day_bs: number;
  dayOfWeek: number;
  inMonth: boolean;
  dayBsNp: string;
  tithiShort?: string;
  isHoliday?: boolean;
  patroEvent?: { titleEn?: string; titleNp?: string; isHoliday?: boolean } | null;
}

export interface BootstrapMonth {
  yearBs: number;
  monthBs: number;
  monthNameNp: string;
  monthNameEn: string;
  yearBsNp: string;
  daysInMonth: number;
  weekdayHeaders: { np: string; en: string }[];
  days: BootstrapDay[];
}

export interface BootstrapPayload {
  page?: string;
  today?: { year_bs?: number };
  data?: {
    calendar?: {
      initialMonths?: BootstrapMonth[];
    };
  };
}

export interface PickerDay {
  bsYear: number;
  bsMonth: number;
  bsDay: number;
  adDate: string;
  weekday: number;
  events?: string[];
  isHoliday: boolean;
}

export interface PickerMonthGrid {
  daysInMonth: number;
  weekdayOffset: number;
  days: PickerDay[];
}

const BOOTSTRAP_RE = /<script id="hp-bootstrap"[^>]*>([\s\S]*?)<\/script>/;

export function extractBootstrap(html: string): BootstrapPayload | null {
  const match = html.match(BOOTSTRAP_RE);
  const raw = match?.[1]?.trim();
  if (!raw) return null;

  try {
    return JSON.parse(raw) as BootstrapPayload;
  } catch {
    return null;
  }
}

export function findBootstrapMonth(
  payload: BootstrapPayload | null,
  year: number,
  month: number,
): BootstrapMonth | null {
  const months = payload?.data?.calendar?.initialMonths ?? [];
  return months.find((m) => m.yearBs === year && m.monthBs === month) ?? null;
}

function formatAdDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function mapBootstrapDayToPicker(day: BootstrapDay): PickerDay {
  const eventTitle = day.patroEvent?.titleEn?.trim();
  const events = eventTitle
    ? [eventTitle.replace(/\.\.\.$/, "")]
    : undefined;

  return {
    bsYear: day.year_bs,
    bsMonth: day.month_bs,
    bsDay: day.day_bs,
    adDate: formatAdDateKey(day.year_ad, day.month_ad, day.day_ad),
    weekday: day.dayOfWeek,
    events,
    isHoliday: Boolean(day.isHoliday || day.patroEvent?.isHoliday),
  };
}

export function pickerMonthGridFromBootstrap(
  month: BootstrapMonth,
): PickerMonthGrid {
  const days = month.days.map(mapBootstrapDayToPicker);
  const firstCurrentIndex = month.days.findIndex(
    (day) =>
      day.year_bs === month.yearBs &&
      day.month_bs === month.monthBs &&
      day.day_bs === 1,
  );

  return {
    daysInMonth: month.daysInMonth,
    weekdayOffset: firstCurrentIndex >= 0 ? firstCurrentIndex : 0,
    days,
  };
}

export function parsePickerMonthGrid(
  html: string,
  year: number,
  month: number,
): PickerMonthGrid | null {
  const payload = extractBootstrap(html);
  const target = findBootstrapMonth(payload, year, month);
  if (!target) return null;
  return pickerMonthGridFromBootstrap(target);
}