import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { getCommandPayload } from './handlers/commandHandler.js';

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;

if (!token || !clientId) {
  console.error('[KIRTI] DISCORD_TOKEN and DISCORD_CLIENT_ID must be set in .env.');
  process.exit(1);
}

try {
  const commands = await getCommandPayload();
  if (commands.length > 100) {
    throw new Error(`Discord permits at most 100 global or guild chat-input commands; found ${commands.length}. Group more actions into subcommands before deploying.`);
  }
  if (commands.length === 0 && process.env.ALLOW_EMPTY_COMMAND_DEPLOY !== 'true') {
    throw new Error('No commands were found. Refusing to replace registered commands with an empty set.');
  }

  const rest = new REST({ version: '10' }).setToken(token);
  const route = guildId
    ? Routes.applicationGuildCommands(clientId, guildId)
    : Routes.applicationCommands(clientId);

  await rest.put(route, { body: commands });
  console.info(`[KIRTI] Successfully registered ${commands.length} ${guildId ? 'guild' : 'global'} slash command(s).`);
} catch (error) {
  console.error('[KIRTI] Slash command deployment failed:', error);
  process.exitCode = 1;
}
