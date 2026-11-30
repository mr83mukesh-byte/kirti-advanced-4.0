import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createEconomyStore } from '../src/features/economy.js';

function setup() {
  const database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON;');
  const store = createEconomyStore(database);
  return { database, store };
}

test('purchase is atomic when inventory write fails', () => {
  const { database, store } = setup();
  store.reward('guild', 'buyer', 'seed', 500);
  database.exec(`CREATE TRIGGER reject_apple BEFORE INSERT ON economy_inventory
    WHEN NEW.item_key='apple' BEGIN SELECT RAISE(ABORT, 'inventory unavailable'); END;`);
  assert.throws(() => store.buy('guild', 'buyer', 'apple', 2, 12), /inventory unavailable/);
  assert.equal(store.get('guild', 'buyer').wallet, 500);
  assert.equal(store.item('guild', 'buyer', 'apple'), 0);
  assert.equal(store.history('guild', 'buyer').some(row => row.action === 'buy'), false);
  database.close();
});

test('sale is atomic when crediting the wallet fails', () => {
  const { database, store } = setup();
  store.reward('guild', 'seller', 'seed', 50);
  store.changeItem('guild', 'seller', 'apple', 3);
  database.exec(`CREATE TRIGGER reject_sale BEFORE INSERT ON economy_transactions
    WHEN NEW.action='sell' BEGIN SELECT RAISE(ABORT, 'ledger unavailable'); END;`);
  assert.throws(() => store.sell('guild', 'seller', 'apple', 2, 5), /ledger unavailable/);
  assert.equal(store.get('guild', 'seller').wallet, 50);
  assert.equal(store.item('guild', 'seller', 'apple'), 3);
  database.close();
});

test('transfer rolls back sender debit if recipient credit fails', () => {
  const { database, store } = setup();
  store.reward('guild', 'sender', 'seed', 100);
  database.exec(`CREATE TRIGGER reject_recipient BEFORE INSERT ON economy_transactions
    WHEN NEW.action='transfer-in' BEGIN SELECT RAISE(ABORT, 'recipient unavailable'); END;`);
  assert.throws(() => store.transfer('guild', 'sender', 'recipient', 40), /recipient unavailable/);
  assert.equal(store.get('guild', 'sender').wallet, 100);
  assert.equal(store.get('guild', 'sender').total_spent, 0);
  assert.equal(store.history('guild', 'sender').some(row => row.action === 'transfer-out'), false);
  assert.equal(database.prepare('SELECT user_id FROM economy_accounts WHERE guild_id=? AND user_id=?').get('guild', 'recipient'), undefined);
  database.close();
});

test('claims award once and persist cooldown with the reward', () => {
  const { database, store } = setup();
  const first = store.claim('guild', 'member', 'daily', 100, 86_400_000, true);
  const second = store.claim('guild', 'member', 'daily', 100, 86_400_000, true);
  assert.equal(first.ok, true);
  assert.equal(first.streak, 1);
  assert.equal(second.ok, false);
  assert.ok(second.left > 0);
  assert.equal(store.get('guild', 'member').wallet, 100);
  assert.equal(store.history('guild', 'member').filter(row => row.action === 'daily').length, 1);
  database.close();
});

test('activity reward and cooldown are committed together', () => {
  const { database, store } = setup();
  assert.deepEqual(store.activity('guild', 'member', 'eco-job-chef', 25, 60_000), { ok: true, amount: 25 });
  assert.equal(store.activity('guild', 'member', 'eco-job-chef', 25, 60_000).ok, false);
  assert.equal(store.get('guild', 'member').wallet, 25);
  database.close();
});

test('the 300 themed activity commands share one cooldown per member', () => {
  const { database, store } = setup();
  assert.deepEqual(store.activity('guild', 'member', 'eco-job-chef', 25, 120_000, 'shared-activity'), { ok: true, amount: 25 });
  const second = store.activity('guild', 'member', 'eco-farm-apple', 30, 120_000, 'shared-activity');
  assert.equal(second.ok, false);
  assert.ok(second.left > 0);
  assert.equal(store.get('guild', 'member').wallet, 25);
  assert.equal(store.history('guild', 'member').filter(row => row.action.startsWith('eco-')).length, 1);
  database.close();
});

test('bank moves and transfers reject invalid or unaffordable amounts without changing balances', () => {
  const { database, store } = setup();
  store.reward('guild', 'member', 'seed', 20);
  assert.throws(() => store.deposit('guild', 'member', 21), /Invalid economy wallet/);
  assert.throws(() => store.transfer('guild', 'member', 'member', 1), /another member/);
  assert.throws(() => store.transfer('guild', 'member', 'other', 0), /Invalid amount/);
  assert.equal(store.get('guild', 'member').wallet, 20);
  assert.equal(store.get('guild', 'member').bank, 0);
  database.close();
});

test('buy and sell validate quantity and keep inventory nonnegative', () => {
  const { database, store } = setup();
  store.reward('guild', 'member', 'seed', 500);
  assert.throws(() => store.buy('guild', 'member', 'apple', 101, 12), /Quantity/);
  assert.throws(() => store.sell('guild', 'member', 'apple', 1, 5), /Insufficient items/);
  assert.equal(store.get('guild', 'member').wallet, 500);
  assert.equal(store.item('guild', 'member', 'apple'), 0);
  database.close();
});

test('successful shop and bank operations update balances, inventory, and ledger', () => {
  const { database, store } = setup();
  store.reward('guild', 'member', 'seed', 100);
  assert.equal(store.buy('guild', 'member', 'apple', 2, 12), 24);
  assert.equal(store.get('guild', 'member').wallet, 76);
  assert.equal(store.item('guild', 'member', 'apple'), 2);
  assert.equal(store.sell('guild', 'member', 'apple', 1, 5), 5);
  assert.equal(store.get('guild', 'member').wallet, 81);
  assert.equal(store.item('guild', 'member', 'apple'), 1);
  store.deposit('guild', 'member', 31);
  assert.equal(store.get('guild', 'member').wallet, 50);
  assert.equal(store.get('guild', 'member').bank, 31);
  store.withdraw('guild', 'member', 11);
  assert.equal(store.get('guild', 'member').wallet, 61);
  assert.equal(store.get('guild', 'member').bank, 20);
  assert.deepEqual(store.history('guild', 'member').map(row => row.action), [
    'withdraw', 'deposit', 'sell', 'buy', 'seed',
  ]);
  database.close();
});
