import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AuditLogEvent } from 'discord.js';
import { isHighRiskAntiNukeAction } from '../src/moderation/antiNuke.js';

test('Anti-Nuke ignores routine creation and update events', () => {
  const routine = [
    AuditLogEvent.ChannelCreate,
    AuditLogEvent.ChannelUpdate,
    AuditLogEvent.RoleCreate,
    AuditLogEvent.RoleUpdate,
    AuditLogEvent.ChannelOverwriteCreate,
    AuditLogEvent.ChannelOverwriteUpdate,
    AuditLogEvent.WebhookCreate,
    AuditLogEvent.WebhookUpdate,
    AuditLogEvent.EmojiCreate,
    AuditLogEvent.EmojiUpdate,
  ];
  for (const action of routine) assert.equal(isHighRiskAntiNukeAction(action), false);
});

test('Anti-Nuke detects high-risk destructive moderation and deletion events', () => {
  const highRisk = [
    AuditLogEvent.MemberBanAdd,
    AuditLogEvent.MemberKick,
    AuditLogEvent.MemberPrune,
    AuditLogEvent.ChannelDelete,
    AuditLogEvent.ChannelOverwriteDelete,
    AuditLogEvent.RoleDelete,
    AuditLogEvent.MemberRoleUpdate,
    AuditLogEvent.IntegrationDelete,
    AuditLogEvent.WebhookDelete,
  ];
  for (const action of highRisk) assert.equal(isHighRiskAntiNukeAction(action), true);
});
