import { SlashCommandBuilder } from 'discord.js';
import { requestAiAssistant } from '../../features/aiAssistant.js';
import { DOMAINS, TASKS, ASSISTANT_TASKS } from '../../prefixCommands/ai/assistant.js';

const cooldowns = new Map();
const COOLDOWN_MS = 8_000;
const tasksFor = (domain) => domain === 'assistant' ? ASSISTANT_TASKS : TASKS;
const display = (value) => value.replaceAll('-', ' ');

export const category = 'AI Assistant';
export const data = new SlashCommandBuilder()
  .setName('ai')
  .setDescription('Run KIRTI AI tasks across 30 searchable categories.')
  .addStringOption((option) => option.setName('domain').setDescription('Choose an AI category').setRequired(true).setAutocomplete(true))
  .addStringOption((option) => option.setName('task').setDescription('Choose what the AI should do').setRequired(true).setAutocomplete(true))
  .addStringOption((option) => option.setName('prompt').setDescription('Your topic, question or text (not needed for help/status)').setMaxLength(1600));

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);
  const domain = interaction.options.getString('domain');
  let values = [];
  if (focused.name === 'domain') values = DOMAINS;
  else if (focused.name === 'task' && domain && DOMAINS.includes(domain)) values = tasksFor(domain);
  const query = String(focused.value ?? '').toLowerCase();
  const matches = values.filter((value) => value.includes(query) || display(value).includes(query)).slice(0, 25);
  await interaction.respond(matches.map((value) => ({ name: display(value).slice(0, 100), value })));
}

export async function execute(interaction) {
  const domain = interaction.options.getString('domain', true);
  const task = interaction.options.getString('task', true);
  const prompt = interaction.options.getString('prompt')?.trim() ?? '';
  if (!DOMAINS.includes(domain) || !tasksFor(domain).includes(task)) {
    return interaction.reply({ content: 'Choose a valid AI category and task from the autocomplete suggestions.', ephemeral: true });
  }
  if (task === 'help') return interaction.reply({ content: 'KIRTI AI covers 30 categories and 1,546 prefix tasks. Use /ai and select a category and task. AI requests require the server owner to configure AI_API_KEY and AI_MODEL.', ephemeral: true });
  if (task === 'status') {
    const configured = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
    return interaction.reply({ content: configured ? 'AI provider configuration is present. Model: ' + process.env.AI_MODEL + '. The API key is hidden.' : 'AI is not configured. The server owner must set AI_API_KEY and AI_MODEL in the bot environment.', ephemeral: true });
  }
  if (!prompt) return interaction.reply({ content: 'Enter a prompt for this AI task.', ephemeral: true });
  if (prompt.length > 1600) return interaction.reply({ content: 'Keep the prompt under 1,600 characters.', ephemeral: true });

  const key = (interaction.guildId ?? 'dm') + ':' + interaction.user.id;
  const now = Date.now();
  const last = cooldowns.get(key) ?? 0;
  if (now - last < COOLDOWN_MS) return interaction.reply({ content: 'Please wait ' + Math.ceil((COOLDOWN_MS - (now - last)) / 1000) + ' seconds before another AI request.', ephemeral: true });
  cooldowns.set(key, now);
  if (cooldowns.size > 5000) for (const [entry, timestamp] of cooldowns) if (now - timestamp > 60_000) cooldowns.delete(entry);

  await interaction.deferReply({ ephemeral: true });
  try {
    const result = await requestAiAssistant({ domain, task, prompt });
    const safeText = String(result ?? '').replace(/@(everyone|here)/g, '@\u200b$1').slice(0, 1900);
    await interaction.editReply({ content: safeText || 'The AI provider returned an empty response.', allowedMentions: { parse: [] } });
  } catch (error) {
    const response = error.code === 'AI_NOT_CONFIGURED'
      ? 'AI is not configured. The server owner must add AI_API_KEY and AI_MODEL to the bot environment.'
      : error.code === 'AI_RATE_LIMIT'
        ? 'The AI provider is rate-limiting requests. Try again later.'
        : error.code === 'AI_TIMEOUT'
          ? 'The AI provider took too long to respond. Try again.'
          : 'The AI request failed. Check the provider settings and bot logs.';
    await interaction.editReply({ content: response });
  }
}
