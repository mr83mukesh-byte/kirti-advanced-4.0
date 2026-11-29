import { randomInt } from 'node:crypto';
import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { database } from '../../database/index.js';
import { createEconomyStore } from '../../features/economy.js';

export const category = 'Economy';
const store = createEconomyStore(database);
const ITEMS = {
  apple: [12, 5], bread: [25, 10], fishing_rod: [250, 90], pickaxe: [300, 110],
  backpack: [500, 180], lantern: [180, 60], compass: [220, 80], trophy: [1000, 350],
  flower: [15, 5], crystal: [400, 140], potion: [150, 50], toolkit: [350, 120],
};
const itemChoices = Object.entries(ITEMS).map(([name]) => ({ name: name.replaceAll('_', ' '), value: name }));
const fmt = (value) => Number(value).toLocaleString('en-US');
const waitText = (ms) => {
  const seconds = Math.ceil(ms / 1000);
  if (seconds >= 86400) return Math.ceil(seconds / 86400) + 'd';
  if (seconds >= 3600) return Math.ceil(seconds / 3600) + 'h';
  if (seconds >= 60) return Math.ceil(seconds / 60) + 'm';
  return seconds + 's';
};
const amountOption = (o) => o.setName('amount').setDescription('Whole number of virtual coins').setRequired(true).setMinValue(1).setMaxValue(1000000);

export const data = new SlashCommandBuilder()
  .setName('economy')
  .setDescription('Manage your virtual server coins and inventory.')
  .addSubcommand((s) => s.setName('balance').setDescription('View your or another member’s economy balance.')
    .addUserOption((o) => o.setName('member').setDescription('Member to inspect')))
  .addSubcommand((s) => s.setName('leaderboard').setDescription('Show the top 10 server net worths.'))
  .addSubcommand((s) => s.setName('daily').setDescription('Claim your daily virtual coin reward.'))
  .addSubcommand((s) => s.setName('weekly').setDescription('Claim your weekly virtual coin reward.'))
  .addSubcommand((s) => s.setName('monthly').setDescription('Claim your monthly virtual coin reward.'))
  .addSubcommand((s) => s.setName('work').setDescription('Complete a work shift for virtual coins.'))
  .addSubcommand((s) => s.setName('deposit').setDescription('Move coins from your wallet to your bank.')
    .addIntegerOption(amountOption))
  .addSubcommand((s) => s.setName('withdraw').setDescription('Move coins from your bank to your wallet.')
    .addIntegerOption(amountOption))
  .addSubcommand((s) => s.setName('pay').setDescription('Transfer coins to another server member.')
    .addUserOption((o) => o.setName('member').setDescription('Recipient').setRequired(true))
    .addIntegerOption(amountOption))
  .addSubcommand((s) => s.setName('inventory').setDescription('View your item inventory.'))
  .addSubcommand((s) => s.setName('shop').setDescription('Browse available virtual items and prices.'))
  .addSubcommand((s) => s.setName('buy').setDescription('Buy an item from the virtual shop.')
    .addStringOption((o) => o.setName('item').setDescription('Item to buy').setRequired(true).addChoices(...itemChoices))
    .addIntegerOption((o) => o.setName('quantity').setDescription('Quantity (1–100)').setMinValue(1).setMaxValue(100)))
  .addSubcommand((s) => s.setName('sell').setDescription('Sell items from your inventory.')
    .addStringOption((o) => o.setName('item').setDescription('Item to sell').setRequired(true).addChoices(...itemChoices))
    .addIntegerOption((o) => o.setName('quantity').setDescription('Quantity (1–100)').setMinValue(1).setMaxValue(100)))
  .addSubcommand((s) => s.setName('history').setDescription('View your eight most recent transactions.'))
  .addSubcommand((s) => s.setName('streak').setDescription('View your daily reward streak.'))
  .addSubcommand((s) => s.setName('admin-give').setDescription('Grant virtual coins to a member (Manage Server required).')
    .addUserOption((o) => o.setName('member').setDescription('Member to receive coins').setRequired(true))
    .addIntegerOption(amountOption));

