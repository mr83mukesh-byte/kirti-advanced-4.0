import { announceBirthdays, endDueGiveaways } from '../features/community.js';

export const name = 'ready';
export const once = true;

export async function execute(client) {
  let running = false;
  const runCommunityJobs = async () => {
    if (running) return;
    running = true;
    try {
      await endDueGiveaways(client);
      await announceBirthdays(client);
    } catch (error) {
      console.error('[KIRTI] Community scheduled task failed:', error);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(runCommunityJobs, 30_000);
  timer.unref();
  await runCommunityJobs();
}
