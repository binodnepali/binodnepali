import { FreshContext } from "$fresh/server.ts";

import {
  getPickerMonthGrid,
  MAX_YEAR,
  MIN_YEAR,
} from "../../../../src/server/calendar/service.ts";

// Machine-readable Bikram Sambat month grid for tools (e.g.
// react-nepali-datetime-picker `data:scrape -- --source portfolio`).
// Same Hamro Patro bootstrap scrape as /api/ical, including Deno KV cache.
export const handler = async (
  _req: Request,
  ctx: FreshContext,
): Promise<Response> => {
  const year = Number(ctx.params.year);
  const month = Number(ctx.params.month);

  if (
    !Number.isInteger(year) ||
    year < MIN_YEAR ||
    year > MAX_YEAR ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return new Response(
      JSON.stringify({
        error:
          `Year must be ${MIN_YEAR}–${MAX_YEAR} and month must be 1–12`,
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  try {
    const grid = await getPickerMonthGrid(year, month);
    return Response.json(grid, {
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error(`Failed to build picker grid for ${year}/${month}:`, err);
    return new Response(
      JSON.stringify({ error: "Failed to load calendar month" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }
};