---
name: ui-smoke
description: Automatically check the booking app UI in real Chrome after frontend changes. Visits main routes and reports crashes, console errors, failed requests and blank pages, with screenshots. Use after editing frontend code or when asked to test/verify the UI.
---

1. Ensure servers run: backend `cd app && uvicorn main:app` (:8000), frontend `cd frontend/frontend-design && npm start` (:3000). Start in background if not.
2. Run `OUT=<scratchpad> node .claude/skills/ui-smoke/smoke.mjs` (first time: `npm install` in this folder). Env: `BASE_URL`, `ROUTES` (comma list).
3. Fix anything reported, then rerun. Look at the screenshots for visual breakage.
4. For interactive flows (booking, login), use the Playwright MCP tools if available.
