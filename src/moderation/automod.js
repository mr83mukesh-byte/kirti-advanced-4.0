import {
  AutoModerationActionType,
  AutoModerationRuleEventType,
  AutoModerationRuleKeywordPresetType,
  AutoModerationRuleTriggerType,
  PermissionFlagsBits,
} from 'discord.js';

const MAX_KEYWORDS = 100;
const MAX_KEYWORD_LENGTH = 60;
const MAX_RULE_NAME_LENGTH = 100;
const ALERT_CHANNEL_ID = /^\d{17,20}$/;

const TRIGGERS = Object.freeze({
  keyword: AutoModerationRuleTriggerType.Keyword,
  spam: AutoModerationRuleTriggerType.Spam,
  keyword_preset: AutoModerationRuleTriggerType.KeywordPreset,
  mention_spam: AutoModerationRuleTriggerType.MentionSpam,
});
const PRESETS = Object.freeze({
  profanity: AutoModerationRuleKeywordPresetType.Profanity,
  sexual_content: AutoModerationRuleKeywordPresetType.SexualContent,
  slurs: AutoModerationRuleKeywordPresetType.Slurs,
});
const SETUP_RULES = [
  {
    name: 'KIRTI Recommended Content Filter',
    triggerType: TRIGGERS.keyword_preset,
    triggerMetadata: {
      presets: [
        AutoModerationRuleKeywordPresetType.Profanity,
        AutoModerationRuleKeywordPresetType.SexualContent,
        AutoModerationRuleKeywordPresetType.Slurs,
      ],
      allowList: [],
    },
  },
  { name: 'KIRTI Recommended Spam Filter', triggerType: TRIGGERS.spam, triggerMetadata: {} },
];

