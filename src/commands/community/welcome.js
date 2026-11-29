import { ChannelType, EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { welcomeGoodbyeStore } from '../../database/welcomeGoodbye.js';

export const category = 'Community';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

export const data = new SlashCommandBuilder()
  .setName('welcome')
  .setDescription('Configure welcome and goodbye messages.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sub) => sub.setName('status').setDescription('Show the current welcome and goodbye configuration.'))
  .addSubcommand((sub) => sub.setName('welcome-channel').setDescription('Set the welcome channel.')
    .addChannelOption((option) => option.setName('channel').setDescription('Welcome channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((sub) => sub.setName('goodbye-channel').setDescription('Set the goodbye channel.')
    .addChannelOption((option) => option.setName('channel').setDescription('Goodbye channel').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((sub) => sub.setName('welcome-message').setDescription('Set the welcome template.')
    .addStringOption((option) => option.setName('template').setDescription('Template supports {user}, {username}, {server}, {membercount}').setRequired(true).setMaxLength(2000)))
  .addSubcommand((sub) => sub.setName('goodbye-message').setDescription('Set the goodbye template.')
    .addStringOption((option) => option.setName('template').setDescription('Template supports {user}, {username}, {server}, {membercount}').setRequired(true).setMaxLength(2000)))
  .addSubcommand((sub) => sub.setName('welcome-enable').setDescription('Enable or disable welcome messages.')
    .addBooleanOption((option) => option.setName('enabled').setDescription('Whether welcome messages are enabled').setRequired(true)))
  .addSubcommand((sub) => sub.setName('goodbye-enable').setDescription('Enable or disable goodbye messages.')
    .addBooleanOption((option) => option.setName('enabled').setDescription('Whether goodbye messages are enabled').setRequired(true)))
  .addSubcommand((sub) => sub.setName('welcome-embed').setDescription('Enable or disable the welcome embed.')
    .addBooleanOption((option) => option.setName('enabled').setDescription('Whether welcome messages use an embed').setRequired(true)));

function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}

function validateTemplate(template) {
  if (typeof template !== 'string' || !template.trim()) throw userError('The message template cannot be empty.');
  if (template.trim().length > 2000) throw userError('The message template must be 2000 characters or fewer.');
  return template.trim();
}

function validateChannel(channel, guild) {
  if (!channel || channel.guildId !== guild.id
    || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) {
    throw userError('Choose a text or announcement channel in this server. Threads and other channel types are not supported.');
  }
  return channel;
}

export async function execute(interaction) {
  if (!interaction.guild) return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
  const sub = interaction.options.getSubcommand();

  try {
    const settings = welcomeGoodbyeStore.get(interaction.guild.id);
    if (sub === 'status') {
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
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'welcome-channel' || sub === 'goodbye-channel') {
      const channel = validateChannel(interaction.options.getChannel('channel', true), interaction.guild);
      welcomeGoodbyeStore.save(interaction.guild.id, sub === 'welcome-channel'
        ? { welcomeChannelId: channel.id }
        : { goodbyeChannelId: channel.id });
      const label = sub === 'welcome-channel' ? 'Welcome' : 'Goodbye';
      return interaction.reply({ content: `${label} channel saved as ${channel}.`, ephemeral: true });
    }
    if (sub === 'welcome-message' || sub === 'goodbye-message') {
      const template = validateTemplate(interaction.options.getString('template', true));
      welcomeGoodbyeStore.save(interaction.guild.id, sub === 'welcome-message'
        ? { welcomeMessage: template }
        : { goodbyeMessage: template });
      return interaction.reply({ content: `${sub === 'welcome-message' ? 'Welcome' : 'Goodbye'} template saved.`, ephemeral: true });
    }
    if (sub === 'welcome-enable' || sub === 'goodbye-enable') {
      const enabled = interaction.options.getBoolean('enabled', true);
      welcomeGoodbyeStore.save(interaction.guild.id, sub === 'welcome-enable'
        ? { welcomeEnabled: enabled }
        : { goodbyeEnabled: enabled });
      return interaction.reply({ content: `${sub === 'welcome-enable' ? 'Welcome' : 'Goodbye'} messages ${enabled ? 'enabled' : 'disabled'}.`, ephemeral: true });
    }
    if (sub === 'welcome-embed') {
      const enabled = interaction.options.getBoolean('enabled', true);
      welcomeGoodbyeStore.save(interaction.guild.id, { welcomeEmbed: enabled });
      return interaction.reply({ content: `Welcome embed ${enabled ? 'enabled' : 'disabled'}.`, ephemeral: true });
    }
  } catch (error) {
    console.error('[KIRTI] Welcome configuration failed:', error);
    return interaction.reply({
      content: error?.userFacing ? error.message : 'Could not load or save the welcome configuration. Please try again.',
      ephemeral: true,
    });
  }
}
