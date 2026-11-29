import { emitLog } from '../logging/service.js';
export const name = 'roleCreate';
export async function execute(client, role) {
  await emitLog(role?.guild, 'role_create', { title: 'Role created', description: 'A server role was created.', fields: [{ name: 'Role', value: role?.name ?? 'Unknown' }, { name: 'Role ID', value: role?.id ?? 'Unavailable' }] });
}
