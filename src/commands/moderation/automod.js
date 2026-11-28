import { ChannelType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { executeAutoMod } from '../../moderation/automod.js';

export const category = 'Moderation';
export const userPermissions = [PermissionFlagsBits.ManageGuild];
export const botPermissions = [PermissionFlagsBits.ManageGuild];

export const data = new SlashCommandBuilder()
  .setName('automod')
  .setDescription('Manage Discord native AutoMod rules.')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((subcommand) => subcommand.setName('status').setDescription('Show AutoMod status and available options.'))
  .addSubcommand((subcommand) => subcommand.setName('setup').setDescription('Create recommended native AutoMod rules.')
    .addChannelOption((option) => option.setName('alert_channel').setDescription('Optional text or announcement channel for rule alerts').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((subcommand) => subcommand.setName('rules').setDescription('List existing native AutoMod rules.'))
  .addSubcommand((subcommand) => subcommand.setName('add').setDescription('Create a native AutoMod rule.')
    .addStringOption((option) => option.setName('name').setDescription('Unique rule name').setRequired(true).setMaxLength(100))
    .addStringOption((option) => option.setName('trigger').setDescription('Native AutoMod trigger type').setRequired(true)
      .addChoices({ name: 'Keyword filter', value: 'keyword' }, { name: 'Spam', value: 'spam' }, { name: 'Keyword preset', value: 'keyword_preset' }, { name: 'Mention spam', value: 'mention_spam' }))
    .addStringOption((option) => option.setName('keywords').setDescription('Comma-separated phrases, required for keyword triggers').setMaxLength(6000))
    .addStringOption((option) => option.setName('presets').setDescription('Comma-separated presets: profanity, sexual_content, slurs').setMaxLength(100))
    .addIntegerOption((option) => option.setName('mention_limit').setDescription('Mention threshold, required for mention spam').setMinValue(1).setMaxValue(50))
    .addChannelOption((option) => option.setName('alert_channel').setDescription('Optional text or announcement channel for rule alerts').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
  .addSubcommand((subcommand) => subcommand.setName('remove').setDescription('Delete a native AutoMod rule by ID or exact name.').addStringOption((option) => option.setName('rule').setDescription('Rule ID or exact name').setRequired(true).setMaxLength(100)))
  .addSubcommand((subcommand) => subcommand.setName('enable').setDescription('Enable a native AutoMod rule.').addStringOption((option) => option.setName('rule').setDescription('Rule ID or exact name').setRequired(true).setMaxLength(100)))
  .addSubcommand((subcommand) => subcommand.setName('disable').setDescription('Disable a native AutoMod rule.').addStringOption((option) => option.setName('rule').setDescription('Rule ID or exact name').setRequired(true).setMaxLength(100)));

export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  const input = {};
  if (action === 'setup') input.alertChannelId = interaction.options.getChannel('alert_channel')?.id ?? null;
  if (action === 'add') {
    input.name = interaction.options.getString('name');
    input.trigger = interaction.options.getString('trigger');
    input.keywords = interaction.options.getString('keywords');
    input.presets = interaction.options.getString('presets');
    input.mentionLimit = interaction.options.getInteger('mention_limit');
    input.alertChannelId = interaction.options.getChannel('alert_channel')?.id ?? null;
  }
  if (['remove', 'enable', 'disable'].includes(action)) input.rule = interaction.options.getString('rule');
  await executeAutoMod(action, interaction, input);
}
