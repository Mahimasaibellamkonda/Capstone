# 🌱 CanopyLoop

A community-led waste reporting and management web app. Users report waste, admins collect and verify it, and users earn points for verified reports.

**Live demo:** https://YOUR-APP.vercel.app

![CanopyLoop preview](CanopyLoop-Preview.png)

## Features

- Register and log in with JWT access tokens and rotating refresh cookies
- Submit waste reports and track their status
- Personal dashboard with category breakdown, points and Earth progress
- Admin workflow to start and verify collections (10 points per verified report)
- Waste identification guidance with region-based packs
- Interactive 3D Earth (Three.js) with a canvas fallback

## Tech Stack

| Layer | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Three.js |
| Backend | Node.js, Express 5 |
| Database | MongoDB (Mongoose) |
| Security | bcryptjs, jose, Helmet, rate limiting |
| Hosting | Vercel |

## Getting Started

Requires Node.js 22.14 or later.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:4173. Without `MONGODB_URI`, the app runs a local file-based demo with sample data and demo user/admin logins.

## Environment Variables

Copy `.env.example` to `.env`.

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Random secret, 32+ characters |
| `APP_ORIGIN` | App URL, without a trailing slash |
| `REGION` | `general` (default) or `campus` |
| `PORT` | Local port (default `4173`) |

## Make an Admin

Register an account first, then run:

```bash
npm run admin -- you@example.com
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the built app |
| `npm test` | API tests |
| `npm run typecheck` | TypeScript check |
| `npm run test:browser` | Browser test (needs Chrome) |

## Deployment (Vercel)

1. Import the repo into Vercel. If the app is inside a subfolder, set it as the **Root Directory**.
2. Add `MONGODB_URI`, `JWT_SECRET` and `APP_ORIGIN` in the project's environment variables.
3. Deploy.

## Project Structure

```
api/       Vercel serverless entry
client/    React frontend
server/    Express API, data stores, guidance rules
scripts/   Admin promotion script
tests/     API and browser tests
public/    Static assets
```

## Note

Dashboard segregation figures are category-level estimates, not exact material audits.

