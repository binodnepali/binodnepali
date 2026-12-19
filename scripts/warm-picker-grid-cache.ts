/**
 * Pre-fill Deno KV picker month grids by calling the deployed API, or scrape
 * Hamro locally (--local) to validate the parser without warming KV.
 *
 * Usage:
 *   deno task warm-picker-grid -- --years 2080-2089
 *   deno task warm-picker-grid -- --years 2083-2083 --base-url https://binodnepali.me
 *   deno task warm-picker-grid -- --years 2083-2083 --local
 */

import { scrapePickerMonthGrid } from "../src/server/calendar/scrape.ts";

const DEFAULT_BASE_URL = "https://binodnepali.me";
const DEFAULT_MIN_YEAR = 2080;
const DEFAULT_MAX_YEAR = 2089;
const CONCURRENCY = 3;
const DELAY_MS = 300;

interface Options {
  minYear: number;
  maxYear: number;
  baseUrl: string;
  local: boolean;
}

function parseArgs(): Options {
  const args = Deno.args;
  let minYear = DEFAULT_MIN_YEAR;
  let maxYear = DEFAULT_MAX_YEAR;
  let baseUrl = DEFAULT_BASE_URL;
  let local = false;

  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--years" && args[index + 1]) {
      const [start, end] = args[index + 1].split("-").map(Number);
      minYear = start;
      maxYear = end ?? start;
      index++;
    }
    if (args[index] === "--base-url" && args[index + 1]) {
      baseUrl = args[index + 1].replace(/\/$/, "");
      index++;
    }
    if (args[index] === "--local") {
      local = true;
    }
  }

  return { minYear, maxYear, baseUrl, local };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function warmRemote(
  baseUrl: string,
  year: number,
  month: number,
): Promise<void> {
  const url = `${baseUrl}/api/calendar/${year}/${month}`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`${url} → ${response.status} ${response.statusText}`);
  }
  const body = await response.json();
  if (!body?.days?.length) {
    throw new Error(`${url} → empty days array`);
  }
}

async function warmLocal(year: number, month: number): Promise<void> {
  const grid = await scrapePickerMonthGrid(year, month);
  if (!grid?.days?.length) {
    throw new Error(`No grid for ${year}/${month}`);
  }
}

async function mapPool<T>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<void>,
): Promise<{ ok: number; failed: { item: T; error: Error }[] }> {
  const failed: { item: T; error: Error }[] = [];
  let ok = 0;
  let next = 0;

  async function worker(): Promise<void> {
    while (next < items.length) {
      const index = next++;
      const item = items[index];
      try {
        await fn(item);
        ok++;
      } catch (error) {
        failed.push({
          item,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
      await sleep(DELAY_MS);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return { ok, failed };
}

if (import.meta.main) {
  const { minYear, maxYear, baseUrl, local } = parseArgs();
  const tasks: { year: number; month: number }[] = [];

  for (let year = minYear; year <= maxYear; year++) {
    for (let month = 1; month <= 12; month++) {
      tasks.push({ year, month });
    }
  }

  const mode = local
    ? "local Hamro scrape (does not write Deno KV)"
    : `remote API ${baseUrl}/api/calendar`;
  console.log(
    `Warming ${tasks.length} month(s) for ${minYear}-${maxYear} via ${mode}...`,
  );

  const { ok, failed } = await mapPool(tasks, CONCURRENCY, async ({ year, month }) => {
    if (local) {
      await warmLocal(year, month);
    } else {
      await warmRemote(baseUrl, year, month);
    }
    console.log(`✓ ${year}/${month}`);
  });

  console.log(`\nDone: ${ok} ok, ${failed.length} failed`);
  if (failed.length > 0) {
    for (const { item, error } of failed.slice(0, 10)) {
      console.error(`✗ ${item.year}/${item.month}: ${error.message}`);
    }
    Deno.exit(1);
  }
}