import { ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { welcomeGoodbyeStore } from '../../database/welcomeGoodbye.js';

export const name = 'welcome';
export const description = 'Configure welcome and goodbye messages.';
export const category = 'Community';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

const CHANNEL_ID = /^\d{17,20}$/;

function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}

function validateTemplate(template) {
  if (typeof template !== 'string' || !template.trim()) throw userError('The message template cannot be empty.');
  if (template.trim().length > 1500) throw userError('The message template must be 1500 characters or fewer.');
  return template.trim();
}

function validateChannel(channel, guild) {
  if (!channel || channel.guildId !== guild.id
    || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
    throw userError('Choose a text or announcement channel in this server. Threads and other channel types are not supported.');
  }
  return channel;
}

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'status', ...rest] = args;

  try {
    const settings = welcomeGoodbyeStore.get(message.guild.id);
    if (action === 'status') {
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Welcome & Goodbye settings')
        .addFields(
          { name: 'Welcome', value: settings.welcomeEnabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Welcome channel', value: settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : 'Not set', inline: true },
          { name: 'Welcome embed', value: settings.welcomeEmbed ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Goodbye', value: settings.goodbyeEnabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Goodbye channel', value: settings.goodbyeChannelId ? `<#${settings.goodbyeChannelId}>` : 'Not set', inline: true },
          { name: 'Welcome template', value: settings.welcomeMessage.slice(0, 1024), inline: false },
          { name: 'Goodbye template', value: settings.goodbyeMessage.slice(0, 1024), inline: false },
        );
      return message.reply({ embeds: [embed] });
    }

    if (action === 'welcome-channel' || action === 'goodbye-channel') {
      const channelId = rest[0]?.match(/^<#(\d{17,20})>$/)?.[1] ?? rest[0];
      if (!CHANNEL_ID.test(channelId ?? '')) throw userError('Usage: `+welcome welcome-channel <#channel>` or a numeric channel ID.');
      const channel = validateChannel(await message.guild.channels.fetch(channelId), message.guild);
      welcomeGoodbyeStore.save(message.guild.id, action === 'welcome-channel'
        ? { welcomeChannelId: channel.id }
        : { goodbyeChannelId: channel.id });
      return message.reply(`${action === 'welcome-channel' ? 'Welcome' : 'Goodbye'} channel saved as <#${channel.id}>.`);
    }

    if (action === 'welcome-message' || action === 'goodbye-message') {
      const template = validateTemplate(rest.join(' '));
      welcomeGoodbyeStore.save(message.guild.id, action === 'welcome-message'
        ? { welcomeMessage: template }
        : { goodbyeMessage: template });
      return message.reply(`${action === 'welcome-message' ? 'Welcome' : 'Goodbye'} template saved.`);
    }

    if (action === 'welcome-enable' || action === 'goodbye-enable') {
      if (!['on', 'off'].includes(rest[0]?.toLowerCase())) {
        throw userError('Usage: `+welcome welcome-enable on|off` or `+welcome goodbye-enable on|off`.');
      }
      const enabled = rest[0].toLowerCase() === 'on';
      welcomeGoodbyeStore.save(message.guild.id, action === 'welcome-enable'
        ? { welcomeEnabled: enabled }
        : { goodbyeEnabled: enabled });
      return message.reply(`${action === 'welcome-enable' ? 'Welcome' : 'Goodbye'} messages ${enabled ? 'enabled' : 'disabled'}.`);
    }

    if (action === 'welcome-embed') {
      if (!['on', 'off'].includes(rest[0]?.toLowerCase())) throw userError('Usage: `+welcome welcome-embed on|off`.');
      const enabled = rest[0].toLowerCase() === 'on';
      welcomeGoodbyeStore.save(message.guild.id, { welcomeEmbed: enabled });
      return message.reply(`Welcome embed ${enabled ? 'enabled' : 'disabled'}.`);
    }

    throw userError('Usage: `+welcome status|welcome-channel|goodbye-channel|welcome-message|goodbye-message|welcome-enable|goodbye-enable|welcome-embed`');
  } catch (error) {
    if (!error?.userFacing) console.error('[KIRTI] Prefix welcome configuration failed:', error);
    return message.reply(error?.userFacing ? error.message : 'Could not load or save the welcome configuration. Please try again.')
      .catch((replyError) => console.error('[KIRTI] Could not send welcome configuration response:', replyError));
  }
}
