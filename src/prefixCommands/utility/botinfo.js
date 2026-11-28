import { EmbedBuilder, version } from 'discord.js';

export const name = 'botinfo';
export const description = 'Show information about the bot.';
export const category = 'Utility';

export function botInfoPayload(client) {
  return {
    embeds: [new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(client.user?.tag ?? 'KIRTI')
      .setThumbnail(client.user?.displayAvatarURL() ?? null)
      .addFields(
        { name: 'Servers', value: String(client.guilds.cache.size), inline: true },
        { name: 'Users', value: String(client.guilds.cache.reduce((total, guild) => total + (guild.memberCount ?? 0), 0)), inline: true },
        { name: 'Discord.js', value: version, inline: true },
      )],
  };
}

export async function execute(message, args, client) {
  await message.reply(botInfoPayload(client));
}
