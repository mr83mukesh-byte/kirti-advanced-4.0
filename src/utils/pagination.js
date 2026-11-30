import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, EmbedBuilder } from 'discord.js';

const BUTTON_PREFIX = 'kirti:pagination:';
const COLLECTOR_TIMEOUT = 120_000;

function pageEmbed(embed, index, total) {
  const result = new EmbedBuilder(embed.toJSON());
  const original = result.data.footer?.text;
  result.setFooter({ text: [original, `Page ${index + 1}/${total}`].filter(Boolean).join(' · ').slice(0, 2048) });
  return result;
}

function controls(index, total, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(BUTTON_PREFIX + 'previous').setLabel('◀ Previous').setStyle(ButtonStyle.Secondary).setDisabled(disabled || index <= 0),
    new ButtonBuilder().setCustomId(BUTTON_PREFIX + 'next').setLabel('Next ▶').setStyle(ButtonStyle.Primary).setDisabled(disabled || index >= total - 1),
  );
}

function attachCollector(sentMessage, ownerId, embeds, startingPage) {
  if (embeds.length < 2) return;
  let page = startingPage;
  const collector = sentMessage.createMessageComponentCollector({ componentType: ComponentType.Button, time: COLLECTOR_TIMEOUT });
  collector.on('collect', async (button) => {
    if (!button.customId.startsWith(BUTTON_PREFIX)) return;
    if (button.user.id !== ownerId) {
      await button.reply({ content: 'Only the person who ran this command can use these page buttons.', ephemeral: true });
      return;
    }
    if (button.customId === BUTTON_PREFIX + 'previous') page = Math.max(0, page - 1);
    else if (button.customId === BUTTON_PREFIX + 'next') page = Math.min(embeds.length - 1, page + 1);
    else return;
    await button.update({ embeds: [pageEmbed(embeds[page], page, embeds.length)], components: [controls(page, embeds.length)] }).catch((error) => {
      console.error('[KIRTI] Pagination button update failed:', error);
      collector.stop('update-failed');
    });
  });
  collector.on('end', () => { sentMessage.edit({ components: [controls(page, embeds.length, true)] }).catch(() => {}); });
}

export function createTextPages(title, lines, options = {}) {
  const color = options.color ?? 0x5865f2;
  const pageSize = Math.max(1, Math.min(20, options.pageSize ?? 10));
  const safeLines = lines.map((line) => String(line).slice(0, 1000));
  if (!safeLines.length) safeLines.push(options.emptyText ?? 'No entries found.');
  const groups = [];
  let current = [];
  let length = 0;
  for (const line of safeLines) {
    if (current.length && (current.length >= pageSize || length + line.length + 1 > 3500)) {
      groups.push(current);
      current = [];
      length = 0;
    }
    current.push(line);
    length += line.length + 1;
  }
  if (current.length) groups.push(current);
  return groups.map((group) => new EmbedBuilder().setColor(color).setTitle(String(title).slice(0, 256)).setDescription(group.join('\\n')));
}

export async function sendPaginatedMessage(message, embeds, options = {}) {
  if (!Array.isArray(embeds) || embeds.length === 0) throw new TypeError('Pagination requires at least one embed.');
  const start = Math.max(0, Math.min(embeds.length - 1, options.startPage ?? 0));
  const payload = { embeds: [embeds.length > 1 ? pageEmbed(embeds[start], start, embeds.length) : embeds[start]], ...(embeds.length > 1 ? { components: [controls(start, embeds.length)] } : {}) };
  const sent = await message.reply(payload);
  attachCollector(sent, message.author.id, embeds, start);
  return sent;
}

export async function sendPaginatedInteraction(interaction, embeds, options = {}) {
  if (!Array.isArray(embeds) || embeds.length === 0) throw new TypeError('Pagination requires at least one embed.');
  const start = Math.max(0, Math.min(embeds.length - 1, options.startPage ?? 0));
  const payload = { embeds: [embeds.length > 1 ? pageEmbed(embeds[start], start, embeds.length) : embeds[start]], ephemeral: options.ephemeral ?? true, ...(embeds.length > 1 ? { components: [controls(start, embeds.length)] } : {}) };
  if (interaction.deferred || interaction.replied) {
    delete payload.ephemeral;
    await interaction.editReply(payload);
  } else await interaction.reply(payload);
  const sent = await interaction.fetchReply();
  attachCollector(sent, interaction.user.id, embeds, start);
  return sent;
}