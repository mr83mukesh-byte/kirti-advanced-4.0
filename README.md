# KIRTI

KIRTI is a modular Discord bot built with Node.js 22.5+, discord.js v14, and SQLite. It includes 45 global slash command definitions (159+ slash actions including subcommands) and 2,000 unique prefix command definitions (including 100 AutoMod profiles, 300 economy commands, and 1,546 AI assistant commands), moderation and security filters, private support tickets, server-management tools, XP leveling, community features, welcome/goodbye messages, and event logging.

## Requirements

- Node.js 22.5 or newer
- A Discord application and bot
- Enable the Gateway intents actually used by the deployment: Server Members, Message Content, and Message Reactions (Message Content and Server Members are privileged intents)
- A private Discord bot token and the Discord application ID

## Setup

```sh
npm install
cp .env.example .env
```

Configure `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`. Keep secrets in the hosting provider's private environment variables; never commit `.env`.

## Run

```sh
npm start
```

The bot loads slash modules recursively from `src/commands`, prefix modules from `src/prefixCommands`, and event listeners from `src/events`. Prefix is `+` by default and can be changed per server with `/server prefix` or `+server prefix`.

## Feature overview

- **Moderation:** ban, kick, timeout, purge, persistent warnings, role management, slowmode, Discord native AutoMod, and per-server moderation action logs that use the configured logging channel and event toggle.
- **Security (Batch 8):** configurable anti-spam, anti-link and anti-invite deletion; join-burst raid alerts; account-age alerts; staff alert channel; and opt-in automatic raid quarantine. Configure a restricted role with `/security quarantine-role`, then enable `/security raid-quarantine enabled:true`. KIRTI assigns that role to eligible members joining during a detected burst; it does not ban or kick them. Configure channel permission overwrites so the quarantine role is actually restricted. The feature is off by default and skips the server owner, bot, administrators, and members at or above KIRTI's role. Staff should review false positives.
- **Tickets (Batch 11):** private ticket channels, staff role access, optional category, panel button, close button, and text transcripts. Transcript export fetches up to the latest 1,000 messages.
- **Server management (Batch 12):** reaction-role buttons, autorole, custom prefix commands, configurable prefix, scheduled announcements, nickname changes, and member role updates.
- **Leveling (Batch 13):** message XP with a cooldown, configurable XP multiplier, profiles, top-10 leaderboard, level-up messages, and role rewards.
- **Community (Batch 14):** giveaways with automatic end and random winner, suggestion submission and staff review, polls, starboard, birthday announcements, and coinflip/dice/8-ball/choice games.
- **Economy:** 300 distinct `+eco-*` prefix commands. Core features include wallet/bank, timed rewards, member transfers, shop/inventory, transaction history, and leaderboards. Purchases, sales, transfers, bank moves, reward claims, and activity cooldowns use SQLite transactions. The themed job/farm/mine/fish/craft/gather/service/explore/quest commands award virtual coins through separate 120-second family cooldowns; they do not yet simulate separate resource inventories or quest progress. Coins have no real-money value; staff grants require Manage Server.
- **Existing utilities:** help, user/server information, avatar, bot status, embeds, invite, say, and polls.

## Commands

Each feature command has slash and prefix variants where supported. Examples:

- `/security status` · `/security quarantine-role` · `/security raid-quarantine` · `+security status`
- `/ticket setup` · `+ticket setup`
- `/server config` · `+server config`
- `/level profile` · `+level profile`
- `/giveaway start` · `+giveaway start`
- `/suggestion submit` · `+suggestion submit`
- `/birthday set` · `+birthday set`
- `/starboard setup` · `+starboard setup`
- `/fun coinflip` · `+fun coinflip`

See the command modules for all subcommands and options. Slash and prefix command modules are maintained separately; permission declarations and runtime checks must be kept aligned.

## Register slash commands

```sh
npm run deploy:commands
```

Slash registration is global only: the deploy script always uses the application-command endpoint and does not read `DISCORD_GUILD_ID`. Global command updates can take time to appear. The deployment script protects against accidental empty command registration.

## Single-server hosting (Oracle Cloud Infrastructure)

Install dependencies and start the Discord bot:

```sh
npm install
npm start
```

For a persistent host, use a Node.js 22 environment that supports long-running processes and persistent storage. Configure the start command as `npm start` and keep the `data/` directory on persistent storage. GitHub auto-deployment depends on the host provider.

