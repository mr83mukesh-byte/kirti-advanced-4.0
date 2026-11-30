import { createTextPages, sendPaginatedMessage } from '../../utils/pagination.js';
export const name = 'roles';
export const description = 'List the roles assigned to a member.';
export const category = 'Member';
export async function execute(message) {
  const member = message.mentions.members.first() ?? message.member;
  const roles = member.roles.cache.filter((role) => role.id !== message.guild.id).sort((a, b) => b.position - a.position);
  const lines = roles.map((role) => role.toString());
  if (!lines.length) return message.reply('No assigned roles.');
  const pages = createTextPages('Roles for ' + member.user.username, lines, { pageSize: 15 });
  for (const page of pages) page.setFooter({ text: roles.size + ' role(s)' });
  await sendPaginatedMessage(message, pages);
}
