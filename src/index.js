import 'dotenv/config';
import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { loadCommands } from './handlers/commandHandler.js';
import { loadPrefixCommands } from './handlers/prefixCommandHandler.js';
import { loadEvents } from './handlers/eventHandler.js';
import { runtimeStore } from './database/runtime.js';

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error('[KIRTI] DISCORD_TOKEN is missing. Copy .env.example to .env and configure it.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message, Partials.Reaction, Partials.Channel],
});

runtimeStore.setStatus('starting');
let appliedPresence = null;
function syncPresence() {
  if (!client.isReady()) return;
  const desiredPresence = runtimeStore.getPresence();
  if (desiredPresence !== appliedPresence) {
    client.user.setPresence({ status: desiredPresence });
    appliedPresence = desiredPresence;
    console.info(`[KIRTI] Discord presence updated: ${desiredPresence}.`);
  }
}
client.once('ready', () => {
  runtimeStore.setStatus('connected');
  syncPresence();
});
client.on('shardDisconnect', () => runtimeStore.setStatus('disconnected'));
client.on('shardReconnecting', () => runtimeStore.setStatus('reconnecting'));
client.on('shardResume', () => {
  runtimeStore.setStatus('connected');
  appliedPresence = null;
  syncPresence();
});
const runtimeHeartbeat = setInterval(() => {
  if (client.isReady()) {
    runtimeStore.touch();
    syncPresence();
  }
}, 5_000);
runtimeHeartbeat.unref();

try {
  const commandCount = await loadCommands(client);
  const prefixCommandCount = await loadPrefixCommands(client);
  const eventCount = await loadEvents(client);
  console.info(`[KIRTI] Loaded ${commandCount} slash command(s), ${prefixCommandCount} prefix command(s), and ${eventCount} event(s).`);
  if (process.env.KIRTI_WITH_DASHBOARD === 'true') {
    await import('../dashboard/server/index.js');
    console.info('[KIRTI] Dashboard API and production frontend enabled.');
  }
  await client.login(token);
} catch (error) {
  runtimeStore.setStatus('disconnected');
  console.error('[KIRTI] Startup failed:', error);
  process.exit(1);
}

process.on('unhandledRejection', (reason) => {
  console.error('[KIRTI] Unhandled promise rejection:', reason);
});
