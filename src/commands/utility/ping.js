import { SlashCommandBuilder } from 'discord.js';
import { pingPayload } from '../../prefixCommands/utility/ping.js';

export const category = 'Utility';
export const data = new SlashCommandBuilder().setName('ping').setDescription('Check the bot API latency.');
export async function execute(interaction, client) { await interaction.reply(pingPayload(client)); }
