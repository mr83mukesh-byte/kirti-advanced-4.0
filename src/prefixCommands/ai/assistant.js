import { requestAiAssistant } from '../../features/aiAssistant.js';

export const DOMAINS = ["assistant","study","mathematics","science","biology","physics","chemistry","history","geography","english","hindi","sanskrit","writing","grammar","coding","web-development","discord","gaming","roblox","blox-fruits","productivity","planning","research","creativity","communication","career","business","marketing","design","cybersecurity"];
export const TASKS = ["explain","summarize","simplify","brainstorm","outline","draft","rewrite","proofread","translate","compare","quiz","flashcards","checklist","plan","troubleshoot","examples","pros-cons","faq","feedback","ideas",
  "study-guide","learning-objectives","lesson-plan","practice-test","answer-key","concept-map","mnemonic","memory-technique",
  "worked-example","common-mistakes","misconception-check","real-world-application","case-study","scenario-analysis","decision-tree","rubric",
  "grading-criteria","worksheet","project-brief","presentation-outline","discussion-questions","debate-arguments","interview-questions","glossary",
  "timeline","comparison-matrix","risk-assessment","implementation-plan","quality-check","accessibility-review","revision-plan","source-evaluation"];
const ASSISTANT_EXTRA_TASKS = ["prompt-builder","email-draft","meeting-agenda","meeting-minutes","goal-breakdown","weekly-schedule",
  "daily-plan","brain-dump-organizer","decision-memo","checklist-builder","template-builder","sop-draft","faq-builder","survey-builder",
  "feedback-form","job-description","resume-bullet","cover-letter-outline"];
export const ASSISTANT_TASKS = ['help', 'status', ...TASKS.slice(0, 18), ...ASSISTANT_EXTRA_TASKS];
const cooldowns = new Map();
const COOLDOWN_MS = 8_000;

function describe(domain, task) {
  return task === 'help' ? 'Show AI assistant command help.'
    : task === 'status' ? 'Check AI assistant provider configuration.'
    : `AI assistant: ${task} for ${domain.replaceAll('-', ' ')}.`;
}

async function executeTask(message, domain, task, args) {
  if (task === 'help') {
    return message.reply('KIRTI AI Assistant: 1,546 focused prefix commands across 30 areas. Use +ai-<domain>-<task> <your text>. Example: +ai-study-explain photosynthesis. Set AI_API_KEY, AI_API_URL (optional), and AI_MODEL in .env. Requests are sent to your configured AI provider; KIRTI does not store prompts or responses.');
  }
  if (task === 'status') {
    const configured = Boolean(process.env.AI_API_KEY && process.env.AI_MODEL);
    return message.reply(configured
      ? `AI provider configuration is present. Model: ${process.env.AI_MODEL}. API key is hidden.`
      : 'AI is not configured. Add AI_API_KEY and AI_MODEL to .env, then restart KIRTI.');
  }
  const prompt = args.join(' ').trim();
  if (!prompt) return message.reply(`Usage: +ai-${domain}-${task} <your text or question>`);
  if (prompt.length > 1_600) return message.reply('Keep the prompt under 1,600 characters.');

  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const last = cooldowns.get(key) ?? 0;
  if (now - last < COOLDOWN_MS) return message.reply(`Please wait ${Math.ceil((COOLDOWN_MS - (now - last)) / 1000)} seconds before another AI request.`);
  cooldowns.set(key, now);
  if (cooldowns.size > 5_000) {
    for (const [entry, timestamp] of cooldowns) if (now - timestamp > 60_000) cooldowns.delete(entry);
  }

  await message.channel.sendTyping().catch(() => {});
  try {
    const result = await requestAiAssistant({ domain, task, prompt });
    const safeText = result.replace(/@(everyone|here)/g, '@\u200b$1').slice(0, 1_900);
    await message.reply({ content: safeText || 'The AI provider returned an empty response.', allowedMentions: { parse: [] } });
  } catch (error) {
    const response = error.code === 'AI_NOT_CONFIGURED'
      ? 'AI is not configured. The server owner must add AI_API_KEY and AI_MODEL to the bot environment.'
      : error.code === 'AI_RATE_LIMIT'
        ? 'The AI provider is rate-limiting requests. Try again later.'
        : error.code === 'AI_TIMEOUT'
          ? 'The AI provider took too long to respond. Try again.'
          : 'The AI request failed. Check the provider settings and bot logs.';
    await message.reply(response);
  }
}

export const commands = DOMAINS.flatMap((domain) => (domain === 'assistant' ? ASSISTANT_TASKS : TASKS).map((task) => ({
  name: `ai-${domain}-${task}`,
  description: describe(domain, task),
  category: 'AI Assistant',
  execute(message, args) { return executeTask(message, domain, task, args); },
})));

export const name = 'ai-assistant-catalog';
export const description = 'Catalog module exporting 1,546 AI assistant prefix commands.';
export const category = 'AI Assistant';
export async function execute(message) {
  await message.reply('Use +ai-assistant-help to see AI assistant setup and usage.');
}
