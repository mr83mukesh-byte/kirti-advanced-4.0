import { dispatchPrefixCommand } from '../handlers/prefixCommandHandler.js';

export const name = 'messageCreate';

export async function execute(client, message) {
  await dispatchPrefixCommand(message, client, '+');
}
