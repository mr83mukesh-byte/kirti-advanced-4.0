import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { LOG_EVENT_TYPES, loggingStore } from '../../database/logging.js';

export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

const eventChoices = Object.entries(LOG_EVENT_TYPES).map(([value, name]) => ({ name, value }));

function hasLoggingPermissions(channel, guild) {
  const botMember = guild.members.me;
  if (!botMember || !channel) return false;
  const permissions = channel.permissionsFor(botMember);
  const required = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages | PermissionFlagsBits.EmbedLinks;
  return Boolean(permissions?.has(required));
}

export const data = new SlashCommandBuilder()
  .setName('logging')
  .setDescription('Configure server event logging.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sub) => sub.setName('status').setDescription('Show logging channel and event settings.'))
  .addSubcommand((sub) => sub.setName('channel').setDescription('Set or clear the logging channel.')
    .addChannelOption((option) => option.setName('channel').setDescription('Text or announcement channel; omit to clear').setRequired(false)
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((sub) => sub.setName('event').setDescription('Enable or disable a logging event.')
    .addStringOption((option) => option.setName('type').setDescription('Event to configure').setRequired(true).addChoices(...eventChoices))
    .addBooleanOption((option) => option.setName('enabled').setDescription('Whether this event is logged').setRequired(true)));

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
  try {
    const subcommand = interaction.options.getSubcommand();
    if (subcommand === 'status') {
      const channelId = loggingStore.getChannel(interaction.guild.id);
      const events = loggingStore.listEvents(interaction.guild.id)
        .map((item) => `${item.enabled ? '✅' : '❌'} ${item.label}`);
      return interaction.reply({
        content: `Logging channel: ${channelId ? `<#${channelId}>` : 'not configured'}\n${events.join('\n')}`.slice(0, 1900),
        ephemeral: true,
      });
    }
    if (subcommand === 'channel') {
      const channel = interaction.options.getChannel('channel');
      if (channel && (channel.guildId !== interaction.guild.id
        || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type))) {
        return interaction.reply({ content: 'Choose a text or announcement channel from this server.', ephemeral: true });
      }
      if (channel && !hasLoggingPermissions(channel, interaction.guild)) {
        return interaction.reply({ content: 'I need View Channel, Send Messages, and Embed Links permissions in that channel before it can be used for logs.', ephemeral: true });
      }
      loggingStore.setChannel(interaction.guild.id, channel?.id ?? null);
      return interaction.reply({ content: channel ? `Logging channel set to ${channel}.` : 'Logging channel cleared.', ephemeral: true });
    }
    if (subcommand === 'event') {
      const eventType = interaction.options.getString('type', true);
      const enabled = interaction.options.getBoolean('enabled', true);
      loggingStore.setEnabled(interaction.guild.id, eventType, enabled);
      return interaction.reply({ content: `${LOG_EVENT_TYPES[eventType]} logging ${enabled ? 'enabled' : 'disabled'}.`, ephemeral: true });
    }
  } catch (error) {
    console.error('[KIRTI] Slash logging configuration failed:', error);
    return interaction.reply({ content: 'Could not load or save logging settings. Check the database and try again.', ephemeral: true });
  }
}
