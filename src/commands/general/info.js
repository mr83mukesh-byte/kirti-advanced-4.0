import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { createTextPages, sendPaginatedInteraction } from '../../utils/pagination.js';

export const category = 'Information';

export const data = new SlashCommandBuilder()
  .setName('info')
  .setDescription('Look up server, member, channel and role information.')
  .addSubcommand((s) => s.setName('server').setDescription('Show information about this server.'))
  .addSubcommand((s) => s.setName('member').setDescription('Show information about a server member.')
    .addUserOption((o) => o.setName('user').setDescription('Member to inspect')))
  .addSubcommand((s) => s.setName('channel').setDescription('Show information about a channel.')
    .addChannelOption((o) => o.setName('channel').setDescription('Channel to inspect')))
  .addSubcommand((s) => s.setName('role').setDescription('Show information about a role.')
    .addRoleOption((o) => o.setName('role').setDescription('Role to inspect').setRequired(true)))
  .addSubcommand((s) => s.setName('permissions').setDescription('Show a member’s permissions in this channel.')
    .addUserOption((o) => o.setName('user').setDescription('Member to inspect')))
  .addSubcommand((s) => s.setName('roles').setDescription('List server roles by position.'))
  .addSubcommand((s) => s.setName('channels').setDescription('List text, voice and category channels.'))
  .addSubcommand((s) => s.setName('emojis').setDescription('List custom server emojis.'))
  .addSubcommand((s) => s.setName('bots').setDescription('Show bots currently in this server.'))
  .addSubcommand((s) => s.setName('boosters').setDescription('Show server boost information.'));

function requireGuild(interaction) {
  if (!interaction.guild) throw new Error('Use this command inside a server.');
  return interaction.guild;
}
function clip(value, max = 1000) {
  const text = String(value ?? '');
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}
function date(value) {
  return value ? '<t:' + Math.floor(value.getTime() / 1000) + ':F>' : 'Unknown';
}
function listOrNone(items) {
  return items.length ? items.join('\n') : 'None found.';
}

