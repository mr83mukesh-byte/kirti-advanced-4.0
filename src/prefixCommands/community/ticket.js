import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { ticketStore } from '../../database/tickets.js';
import { closeTicket, createTicket } from '../../features/tickets.js';

export const name = 'ticket';
export const description = 'Open, close and configure private support tickets.';
export const category = 'Community';

export async function execute(message, args) {
  if (!message.guild) return;
  const [action = 'open', ...values] = args;
  try {
    if (action === 'open') {
      const channel = await createTicket(message.guild, message.author);
      return message.reply('Your ticket has been created: ' + channel + '.');
    }
    if (action === 'close') {
      await closeTicket(message.channel, message.author);
      return message.reply('Ticket closed and transcript saved.');
    }
    if (action === 'setup') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const roleId = values[0]?.match(/^<@&(\d{17,20})>$/)?.[1] ?? values[0];
      if (!roleId || !/^\d{17,20}$/.test(roleId)) return message.reply('Usage: +ticket setup <staff-role-id> [category-id] [transcript-channel-id]');
      const categoryId = values[1] ?? null;
      const transcriptChannelId = values[2] ?? null;
      if (categoryId && !/^\d{17,20}$/.test(categoryId)) return message.reply('Invalid category ID.');
      if (transcriptChannelId && !/^\d{17,20}$/.test(transcriptChannelId)) return message.reply('Invalid transcript channel ID.');
      const role = await message.guild.roles.fetch(roleId).catch(() => null);
      if (!role) return message.reply('That staff role does not exist in this server.');
      if (categoryId) {
        const category = await message.guild.channels.fetch(categoryId).catch(() => null);
        if (category?.type !== ChannelType.GuildCategory) return message.reply('That category does not exist or is not a category.');
      }
      if (transcriptChannelId) {
        const channel = await message.guild.channels.fetch(transcriptChannelId).catch(() => null);
        if (!channel?.isTextBased()) return message.reply('Transcript destination must be a text channel.');
      }
      ticketStore.saveSettings(message.guild.id, { staffRoleId: roleId, categoryId, transcriptChannelId });
      return message.reply('Ticket settings saved.');
    }
    if (action === 'panel') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const row = { type: 1, components: [{ type: 2, style: 1, label: 'Create a ticket', custom_id: 'kirti:ticket:open' }] };
      await message.channel.send({ content: '**Need help?** Press the button below to open a private support ticket.', components: [row] });
      ticketStore.saveSettings(message.guild.id, { panelChannelId: message.channel.id });
      return;
    }
    if (action === 'list') {
      if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) return message.reply('Manage Server permission is required.');
      const tickets = ticketStore.listOpen(message.guild.id);
      return message.reply(tickets.length ? tickets.map((item) => '<#' + item.channel_id + '> · <@' + item.opener_id + '>').join('\n') : 'There are no open tickets.');
    }
    return message.reply('Usage: +ticket open|close|setup|panel|list');
  } catch (error) {
    return message.reply(error?.userFacing ? error.message : 'Ticket action failed. Check KIRTI channel permissions and ticket configuration.');
  }
}
