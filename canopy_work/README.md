# CanopyLoop

A community-led waste management app with a React + TypeScript frontend and Express API. The local development mode uses a file-backed demo store; a MongoDB-backed mode is available for deployment.

## Run locally

1. Extract the archive into a writable folder. Install Node.js 22.14 or later.
2. Open a terminal in the project folder and run `npm install`.
3. Run `npm run dev` and open the local URL printed in the terminal (normally http://127.0.0.1:4173).
4. Choose **Sign in → Demo user** to explore sample reports, or register a new account.
5. For the demo admin, use **Sign in → Demo admin** in a separate browser session. Admins can start and verify collections; a verified collection awards 10 points to the reporting user.

The local demo uses a single-process JSON file in `.data/`. Do not run multiple server copies against the same file or enter real personal data. The sample admin account is accessible to anyone with access to the local demo.

## Run the full MERN project

Use a separate MongoDB database for this app. The demo database does not migrate automatically. Create .env based on .env.example and set MONGODB_URI to your own MongoDB URI, including the database name. Set JWT_SECRET to a random private value. Generate one locally with `node -p "require('node:crypto').randomBytes(48).toString('hex')"`. Do not share .env.

```sh
npm install
npm run typecheck
npm run build
npm start
```

Open http://127.0.0.1:4173. The full build resolves Three.js from node_modules and loads the WebGL renderer on demand. Devices without WebGL use a canvas fallback. WebGL is optional for reporting. For development use `npm run dev` instead of the build/start commands.

Register two accounts. From a terminal with the same .env run `npm run admin -- your-admin@example.org` to promote the intended account, then sign back in. Registration always creates a User. A fresh MongoDB database starts with zero reports. When MONGODB_URI is set, a connection failure stops startup. Leaving the URI blank selects the local demo in development. The precompiled demo.cjs always runs locally and never selects MongoDB.

## Code guide

- client/main.tsx contains the pages, guarded navigation, forms, profile, report dialogs, personal dashboard statistics and query invalidation. client/api.ts manages short-lived access JWTs and refresh rotation. The refresh cookie is HttpOnly and SameSite Strict. HTTPS enables Secure.
- client/Earth.tsx implements interaction, progress and software rendering. client/three-view.ts renders the same spherical map using Three.js. The artwork is illustrative and does not encode report locations or actual pollution.
- server/app.js defines the 16 routes below /api/v1. Auth covers register, login, refresh and logout. Users can read and edit /me, view their own aggregated statistics at /me/dashboard, submit /reports, and view /reports/mine, /reports/:id and /me/points. Admins use /admin/reports and the /:id/start and /:id/verify actions. /community/progress and /waste/identify are public.
- server/mongo.js contains User, WasteReport and Session schemas and indexes. server/store.js is the local demo adapter. A conditional InProgress → Collected update records a single 10-point award inside the report. Status and reward totals derive from that same document. Identical submission retries reuse an Idempotency-Key; distinct reports about the same physical pickup still require human review.
- server/guidance.js contains reviewed-example patterns, warnings, general source links and configurable guidance. REGION=general is the default. REGION=campus demonstrates fictional campus drop-off points. Add a named pack and have a local waste operator verify its instructions before operational use.
- Public artwork is generated for this project. The demo uses Geist Variable, Lucide icons and CSS transitions with reduced-motion support. See THIRD-PARTY.txt for bundled dependency notices.

## Verification

Run `npm test` for isolated API tests, then `npm run typecheck`, `npm run build` and `npm run test:browser` for the end-to-end test. It needs Google Chrome, opens headless user and admin sessions on port 4192, and uses an in-memory test store. Browser captures go to .qa. These tests do not access a live MongoDB database.

## Deployment boundaries

The archive is a development deliverable. Before a public deployment, configure NODE_ENV=production, a dedicated database, a strong private signing secret, and the exact HTTPS APP_ORIGIN without a trailing slash. Serve the built front end and API on that origin behind a configured TLS reverse proxy. Review trusted proxy and rate-limit settings, retention and backup policies, account recovery, regional guidance, session behavior across tabs and device performance before launch. Use a shared rate-limit store if scaling to multiple server processes. No public hosting or external notification services are configured.
