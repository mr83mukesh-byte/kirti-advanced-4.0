import { handleStarboardReaction } from '../features/community.js';

export const name = 'messageReactionAdd';

export async function execute(client, reaction, user) {
  if (user?.bot) return;
  try {
    await handleStarboardReaction(reaction);
  } catch (error) {
    console.error('[KIRTI] Starboard reaction handling failed:', error);
  }
}
