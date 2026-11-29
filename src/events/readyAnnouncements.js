import { PermissionFlagsBits } from 'discord.js';
import { serverFeatureStore } from '../database/serverFeatures.js';
import { communityStore } from '../database/community.js';
import { announceBirthdays, endDueGiveaways } from '../features/community.js';

export const name = 'ready';
export const once = true;

export async function execute(client) {
  const recoveredGiveaways = communityStore.recoverEndingGiveaways();
  if (recoveredGiveaways) console.warn('[KIRTI] Re-queued ' + recoveredGiveaways + ' giveaway(s) interrupted during the previous process.');
  let running = false;
  const runScheduledTasks = async () => {
    if (running) return;
    running = true;
    try {
      const due = serverFeatureStore.getDueAnnouncements();
      for (const item of due) {
        try {
          const guild = client.guilds.cache.get(item.guild_id);
          const channel = guild ? await guild.channels.fetch(item.channel_id).catch(() => null) : null;
          const botMember = guild?.members.me;
          if (!channel?.isTextBased() || !botMember || !channel.permissionsFor(botMember)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
            serverFeatureStore.finishAnnouncement(item.id, 'failed');
            continue;
          }
          await channel.send({ content: item.content, allowedMentions: { parse: [] } });
          serverFeatureStore.finishAnnouncement(item.id, 'sent');
        } catch (error) {
          console.error('[KIRTI] Scheduled announcement failed:', error);
          serverFeatureStore.finishAnnouncement(item.id, 'failed');
        }
      }
      await endDueGiveaways(client);
      await announceBirthdays(client);
    } catch (error) {
      console.error('[KIRTI] Scheduled task worker failed:', error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(runScheduledTasks, 30_000);
  timer.unref();
  await runScheduledTasks();
}
