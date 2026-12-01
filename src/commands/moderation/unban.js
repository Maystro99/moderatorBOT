'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Unban a user by ID.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((o) => o.setName('user_id').setDescription('ID of the banned user.').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason.').setMaxLength(400)),
  guildOnly: true,
  modOnly: true,
  botPermissions: [PermissionFlagsBits.BanMembers],
  async execute(interaction) {
    const id = interaction.options.getString('user_id', true).trim();
    const reason = interaction.options.getString('reason') ?? 'No reason given';
    const ban = await interaction.guild.bans.fetch(id).catch(() => null);
    if (!ban) return interaction.reply({ content: '❌ That user is not banned.', flags: MessageFlags.Ephemeral });
    await interaction.guild.members.unban(id, `${interaction.user.tag}: ${reason}`);
    await interaction.reply(`✅ **${ban.user.tag}** was unbanned by ${interaction.user}.`);
  },
};
