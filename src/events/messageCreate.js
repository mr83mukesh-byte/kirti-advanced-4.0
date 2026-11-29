import { dispatchPrefixCommand } from '../handlers/prefixCommandHandler.js';
import { inspectMessage } from '../moderation/security.js';
import { serverFeatureStore } from '../database/serverFeatures.js';

export const name = 'messageCreate';

export async function execute(client, message) {
  const removed = await inspectMessage(message);
  if (removed) return;
  const prefix = serverFeatureStore.getSettings(message.guild.id).prefix;
  await dispatchPrefixCommand(message, client, prefix);
}
