# AutoHub

A full-stack car marketplace for Kazakhstan. Buyers can compare vehicles and place simulated orders. Sellers can submit listings with photos. Administrators manage stock, users and orders. This is an IITU SFT6311 Front-end Development examination project.

[GitHub repository](https://github.com/Alishhh74/AUTOHUB) · [Local application](http://127.0.0.1:4173) · [Technical report](docs/AutoHub-report.pdf) · [Defence guide](docs/defence.md) · [Database diagram](docs/ERD.md) · [API and deployment](docs/operations.md)

No hosted demo has been verified. Use fictional contact details. AutoHub records demo orders without charging money, collecting card numbers or arranging real transfers.

![Homepage showing quick filters and eight makes](docs/market.png)

## Run locally

Use Node.js 24 and npm from the repository root. One package and lockfile serve both halves of the application.

```sh
git clone https://github.com/Alishhh74/AUTOHUB.git
cd AUTOHUB
npm install
npm start
```

Open http://127.0.0.1:4173. The start script generates Prisma Client when needed, builds the Vite app, creates the database file if missing, runs pending migrations, seeds initial inventory and starts Express. A database marker prevents duplicate stock or accidental restoration of deleted listings. Keep the SQLite file and uploads between runs.

| Command | Use |
| --- | --- |
| `npm run dev` | Start Express and Vite with frontend hot reload. Use the Vite URL printed in the console. |
| `npm run lint` | Check TypeScript and hook rules. |
| `npm run build` | Generate the client, type-check and build the SPA into `dist/`. |
| `npm run serve` | Run migrations and seed, then serve an existing build. |
| `npm test` | Run Vitest, Supertest and Playwright against fresh test data. |
| `node scripts/start.mjs --setup` | Initialise or migrate the database without running a server. |

VS Code includes launch and task files. Stop an existing instance on port 4173 before using F5. Use the npm commands above if workspace tasks are unavailable.

### Accounts and configuration

Register at `/register` to become a USER. To create the first ADMIN, copy `.env.example` to `.env`. Set `ADMIN_EMAIL` to an unused address and choose a random `ADMIN_PASSWORD` of 16–64 ASCII characters. Remove the leading comment markers. Run `npm start` and sign in at `/login`. Remove both variables after provisioning. Re-running the seed never changes an existing password or promotes an existing USER. The seeded showroom has a random inaccessible password.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Defaults to `file:./autohub.db` relative to `backend/prisma`. Use an absolute path on persistent storage in production. |
| `PORT` | Express port, default 4173. The Vite development proxy expects 4173. |
| `UPLOAD_DIR` | Defaults to `uploads` under the project root. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional one-time administrator bootstrap. Never put these values in frontend variables or Git. |
| `NODE_ENV`, `APP_ORIGIN` | For production set `production` and the exact HTTPS origin, without a path or trailing slash. |
| `TRUST_PROXY` | Set to `1` only behind one trusted reverse proxy. |

## What to try

- Filter 42 demo vehicles from 14 makes in eight cities. Search by make or model, filter specifications, switch views, sort, paginate and open the gallery. Prices use whole KZT.
- Save favourites and compare up to three cars. Sign in to merge guest selections. Select a car or cart and choose a demo card, transfer request or dealership payment. Review order details and cancel pending orders.
- Upload photos, preview a listing and save a complete draft or submit it. Approve or reject from the admin dashboard. Rejected listings include a reason. Owners can edit and resubmit.
- Switch theme and UI language between Russian, English and Kazakh. The profile also supports password changes and order history.

![Comparison of two listings](docs/side.png)

## Architecture

`frontend/src` uses React 19, TypeScript, Vite, React Router, Tailwind CSS, custom CSS, Motion, Lucide and Recharts. `main.tsx` composes the router and providers. `layouts/Frame.tsx` keeps navigation mounted. Pages compose `Grid`, `VehicleCard`, `Action`, `Field`, `Check`, `Message`, `Load`, `Notice`, `Inventory`, `Orders` and `Modal`. Only function components are used.

`backend/src` separates Express middleware, authentication, catalogue queries, commerce and management. Prisma maps SQLite relations in `backend/prisma/schema.prisma`. Shared TypeScript types and Zod schemas live in `shared/model.ts`. Multer handles multipart input and Sharp decodes and re-encodes images. Helmet, rate limits, bcryptjs, session cookies and CSRF checks protect the API. See the [REST contract](docs/operations.md).

### Routes

| Access | Browser paths |
| --- | --- |
| Public | `/`, `/cars`, `/cars/:id`, `/favorites`, `/compare`, `/cart`, `/login`, `/register`, `/about`, `/contact` and a custom `*` page |
| Signed in | `/checkout`, `/checkout/success`, `/profile`, `/profile/orders`, `/profile/listings`, `/sell`, `/sell/:id/edit` |
| Admin | `/admin`, `/admin/cars`, `/admin/users`, `/admin/orders` |

### State and performance

Component state holds temporary form values. Catalogue filters live in the URL. AuthContext reflects the server session. ThemeContext and LanguageContext persist preferences. FavoritesContext, CompareContext and CartContext expose list actions to the header and cards. Guests use browser storage. Signed-in users use database rows. The session identifier stays in an HTTP-only cookie.

1. `React.lazy` and Suspense defer admin analytics and secondary pages. A shopper does not need the Recharts bundle to open the catalogue.
2. `useDebounce` waits 300 ms before a text search. `useFetch` aborts stale requests during navigation and exposes an explicit retry.
3. Lazy card images, local WebP files and 12-item pages limit network and rendering work. The hero has high fetch priority.

`useLocalStorage` handles guest selections and preferences. `useAuth`, `useTheme` and `useLang` expose providers. `useTask` models mutations. The compound `Modal.Root` owns visibility and shares it with `Trigger`, `Content` and `Close`. A native dialog traps focus, supports Escape and restores keyboard focus.

## Verification

On Windows with Chrome installed in its standard location the runner selects Chrome. Else install Chromium once using `npx playwright install chromium`. CI installs the Linux dependencies. Port 4192 must be free. Each run creates a distinct SQLite test database, admin password, upload directory and frontend build. Keep `.local`, test databases and traces out of source control.

Local run on 12 December 2026 passed 11 React and utility tests, 14 API tests and five browser scenarios. The latter include purchase, seller approval, keyboard access and layouts at 360, 768 and 1280 px. The local [Lighthouse 13.8 accessibility audit](docs/accessibility.json) scored **100/100 on the homepage**. Reproduce with `npx lighthouse http://127.0.0.1:4173 --only-categories=accessibility --chrome-flags="--headless"`. Other URLs, screen readers and every possible colour combination require further manual review.

### SFT6311 evidence

### Manual catalog check
1. Open `/cars` and apply a filter. Check that the results match.
2. Open a matching car and refresh the page. Check that the same car still opens.

| Requirement | Implementation and evidence |
| --- | --- |
| F1 Components | Shared components under `frontend/src/components` with typed props and children. |
| F2 useState | Form fields, search, layout, modal visibility and comparison toggles. |
| F3 useEffect | AbortController in hooks, timer and scroll listener cleanup. |
| F4 Context | Six shared contexts in `contexts/App.tsx`. |
| F5 Routing | Dynamic car IDs, protected routes, breadcrumbs and 404. |
| F6 Forms | Controlled fields, inline errors and pending states. Registration and checkout use shared validation. |
| F7 REST | All inventory and signed-in collections use Express. `Load` and `Empty` cover request states. |
| F8 Hooks | Fetching, debounce, storage and context hooks reused across pages. |
| F9 Performance | Lazy routes, debounced queries, pagination and image loading. |
| F10 Compound components | Context-backed dialog with independent trigger and close controls. |
| F11 Responsive | Browser assertions on 11 public paths at three required widths. |
| F12 Accessibility | Native controls, visible focus, dialog keyboard tests, reduced motion and the homepage audit above. |

## Boundaries and credits

The demo uses illustrative pricing and model-family photos. Three examples of a model share photos. Seller descriptions and some original values retain their original language. Complete required fields before saving a server draft. Feedback, test-drive requests and subscriptions are stored locally with no outbound mail service. The test-drive form requests a callback. There is no actual bank integration, fraud screening or vehicle ownership verification. SQLite targets one persistent server. Plan cleanup of unused uploads before a long-running deployment.

[Photographs and licences](docs/credits.md) include Wikimedia Commons authors and the brand artwork source. The hero is an OpenAI ImageGen illustration. Manrope comes from Fontsource. Runtime and testing dependencies and versions appear in `package.json` and `package-lock.json`. No external inventory API is required.

### AI assistance and team record

OpenAI Codex generated substantial portions of the implementation, tests, documentation and presentation and ran local verification. The assistant commits identify that work. Student authorship and equal contribution require separate evidence from the participants.

| Participant | Name | Actual F1–F12 responsibilities | Commit or PR evidence |
| --- | --- | --- | --- |
| Student 1 | __________ | __________ | __________ |
| Student 2 | __________ | __________ | __________ |
