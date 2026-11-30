import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPrefixCommands } from '../src/handlers/prefixCommandHandler.js';

test('KIRTI loads exactly 2,000 unique prefix command definitions', async () => {
  const client = {};
  const count = await loadPrefixCommands(client);
  assert.equal(count, 2_000);
  assert.equal(client.prefixCommands.size, 2_000);
  assert.equal(new Set(client.prefixCommands.keys()).size, 2_000);
  assert.equal([...client.prefixCommands.values()].filter((command) => command.category === 'AI Assistant').length, 1_546);
  assert.ok(client.prefixCommands.has('command-count'));
  assert.ok(client.prefixCommands.has('command-search'));
});
