import { inspectAuditEntry } from '../moderation/antiNuke.js';

export const name = 'guildAuditLogEntryCreate';

export async function execute(client, entry, guild) {
  try {
    await inspectAuditEntry(guild, entry);
  } catch (error) {
    console.error('[KIRTI] Anti-Nuke audit event failed:', error);
  }
}
