// Scrapes Nepali calendar data (Bikram Sambat) from hamropatro.com.
// The site embeds month data in <script id="hp-bootstrap"> JSON (SSR), so we
// parse that payload with no JS execution — suitable for Deno Deploy.

import { CalendarDay } from "../../types/CalendarDay.ts";
import {
  BootstrapDay,
  BootstrapMonth,
  extractBootstrap,
  findBootstrapMonth,
  parsePickerMonthGrid,
  type PickerMonthGrid,
} from "./hamropatroBootstrap.ts";

const MONTHS_PER_YEAR = 12;
const BASE_URL = "https://www.hamropatro.com/calendar";
// A browser-like UA avoids being served a stripped-down/blocked response.
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const AD_MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return await res.text();
}

function formatAdFullDate(
  yearAd: number,
  monthAd: number,
  dayAd: number,
): string {
  const monthName = AD_MONTH_NAMES[monthAd - 1];
  if (!monthName) return "";
  return `${monthName} ${dayAd}, ${yearAd}`;
}

function mapDay(
  day: BootstrapDay,
  month: BootstrapMonth,
): CalendarDay | null {
  if (!day.inMonth) return null;

  const weekday = month.weekdayHeaders[day.dayOfWeek]?.np ?? "";
  const bsFullDate = [
    day.dayBsNp,
    month.monthNameNp,
    month.yearBsNp,
  ].filter(Boolean).join(" ") + (weekday ? `, ${weekday}` : "");

  const event = day.patroEvent?.titleNp?.trim() ?? "";

  return {
    bsDay: day.dayBsNp,
    bsFullDate,
    adFullDate: formatAdFullDate(day.year_ad, day.month_ad, day.day_ad),
    tithi: day.tithiShort?.trim() ?? "",
    panchanga: "",
    event,
  };
}

function parseMonthDays(
  html: string,
  year: number,
  month: number,
): CalendarDay[] {
  const payload = extractBootstrap(html);
  const target = findBootstrapMonth(payload, year, month);
  if (!target) return [];

  const days: CalendarDay[] = [];
  for (const day of target.days) {
    const mapped = mapDay(day, target);
    if (mapped) days.push(mapped);
  }
  return days;
}

export async function scrapeMonth(
  year: number,
  month: number,
): Promise<CalendarDay[]> {
  const html = await fetchHtml(`${BASE_URL}/${year}/${month}`);
  return parseMonthDays(html, year, month);
}

export async function scrapePickerMonthGrid(
  year: number,
  month: number,
): Promise<PickerMonthGrid | null> {
  const html = await fetchHtml(`${BASE_URL}/${year}/${month}`);
  return parsePickerMonthGrid(html, year, month);
}

export async function scrapeYear(year: number): Promise<CalendarDay[]> {
  const allDays: CalendarDay[] = [];

  // Sequential month-by-month scraping for reliability over speed.
  for (let month = 1; month <= MONTHS_PER_YEAR; month++) {
    const monthData = await scrapeMonth(year, month);
    allDays.push(...monthData);
  }

  return allDays;
}

// Resolves the current Bikram Sambat year from hamropatro's bootstrap payload
// (`today.year_bs`). Used by the stable subscription endpoint so users never
// have to pass a year.
export async function getCurrentBsYear(): Promise<number | null> {
  const html = await fetchHtml(BASE_URL);
  const payload = extractBootstrap(html);
  const year = payload?.today?.year_bs;
  return typeof year === "number" && year > 0 ? year : null;
}