import { emitLog } from '../logging/service.js';
export const name = 'guildBanAdd';
export async function execute(client, ban) {
  await emitLog(ban?.guild, 'ban', { title: 'Member banned', description: 'A member was banned from the server.', fields: [{ name: 'User', value: ban?.user?.tag ?? 'Unknown' }, { name: 'User ID', value: ban?.user?.id ?? 'Unavailable' }] });
}
