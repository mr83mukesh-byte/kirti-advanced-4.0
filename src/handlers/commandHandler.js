import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

async function findJavaScriptFiles(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await findJavaScriptFiles(entryPath));
    else if (entry.isFile() && entry.name.endsWith('.js')) files.push(entryPath);
  }
  return files.sort();
}

export async function loadCommands(client, commandsDirectory = path.resolve('src/commands')) {
  const files = await findJavaScriptFiles(commandsDirectory);
  const commands = new Map();

  for (const file of files) {
    const moduleUrl = pathToFileURL(file);
    moduleUrl.searchParams.set('load', `${Date.now()}-${Math.random()}`);
    const command = await import(moduleUrl.href);
    const definition = command.data?.toJSON?.();

    if (!definition || typeof definition.name !== 'string' || typeof command.execute !== 'function') {
      throw new TypeError(`Invalid command module ${file}: export a SlashCommandBuilder as data and an execute() function.`);
    }
    if (commands.has(definition.name)) {
      throw new Error(`Duplicate slash command name "${definition.name}" in ${file}.`);
    }

    commands.set(definition.name, { ...command, file });
  }

  client.commands = commands;
  return commands.size;
}

export async function getCommandPayload(commandsDirectory = path.resolve('src/commands')) {
  const files = await findJavaScriptFiles(commandsDirectory);
  const payload = [];
  const names = new Set();

  for (const file of files) {
    const moduleUrl = pathToFileURL(file);
    moduleUrl.searchParams.set('load', `${Date.now()}-${Math.random()}`);
    const command = await import(moduleUrl.href);
    const definition = command.data?.toJSON?.();

    if (!definition || typeof definition.name !== 'string' || typeof command.execute !== 'function') {
      throw new TypeError(`Invalid command module ${file}: export a SlashCommandBuilder as data and an execute() function.`);
    }
    if (names.has(definition.name)) throw new Error(`Duplicate slash command name "${definition.name}" in ${file}.`);
    names.add(definition.name);
    payload.push(definition);
  }

  return payload;
}
