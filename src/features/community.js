import { randomInt } from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { communityStore } from '../database/community.js';

function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}

export async function submitSuggestion(guild, author, content) {
  const settings = communityStore.getSettings(guild.id);
  if (!settings.suggestionChannelId) throw userError('Suggestions are not configured. Ask an administrator to run /suggestion setup.');
  const channel = await guild.channels.fetch(settings.suggestionChannelId).catch(() => null);
  const bot = guild.members.me;
  if (!channel?.isTextBased() || !bot || !channel.permissionsFor(bot)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
    throw userError('The configured suggestion channel is unavailable or KIRTI lacks permission to post there.');
  }
  const id = communityStore.createSuggestion(guild.id, channel.id, author.id, content.trim());
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Suggestion #' + id).setDescription(content.trim())
    .setFooter({ text: 'Submitted by ' + author.username + ' · Pending review' });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('kirti:suggestion:approve:' + id).setLabel('Approve').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('kirti:suggestion:reject:' + id).setLabel('Decline').setStyle(ButtonStyle.Danger),
  );
  try {
    const post = await channel.send({ embeds: [embed], components: [row], allowedMentions: { parse: [] } });
    communityStore.setSuggestionMessage(id, post.id);
    return { id, post };
  } catch (error) {
    communityStore.setSuggestionStatus(id, 'failed');
    throw error;
  }
}

export async function handleSuggestionButton(interaction) {
  const [, , action, rawId] = interaction.customId.split(':');
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || !['approve', 'reject'].includes(action)) return;
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages) && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: 'Manage Messages or Manage Server permission is required to review suggestions.', ephemeral: true });
    return;
  }
  const suggestion = communityStore.getSuggestion(id);
  if (!suggestion || suggestion.guild_id !== interaction.guildId || suggestion.message_id !== interaction.message.id || suggestion.channel_id !== interaction.channelId) {
    await interaction.reply({ content: 'This suggestion is no longer available for review.', ephemeral: true });
    return;
  }
  const status = action === 'approve' ? 'approved' : 'rejected';
  if (!communityStore.setSuggestionStatus(id, status)) {
    await interaction.reply({ content: 'This suggestion has already been reviewed.', ephemeral: true });
    return;
  }
  const embed = new EmbedBuilder().setColor(action === 'approve' ? 0x57f287 : 0xed4245)
    .setTitle('Suggestion #' + id + ' · ' + (action === 'approve' ? 'Approved' : 'Declined'))
    .setDescription(suggestion.content).setFooter({ text: 'Submitted by user ID ' + suggestion.author_id });
  await interaction.update({ embeds: [embed], components: [] });
}

export async function startGiveaway(guild, channel, prize, durationMinutes, hostId) {
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 10080) throw userError('Giveaway duration must be 1–10080 minutes.');
  if (typeof prize !== 'string' || !prize.trim() || prize.length > 200) throw userError('Prize must be 1–200 characters.');
  const endsAt = new Date(Date.now() + durationMinutes * 60_000).toISOString();
  const id = communityStore.createGiveaway(guild.id, channel.id, prize.trim(), endsAt);
  const embed = new EmbedBuilder().setColor(0xf1c40f).setTitle('Giveaway #' + id).setDescription('**Prize:** ' + prize.trim() + '\nHosted by <@' + hostId + '>\nEnds: <t:' + Math.floor(Date.parse(endsAt) / 1000) + ':R>\nEntries: press the button below.')
    .setFooter({ text: 'KIRTI Giveaway' });
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('kirti:giveaway:' + id).setLabel('Enter giveaway').setStyle(ButtonStyle.Success));
  try {
    const post = await channel.send({ embeds: [embed], components: [row], allowedMentions: { users: [hostId] } });
    communityStore.setGiveawayMessage(id, post.id);
    return { id, post, endsAt };
  } catch (error) {
    communityStore.claimGiveaway(id);
    communityStore.finishGiveaway(id);
    throw error;
  }
}

export async function handleGiveawayButton(interaction) {
  const id = Number(interaction.customId.split(':')[2]);
  if (!Number.isSafeInteger(id)) return;
  const giveaway = communityStore.getGiveaway(id);
  if (!giveaway || giveaway.guild_id !== interaction.guildId || giveaway.message_id !== interaction.message.id || giveaway.channel_id !== interaction.channelId) {
    await interaction.reply({ content: 'This giveaway is not available.', ephemeral: true });
    return;
  }
  const added = communityStore.enterGiveaway(id, interaction.user.id);
  await interaction.reply({ content: added ? 'You are entered in giveaway #' + id + '.' : 'You are already entered, or this giveaway has ended.', ephemeral: true });
}

