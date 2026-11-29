import { dispatchPrefixCommand } from '../handlers/prefixCommandHandler.js';
import { inspectMessage } from '../moderation/security.js';

export const name = 'messageCreate';

export async function execute(client, message) {
  const removed = await inspectMessage(message);
  if (removed) return;
  await dispatchPrefixCommand(message, client, '+');
}
