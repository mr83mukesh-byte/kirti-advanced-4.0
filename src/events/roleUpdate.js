import { emitLog } from '../logging/service.js';
export const name = 'roleUpdate';
export async function execute(client, oldRole, newRole) {
  const changed = [];
  if (oldRole.name !== newRole.name) changed.push('name');
  if (oldRole.color !== newRole.color) changed.push('color');
  if (oldRole.hoist !== newRole.hoist) changed.push('display position');
  if (oldRole.mentionable !== newRole.mentionable) changed.push('mentionability');
  if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) changed.push('permissions');
  if (!changed.length) return;
  await emitLog(newRole.guild, 'role_update', { title: 'Role updated', description: `Changed properties: ${changed.join(', ')}.`, fields: [{ name: 'Role', value: newRole.name }, { name: 'Role ID', value: newRole.id }] });
}