Set these private environment variables on the VM:

- `DISCORD_TOKEN`
- `DISCORD_CLIENT_ID`
- `KIRTI_OWNER_ID`
- `NODE_ENV=production`

Keep `KIRTI_DATA_DIR` on the VM's persistent boot/block volume (the default is `./data`). Never put Discord tokens, OAuth secrets, or AI keys in browser variables or commit them to Git.

**Always Free resources:** Oracle documents up to 2 OCPUs, 12 GB RAM, and 200 GB combined block-volume storage for eligible Always Free accounts. Capacity is not guaranteed in every region; Oracle may reclaim instances that meet its published idle-instance criteria. Account verification and signup requirements should be checked before choosing this host. Sources: Oracle's [Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).

## Tests and release checks

```sh
npm test
```

GitHub Actions runs the Node test suite on pushes and pull requests. A successful file update is not a substitute for passing CI or a live test-server check.

## Operational notes

- Do not expose the bot token or OAuth client secret to browser code.
- Moderation actions enforce Discord permissions and role hierarchy; KIRTI's highest role must be above the target.
- Ticket creation requires Manage Channels for KIRTI; ticket role/category/channel settings must be configured first.
- Autorole and role rewards require Manage Roles and KIRTI's highest role above the configured role.
- Purge skips messages older than Discord's 14-day bulk-delete limit.
- Message logging records metadata only, not message content.
- XP is awarded for non-command messages and is subject to a per-member cooldown.
- Scheduled announcement times and birthday announcements use the bot host's UTC clock.
- Anti-Nuke monitors selected destructive audit-log actions. Routine role and channel-permission edits are intentionally excluded to reduce false positives; it is not complete protection against every takeover technique. Detection windows are in memory and reset when the bot restarts. Keep Discord audit-log access, role hierarchy, backups, and staff review in place.
- This branch has not been merged or deployed by these repository edits.


## Command totals

- Prefix command definitions: **2,000**
- Top-level global slash command definitions: **45**
- Slash actions including subcommands: **159+**
- Total loaded top-level command definitions: **2,045**

These are 2,000 distinct prefix command names with unique task descriptions and no duplicate aliases counted. They are not 2,000 separate feature engines: the 1,546 AI tasks share one provider-backed handler. The 1,546 AI tasks are available through the searchable `/ai` command using category and task autocomplete; they are not individually registered slash commands.

## AI Assistant (1,546 prefix commands)

KIRTI includes 1,546 focused AI assistant commands across 30 areas, including study, maths, science, writing, coding, Discord, gaming, Roblox, Blox Fruits, productivity, research, and cybersecurity. Each area has distinct task commands such as study guides, lesson plans, practice tests, case studies, rubrics, risk assessments, source evaluation, and more. The general assistant area also includes writing and planning workflows.

Examples:
- `+ai-assistant-help` — setup and usage.
- `+ai-assistant-status` — check whether the provider is configured.
- `+ai-study-explain photosynthesis` — explain a study topic.
- `+ai-writing-proofread [your text]` — proofread supplied text.
- `+ai-blox-fruits-plan [your goal]` — create a game progression plan.

### Configure the provider

Set `AI_API_KEY` and `AI_MODEL` in the bot's private environment. Optionally set `AI_API_URL` to an OpenAI-compatible API base URL (default: `https://api.openai.com/v1`). Restart KIRTI after changing environment variables. Never commit real API keys.

The commands call the configured provider; they are not 1,546 separate AI models. AI requests require a configured provider and may incur provider charges. Prompts and responses are not stored by KIRTI. The configured provider processes the submitted prompt, so users should not send passwords, tokens, or sensitive personal information. Requests are limited to 1,600 input characters, 800 output tokens, and one request per user every 8 seconds. These commands are prefix commands, not 1,546 Discord slash commands.


## Searchable slash command catalog

- `/ai` exposes the 1,546 AI task catalog across 30 categories through domain and task autocomplete. It uses the existing AI provider configuration and 8-second per-user cooldown.
- `/command search` searches prefix commands and slash actions by name, description, or category.
- `/command info` shows the selected command's category, type, and description.
- `/command count` reports the loaded prefix and slash catalog totals.
- The global deployment script registers all top-level slash commands globally. Discord limits an application to 100 top-level chat-input commands; nested actions and autocomplete are used instead of attempting thousands of top-level registrations.
