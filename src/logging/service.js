import { ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { loggingStore } from '../database/logging.js';

export async function emitLog(guild, eventType, { title, description, fields = [] } = {}) {
  if (!guild || !eventType) return false;

  try {
    if (!loggingStore.isEnabled(guild.id, eventType)) return false;
    const channelId = loggingStore.getChannel(guild.id);
    if (!channelId) return false;

    const channel = await guild.channels.fetch(channelId);
    if (!channel || channel.guildId !== guild.id
      || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return false;
    const botMember = guild.members.me;
    const permissions = botMember ? channel.permissionsFor(botMember) : null;
    const required = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages | PermissionFlagsBits.EmbedLinks;
    if (!permissions?.has(required)) return false;

    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(String(title ?? 'Server event').slice(0, 256))
      .setDescription(String(description ?? 'A server event occurred.').slice(0, 4000))
      .setTimestamp(new Date());
    const safeFields = fields
      .filter((field) => field && typeof field.name === 'string' && typeof field.value === 'string')
      .slice(0, 25)
      .map((field) => ({ name: field.name.slice(0, 256), value: field.value.slice(0, 1024) || '—', inline: Boolean(field.inline) }));
    if (safeFields.length) embed.addFields(safeFields);

    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    return true;
  } catch (error) {
    if (![10003, 50001, 50013].includes(error?.code)) {
      console.error(`[KIRTI] Could not send ${eventType} log:`, error);
    }
    return false;
  }
}
