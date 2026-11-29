import { emitLog } from '../logging/service.js';
export const name = 'voiceStateUpdate';
export async function execute(client, oldState, newState) {
  const member = newState.member ?? oldState.member;
  if (!member || member.user?.bot) return;
  const oldChannel = oldState.channel;
  const newChannel = newState.channel;
  if (oldChannel?.id === newChannel?.id) return;
  const eventType = !oldChannel && newChannel ? 'voice_join' : oldChannel && !newChannel ? 'voice_leave' : 'voice_move';
  const description = eventType === 'voice_join' ? 'A member joined a voice channel.' : eventType === 'voice_leave' ? 'A member left a voice channel.' : 'A member moved voice channels.';
  const fields = [{ name: 'Member ID', value: member.id }];
  if (oldChannel) fields.push({ name: 'From', value: oldChannel.name ?? oldChannel.id });
  if (newChannel) fields.push({ name: 'To', value: newChannel.name ?? newChannel.id });
  await emitLog(member.guild, eventType, { title: description, description, fields });
}
