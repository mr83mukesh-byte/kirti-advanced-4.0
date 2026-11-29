# KIRTI Dashboard

The dashboard is a React + Vite frontend with an Express API backend. It includes server selection, live bot status, moderation actions, native AutoMod rule management, welcome/goodbye settings, logging preferences, and a static command reference.

## Install and run

From this directory:

```sh
npm install
npm run dev
```

From the repository root, run the API separately:

```sh
npm run dashboard:api
```

The API binds to `127.0.0.1` by default. Use a same-origin reverse proxy to expose the frontend and API through one trusted origin.

## Required server environment

The API requires:

- `DISCORD_CLIENT_ID`
- `DISCORD_CLIENT_SECRET`
- `DASHBOARD_REDIRECT_URI`
- `DASHBOARD_TOKEN_ENCRYPTION_KEY` — exactly 64 hexadecimal characters
- `DISCORD_TOKEN`
- `DASHBOARD_ORIGIN` — exact browser origin, including scheme and port where applicable

Keep these values on the server. Never add them to Vite variables or browser storage. Use HTTPS in production.

## Security model

Discord OAuth2 uses the authorization-code flow with PKCE and one-time state. Session cookies are HttpOnly and SameSite=Lax. OAuth access and refresh tokens are encrypted at rest. Guild permissions and member role hierarchy are checked against Discord before moderation actions. All state-changing API requests require a matching Origin header; configure `DASHBOARD_ORIGIN` to avoid relying on inferred proxy request details.

The dashboard is not an alternative to Discord's permission model. A user must have the required permission, the bot must have the matching permission, and the bot's highest role must be above the target member.

## API areas

- Authentication and session: `/api/v1/auth/*`, `/api/v1/session`, `/api/v1/logout`
- Server list and overview: `/api/v1/servers`, `/api/v1/servers/:guildId/overview`
- Welcome/goodbye: `/api/v1/servers/:guildId/welcome`
- Logging: `/api/v1/servers/:guildId/logging`
- AutoMod: `/api/v1/servers/:guildId/automod`
- Moderation: `/api/v1/servers/:guildId/moderation` and `/moderation/:action`
- Bot status: `/api/v1/status`

## Limitations

The Commands page is a static reference and does not execute or deploy commands. Server selection lists guilds where the signed-in user is the owner or has administration or moderation permissions. Moderation actions are checked per action; welcome, logging, and AutoMod settings still require Manage Server or Administrator. Message logging records metadata only. Test the API against a non-production Discord server before enabling it for a live community.
