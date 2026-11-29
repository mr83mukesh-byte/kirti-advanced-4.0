import { ChannelType, EmbedBuilder, PermissionFlagsBits } from 'discord.js';
import { welcomeGoodbyeStore } from '../database/welcomeGoodbye.js';
import { emitLog } from '../logging/service.js';
import { inspectMemberJoin } from '../moderation/security.js';
import { assignAutorole } from '../features/serverManagement.js';

export const name = 'guildMemberAdd';

function renderTemplate(template, member) {
  const guild = member.guild;
  return template
    .replaceAll('{user}', `<@${member.id}>`)
    .replaceAll('{username}', member.user?.username ?? member.user?.tag ?? 'Member')
    .replaceAll('{server}', guild.name)
    .replaceAll('{membercount}', String(guild.memberCount ?? 0));
}

export async function execute(client, member) {
  if (!member?.guild) return;
  await inspectMemberJoin(member);
  try { await assignAutorole(member); }
  catch (error) { console.error('[KIRTI] Autorole assignment failed:', error); }
  await emitLog(member.guild, 'member_join', {
    title: 'Member joined',
    description: `${member.user?.tag ?? member.id} joined the server.`,
    fields: [{ name: 'Member ID', value: member.id }],
  });

  let settings;
  try {
    settings = welcomeGoodbyeStore.get(member.guild.id);
  } catch (error) {
    console.error('[KIRTI] Could not read welcome settings:', error);
    return;
  }
  if (!settings.welcomeEnabled || !settings.welcomeChannelId) return;

  try {
    const channel = await member.guild.channels.fetch(settings.welcomeChannelId);
    if (!channel || channel.guildId !== member.guild.id
      || ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) return;
    const botMember = member.guild.members.me;
    const requiredPermissions = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages
      | (settings.welcomeEmbed ? PermissionFlagsBits.EmbedLinks : 0n);
    const permissions = botMember ? channel.permissionsFor(botMember) : null;
    if (!permissions?.has(requiredPermissions)) return;

    const content = renderTemplate(settings.welcomeMessage, member);
    if (settings.welcomeEmbed) {
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('Welcome')
        .setDescription(content.slice(0, 4096))
        .setThumbnail(member.user?.displayAvatarURL({ size: 256 }) ?? null);
      await channel.send({ embeds: [embed], allowedMentions: { parse: ['users'] } });
    } else {
      await channel.send({ content, allowedMentions: { parse: ['users'] } });
    }
  } catch (error) {
    if (error?.code !== 10003 && error?.code !== 50001 && error?.code !== 50013) console.error('[KIRTI] Welcome message failed:', error);
  }
}
