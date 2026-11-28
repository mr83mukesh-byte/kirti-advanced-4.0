# KIRTI Dashboard foundation

This is an isolated React + Vite frontend under `dashboard/`. It does not import Discord bot command handlers or expose a Discord bot token. Run it from this directory with `npm install` and `npm run dev`.

## Current scope

The responsive dark dashboard shell includes Overview, Servers, Moderation, AutoMod, Welcome, Logging, Commands, Bot status, and Dashboard settings. Navigation and static command references work in the frontend. Server/session data uses same-origin API requests; because the bot repository does not yet include a dashboard backend, those requests show explicit unavailable/unauthenticated states. Settings and action forms are clearly labeled UI-only; no fake save/action success is displayed and no example server metrics are invented.

## API contract expected by the frontend

- `GET /api/v1/session` — authenticated user session (cookie-backed).
- `GET /api/v1/servers` — only guilds for which the authenticated user has been freshly verified as an administrator or has Manage Server permission.
- `GET /api/v1/servers/:guildId/overview` — actual server data after server-side authorization.
- `GET /api/v1/auth/discord` — begin Discord OAuth2 authorization using a backend-owned client secret and authorization-code exchange.

These endpoints are **not implemented in this frontend commit**. The browser sends same-origin requests with `credentials: include`; it never stores OAuth tokens or accepts bot-token configuration. The backend must use secure, HttpOnly, SameSite cookies, validate OAuth state/PKCE, verify guild membership and current permissions on every protected request, and enforce CSRF protections before adding any state-changing endpoints. Frontend checks are not authorization controls. Keep OAuth client secrets and the bot token exclusively on the server.

Use a same-origin reverse proxy or serve the built dashboard and API from one trusted origin. Do not set public Vite variables for secrets. Do not enable state-changing dashboard actions until backend authorization, validation, audit logging, and CSRF controls are implemented.