export async function endGiveaway(client, id) {
  if (!communityStore.claimGiveaway(id)) return false;
  const giveaway = communityStore.getGiveaway(id);
  if (!giveaway) throw new Error('Giveaway record is missing.');
  let winnerId = giveaway.winner_id;
  if (!giveaway.winner_decided) {
    const entries = communityStore.getGiveawayEntries(id);
    winnerId = entries.length ? entries[randomInt(0, entries.length)] : null;
    if (!communityStore.saveGiveawayWinner(id, winnerId)) {
      throw new Error('Could not persist the giveaway winner; result delivery was stopped.');
    }
  }
  const guild = client.guilds.cache.get(giveaway.guild_id);
  const channel = guild ? await guild.channels.fetch(giveaway.channel_id).catch(() => null) : null;
  if (!channel?.isTextBased()) {
    throw new Error('Giveaway result channel is unavailable; giveaway remains pending recovery.');
  }

  const resultText = winnerId
    ? 'Giveaway #' + id + ' ended! Winner: <@' + winnerId + '> · Prize: **' + giveaway.prize + '**'
    : 'Giveaway #' + id + ' ended with no entries. Prize: **' + giveaway.prize + '**';
  const allowedMentions = { users: winnerId ? [winnerId] : [], parse: [] };
  try {
    const originalPost = giveaway.message_id
      ? await channel.messages.fetch(giveaway.message_id).catch(() => null)
      : null;
    if (originalPost) {
      const originalEmbed = originalPost.embeds[0]
        ? EmbedBuilder.from(originalPost.embeds[0])
        : new EmbedBuilder().setColor(0xf1c40f).setTitle('Giveaway #' + id);
      const description = originalEmbed.data.description ?? '';
      if (!description.includes('Giveaway #' + id + ' ended!')) {
        originalEmbed.setDescription([description, resultText].filter(Boolean).join('\\n\\n'));
      }
      await originalPost.edit({ embeds: [originalEmbed], components: [], allowedMentions });
    } else {
      await channel.send({ content: resultText, allowedMentions });
    }
  } catch (error) {
    console.error('[KIRTI] Giveaway result delivery failed:', error);
    throw error;
  }
  communityStore.finishGiveaway(id);
  return true;
}

export async function endDueGiveaways(client) {
  const due = communityStore.getDueGiveaways();
  for (const giveaway of due) {
    try { await endGiveaway(client, giveaway.id); }
    catch (error) { console.error('[KIRTI] Giveaway auto-end failed:', error); }
  }
}

export async function announceBirthdays(client) {
  const now = new Date();
  const month = now.getUTCMonth() + 1;
  const day = now.getUTCDate();
  const year = now.getUTCFullYear();
  for (const guild of client.guilds.cache.values()) {
    const settings = communityStore.getSettings(guild.id);
    if (!settings.birthdayChannelId) continue;
    const channel = await guild.channels.fetch(settings.birthdayChannelId).catch(() => null);
    const bot = guild.members.me;
    if (!channel?.isTextBased() || !bot || !channel.permissionsFor(bot)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) continue;
    const memberIds = communityStore.birthdaysToday(guild.id, month, day, year);
    for (const memberId of memberIds) {
      if (!communityStore.claimBirthday(guild.id, memberId, year)) continue;
      try {
        await channel.send({ content: 'Happy birthday <@' + memberId + '>! 🎉', allowedMentions: { users: [memberId] } });
      } catch (error) {
        communityStore.releaseBirthdayClaim(guild.id, memberId, year);
        console.error('[KIRTI] Birthday announcement failed; it will be retried:', error);
      }
    }
  }
}

export async function handleStarboardReaction(reaction) {
  if (reaction.partial) await reaction.fetch().catch(() => null);
  const message = reaction.message;
  if (message?.partial) await message.fetch().catch(() => null);
  if (!message?.guild || message.author?.bot) return;
  const settings = communityStore.getSettings(message.guild.id);
  if (!settings.starboardChannelId || reaction.emoji.name !== settings.starboardEmoji || reaction.count < settings.starboardThreshold) return;
  if (message.channelId === settings.starboardChannelId || communityStore.getStarboardPost(message.id)) return;
  const target = await message.guild.channels.fetch(settings.starboardChannelId).catch(() => null);
  const bot = message.guild.members.me;
  if (!target?.isTextBased() || !bot || !target.permissionsFor(bot)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) return;
  const embed = new EmbedBuilder().setColor(0xf1c40f).setAuthor({ name: message.author.username, iconURL: message.author.displayAvatarURL() })
    .setDescription((message.cleanContent || '[Attachment or embed]') .slice(0, 3000) + '\n[Jump to message](' + message.url + ')')
    .addFields({ name: 'Stars', value: String(reaction.count), inline: true })
    .setFooter({ text: 'Message ID: ' + message.id }).setTimestamp(message.createdAt);
  const image = message.attachments.find((item) => item.contentType?.startsWith('image/'));
  if (image) embed.setImage(image.url);
  const post = await target.send({ embeds: [embed], allowedMentions: { parse: [] } });
  communityStore.saveStarboardPost(message.id, message.guild.id, post.id);
}