function requireGuild(interaction) {
  if (!interaction.guild) throw new Error('Use this command inside a server.');
}
function cooldownReply(result) {
  return result.ok
    ? 'Claimed **' + fmt(result.amount ?? 0) + '** virtual coins.' + (result.streak ? ' Daily streak: **' + result.streak + '**.' : '')
    : 'You can claim again in **' + waitText(result.left) + '**.';
}
export async function execute(interaction) {
  try {
    requireGuild(interaction);
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const action = interaction.options.getSubcommand();

    if (action === 'balance') {
      const user = interaction.options.getUser('member') ?? interaction.user;
      const account = store.get(guildId, user.id);
      return interaction.reply({ ephemeral: true, content: '**' + user.username + ' — Economy**\nWallet: **' + fmt(account.wallet) + '**\nBank: **' + fmt(account.bank) + '**\nNet worth: **' + fmt(account.wallet + account.bank) + '**\nEarned: **' + fmt(account.total_earned) + '**\nSpent: **' + fmt(account.total_spent) + '**\nDaily streak: **' + account.daily_streak + '**' });
    }
    if (action === 'leaderboard') {
      const rows = store.top(guildId);
      const lines = rows.map((row, index) => (index + 1) + '. <@' + row.user_id + '> — **' + fmt(row.networth) + '**');
      return interaction.reply({ content: '**Server economy leaderboard**\n' + (lines.join('\n') || 'No economy accounts yet.'), allowedMentions: { parse: [] } });
    }
    if (['daily', 'weekly', 'monthly'].includes(action)) {
      const config = { daily: [100, 86400000, true], weekly: [600, 604800000, false], monthly: [2500, 2592000000, false] }[action];
      const result = store.claim(guildId, userId, action, config[0], config[1], config[2]);
      return interaction.reply({ ephemeral: true, content: result.ok ? 'Claimed **' + fmt(config[0]) + '** virtual coins.' + (result.streak ? ' Daily streak: **' + result.streak + '**.' : '') : 'You can claim again in **' + waitText(result.left) + '**.' });
    }
    if (action === 'work') {
      const reward = randomInt(25, 101);
      const result = store.activity(guildId, userId, 'slash-work', reward, 120000, 'shared-activity');
      return interaction.reply({ ephemeral: true, content: result.ok ? 'You completed a work shift and earned **' + fmt(reward) + '** virtual coins.' : 'Try again in **' + waitText(result.left) + '**.' });
    }
    if (action === 'deposit' || action === 'withdraw') {
      const amount = interaction.options.getInteger('amount', true);
      if (action === 'deposit') store.deposit(guildId, userId, amount);
      else store.withdraw(guildId, userId, amount);
      return interaction.reply({ ephemeral: true, content: 'Moved **' + fmt(amount) + '** coins ' + (action === 'deposit' ? 'into your bank.' : 'to your wallet.') });
    }
    if (action === 'pay') {
      const member = interaction.options.getUser('member', true);
      const amount = interaction.options.getInteger('amount', true);
      if (member.bot || member.id === userId) throw new Error('Choose another non-bot member for the transfer.');
      const exists = await interaction.guild.members.fetch(member.id).catch(() => null);
      if (!exists) throw new Error('The recipient must be a member of this server.');
      store.transfer(guildId, userId, member.id, amount);
      return interaction.reply({ ephemeral: true, content: 'Transferred **' + fmt(amount) + '** virtual coins to ' + member.username + '.' });
    }
    if (action === 'inventory') {
      const rows = store.items(guildId, userId);
      return interaction.reply({ ephemeral: true, content: '**Your inventory**\n' + (rows.map((row) => '- ' + row.item_key + ' × ' + row.quantity).join('\n') || 'Your inventory is empty.') });
    }
    if (action === 'shop') {
      const lines = Object.entries(ITEMS).map(([name, prices]) => '- **' + name.replaceAll('_', ' ') + '** — buy ' + fmt(prices[0]) + ' · sell ' + fmt(prices[1]));
      return interaction.reply({ ephemeral: true, content: '**Virtual shop**\n' + lines.join('\n') });
    }
    if (action === 'buy' || action === 'sell') {
      const item = interaction.options.getString('item', true);
      const quantity = interaction.options.getInteger('quantity') ?? 1;
      const unitPrice = ITEMS[item][action === 'buy' ? 0 : 1];
      const total = action === 'buy'
        ? store.buy(guildId, userId, item, quantity, unitPrice)
        : store.sell(guildId, userId, item, quantity, unitPrice);
      return interaction.reply({ ephemeral: true, content: (action === 'buy' ? 'Bought ' : 'Sold ') + quantity + ' × **' + item.replaceAll('_', ' ') + '** for **' + fmt(total) + '** virtual coins.' });
    }
    if (action === 'history') {
      const rows = store.history(guildId, userId);
      return interaction.reply({ ephemeral: true, content: '**Recent transactions**\n' + (rows.map((row) => '- ' + row.action + ': ' + (row.amount >= 0 ? '+' : '') + fmt(row.amount) + ' — ' + row.note).join('\n') || 'No transactions yet.') });
    }
    if (action === 'streak') {
      const account = store.get(guildId, userId);
      return interaction.reply({ ephemeral: true, content: 'Your daily reward streak is **' + account.daily_streak + '**.' });
    }
    if (action === 'admin-give') {
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) throw new Error('Manage Server permission is required.');
      const member = interaction.options.getUser('member', true);
      if (member.bot) throw new Error('Virtual coin grants to bot accounts are disabled.');
      const exists = await interaction.guild.members.fetch(member.id).catch(() => null);
      if (!exists) throw new Error('Choose a member of this server.');
      const amount = interaction.options.getInteger('amount', true);
      store.reward(guildId, member.id, 'admin-give', amount, 'Staff grant');
      return interaction.reply({ ephemeral: true, content: 'Granted **' + fmt(amount) + '** virtual coins to ' + member.username + '.' });
    }
  } catch (error) {
    return interaction.reply({ ephemeral: true, content: error?.message || 'Economy action failed. Check the balance and try again.' });
  }
}
