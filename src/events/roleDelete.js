import { emitLog } from '../logging/service.js';
export const name = 'roleDelete';
export async function execute(client, role) {
  await emitLog(role?.guild, 'role_delete', { title: 'Role deleted', description: 'A server role was deleted.', fields: [{ name: 'Role', value: role?.name ?? 'Unknown' }, { name: 'Role ID', value: role?.id ?? 'Unavailable' }] });
}
