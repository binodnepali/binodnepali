# Calendar API (Hamro Patro → portfolio → consumers)

Hamro Patro is scraped **only** on this site. Downstream projects (e.g.
[react-nepali-datetime-picker](https://github.com/binodnepali/react-nepali-datetime-picker))
fetch committed calendar JSON via the picker month API — they do not call Hamro.

## Endpoints

| Route | Purpose |
|-------|---------|
| `GET /api/ical` | Subscription ICS (current + next BS year) |
| `GET /api/ical/{year}` | Single-year ICS download |
| `GET /api/calendar/{year}/{month}` | Picker month grid JSON (`daysInMonth`, `weekdayOffset`, `days[]`) |
| `/calendar` | Human-facing feed page |

Example: [binodnepali.me/api/calendar/2083/9](https://binodnepali.me/api/calendar/2083/9)

Months are **1–12** (Baishakh = 1), matching Hamro URLs.

## Deploy checklist (new `/api/calendar` or parser changes)

1. **Merge to `main`** — Deno Deploy builds from GitHub (`binodnepali/binodnepali`).
2. **Wait for production** — confirm deploy finished in the Deno Deploy dashboard.
3. **Smoke test**
   ```bash
   curl -sS "https://binodnepali.me/api/calendar/2083/9" | head -c 400
   ```
   Expect JSON with `"daysInMonth"` and a day where `bsDay: 4` maps to `"adDate": "2026-12-19"`.
4. **Warm KV** (optional but recommended before picker bulk refresh):
   ```bash
   deno task warm-picker-grid -- --years 2080-2089
   ```
   Hits the live API so each month is scraped once and stored in Deno KV (24h TTL).
5. **Refresh picker data** (in `react-nepali-datetime-picker`):
   ```bash
   pnpm data:scrape -- --years 2080-2089
   pnpm data:build && pnpm data:validate && pnpm registry:build
   ```

## Warm cache task

```bash
# Production (fills Deno KV via deployed API)
deno task warm-picker-grid -- --years 2080-2089

# Custom host (preview)
deno task warm-picker-grid -- --years 2083-2083 --base-url https://your-preview.deno.dev

# Local parser check only (no KV; talks to Hamro directly)
deno task warm-picker-grid -- --years 2083-2083 --local
```

## Parser maintenance

When Hamro Patro changes layout:

1. Update `src/server/calendar/hamropatroBootstrap.ts` (and `scrape.ts` if needed).
2. `deno check src/server/calendar/*.ts`
3. `deno task warm-picker-grid -- --years 2083-2083 --local`
4. Deploy, smoke test, warm production cache, then run picker `data:scrape`.

## Environment

- `SITE_ORIGIN` — canonical URLs in ICS and docs (see `.env.sample`).