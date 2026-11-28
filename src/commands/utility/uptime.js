import { SlashCommandBuilder } from 'discord.js';
import { uptimePayload } from '../../prefixCommands/utility/uptime.js';

export const category = 'Utility';
export const data = new SlashCommandBuilder().setName('uptime').setDescription('Show how long the bot has been running.');
export async function execute(interaction, client) { await interaction.reply(uptimePayload(client)); }
