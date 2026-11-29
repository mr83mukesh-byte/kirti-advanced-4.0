import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { serverFeatureStore } from '../database/serverFeatures.js';

async function findJavaScriptFiles(directory) {
  let entries;
  try { entries = await readdir(directory, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await findJavaScriptFiles(file));
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(file);
  }
  return files.sort();
}

const COMMAND_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export async function loadPrefixCommands(client, commandsDirectory = path.resolve('src/prefixCommands')) {
  const commands = new Map();
  const aliases = new Map();
  for (const file of await findJavaScriptFiles(commandsDirectory)) {
    const url = pathToFileURL(file);
    url.searchParams.set('load', `${Date.now()}-${Math.random()}`);
    const module = await import(url.href);
    const definitions = Array.isArray(module.commands) ? module.commands : [module];
    if (definitions.length === 0) throw new TypeError(`Empty prefix command module ${file}.`);
    for (const command of definitions) {
      if (typeof command.name !== 'string' || !COMMAND_NAME_PATTERN.test(command.name)
        || typeof command.description !== 'string' || typeof command.category !== 'string'
        || typeof command.execute !== 'function') {
        throw new TypeError(`Invalid prefix command in ${file}: export valid name, description, category, and execute().`);
      }
      const names = [command.name, ...(command.aliases ?? [])];
      for (const name of names) {
        if (typeof name !== 'string' || !COMMAND_NAME_PATTERN.test(name) || commands.has(name) || aliases.has(name)) {
          throw new Error(`Invalid or duplicate prefix command name/alias "${name}" in ${file}.`);
        }
      }
      const definition = { ...command, file };
      commands.set(command.name, definition);
      for (const alias of command.aliases ?? []) aliases.set(alias, definition);
    }
  }
  client.prefixCommands = commands;
  client.prefixCommandAliases = aliases;
  return commands.size;
}

export async function dispatchPrefixCommand(message, client, prefix = '+') {
  if (!message.guild || message.author?.bot || !message.content?.startsWith(prefix)) return;
  const input = message.content.slice(prefix.length).trim();
  if (!input) return;
  const [name, ...args] = input.split(/\s+/);
  const command = client.prefixCommands?.get(name.toLowerCase()) ?? client.prefixCommandAliases?.get(name.toLowerCase());
  if (!command) {
    try {
      const response = serverFeatureStore.getCustom(message.guild.id, name.toLowerCase());
      if (!response) return;
      const rendered = response.replaceAll('{user}', '<@' + message.author.id + '>')
        .replaceAll('{username}', message.author.username || 'Member')
        .replaceAll('{server}', message.guild.name);
      await message.channel.send({ content: rendered, allowedMentions: { parse: [] } });
    } catch (error) {
      console.error('[KIRTI] Custom command lookup failed:', error);
    }
    return;
  }

  const userPermissions = command.userPermissions ?? [];
  const botPermissions = command.botPermissions ?? [];
  if (!Array.isArray(userPermissions) || !Array.isArray(botPermissions)) {
    await message.reply('This command is configured incorrectly. Please contact a server administrator.');
    return;
  }
  if (userPermissions.length && !message.member?.permissions?.has(userPermissions)) {
    await message.reply('You do not have the required permissions to use this command.');
    return;
  }
  const botMember = message.guild.members.me;
  if (!botMember) {
    await message.reply('I could not verify my server permissions. Please try again shortly.');
    return;
  }
  const channelPermissions = message.channel.permissionsFor?.(botMember) ?? botMember.permissions;
  if (botPermissions.length && !channelPermissions.has(botPermissions)) {
    await message.reply('I do not have the required permissions to run this command in this channel.');
    return;
  }
  try { await command.execute(message, args, client); }
  catch (error) {
    console.error(`[KIRTI] Prefix command +${command.name} failed:`, error);
    await message.reply('The command failed unexpectedly. Please try again later.').catch((replyError) => {
      console.error('[KIRTI] Could not send prefix command error response:', replyError);
    });
  }
}
