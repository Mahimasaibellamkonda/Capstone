# CanopyLoop implementation update

## Included in this update

- Added an authenticated `GET /api/v1/me/dashboard` endpoint.
- Dashboard summaries are calculated from the currently signed-in user's own reports only.
- Added report totals, waste-category breakdowns, report statuses, verified activity count, recyclable-stream count, biodegradable/non-biodegradable grouping, contribution points, and personal Earth progress.
- Expanded the dashboard UI with responsive statistic cards, category bars, segregation overview, collection status totals, and personal progress.
- Updated the Windows launcher and README to run the editable source project through the local development server.
- Added API/store tests for dashboard summary calculation and user isolation.

## Classification assumptions

The current report form stores a broad waste category, not the exact material composition or contamination state. Dashboard segregation totals are therefore category-level estimates: Organic and Paper are grouped as biodegradable; other report categories are grouped as non-biodegradable. Paper, Plastic, Glass, Metal and E-Waste are counted as recyclable streams, subject to actual material condition and local facility acceptance. The interface includes this limitation so the figures are not presented as exact material audits.

## Verification

- `npm test`: passed (4 tests).
- `npm run typecheck` and `npm run build` could not be completed in the current build environment because the supplied `node_modules` is incomplete: Three.js is absent and Vite's optional Linux Rolldown native binding is missing. Run `npm install` on the target machine, then `npm run typecheck` and `npm run build`.
