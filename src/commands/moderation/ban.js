'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkTarget } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('user').setDescription('User to ban.').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason.').setMaxLength(400))
    .addIntegerOption((o) =>
      o.setName('delete_days').setDescription('Delete their messages from the last N days (0-7).').setMinValue(0).setMaxValue(7),
    ),
  guildOnly: true,
  modOnly: true,
  botPermissions: [PermissionFlagsBits.BanMembers],
  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') ?? 'No reason given';
    const days = interaction.options.getInteger('delete_days') ?? 0;
    const problem = checkTarget(interaction, interaction.options.getMember('user'), 'ban');
    if (problem) return interaction.reply({ content: `❌ ${problem}`, flags: MessageFlags.Ephemeral });

    await interaction.guild.members.ban(user, {
      reason: `${interaction.user.tag}: ${reason}`,
      deleteMessageSeconds: days * 86400,
    });
    await interaction.reply(`🔨 **${user.tag}** was banned by ${interaction.user}. Reason: ${reason}`);
  },
};
