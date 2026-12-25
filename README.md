# Kanakk App

A mobile-friendly expense tracker with Google/email sign-in, Firestore sync,
multiple expense sheets, categories, list/chart/calendar views, CSV import/export,
and PWA installation.

## Project structure

```text
index.html               # Static page markup, dialogs and data-action bindings
css/
  styles.css             # App-wide styles and animation
js/
  main.js                # Application entry point and event routing
  tailwind-config.js     # Tailwind CDN theme configuration
  constants.js           # Default categories, colors and sheet emojis
  state.js               # Shared session, records, filters and view state
  services/
    firebase.js          # Firebase initialization and user-scoped collection paths
    sync.js              # Firestore snapshot subscriptions and UI refresh
  features/
    auth.js              # Sign-in, sign-up, sign-out and profile
    sheets.js            # Sheet switching, create, rename and delete
    categories.js        # Category management
    records.js           # Expense/income forms and CRUD
    filters.js           # Search, filter, sort and summary calculations
    csv.js               # CSV file import/export workflow
  views/
    index.js             # View switching and active view dispatch
    list.js              # Grouped expense list and reusable record rows
    overview.js          # Expense chart and category breakdown
    calendar.js          # Calendar navigation and daily records
  ui/
    feedback.js          # Toasts and confirmation dialog
    category-style.js    # Category palette lookup
  utils/
    format.js            # Currency, dates and safe HTML display values
    csv.js               # CSV parsing and Notion date conversion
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
