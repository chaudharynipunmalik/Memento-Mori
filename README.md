# Memento Mori — Life in Weeks

Your life as a live grid of weeks. Enter your date of birth and watch every
week lived, the week you're in right now, and the weeks that remain, updated in
real time from your system clock.

Plain HTML, modular CSS and vanilla JavaScript. No framework, no build step, no
dependencies.

## Features

- **Live updates** — everything is derived from `new Date()` every second. The
  stats, the countdown and the current-week marker move on their own; nothing
  needs refreshing or re-colouring.
- **Dashboard** — units lived, units remaining (to your target age), percentage
  lived, and a ticking countdown to the end of the current unit.
- **Four granularities** — Daily, Weekly (default), Monthly, Yearly.
- **Three cell states** — lived (bone-coloured ash that fades with age, so the
  oldest years are dimmest), current (ember amber, the only warm colour) and
  remaining (bare outlines).
- **A memento mori mood** — warm black, serif type, the remaining count as the
  hero number, blunt wording ("weeks left", "week gone in") and a
  rotating daily quote from Seneca and Marcus Aurelius.
- **Hover / tap tooltip** — age and unit number (e.g. "Age 20, Week 14"), the
  exact calendar date range, and the status.
- **Settings** — a subtle gear button edits your date of birth and target
  lifespan (default 70 years, 1–120 allowed) or resets everything.
- **Responsive** — the whole grid fits the screen with no horizontal scrolling.
  Wide screens put years across the top; tall screens (phones) put years down
  the side.
- **Private** — nothing leaves your browser.

## Getting started

No installation needed.

1. Open `index.html` in a modern browser (or the single-file
   `memento-mori-standalone.html`, which has the CSS and JS inlined).
2. Enter your date of birth and, optionally, a target lifespan.
3. Click **Show my life** (or press Enter).

To serve it locally instead:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static host works (GitHub Pages, Netlify, an S3 bucket). Hosting does not
affect performance, because everything runs in the browser.

## How the grid is calculated

All maths lives in `js/life.js` and is based on local calendar dates, so every
cell boundary is a local midnight and the grid ends exactly on your target
birthday.

| View    | One cell is…                                                                 | Layout                              |
| ------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| Daily   | one calendar day                                                             | one row per year of age             |
| Weekly  | 7 days; 52 per year of age, the 52nd stretches to the next birthday (8–9 days) | one row (or column) per year of age |
| Monthly | birthday day-of-month to the next (31st clamps to 30th/28th in short months) | 12 per year                         |
| Yearly  | birthday to birthday                                                         | 10 per row (decades)                |

The stretched 52nd week keeps rows aligned with birthdays; weeks never drift
from the calendar over 70 years. Lived, current and remaining counts always add
up to the total number of cells.

## Project structure

```
memento-mori/
├── index.html                      # markup: dashboard, grid area, tooltip, dialog
├── memento-mori-standalone.html    # same app as one self-contained file
├── css/
│   ├── base.css        # tokens (colours, radii, fonts), reset, page shell
│   ├── dashboard.css   # top bar: brand, stats, granularity switch, gear
│   ├── grid.css        # grid, cell states, landscape (years-across) layout
│   ├── tooltip.css     # hover / tap tooltip
│   ├── modal.css       # date-of-birth / settings dialog
│   ├── legend.css      # footer legend
│   └── responsive.css  # breakpoints (loaded last)
└── js/
    ├── life.js         # pure date maths (no DOM; also runs in Node)
    ├── storage.js      # localStorage persistence with in-memory fallback
    ├── grid.js         # renders the grid, auto-sizes it, updates cells
    ├── tooltip.js      # positions the tooltip next to a cell
    └── app.js          # wires state, dashboard, grid, dialog and timers
```

Scripts are loaded with plain `<script>` tags and share a small `window.MM`
namespace, so the app also works when opened straight from disk (`file://`),
where ES modules are blocked.

## Data and privacy

Your date of birth, target lifespan and selected view are stored in
`localStorage` under the key `memento-mori:v1`. They never leave your device. If
storage is unavailable (private mode, some embedded previews), the app keeps
working for the session using memory only. **Reset** in the settings dialog
clears the stored data.

## Customising

- **Default lifespan / view** — `DEFAULTS` in `js/storage.js`.
- **Maximum lifespan** — `MAX_LIFESPAN` in `js/life.js`.
- **Colours** — tokens at the top of `css/base.css`. The current-week colour is
  `--current`. Lived weeks fade from 32% to 74% lightness across the years;
  change the numbers in `render()` in `js/grid.js` and the hue in `.cell.lived`
  in `css/grid.css`.
- **Quotes** — the `QUOTES` list in `js/app.js` (one is shown per day).
- **Wording** — dashboard labels are in `index.html` and `updateLabels()` in
  `js/app.js`.
- **Cell sizing / gaps** — the `options` list in `layout()` in `js/grid.js`.
- **When the layout flips** — `wantTransposed()` in `js/grid.js` (wide screens
  only, weekly and monthly views only).

## Performance notes

The grid is thousands of DOM nodes (3,640 in the weekly view, about 25,500 in
the daily view), so the styling is deliberately cheap: flat fills, no per-cell
shadows or gradients, and no `backdrop-filter` blur. Each tick only updates the
stats text, and only cells whose state actually changed are touched. Events use
a single delegated listener on the grid.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. It uses the native
`<dialog>` element, CSS Grid, `ResizeObserver` and pointer events.

## Known limitations

- The grid and tooltip are mouse/touch only; there is no keyboard navigation of
  individual cells yet.
- The daily view draws about 25,500 squares at roughly 2–3 px each on a typical
  desktop. It reads as a texture; use the tooltip for exact days.
- Dates use your device's local time zone and locale for formatting.
- Rendering uses DOM elements, not `<canvas>`. A canvas renderer would be the
  next step for even smoother daily-view performance.
