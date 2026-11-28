import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';

export const name = 'serverinfo';
export const description = 'Show information about this server.';
export const category = 'Server';
export const botPermissions = [PermissionFlagsBits.ViewChannel];

export function serverInfoPayload(guild) {
  return {
    embeds: [new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(guild.name)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: 'Server ID', value: guild.id, inline: true },
        { name: 'Owner', value: `<@${guild.ownerId}>`, inline: true },
        { name: 'Members', value: String(guild.memberCount ?? 0), inline: true },
        { name: 'Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true },
      )],
  };
}

export async function execute(message, args, client) {
  await message.reply(serverInfoPayload(message.guild));
}
