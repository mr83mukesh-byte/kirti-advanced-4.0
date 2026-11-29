import { EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { welcomeGoodbyeStore } from '../../database/welcomeGoodbye.js';

export const name = 'welcome';
export const description = 'Configure welcome and goodbye messages.';
export const category = 'Community';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

const CHANNEL_ID = /^\d{17,20}$/;

function validateTemplate(template) {
  if (typeof template !== 'string' || !template.trim()) throw new Error('The message template cannot be empty.');
  if (template.trim().length > 2000) throw new Error('The message template must be 2000 characters or fewer.');
  return template.trim();
}

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'status', ...rest] = args;
  const settings = welcomeGoodbyeStore.get(message.guild.id);

  try {
    if (action === 'status') {
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Welcome & Goodbye settings')
        .addFields(
          { name: 'Welcome', value: settings.welcomeEnabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Welcome channel', value: settings.welcomeChannelId ? `<#${settings.welcomeChannelId}>` : 'Not set', inline: true },
          { name: 'Welcome embed', value: settings.welcomeEmbed ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Goodbye', value: settings.goodbyeEnabled ? 'Enabled' : 'Disabled', inline: true },
          { name: 'Goodbye channel', value: settings.goodbyeChannelId ? `<#${settings.goodbyeChannelId}>` : 'Not set', inline: true },
        );
      return message.reply({ embeds: [embed] });
    }

    if (action === 'welcome-channel' || action === 'goodbye-channel') {
      const channelId = rest[0]?.match(/^<#(\d{17,20)}>$/)?.[1] ?? rest[0];
      if (!CHANNEL_ID.test(channelId ?? '') ) return message.reply('Usage: `+welcome welcome-channel <#channel>` or a numeric channel ID.');
      const channel = await message.guild.channels.fetch(channelId);
      if (!channel || !channel.isTextBased()) return message.reply('The configured channel must be a text or announcement channel.');
      if (action === 'welcome-channel') welcomeGoodbyeStore.save(message.guild.id, { welcomeChannelId: channelId });
      else welcomeGoodbyeStore.save(message.guild.id, { goodbyeChannelId: channelId });
      return message.reply(`${action === 'welcome-channel' ? 'Welcome' : 'Goodbye'} channel saved as <#${channelId}>.`);
    }

    if (action === 'welcome-message' || action === 'goodbye-message') {
      const template = validateTemplate(rest.join(' '));
      if (action === 'welcome-message') welcomeGoodbyeStore.save(message.guild.id, { welcomeMessage: template });
      else welcomeGoodbyeStore.save(message.guild.id, { goodbyeMessage: template });
      return message.reply(`${action === 'welcome-message' ? 'Welcome' : 'Goodbye'} template saved.`);
    }

    if (action === 'welcome-enable' || action === 'goodbye-enable') {
      if (!['on', 'off'].includes(rest[0]?.toLowerCase())) return message.reply('Usage: `+welcome welcome-enable on|off` or `+welcome goodbye-enable on|off`.');
      const enabled = rest[0].toLowerCase() === 'on';
      if (action === 'welcome-enable') welcomeGoodbyeStore.save(message.guild.id, { welcomeEnabled: enabled });
      else welcomeGoodbyeStore.save(message.guild.id, { goodbyeEnabled: enabled });
      return message.reply(`${action === 'welcome-enable' ? 'Welcome' : 'Goodbye'} messages ${enabled ? 'enabled' : 'disabled'}.`);
    }

    if (action === 'welcome-embed') {
      if (!['on', 'off'].includes(rest[0]?.toLowerCase())) return message.reply('Usage: `+welcome welcome-embed on|off`.');
      const enabled = rest[0].toLowerCase() === 'on';
      welcomeGoodbyeStore.save(message.guild.id, { welcomeEmbed: enabled });
      return message.reply(`Welcome embed ${enabled ? 'enabled' : 'disabled'}.`);
    }

    return message.reply('Usage: `+welcome status|welcome-channel|goodbye-channel|welcome-message|goodbye-message|welcome-enable|goodbye-enable|welcome-embed`');
  } catch (error) {
    console.error('[KIRTI] Prefix welcome configuration failed:', error);
    return message.reply('Could not save the welcome configuration. Please try again.');
  }
}
