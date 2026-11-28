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

export async function loadEvents(client, eventsDirectory = path.resolve('src/events')) {
  const files = await findJavaScriptFiles(eventsDirectory);
  const seenEvents = new Set();

  for (const file of files) {
    const moduleUrl = pathToFileURL(file);
    moduleUrl.searchParams.set('load', `${Date.now()}-${Math.random()}`);
    const event = await import(moduleUrl.href);

    if (typeof event.name !== 'string' || !event.name || typeof event.execute !== 'function') {
      throw new TypeError(`Invalid event module ${file}: export a non-empty name and an execute() function.`);
    }
    if (seenEvents.has(event.name)) throw new Error(`Duplicate event listener "${event.name}" in ${file}.`);
    seenEvents.add(event.name);

    const listener = (...args) => event.execute(client, ...args);
    if (event.once) client.once(event.name, listener);
    else client.on(event.name, listener);
  }

  return files.length;
}
