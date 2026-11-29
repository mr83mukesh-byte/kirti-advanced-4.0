import { test } from 'node:test';
import assert from 'node:assert/strict';
import { communityStore } from '../src/database/community.js';

test('giveaway recovery preserves the selected winner', () => {
  const guildId = '100000000000000101';
  const channelId = '100000000000000102';
  const winnerId = '100000000000000103';
  const giveawayId = communityStore.createGiveaway(
    guildId,
    channelId,
    'Recovery test prize',
    new Date(Date.now() - 60_000).toISOString(),
  );

  assert.equal(communityStore.claimGiveaway(giveawayId), true);
  assert.equal(communityStore.saveGiveawayWinner(giveawayId, winnerId), true);
  assert.equal(communityStore.recoverEndingGiveaways() >= 1, true);
  assert.equal(communityStore.claimGiveaway(giveawayId), true);
  assert.equal(communityStore.saveGiveawayWinner(giveawayId, '100000000000000104'), false);

  const recovered = communityStore.getGiveaway(giveawayId);
  assert.equal(recovered.winner_decided, 1);
  assert.equal(recovered.winner_id, winnerId);
  assert.equal(communityStore.finishGiveaway(giveawayId), true);
});
