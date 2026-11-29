import { emitLog } from '../logging/service.js';
export const name = 'guildBanRemove';
export async function execute(client, ban) {
  await emitLog(ban?.guild, 'unban', { title: 'Member unbanned', description: 'A member ban was removed.', fields: [{ name: 'User', value: ban?.user?.tag ?? 'Unknown' }, { name: 'User ID', value: ban?.user?.id ?? 'Unavailable' }] });
}
