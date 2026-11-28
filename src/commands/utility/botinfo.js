import { SlashCommandBuilder } from 'discord.js';
import { botInfoPayload } from '../../prefixCommands/utility/botinfo.js';

export const category = 'Utility';
export const data = new SlashCommandBuilder().setName('botinfo').setDescription('Show information about the bot.');
export async function execute(interaction, client) { await interaction.reply(botInfoPayload(client)); }
