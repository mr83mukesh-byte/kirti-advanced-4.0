import { ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { LOG_EVENT_TYPES, loggingStore } from '../../database/logging.js';

export const name = 'logging';
export const description = 'Configure server event logging.';
export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
const CHANNEL_ID = /^\d{17,20}$/;

function hasLoggingPermissions(channel, guild) {
  const botMember = guild.members.me;
  if (!botMember || !channel) return false;
  const permissions = channel.permissionsFor(botMember);
  const required = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages | PermissionFlagsBits.EmbedLinks;
  return Boolean(permissions?.has(required));
}

export async function execute(message, args) {
  if (!message.guild) return;
  try {
    const [action = 'status', ...rest] = args;
    if (action === 'status') {
      const channelId = loggingStore.getChannel(message.guild.id);
      const events = loggingStore.listEvents(message.guild.id);
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Server logging settings')
        .setDescription(`Channel: ${channelId ? `<#${channelId}>` : 'not configured'}\n\n${events.map((item) => `${item.enabled ? '✅' : '❌'} ${item.label}`).join('\n')}`.slice(0, 4000));
      return message.reply({ embeds: [embed] });
    }
    if (action === 'channel') {
      const rawId = rest[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? rest[0];
      if (rawId?.toLowerCase() === 'off' || rawId?.toLowerCase() === 'clear') {
        loggingStore.setChannel(message.guild.id, null);
        return message.reply('Logging channel cleared.');
      }
      if (!CHANNEL_ID.test(rawId ?? '')) return message.reply('Usage: `+logging channel <#channel|numeric-id|off>`.');
      const channel = await message.guild.channels.fetch(rawId);
      if (!channel || channel.guildId !== message.guild.id
        || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
        return message.reply('Choose a text or announcement channel in this server.');
      }
      if (!hasLoggingPermissions(channel, message.guild)) {
        return message.reply('I need View Channel, Send Messages, and Embed Links permissions in that channel before it can be used for logs.');
      }
      loggingStore.setChannel(message.guild.id, channel.id);
      return message.reply(`Logging channel set to <#${channel.id}>.`);
    }
    if (action === 'event') {
      const eventType = rest[0];
      const state = rest[1]?.toLowerCase();
      if (!Object.hasOwn(LOG_EVENT_TYPES, eventType) || !['on', 'off'].includes(state)) {
        return message.reply(`Usage: \`+logging event <${Object.keys(LOG_EVENT_TYPES).join('|')}> on|off\`.`);
      }
      const enabled = state === 'on';
      loggingStore.setEnabled(message.guild.id, eventType, enabled);
      return message.reply(`${LOG_EVENT_TYPES[eventType]} logging ${enabled ? 'enabled' : 'disabled'}.`);
    }
    return message.reply('Usage: `+logging status`, `+logging channel <#channel|numeric-id|off>`, or `+logging event <type> on|off`.');
  } catch (error) {
    console.error('[KIRTI] Prefix logging configuration failed:', error);
    return message.reply('Could not load or save logging settings. Check the database and try again.')
      .catch((replyError) => console.error('[KIRTI] Could not send logging error response:', replyError));
  }
}
