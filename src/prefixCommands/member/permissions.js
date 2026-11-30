import { createTextPages, sendPaginatedMessage } from '../../utils/pagination.js';
export const name = 'permissions';
export const description = 'Show a member’s effective server permissions.';
export const category = 'Member';
export async function execute(message) {
  const member = message.mentions.members.first() ?? message.member;
  const permissions = member.permissions.toArray();
  if (!permissions.length) return message.reply('No permissions.');
  const lines = permissions.map((item) => '`' + item + '`');
  await sendPaginatedMessage(message, createTextPages('Permissions: ' + member.user.username, lines, { pageSize: 15 }));
}
