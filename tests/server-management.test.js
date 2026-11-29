import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PermissionFlagsBits, PermissionsBitField } from 'discord.js';
import { canSelfAssign } from '../src/features/serverManagement.js';

function setup(rolePermissions) {
  const guild = { id: '12345678901234567' };
  const role = {
    id: '22345678901234567',
    guild,
    managed: false,
    position: 2,
    permissions: new PermissionsBitField(rolePermissions),
  };
  const botMember = {
    permissions: new PermissionsBitField([PermissionFlagsBits.ManageRoles]),
    roles: { highest: { position: 10 } },
  };
  return { role, botMember };
}

test('reaction roles reject elevated moderation and management permissions', () => {
  for (const permission of [
    PermissionFlagsBits.Administrator,
    PermissionFlagsBits.ManageGuild,
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.ManageNicknames,
    PermissionFlagsBits.ManageEmojisAndStickers,
    PermissionFlagsBits.BanMembers,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.ModerateMembers,
    PermissionFlagsBits.MuteMembers,
    PermissionFlagsBits.DeafenMembers,
    PermissionFlagsBits.MoveMembers,
  ]) {
    const { role, botMember } = setup([permission]);
    assert.equal(canSelfAssign(role, botMember), false);
  }
});

test('reaction roles allow ordinary roles below the bot hierarchy', () => {
  const { role, botMember } = setup([PermissionFlagsBits.ViewChannel]);
  assert.equal(canSelfAssign(role, botMember), true);
});

test('reaction roles reject everyone, managed roles, and roles above the bot', () => {
  const { role, botMember } = setup([]);
  assert.equal(canSelfAssign({ ...role, id: role.guild.id }, botMember), false);
  assert.equal(canSelfAssign({ ...role, managed: true }, botMember), false);
  assert.equal(canSelfAssign({ ...role, position: 10 }, botMember), false);
});
