import 'dotenv/config';
import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { loadCommands } from './handlers/commandHandler.js';
import { loadPrefixCommands } from './handlers/prefixCommandHandler.js';
import { loadEvents } from './handlers/eventHandler.js';

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('[KIRTI] DISCORD_TOKEN is missing. Copy .env.example to .env and configure it.');
  process.exit(1);
}

// GuildMembers, GuildModeration, and GuildVoiceStates are privileged/feature intents; enable them as needed in the Discord Developer Portal.
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message],
});

try {
  const commandCount = await loadCommands(client);
  const prefixCommandCount = await loadPrefixCommands(client);
  const eventCount = await loadEvents(client);
  console.info(`[KIRTI] Loaded ${commandCount} slash command(s), ${prefixCommandCount} prefix command(s), and ${eventCount} event(s).`);
  await client.login(token);
} catch (error) {
  console.error('[KIRTI] Startup failed:', error);
  process.exit(1);
}

process.on('unhandledRejection', (reason) => {
  console.error('[KIRTI] Unhandled promise rejection:', reason);
});