function userError(message) {
  const error = new Error(message);
  error.userFacing = true;
  return error;
}
function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw userError(`${label} is required.`);
  return value.trim();
}
function validateRuleName(name) {
  const value = requireText(name, 'Rule name');
  if (value.length > MAX_RULE_NAME_LENGTH) throw userError(`Rule names must be ${MAX_RULE_NAME_LENGTH} characters or fewer.`);
  return value;
}
function validateAlertChannel(channelId) {
  if (channelId == null || channelId === '') return null;
  if (!ALERT_CHANNEL_ID.test(String(channelId))) throw userError('Provide a valid numeric Discord channel ID for the alert channel. Channel mentions are not supported.');
  return String(channelId);
}
function makeActions(alertChannelId) {
  const actions = [{ type: AutoModerationActionType.BlockMessage }];
  if (alertChannelId) {
    actions.push({ type: AutoModerationActionType.SendAlertMessage, metadata: { channel: alertChannelId } });
  }
  return actions;
}
function normalizeKeywords(raw) {
  const keywords = Array.isArray(raw)
    ? raw.map((entry) => String(entry).trim()).filter(Boolean)
    : String(raw ?? '').split(',').map((entry) => entry.trim()).filter(Boolean);
  if (!keywords.length || keywords.length > MAX_KEYWORDS) {
    throw userError(`Keyword rules require 1–${MAX_KEYWORDS} comma-separated keywords.`);
  }
  if (keywords.some((keyword) => keyword.length > MAX_KEYWORD_LENGTH)) {
    throw userError(`Each keyword must be ${MAX_KEYWORD_LENGTH} characters or fewer.`);
  }
  if (new Set(keywords.map((keyword) => keyword.toLowerCase())).size !== keywords.length) {
    throw userError('Keyword rules cannot contain duplicate keywords.');
  }
  return keywords;
}
function buildRuleOptions(input) {
  const name = validateRuleName(input.name);
  const triggerKey = String(input.trigger ?? '').toLowerCase();
  const triggerType = TRIGGERS[triggerKey];
  if (!triggerType) throw userError('Trigger must be keyword, spam, keyword_preset, or mention_spam.');

  const options = {
    name,
    enabled: true,
    eventType: AutoModerationRuleEventType.MessageSend,
    triggerType,
    triggerMetadata: {},
    actions: makeActions(validateAlertChannel(input.alertChannelId)),
  };
  if (triggerKey === 'keyword') options.triggerMetadata = { keywordFilter: normalizeKeywords(input.keywords), allowList: [] };
  if (triggerKey === 'keyword_preset') {
    const requested = Array.isArray(input.presets) ? input.presets : String(input.presets ?? '').split(',').map((item) => item.trim()).filter(Boolean);
    const values = requested.map((item) => PRESETS[String(item).toLowerCase()]);
    if (!values.length || values.some((value) => value === undefined)) {
      throw userError('Choose one or more presets: profanity, sexual_content, slurs.');
    }
    options.triggerMetadata = { presets: values, allowList: [] };
  }
  if (triggerKey === 'mention_spam') {
    const limit = Number(input.mentionLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw userError('Mention limit must be a whole number from 1 to 50.');
    options.triggerMetadata = { mentionTotalLimit: limit, raidProtectionEnabled: false };
  }
  return options;
}
function getContext(ctx) {
  const isInteraction = Boolean(ctx?.isChatInputCommand?.());
  const guild = ctx?.guild;
  if (!guild) throw userError('AutoMod commands can only be used in a server.');
  const userPermissions = isInteraction ? ctx.memberPermissions : ctx.member?.permissions;
  const botMember = guild.members.me;
  const botPermissions = isInteraction ? ctx.appPermissions : botMember?.permissions;
  if (!userPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    throw userError('You need the Manage Server permission to manage AutoMod rules.');
  }
  if (!botMember || !botPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    throw userError('I need the Manage Server permission to access native AutoMod rules.');
  }
  return { isInteraction, guild, botMember };
}
async function getRules(guild) {
  try { return await guild.autoModerationRules.fetch(); }
  catch (error) {
    if (error.code === 50013 || error.code === 50001) {
      throw userError('Discord denied access to AutoMod rules. Check that I have Manage Server permission.');
    }
    throw error;
  }
}
function findRule(rules, reference) {
  const value = requireText(String(reference ?? ''), 'Rule ID or name');
  return rules.get(value) ?? [...rules.values()].find((rule) => rule.name.toLowerCase() === value.toLowerCase()) ?? null;
}
function triggerLabel(rule) {
  const trigger = Object.entries(TRIGGERS).find(([, value]) => value === rule.triggerType)?.[0] ?? `type ${rule.triggerType}`;
  return trigger.replaceAll('_', ' ');
}
function ruleList(rules) {
  if (!rules.size) return 'No native AutoMod rules are configured.';
  return [...rules.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((rule) => `• **${rule.name}** — ID: \`${rule.id}\` — ${rule.enabled ? 'enabled' : 'disabled'} — ${triggerLabel(rule)}`)
    .join('\n').slice(0, 1850);
}
async function createRule(guild, existingRules, options) {
  const duplicate = [...existingRules.values()].find((rule) => rule.name.toLowerCase() === options.name.toLowerCase());
  if (duplicate) return { status: 'duplicate', rule: duplicate };
  try {
    const rule = await guild.autoModerationRules.create(options, `Configured by KIRTI AutoMod command`);
    return { status: 'created', rule };
  } catch (error) {
    if (error.code === 50013 || error.code === 50001) throw userError('Discord denied this action. Verify the bot has Manage Server permission and the required AutoMod access.');
    if (error.code === 50035) throw userError('Discord rejected this rule configuration. Check trigger options, keywords, or alert channel.');
    throw error;
  }
}
async function executeAction(action, ctx, input) {
  const { guild } = getContext(ctx);
  if (action === 'status') {
    const rules = await getRules(guild);
    const enabled = [...rules.values()].filter((rule) => rule.enabled).length;
    return `Native Discord AutoMod: **${enabled}/${rules.size}** rules enabled. Use \`automod rules\` to list rules, \`automod setup\` for recommended rules, or \`automod add\` to create one.`;
  }
  if (action === 'rules') return ruleList(await getRules(guild));
  if (action === 'setup') {
    const rules = await getRules(guild);
    const results = [];
    for (const recommended of SETUP_RULES) {
      const options = { ...recommended, enabled: true, eventType: AutoModerationRuleEventType.MessageSend, actions: makeActions(validateAlertChannel(input.alertChannelId)) };
      const result = await createRule(guild, rules, options);
      if (result.status === 'created') {
        rules.set(result.rule.id, result.rule);
        results.push(`Created **${result.rule.name}** (confirmed by Discord).`);
      } else results.push(`Skipped **${result.rule.name}**; a rule with that name already exists.`);
    }
    return results.join('\n');
  }
  if (action === 'add') {
    const options = buildRuleOptions(input);
    const rules = await getRules(guild);
    const result = await createRule(guild, rules, options);
    if (result.status === 'duplicate') throw userError(`A rule named “${result.rule.name}” already exists; choose a different name.`);
    return `Created AutoMod rule **${result.rule.name}** (ID: \`${result.rule.id}\`), confirmed by Discord.`;
  }
  if (action === 'remove' || action === 'enable' || action === 'disable') {
    const rules = await getRules(guild);
    const rule = findRule(rules, input.rule);
    if (!rule) throw userError('No AutoMod rule matched that ID or name. Use `automod rules` to see existing rules.');
    try {
      if (action === 'remove') {
        await rule.delete(`Removed by KIRTI AutoMod command`);
        return `Deleted AutoMod rule **${rule.name}**; Discord confirmed the deletion.`;
      }
      const enabled = action === 'enable';
      if (rule.enabled === enabled) return `AutoMod rule **${rule.name}** is already ${enabled ? 'enabled' : 'disabled'}.`;
      const updated = await rule.edit({ enabled }, `Updated by KIRTI AutoMod command`);
      return `AutoMod rule **${updated.name}** is now ${updated.enabled ? 'enabled' : 'disabled'}; Discord confirmed the change.`;
    } catch (error) {
      if (error.code === 50013 || error.code === 50001) throw userError('Discord denied this action. Verify the bot has Manage Server permission.');
      if (error.code === 10003 || error.code === 10008) throw userError('That AutoMod rule no longer exists. Refresh the list and try again.');
      throw error;
    }
  }
  throw userError('Unknown AutoMod action.');
}

export async function executeAutoMod(action, interaction, input = {}) {
  try {
    await interaction.deferReply({ ephemeral: true });
    const response = await executeAction(action, interaction, input);
    await interaction.editReply({ content: response });
  } catch (error) {
    if (!error.userFacing) console.error(`[KIRTI] AutoMod ${action} failed:`, error);
    const message = error.userFacing ? error.message : 'Discord could not complete the AutoMod request. Check the rule configuration and bot permissions, then try again.';
    if (interaction.deferred || interaction.replied) await interaction.editReply({ content: message }).catch(() => {});
    else await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
}

export async function executePrefixAutoMod(message, args) {
  try {
    const [subcommand = 'status', ...rest] = args;
    const action = subcommand.toLowerCase();
    let input = {};
    if (action === 'add') {
      const raw = rest.join(' ');
      const [definition, values = ''] = raw.split('|', 2);
      const [trigger, ...nameParts] = definition.trim().split(/\s+/);
      input = { trigger, name: nameParts.join(' ').trim() };
      if (trigger === 'keyword') input.keywords = values;
      else if (trigger === 'keyword_preset') input.presets = values;
      else if (trigger === 'mention_spam') input.mentionLimit = values.trim();
      else if (trigger === 'spam' && values.trim()) throw userError('Spam trigger does not take keyword values.');
      if (!input.name) throw userError('Usage: `+automod add <keyword|spam|keyword_preset|mention_spam> <rule name> | <keywords, presets, or mention limit>`.');
    } else if (action === 'setup') {
      input.alertChannelId = rest[0] ?? null;
      if (input.alertChannelId) validateAlertChannel(input.alertChannelId);
    } else if (['remove', 'enable', 'disable'].includes(action)) input.rule = rest.join(' ').trim();
    else if (action !== 'status' && action !== 'rules') throw userError('Use `+automod status`, `+automod setup [numeric alert-channel-id]`, `+automod rules`, `+automod add ...`, `+automod remove <id|name>`, `+automod enable <id|name>`, or `+automod disable <id|name>`. Channel mentions are not supported.');
    const response = await executeAction(action, message, input);
    await message.reply(response);
  } catch (error) {
    if (!error.userFacing) console.error(`[KIRTI] Prefix AutoMod command failed:`, error);
    await message.reply(error.userFacing ? error.message : 'Discord could not complete the AutoMod request. Check the rule configuration and bot permissions, then try again.').catch(() => {});
  }
}
