import { EmbedBuilder, PermissionFlagsBits, version } from 'discord.js';

export const name = 'ping';
export const description = 'Check the bot API latency.';
export const category = 'Utility';
export const botPermissions = [PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

export function pingPayload(client) {
  return { embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('KIRTI Ping')
    .addFields({ name: 'API latency', value: `${Math.round(client.ws.ping)} ms`, inline: true }, { name: 'Discord.js', value: version, inline: true })] };
}
export async function execute(message, args, client) { await message.reply(pingPayload(client)); }
