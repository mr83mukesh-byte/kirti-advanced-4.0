import { emitLog } from '../logging/service.js';

export const name = 'guildMemberUpdate';

export async function execute(client, oldMember, newMember) {
  if (!oldMember?.guild || !newMember?.guild || oldMember.guild.id !== newMember.guild.id) return;
  const before = new Set(oldMember.roles.cache.keys());
  const after = new Set(newMember.roles.cache.keys());
  const added = [...after].filter((id) => !before.has(id));
  const removed = [...before].filter((id) => !after.has(id));
  const roleNames = (ids) => ids.map((id) => newMember.guild.roles.cache.get(id)?.name || id).slice(0, 10).join(', ') || 'None';

  if (added.length) {
    await emitLog(newMember.guild, 'member_role_add', {
      title: 'Member roles added',
      description: 'One or more roles were added to a member.',
      fields: [{ name: 'Member', value: newMember.user?.tag ?? newMember.id }, { name: 'Member ID', value: newMember.id }, { name: 'Roles', value: roleNames(added) }],
    });
  }
  if (removed.length) {
    await emitLog(newMember.guild, 'member_role_remove', {
      title: 'Member roles removed',
      description: 'One or more roles were removed from a member.',
      fields: [{ name: 'Member', value: newMember.user?.tag ?? newMember.id }, { name: 'Member ID', value: newMember.id }, { name: 'Roles', value: roleNames(removed) }],
    });
  }
}
