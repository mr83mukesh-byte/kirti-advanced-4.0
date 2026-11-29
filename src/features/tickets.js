import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { ticketStore } from '../database/tickets.js';

function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}

function hasStaffAccess(member, settings) {
  return Boolean(member?.permissions?.has(PermissionFlagsBits.ManageChannels)
    || (settings.staffRoleId && member?.roles?.cache?.has(settings.staffRoleId)));
}

export async function createTicket(guild, opener) {
  const settings = ticketStore.getSettings(guild.id);
  if (!settings.staffRoleId) throw userError('Ticket system is not configured. Ask an administrator to run /ticket setup first.');
  if (settings.staffRoleId === guild.id) {
    throw userError('Ticket staff cannot be @everyone because that would expose private tickets to the whole server. Reconfigure the staff role.');
  }
  const existingTicket = ticketStore.findOpenForMember(guild.id, opener.id);
  if (existingTicket) {
    const existingChannel = await guild.channels.fetch(existingTicket.channel_id).catch(() => null);
    if (existingChannel) throw userError('You already have an open ticket in this server.');
    // A staff member may have deleted the channel manually; clear the stale record so the member is not locked out.
    ticketStore.close(existingTicket.channel_id);
  }
  if (settings.categoryId) {
    const category = await guild.channels.fetch(settings.categoryId).catch(() => null);
    if (!category || category.type !== ChannelType.GuildCategory) throw userError('The configured ticket category no longer exists. Ask an administrator to update it.');
  }
  if (settings.staffRoleId && !guild.roles.cache.has(settings.staffRoleId)) {
    await guild.roles.fetch(settings.staffRoleId).catch(() => null);
    if (!guild.roles.cache.has(settings.staffRoleId)) throw userError('The configured ticket staff role no longer exists.');
  }

  const botMember = guild.members.me;
  if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageChannels)) throw userError('KIRTI needs Manage Channels to create private ticket channels.');
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: opener.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: botMember.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles] },
  ];
  if (settings.staffRoleId) overwrites.push({
    id: settings.staffRoleId,
    allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles],
  });

  const channel = await guild.channels.create({
    name: 'ticket-' + opener.username.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 16),
    type: ChannelType.GuildText,
    parent: settings.categoryId ?? undefined,
    topic: 'KIRTI ticket opened by ' + opener.id,
    permissionOverwrites: overwrites,
    reason: 'KIRTI support ticket opened',
  });
  try {
    ticketStore.create({ guildId: guild.id, channelId: channel.id, openerId: opener.id });
  } catch (error) {
    await channel.delete('Ticket database registration failed').catch(() => {});
    throw error;
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('kirti:ticket:close').setLabel('Close ticket').setStyle(ButtonStyle.Danger),
  );
  const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Support ticket')
    .setDescription('Describe your issue here. A staff member will respond when available.')
    .addFields({ name: 'Opened by', value: '<@' + opener.id + '>' });
  try {
    await channel.send({ content: '<@' + opener.id + '> <@&' + settings.staffRoleId + '>', embeds: [embed], components: [row], allowedMentions: { users: [opener.id], roles: [settings.staffRoleId] } });
  } catch (error) {
    ticketStore.close(channel.id);
    await channel.delete('Ticket setup message could not be sent').catch(() => {});
    throw error;
  }
  return channel;
}

export async function closeTicket(channel, actor) {
  const ticket = ticketStore.getByChannel(channel.id);
  if (!ticket || ticket.status !== 'open') throw userError('This channel is not an open KIRTI ticket.');
  const settings = ticketStore.getSettings(ticket.guild_id);
  const member = await channel.guild.members.fetch(actor.id).catch(() => null);
  if (actor.id !== ticket.opener_id && !hasStaffAccess(member, settings)) {
    throw userError('Only the ticket opener or configured ticket staff can close this ticket.');
  }

  const transcriptMessages = [];
  let before;
  for (let page = 0; page < 10; page += 1) {
    const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    if (!batch.size) break;
    transcriptMessages.push(...batch.values());
    before = batch.last().id;
    if (batch.size < 100) break;
  }
  const transcriptLines = transcriptMessages.sort((a, b) => a.createdTimestamp - b.createdTimestamp).map((message) => {
    const body = (message.cleanContent || '[no text content]').replace(/\r?\n/g, ' ');
    const attachmentNames = [...message.attachments.values()].map((item) => item.name || 'attachment').join(', ');
    return '[' + new Date(message.createdTimestamp).toISOString() + '] ' + (message.author?.tag || message.author?.username || 'Unknown') + ': ' + body + (attachmentNames ? ' [Attachments: ' + attachmentNames + ']' : '');
  });
  const transcript = 'KIRTI ticket transcript\nChannel: ' + channel.id + '\nOpened by: ' + ticket.opener_id + '\nClosed by: ' + actor.id + '\n\n' + transcriptLines.join('\n');
  const attachment = new AttachmentBuilder(Buffer.from(transcript.slice(0, 900000), 'utf8'), { name: 'ticket-' + channel.id + '.txt' });

  let delivered = false;
  if (settings.transcriptChannelId) {
    const target = await channel.guild.channels.fetch(settings.transcriptChannelId).catch(() => null);
    const botMember = channel.guild.members.me;
    if (target?.isTextBased() && botMember && target.permissionsFor(botMember)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles])) {
      await target.send({ content: 'Transcript for ticket channel ' + channel.id + '.', files: [attachment], allowedMentions: { parse: [] } });
      delivered = true;
    }
  }
  if (!delivered) {
    const botMember = channel.guild.members.me;
    if (!botMember || !channel.permissionsFor(botMember)?.has(PermissionFlagsBits.AttachFiles)) {
      throw userError('Transcript could not be delivered. Configure a transcript channel or grant Attach Files in this ticket.');
    }
    await channel.send({ content: 'Ticket transcript (saved here because no transcript channel is configured).', files: [attachment] });
  }

  if (!ticketStore.close(channel.id)) throw userError('This ticket was already closed.');
  await channel.setName(('closed-' + channel.name).slice(0, 100)).catch(() => {});
  await channel.permissionOverwrites.edit(ticket.opener_id, { SendMessages: false }).catch(() => {});
  await channel.send({ content: 'Ticket closed by <@' + actor.id + '>. This channel is now read-only for the opener.', allowedMentions: { users: [actor.id] } });
  return { delivered };
}

export async function handleTicketButton(interaction) {
  if (interaction.customId === 'kirti:ticket:open') {
    await interaction.deferReply({ ephemeral: true });
    try {
      const channel = await createTicket(interaction.guild, interaction.user);
      return interaction.editReply('Your ticket has been created: ' + channel.toString());
    } catch (error) {
      return interaction.editReply(error?.userFacing ? error.message : 'Could not create your ticket. Check the bot channel permissions.');
    }
  }
  if (interaction.customId === 'kirti:ticket:close') {
    await interaction.deferReply({ ephemeral: true });
    try {
      await closeTicket(interaction.channel, interaction.user);
      return interaction.editReply('Ticket closed and transcript saved.');
    } catch (error) {
      return interaction.editReply(error?.userFacing ? error.message : 'Could not close this ticket. Check transcript and channel permissions.');
    }
  }
  return false;
}
