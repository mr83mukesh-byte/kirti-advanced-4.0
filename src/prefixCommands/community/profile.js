import { EmbedBuilder } from 'discord.js';
import { profileStore } from '../../database/profiles.js';

export const name = 'profile';
export const description = 'View and customize your KIRTI profile.';
export const category = 'Community';

function buildProfile(user, profile) {
  const embed = new EmbedBuilder()
    .setColor(profile.color)
    .setTitle(profile.displayName || user.globalName || user.username)
    .setDescription(profile.bio || 'No bio set yet. Use +profile bio <text> to add one.')
    .setThumbnail(profile.avatarUrl || user.displayAvatarURL({ size: 256 }))
    .setFooter({ text: 'KIRTI Profile · ' + user.username });
  if (profile.backgroundUrl) embed.setImage(profile.backgroundUrl);
  return embed;
}

export async function execute(message, args) {
  const mentionOnly = args.length === 1 && /^<@!?\\d{17,20}>$/.test(args[0]);
  const [parsedAction = 'view', ...parsedValues] = args;
  const action = mentionOnly ? 'view' : parsedAction;
  const values = mentionOnly ? [] : parsedValues;
  const target = message.mentions.users.first() ?? message.author;
  try {
    if (action === 'view' || action === 'show') {
      const user = action === 'view' && message.mentions.users.first() ? target : message.author;
      return message.reply({ embeds: [buildProfile(user, profileStore.get(user.id))] });
    }
    if (action === 'help') return message.reply([
      '**KIRTI Profile commands**',
      '+profile [@user] — view a profile',
      '+profile name <name> — set your display name',
      '+profile bio <text> — set your bio',
      '+profile avatar <https-image-url|reset> — set/remove profile avatar',
      '+profile background <https-image-url|reset> — set/remove background',
      '+profile theme <blue|purple|pink|red|orange|green|gold|dark>',
      '+profile preview — preview your profile',
      '+profile reset — reset your custom profile',
    ].join('\n'));
    if (action === 'preview') return message.reply({ embeds: [buildProfile(message.author, profileStore.get(message.author.id))] });
    if (action === 'reset') {
      profileStore.reset(message.author.id);
      return message.reply('Your KIRTI profile has been reset.');
    }
    if (action === 'name' || action === 'bio') {
      const value = values.join(' ').trim();
      const updated = profileStore.set(message.author.id, action === 'name' ? 'displayName' : 'bio', value);
      return message.reply('Updated your profile ' + action + '.\n' + (action === 'name' ? updated.displayName : updated.bio));
    }
    if (action === 'avatar' || action === 'background') {
      const value = values.join(' ').trim();
      if (value.toLowerCase() === 'reset') {
        profileStore.set(message.author.id, action === 'avatar' ? 'avatarUrl' : 'backgroundUrl', null);
        return message.reply('Your custom profile ' + action + ' has been removed.');
      }
      profileStore.set(message.author.id, action === 'avatar' ? 'avatarUrl' : 'backgroundUrl', value);
      return message.reply('Your profile ' + action + ' has been updated. Use +profile preview to check it.');
    }
    if (action === 'theme') {
      const theme = values[0]?.toLowerCase();
      const updated = profileStore.set(message.author.id, 'theme', theme);
      return message.reply('Profile theme set to **' + updated.theme + '**.');
    }
    return message.reply('Unknown profile action. Use +profile help.');
  } catch (error) {
    return message.reply(error.message || 'Profile update failed.');
  }
}
