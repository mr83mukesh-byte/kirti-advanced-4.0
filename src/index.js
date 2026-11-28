import 'dotenv/config';
import { Client, GatewayIntentBits } from 'discord.js';
import { loadCommands } from './handlers/commandHandler.js';
import { loadEvents } from './handlers/eventHandler.js';

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('[KIRTI] DISCORD_TOKEN is missing. Copy .env.example to .env and configure it.');
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

try {
  const commandCount = await loadCommands(client);
  const eventCount = await loadEvents(client);
  console.info(`[KIRTI] Loaded ${commandCount} command(s) and ${eventCount} event(s).`);
  await client.login(token);
} catch (error) {
  console.error('[KIRTI] Startup failed:', error);
  process.exit(1);
}

process.on('unhandledRejection', (reason) => {
  console.error('[KIRTI] Unhandled promise rejection:', reason);
});
