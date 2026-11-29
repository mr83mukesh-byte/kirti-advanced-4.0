import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import { profileStore } from '../../database/profiles.js';

export const category = 'Community';
export const data = new SlashCommandBuilder()
  .setName('profile')
  .setDescription('View and customize your KIRTI profile.')
  .addSubcommand((s) => s.setName('view').setDescription('View your or another user profile.')
    .addUserOption((o) => o.setName('user').setDescription('Profile to view')))
  .addSubcommand((s) => s.setName('name').setDescription('Set your profile display name.')
    .addStringOption((o) => o.setName('value').setDescription('1–32 characters').setRequired(true).setMinLength(1).setMaxLength(32)))
  .addSubcommand((s) => s.setName('bio').setDescription('Set your profile bio.')
    .addStringOption((o) => o.setName('value').setDescription('1–190 characters').setRequired(true).setMinLength(1).setMaxLength(190)))
  .addSubcommand((s) => s.setName('avatar').setDescription('Set your profile avatar image URL.')
    .addStringOption((o) => o.setName('url').setDescription('Public HTTPS image URL, or "reset"').setRequired(true).setMaxLength(2048)))
  .addSubcommand((s) => s.setName('background').setDescription('Set your profile background image URL.')
    .addStringOption((o) => o.setName('url').setDescription('Public HTTPS image URL, or "reset"').setRequired(true).setMaxLength(2048)))
  .addSubcommand((s) => s.setName('theme').setDescription('Choose your profile color theme.')
    .addStringOption((o) => o.setName('value').setDescription('Theme').setRequired(true)
      .addChoices(...profileStore.themes.map((theme) => ({ name: theme, value: theme }))))
  .addSubcommand((s) => s.setName('preview').setDescription('Preview your custom profile.'))
  .addSubcommand((s) => s.setName('reset').setDescription('Reset all your custom profile settings.'));

function buildProfile(user, profile) {
  const embed = new EmbedBuilder().setColor(profile.color)
    .setTitle(profile.displayName || user.globalName || user.username)
    .setDescription(profile.bio || 'No bio set yet.')
    .setThumbnail(profile.avatarUrl || user.displayAvatarURL({ size: 256 }))
    .setFooter({ text: 'KIRTI Profile · ' + user.username });
  if (profile.backgroundUrl) embed.setImage(profile.backgroundUrl);
  return embed;
}

export async function execute(interaction) {
  const action = interaction.options.getSubcommand();
  const user = interaction.options.getUser('user') ?? interaction.user;
  try {
    if (action === 'view' || action === 'preview') {
      const target = action === 'view' ? user : interaction.user;
      return interaction.reply({ embeds: [buildProfile(target, profileStore.get(target.id))] });
    }
    if (action === 'reset') {
      profileStore.reset(interaction.user.id);
      return interaction.reply({ content: 'Your KIRTI profile has been reset.', ephemeral: true });
    }
    const value = interaction.options.getString(action === 'avatar' || action === 'background' ? 'url' : 'value', true);
    if ((action === 'avatar' || action === 'background') && value.toLowerCase() === 'reset') {
      const current = profileStore.get(interaction.user.id);
      profileStore.reset(interaction.user.id);
      for (const [field, fieldValue] of Object.entries({ displayName: current.displayName, bio: current.bio, theme: current.theme })) {
        if (fieldValue != null) profileStore.set(interaction.user.id, field, fieldValue);
      }
      return interaction.reply({ content: 'Your custom profile ' + action + ' has been removed.', ephemeral: true });
    }
    const field = action === 'name' ? 'displayName' : action === 'bio' ? 'bio' : action === 'avatar' ? 'avatarUrl' : action === 'background' ? 'backgroundUrl' : 'theme';
    const updated = profileStore.set(interaction.user.id, field, value);
    return interaction.reply({ content: 'Profile ' + action + ' updated. Theme: ' + updated.theme + '.', ephemeral: true });
  } catch (error) {
    return interaction.reply({ content: error.message || 'Profile update failed.', ephemeral: true });
  }
}
