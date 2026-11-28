# KIRTI

A modular Discord bot foundation built with Node.js, JavaScript, and discord.js v14. Command modules are discovered recursively under `src/commands`; each command remains a separate file.

## Requirements

- Node.js 20 or newer
- A Discord application and bot, with its token kept private

## Setup

```sh
npm install
cp .env.example .env
```

Set `DISCORD_TOKEN` and `DISCORD_CLIENT_ID` in `.env`. For guild-scoped development registration, set `DISCORD_GUILD_ID` to your test server ID. Keep `.env` local; it is ignored by Git.

## Start the bot

```sh
npm start
```

The startup process loads command modules from `src/commands`, loads event modules from `src/events`, and then logs in. Slash commands require the `applications.commands` OAuth2 scope and must be registered before they appear in Discord.

## Deploy slash commands

```sh
npm run deploy:commands
```

When `DISCORD_GUILD_ID` is set, deployment replaces that application's command set in that guild. Otherwise, it replaces the application's global command set, which may take time to propagate. Discord limits registered application commands; this bot loads its internal modules independently and does not attempt to register thousands of commands at once.

The deploy script refuses to submit an empty command list unless `ALLOW_EMPTY_COMMAND_DEPLOY=true` is explicitly set. This guard helps avoid unintentionally removing all registered commands. Deploy after adding or changing command modules.

## Adding command modules

Create a `.js` file anywhere under `src/commands/` and export a `SlashCommandBuilder` as `data` and an async `execute(interaction, client)` function. The handler rejects malformed modules and duplicate slash command names.

No command modules are included in this foundation. Add and test them in small batches, with appropriate Discord permissions and option validation.

## Events and permissions

Event modules under `src/events/` export `name` and `execute(client, ...args)`; export `once = true` for one-time events. The included `interactionCreate` listener dispatches chat-input commands and handles command errors. Individual commands must declare and enforce their own required user and bot permissions; the foundation does not grant permissions automatically.

## Current scope

This foundation provides startup, recursive module loading, slash-command deployment, and basic error reporting. SQLite persistence, prefix commands, moderation features, dashboard/API, and feature-specific logging are not implemented yet. Do not treat the bot as production-ready until command behavior, permissions, operational logging, and persistence have been implemented and tested.
