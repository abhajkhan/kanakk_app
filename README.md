# Kanakk App

A mobile-friendly expense tracker with Google/email sign-in, Firestore sync,
multiple expense sheets, sheet-specific tags, list/chart/calendar views, CSV import/export,
and PWA installation.

## Project structure

```text
index.html               # Static page markup, dialogs and data-action bindings
css/
  styles.css             # App-wide layouts and branding
  motion.css             # Interaction transitions and reduced-motion rules
js/
  main.js                # Application entry point and event routing
  tailwind-config.js     # Tailwind CDN theme configuration
  constants.js           # Colors and sheet emojis
  state.js               # Shared session, records, filters and view state
  services/
    firebase.js          # Firebase initialization and user-scoped collection paths
    sync.js              # Firestore snapshot subscriptions and UI refresh
    sheet-tags.js        # Transactional sheet tag catalogue updates
  features/
    auth.js              # Sign-in, sign-up, sign-out and profile
    sheets.js            # Sheet switching, create, rename and delete
    tags.js              # Sheet-specific tag management
    records.js           # Expense/income forms and CRUD
    filters.js           # Search, filter, sort and summary calculations
    csv.js               # CSV file import workflow
    export.js            # Export modal, file generation and sharing
  export/
    render.js            # Canvas summary and paginated statement layout
    pdf.js               # A4 image PDF serialization
  views/
    index.js             # View switching and active view dispatch
    list.js              # Grouped expense list and reusable record rows
    overview.js          # Expense chart and category breakdown
    calendar.js          # Calendar navigation and daily records
  ui/
    feedback.js          # Toasts and confirmation dialog
    more-menu.js         # Responsive More dialog and CSV picker
    motion.js            # Explicit view/sheet navigation fade
    tag-style.js         # Sheet-specific tag palette lookup
  utils/
    format.js            # Currency, dates and safe HTML display values
    csv.js               # CSV parsing and Notion date conversion
    tags.js              # Pure tag helpers and legacy compatibility
tests/                   # Dependency-free Node tests
manifest.json            # PWA metadata
sw.js                    # Versioned app-shell cache
icon-192.png
icon-512.png
```

## Development

