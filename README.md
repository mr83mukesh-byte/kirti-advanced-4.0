# KIRTI

KIRTI is a modular Discord bot built with Node.js 20+, discord.js v14, and SQLite. It includes slash and prefix commands, moderation, welcome/goodbye configuration, server event logging, native AutoMod helpers, and a Discord OAuth2 dashboard API.

## Requirements

- Node.js 20 or newer
- A Discord application and bot
- The required Gateway intents enabled in the Discord Developer Portal (including Server Members and Message Content where used)
- A private bot token and OAuth2 client credentials

## Setup

```sh
npm install
cp .env.example .env
```

Configure `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`. Dashboard use also requires `DISCORD_CLIENT_SECRET`, `DASHBOARD_REDIRECT_URI`, `DASHBOARD_TOKEN_ENCRYPTION_KEY` (64 hexadecimal characters), and the correct `DASHBOARD_ORIGIN` for the public dashboard origin. Keep secrets in the server environment; never commit `.env`.

## Run

```sh
npm start
```

The bot loads slash modules recursively from `src/commands`, prefix modules from `src/prefixCommands`, and event listeners from `src/events`. Prefix commands use `+` by default.

## Commands

The current command modules include:

- General/member: `help`, `avatar`, `userid`, `userinfo`, `serverinfo`, `botinfo`, `ping`, `uptime`, `invite`, `embed`, `say`
- Community: `poll`, `welcome`
- Moderation: `automod`, `ban`, `kick`, `logging`, `purge`, `role`, `slowmode`, `timeout`, `unban`, `untimeout`, `warn`, `warnings`, `warnremove`

Slash and prefix command modules are maintained separately. Permission declarations and runtime checks must be kept aligned when adding or changing a command.

## Register slash commands

```sh
npm run deploy:commands
```

Set `DISCORD_GUILD_ID` for guild-scoped development registration. Without it, the script updates the global application command set. The deployment script protects against accidental empty command registration.

## Dashboard

The React + Vite frontend is in `dashboard/`; the Express API is in `dashboard/server/index.js`.

```sh
cd dashboard
npm install
npm run dev
```

Run the API separately from the repository root with `npm run dashboard:api`. Put the API behind a same-origin reverse proxy and set `DASHBOARD_ORIGIN` to the exact browser origin. The backend uses OAuth2 authorization-code flow with PKCE, HttpOnly session cookies, encrypted stored OAuth tokens, server-side guild permission checks, and origin validation for state-changing API routes.

## Tests

```sh
npm test
```

The dashboard frontend has its own build scripts under `dashboard/`. Tests and builds should be run before release; a successful GitHub file update is not a substitute for runtime verification.

## Operational notes

- Do not expose the bot token or OAuth client secret to browser code.
- Moderation actions enforce Discord permissions and role hierarchy; KIRTI's highest role must be above the target.
- Purge skips messages older than Discord's 14-day bulk-delete limit.
- Message logging records metadata only, not message content.
- Enable only the Gateway intents and bot permissions the deployment actually needs.
- This branch has not been merged or deployed by these repository edits.