export async function execute(interaction) {
  try {
    const guild = requireGuild(interaction);
    const action = interaction.options.getSubcommand();

    if (action === 'server') {
      const owner = await guild.fetchOwner().catch(() => null);
      const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(guild.name)
        .setThumbnail(guild.iconURL({ size: 256 }))
        .addFields(
          { name: 'Owner', value: owner ? owner.user.tag : 'Unavailable', inline: true },
          { name: 'Members', value: String(guild.memberCount), inline: true },
          { name: 'Created', value: date(guild.createdAt), inline: true },
          { name: 'Channels', value: String(guild.channels.cache.size), inline: true },
          { name: 'Roles', value: String(guild.roles.cache.size), inline: true },
          { name: 'Boosts', value: String(guild.premiumSubscriptionCount ?? 0), inline: true },
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (action === 'member' || action === 'permissions') {
      const user = interaction.options.getUser('user') ?? interaction.user;
      const member = await guild.members.fetch(user.id).catch(() => null);
      if (!member) throw new Error('That user is not a current member of this server.');
      if (action === 'permissions') {
        const permissions = interaction.channel?.permissionsFor(member);
        const names = permissions?.toArray().map((name) => name.replaceAll('_', ' ').toLowerCase()) ?? [];
        if (!names.length) return interaction.reply({ ephemeral: true, content: 'No permissions could be read.' });
        return sendPaginatedInteraction(interaction, createTextPages('Permissions for ' + user.tag, names.map((name) => '• ' + name), { pageSize: 15 }), { ephemeral: true });
      }
      const embed = new EmbedBuilder().setColor(member.displayColor || 0x5865f2)
        .setTitle(member.user.tag).setThumbnail(user.displayAvatarURL({ size: 256 }))
        .addFields(
          { name: 'User ID', value: user.id, inline: true },
          { name: 'Account created', value: date(user.createdAt), inline: true },
          { name: 'Joined server', value: date(member.joinedAt), inline: true },
          { name: 'Nickname', value: member.nickname ?? 'None', inline: true },
          { name: 'Top role', value: member.roles.highest.toString(), inline: true },
          { name: 'Bot account', value: member.user.bot ? 'Yes' : 'No', inline: true },
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (action === 'channel') {
      const channel = interaction.options.getChannel('channel') ?? interaction.channel;
      if (!channel) throw new Error('Channel not found.');
      const fields = [
        { name: 'ID', value: channel.id, inline: true },
        { name: 'Type', value: String(channel.type), inline: true },
        { name: 'Created', value: date(channel.createdAt), inline: true },
      ];
      if ('parent' in channel) fields.push({ name: 'Category', value: channel.parent?.name ?? 'None', inline: true });
      if ('topic' in channel) fields.push({ name: 'Topic', value: clip(channel.topic || 'None', 900), inline: false });
      return interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle('#' + (channel.name ?? 'channel')).addFields(fields)], ephemeral: true });
    }

    if (action === 'role') {
      const role = interaction.options.getRole('role', true);
      const embed = new EmbedBuilder().setColor(role.color || 0x5865f2).setTitle(role.name)
        .addFields(
          { name: 'ID', value: role.id, inline: true },
          { name: 'Members', value: String(role.members.size), inline: true },
          { name: 'Position', value: String(role.position), inline: true },
          { name: 'Mentionable', value: role.mentionable ? 'Yes' : 'No', inline: true },
          { name: 'Hoisted', value: role.hoist ? 'Yes' : 'No', inline: true },
          { name: 'Managed', value: role.managed ? 'Yes' : 'No', inline: true },
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (action === 'roles') {
      const roles = guild.roles.cache.sort((a, b) => b.position - a.position).filter((role) => role.id !== guild.id);
      const lines = roles.map((role) => role.toString() + ' — ' + role.members.size + ' members');
      if (!lines.length) return interaction.reply({ ephemeral: true, content: 'No server roles found.' });
      return sendPaginatedInteraction(interaction, createTextPages('Server roles', lines, { pageSize: 12 }), { ephemeral: true });
    }

    if (action === 'channels') {
      const channels = guild.channels.cache.sort((a, b) => (a.rawPosition ?? 0) - (b.rawPosition ?? 0));
      const lines = channels.map((channel) => (channel.isVoiceBased() ? '🔊 ' : channel.isTextBased() ? '# ' : '▰ ') + (channel.name ?? 'unnamed'));
      return sendPaginatedInteraction(interaction, createTextPages('Server channels', lines, { pageSize: 15 }), { ephemeral: true });
    }

    if (action === 'emojis') {
      const emojis = guild.emojis.cache.map((emoji) => emoji.toString() + ' — ' + emoji.name);
      return sendPaginatedInteraction(interaction, createTextPages('Custom emojis', emojis, { pageSize: 15 }), { ephemeral: true });
    }

    if (action === 'bots') {
      const members = await guild.members.fetch();
      const bots = members.filter((member) => member.user.bot).map((member) => member.user.tag);
      return sendPaginatedInteraction(interaction, createTextPages('Bots (' + bots.length + ')', bots, { pageSize: 15 }), { ephemeral: true });
    }

    if (action === 'boosters') {
      const members = await guild.members.fetch();
      const boosters = members.filter((member) => member.premiumSince).sort((a, b) => a.premiumSince - b.premiumSince);
      const lines = boosters.map((member) => member.user.tag + ' — since ' + date(member.premiumSince));
      return sendPaginatedInteraction(interaction, createTextPages('Server boosters (' + lines.length + ')', lines, { pageSize: 10 }), { ephemeral: true });
    }
  } catch (error) {
    const message = error?.message || 'Could not retrieve that information.';
    if (interaction.deferred || interaction.replied) return interaction.followUp({ content: message, ephemeral: true });
    return interaction.reply({ content: message, ephemeral: true });
  }
}
