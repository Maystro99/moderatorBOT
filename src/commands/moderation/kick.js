'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkTarget } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member to kick.').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason.').setMaxLength(400)),
  guildOnly: true,
  modOnly: true,
  botPermissions: [PermissionFlagsBits.KickMembers],
  async execute(interaction) {
    const member = interaction.options.getMember('user');
    const reason = interaction.options.getString('reason') ?? 'No reason given';
    if (!member) return interaction.reply({ content: '❌ That user is not in this server.', flags: MessageFlags.Ephemeral });
    const problem = checkTarget(interaction, member, 'kick');
    if (problem) return interaction.reply({ content: `❌ ${problem}`, flags: MessageFlags.Ephemeral });

    await member.kick(`${interaction.user.tag}: ${reason}`);
    await interaction.reply(`👢 **${member.user.tag}** was kicked by ${interaction.user}. Reason: ${reason}`);
  },
};