No bundler, framework, npm install or build step is required. Serve the project
root over HTTP (ES modules cannot be reliably loaded via a file:// URL).

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. An internet connection and a configured Firebase
project are required for cloud functionality. Firebase Auth may require adding
localhost as an authorized domain in the project's console.

For automated utility and structure tests (Node.js 18+):

```bash
npm test
```

## How the code works

1. The browser loads index.html and the CSS/theme configuration.
2. js/main.js binds the data-click, data-change, data-input and data-submit
   attributes to explicit handlers, initializes confirmation feedback and starts
   Firebase authentication.
3. Auth starts/stops the snapshot listeners in services/sync.js.
4. Snapshots populate the shared state and call the relevant feature renderers.
5. Filters derive the visible records and dispatch to the active view.
6. Mutations use the existing user-scoped Firestore paths; snapshots refresh the UI.

When editing a feature, start with the corresponding feature or view module.
Keep reusable pure helpers in utils, Firebase configuration in services, and
cross-feature state in state.js. Feature-local state stays in its own module.
Use escaped data attributes for dynamic UI values instead of interpolating
user-provided strings into executable event handlers.

## Deployment and PWA

Deploy the repository root as before (e.g., GitHub Pages from main). All local
asset paths are relative, so the app works under a repository subpath.

When adding or renaming a frontend asset, update the ASSETS list in sw.js.
Increment CACHE_NAME for each frontend release so an installed app can refresh
its cached module set. The service worker caches the local app shell; external
Firebase/Tailwind resources still use their normal network behavior. This is
not a guarantee of full offline operation.

The refactor retains the original Firebase project, collection/document layout,
SDK version and no-build deployment. No database migration is required.


## Sheet-specific tags

Each sheet stores its own `tags` array of { name, color } objects. New sheets
start empty and tags are optional. Income and Expense are transaction types,
not tags. For compatibility, expense documents continue to use the existing
`categories` array (tag names) and `tag` field (transaction type).

Legacy sheets without a tags array derive their available tags from their own
existing records, using colors from the old global categories collection. The
first tag mutation persists the local catalogue transactionally, without
changing old expense documents or the global collection. Unused legacy global
tags are not automatically copied; add them to a sheet when needed. Removing
a tag from a catalogue never removes it from historical records. Historical
tags remain filterable, and a deleted tag can be re-added.

CSV export uses Tags and Type columns; import also accepts the legacy Category
and Tags format. Imported tag definitions are added to the target sheet only.
Tag catalogue changes require an online Firestore transaction.

## Table pagination and date filtering

The date dropdown supports All Time, This Month, Last 30 Days, Last 7 Days,
On or after, On or before, and Between dates. Custom dates are inclusive;
incomplete or reversed ranges display a hint and temporarily show all dates.
Only the Last 7 Days preset uses a weekly section; other views group by month.

The table renders the first 50 matching records in the selected sort order
(newest first by default). An IntersectionObserver loads the next page near the
bottom, with a Load more button as a fallback. Existing months are extended
without duplicate headers. Changing filters, sort or sheet resets the page.
All matching records still participate in totals, chart, calendar, and CSV export.
Pagination is client-side rendering, not a Firestore cursor: the existing full
snapshot subscription is retained for offline use and complete aggregates.

## Calendar daily totals and last-used sheet

Selecting a calendar date shows only daily expenses above the day's records,
using the same filtered records as the daily list. Empty days show ₹0.00.
The app remembers the last selected or created sheet using account-scoped
localStorage, restoring it after reload or reopening on the same browser/PWA.
If the sheet no longer exists, the app selects an available sheet. An incomplete
offline snapshot does not overwrite the saved preference. This preference is
device/browser-local; it does not require changes to Firestore or sync between devices.


## Record ordering

Date: Newest (the default) sorts by transaction date descending, then by
immutable creation timestamp in milliseconds. Date: Oldest reverses both.
New manual and imported records store `createdAt` and `updatedAt`; editing
updates only `updatedAt`. Existing records use their available `updatedAt`
when creation time is absent, and freeze that value on first edit. Records
without a usable timestamp remain sortable after known times on the same
date, using document IDs for deterministic ties. No bulk migration is needed.

## Export reports (Phase 1)

Open **Export** from the sheet toolbar. Choose Visual Summary (PNG), Statement
(PDF), or Raw CSV. The default uses the current Table date, search, type and tag
filters, including records not yet rendered by pagination. Presets can replace
the date range; selecting another range clears Table search/type restrictions.
The export preview is a snapshot; reopen if the sheet changes during generation.

- **Statement:** inclusive start/end dates, earliest-first ledger, full-sheet
  opening balance before the start, period income/spend, and reconciled closing
  balance. Statements intentionally ignore search/type/tag filters, so their
  balances are not misleading. PDF pages have repeated table headers and page
  numbering. Unicode is rendered by Canvas and embedded as high-resolution
  images; PDF text is not selectable/searchable.
- **Visual Summary:** 420px logical width, 3× PNG, totals, spending donut
  and sorted tag breakdown. Multi-tag expenses split equally (remainder paise
  distributed deterministically); unlabeled expenses count as Untagged.
- **CSV:** signed numeric Amount, INR Currency column, ISO dates, quoted text,
  multiline notes and spreadsheet-formula protection. Legacy imports remain supported.

Generate first, then Download or Share (native file sharing when available;
otherwise download). A successful share or explicit confirmation of a saved
statement updates the latest covered end date on this device for the current
account/sheet. Cached statements and future end dates do not advance it.
Since last export starts the following calendar day, avoiding duplicated rows.
No Firestore schema changes, external export libraries, or QR functionality.

Export logic lives in `js/features/export.js`, data/CSV helpers in
`js/utils/export-*.js`, and Canvas/PDF rendering in `js/export/`.


## Compact navigation (Phase 2)

The sticky header contains the active sheet selector, Export, and More, at
approximately 56px on mobile. The global Add Record action is in the mobile
bottom navigation and in the desktop header; both are never visible together.
The Calendar's contextual add-on-date action remains available.

More opens a native modal dialog: a bottom sheet on mobile and a small panel
on desktop. It contains account details, Manage sheets, Manage tags, Import
CSV and Sign out. The dialog closes before opening another action, supports
Escape/backdrop dismissal, and retains the native file picker and export flow.
The More dialog also closes when the authenticated session changes.
The narrowest mobile screens show an icon-only Export action with an accessible
label. Bottom navigation and the filtered-total bar respect bottom safe areas.
QR code generation remains deferred.

## Brand identity and interaction polish (Phase 3)

The active sheet name is the primary heading in the compact header. The
original PWA/report logo is the only header brand cue; the `kanakk.` wordmark
remains on the loading/login screens and exports. The sheet selector retains
sheet emojis in its native options, provides a full-size tap target, and can
show up to two lines of a long sheet name. Export is icon-only below 400px
with an accessible label to prioritize sheet-name visibility. The login and auth loading screens
reuse the same logo, with breathing income/expense-colored bars during auth.
The loading overlay is dismissed by the existing auth callback, not a delay.

Motion styles are separated into `css/motion.css`: More and Export dialogs,
other modal panels, toast notifications, tab and button states. Browsers with
discrete display/top-layer transitions animate dismissal; older browsers get
entry-only motion. Explicit view and sheet changes fade the active view only,
not pagination or snapshot updates. Rapid switches cancel previous fades.
System reduced-motion settings disable interaction and loading animations.
No new runtime dependencies, database or export calculation changes.

### Cloud sync status

The header logo carries a small status indicator; open More for its full
description. It uses the existing sheets and expenses Firestore snapshots
(with metadata events), plus a non-blocking SDK pending-write confirmation.
Synced requires both collections to report server-current, no pending local
writes, and the SDK queue to be acknowledged. Cached, syncing, offline,
offline with pending changes, checking, and unconfirmed/error are distinct
states. Device connectivity is a hint, not proof of backend connectivity.
On reconnect, fresh metadata is required before showing Synced again.

The indicator is informational. It does not initiate reads, modify/retry any
writes, block navigation, change persistence settings, or affect export guards.
The local cache is not guaranteed to be persisted to disk (the existing
Firestore persistence setup is unchanged). Read-only legacy categories are
not part of the sheets/expenses sync status.
