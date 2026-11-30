function runInTransaction(database, callback) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = callback();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    try { database.exec('ROLLBACK'); } catch {}
    throw error;
  }
}

function validAmount(value, label = 'amount') {
  if (!Number.isSafeInteger(value) || value < 1 || value > 1_000_000) {
    throw new RangeError(`Invalid ${label}; expected a whole number from 1 to 1,000,000.`);
  }
  return value;
}

function validBalance(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`Invalid economy ${label}.`);
  }
  return value;
}

export function createEconomyStore(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS economy_accounts (
      guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
      wallet INTEGER NOT NULL DEFAULT 0 CHECK(wallet >= 0),
      bank INTEGER NOT NULL DEFAULT 0 CHECK(bank >= 0),
      total_earned INTEGER NOT NULL DEFAULT 0 CHECK(total_earned >= 0),
      total_spent INTEGER NOT NULL DEFAULT 0 CHECK(total_spent >= 0),
      daily_streak INTEGER NOT NULL DEFAULT 0 CHECK(daily_streak >= 0),
      last_daily_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(guild_id,user_id)
    );
    CREATE TABLE IF NOT EXISTS economy_inventory (
      guild_id TEXT NOT NULL, user_id TEXT NOT NULL, item_key TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0),
      PRIMARY KEY(guild_id,user_id,item_key),
      FOREIGN KEY(guild_id,user_id) REFERENCES economy_accounts(guild_id,user_id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS economy_cooldowns (
      guild_id TEXT NOT NULL, user_id TEXT NOT NULL, action_key TEXT NOT NULL,
      last_used_at INTEGER NOT NULL,
      PRIMARY KEY(guild_id,user_id,action_key)
    );
    CREATE TABLE IF NOT EXISTS economy_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
      action TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE INDEX IF NOT EXISTS idx_economy_transactions_user
      ON economy_transactions(guild_id,user_id,id DESC);
  `);

  const ensure = database.prepare('INSERT OR IGNORE INTO economy_accounts(guild_id,user_id) VALUES(?,?)');
  const get = database.prepare('SELECT * FROM economy_accounts WHERE guild_id=? AND user_id=?');
  const save = database.prepare(`UPDATE economy_accounts
    SET wallet=?,bank=?,total_earned=?,total_spent=?,daily_streak=?,last_daily_at=?
    WHERE guild_id=? AND user_id=?`);
  const log = database.prepare('INSERT INTO economy_transactions(guild_id,user_id,action,amount,note) VALUES(?,?,?,?,?)');
  const getCd = database.prepare('SELECT last_used_at FROM economy_cooldowns WHERE guild_id=? AND user_id=? AND action_key=?');
  const setCd = database.prepare(`INSERT INTO economy_cooldowns(guild_id,user_id,action_key,last_used_at)
    VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id,action_key)
    DO UPDATE SET last_used_at=excluded.last_used_at`);
  const getItems = database.prepare('SELECT item_key,quantity FROM economy_inventory WHERE guild_id=? AND user_id=? AND quantity>0 ORDER BY item_key');
  const getItem = database.prepare('SELECT quantity FROM economy_inventory WHERE guild_id=? AND user_id=? AND item_key=?');
  const setItem = database.prepare(`INSERT INTO economy_inventory(guild_id,user_id,item_key,quantity)
    VALUES(?,?,?,?) ON CONFLICT(guild_id,user_id,item_key)
    DO UPDATE SET quantity=excluded.quantity`);
  const top = database.prepare('SELECT user_id,wallet,bank,wallet+bank AS networth FROM economy_accounts WHERE guild_id=? ORDER BY networth DESC LIMIT 10');
  const bottom = database.prepare('SELECT user_id,wallet,bank,wallet+bank AS networth FROM economy_accounts WHERE guild_id=? ORDER BY networth ASC LIMIT 10');
  const history = database.prepare('SELECT action,amount,note FROM economy_transactions WHERE guild_id=? AND user_id=? ORDER BY id DESC LIMIT 8');

  const account = (guildId, userId) => {
    ensure.run(guildId, userId);
    return get.get(guildId, userId);
  };

  const mutate = (guildId, userId, action, amount, note, update) => {
    const current = account(guildId, userId);
    const next = update(current);
    for (const key of ['wallet', 'bank', 'total_earned', 'total_spent', 'daily_streak', 'last_daily_at']) {
      if (!Number.isSafeInteger(next[key]) || next[key] < 0) {
        throw new RangeError(`Invalid economy account field: ${key}.`);
      }
    }
    save.run(next.wallet, next.bank, next.total_earned, next.total_spent,
      next.daily_streak, next.last_daily_at, guildId, userId);
    log.run(guildId, userId, action, amount, String(note ?? '').slice(0, 200));
    return next;
  };

  const changeItem = (guildId, userId, itemKey, delta) => {
    account(guildId, userId);
    if (!Number.isSafeInteger(delta) || delta === 0) throw new RangeError('Invalid inventory change.');
    const next = (getItem.get(guildId, userId, itemKey)?.quantity || 0) + delta;
    if (!Number.isSafeInteger(next) || next < 0 || next > 1_000_000) {
      throw new RangeError('Insufficient items or inventory limit reached.');
    }
    setItem.run(guildId, userId, itemKey, next);
    return next;
  };

  const store = {
    get: account,
    reward(guildId, userId, action, amount, note = '') {
      validAmount(amount);
      return mutate(guildId, userId, action, amount, note, row => ({
        ...row, wallet: validBalance(row.wallet + amount, 'wallet'),
        total_earned: validBalance(row.total_earned + amount, 'total earned'),
      }));
    },
    spend(guildId, userId, action, amount, note = '') {
      validAmount(amount);
      return mutate(guildId, userId, action, -amount, note, row => ({
        ...row, wallet: validBalance(row.wallet - amount, 'wallet'),
        total_spent: validBalance(row.total_spent + amount, 'total spent'),
      }));
    },
    transfer(guildId, fromUserId, toUserId, amount) {
      validAmount(amount);
      if (!toUserId || fromUserId === toUserId) throw new RangeError('Choose another member for the transfer.');
      runInTransaction(database, () => {
        mutate(guildId, fromUserId, 'transfer-out', -amount, 'To ' + toUserId, row => ({
          ...row, wallet: validBalance(row.wallet - amount, 'wallet'),
          total_spent: validBalance(row.total_spent + amount, 'total spent'),
        }));
        mutate(guildId, toUserId, 'transfer-in', amount, 'From ' + fromUserId, row => ({
          ...row, wallet: validBalance(row.wallet + amount, 'wallet'),
          total_earned: validBalance(row.total_earned + amount, 'total earned'),
        }));
      });
    },
    deposit(guildId, userId, amount) {
      validAmount(amount);
      return mutate(guildId, userId, 'deposit', -amount, 'Wallet to bank', row => ({
        ...row, wallet: validBalance(row.wallet - amount, 'wallet'),
        bank: validBalance(row.bank + amount, 'bank'),
      }));
    },
    withdraw(guildId, userId, amount) {
      validAmount(amount);
      return mutate(guildId, userId, 'withdraw', amount, 'Bank to wallet', row => ({
        ...row, wallet: validBalance(row.wallet + amount, 'wallet'),
        bank: validBalance(row.bank - amount, 'bank'),
      }));
    },
    buy(guildId, userId, itemKey, quantity, unitPrice) {
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) throw new RangeError('Quantity must be from 1 to 100.');
      validAmount(unitPrice, 'unit price');
      const total = validAmount(unitPrice * quantity, 'purchase total');
      runInTransaction(database, () => {
        mutate(guildId, userId, 'buy', -total, itemKey, row => ({
          ...row, wallet: validBalance(row.wallet - total, 'wallet'),
          total_spent: validBalance(row.total_spent + total, 'total spent'),
        }));
        changeItem(guildId, userId, itemKey, quantity);
      });
      return total;
    },
    sell(guildId, userId, itemKey, quantity, unitPrice) {
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) throw new RangeError('Quantity must be from 1 to 100.');
      validAmount(unitPrice, 'unit price');
      const total = validAmount(unitPrice * quantity, 'sale total');
      runInTransaction(database, () => {
        changeItem(guildId, userId, itemKey, -quantity);
        mutate(guildId, userId, 'sell', total, itemKey, row => ({
          ...row, wallet: validBalance(row.wallet + total, 'wallet'),
          total_earned: validBalance(row.total_earned + total, 'total earned'),
        }));
      });
      return total;
    },
    claim(guildId, userId, action, amount, waitMs, streak = false) {
      validAmount(amount);
      if (!Number.isSafeInteger(waitMs) || waitMs < 1) throw new RangeError('Invalid cooldown.');
      return runInTransaction(database, () => {
        const now = Date.now();
        const last = getCd.get(guildId, userId, action)?.last_used_at || 0;
        if (now - last < waitMs) return { ok: false, left: waitMs - (now - last) };
        const row = account(guildId, userId);
        const nextStreak = streak ? (now - row.last_daily_at <= 172800000 ? row.daily_streak + 1 : 1) : row.daily_streak;
        mutate(guildId, userId, action, amount, 'Timed reward', current => ({
          ...current, wallet: validBalance(current.wallet + amount, 'wallet'),
          total_earned: validBalance(current.total_earned + amount, 'total earned'),
          daily_streak: nextStreak, last_daily_at: streak ? now : current.last_daily_at,
        }));
        setCd.run(guildId, userId, action, now);
        return { ok: true, streak: nextStreak };
      });
    },
    activity(guildId, userId, action, amount, waitMs, cooldownKey = action) {
      validAmount(amount);
      if (!Number.isSafeInteger(waitMs) || waitMs < 1) throw new RangeError('Invalid cooldown.');
      if (typeof cooldownKey !== 'string' || !cooldownKey.trim() || cooldownKey.length > 64) throw new TypeError('Invalid activity cooldown key.');
      return runInTransaction(database, () => {
        const now = Date.now();
        const last = getCd.get(guildId, userId, cooldownKey)?.last_used_at || 0;
        if (now - last < waitMs) return { ok: false, left: waitMs - (now - last) };
        mutate(guildId, userId, action, amount, 'Economy activity', row => ({
          ...row, wallet: validBalance(row.wallet + amount, 'wallet'),
          total_earned: validBalance(row.total_earned + amount, 'total earned'),
        }));
        setCd.run(guildId, userId, cooldownKey, now);
        return { ok: true, amount };
      });
    },
    cooldown(guildId, userId, action) { return getCd.get(guildId, userId, action)?.last_used_at || 0; },
    items(guildId, userId) { account(guildId, userId); return getItems.all(guildId, userId); },
    item(guildId, userId, itemKey) { return getItem.get(guildId, userId, itemKey)?.quantity || 0; },
    changeItem,
    top(guildId) { return top.all(guildId); },
    bottom(guildId) { return bottom.all(guildId); },
    history(guildId, userId) { return history.all(guildId, userId); },
  };
  return store;
}
