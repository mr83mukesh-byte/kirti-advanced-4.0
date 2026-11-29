export const name = 'latency';
export const description = 'Show Discord gateway latency.';
export const category = 'Utility';
export async function execute(message, args, client) {
  await message.reply(`Discord gateway latency: **${Math.round(client.ws.ping)} ms**.`);
}