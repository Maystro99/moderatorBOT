'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkTarget } = require('../../utils/moderation');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Timeout (mute) a member, or remove a timeout with 0 minutes.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('user').setDescription('Member.').setRequired(true))
    .addIntegerOption((o) =>
      o.setName('minutes').setDescription('Duration in minutes (0 removes, max 40320 = 28 days).').setRequired(true).setMinValue(0).setMaxValue(40320),
    )
    .addStringOption((o) => o.setName('reason').setDescription('Reason.').setMaxLength(400)),
  guildOnly: true,
  modOnly: true,
  botPermissions: [PermissionFlagsBits.ModerateMembers],
  async execute(interaction) {
    const member = interaction.options.getMember('user');
    const minutes = interaction.options.getInteger('minutes', true);
    const reason = interaction.options.getString('reason') ?? 'No reason given';
    if (!member) return interaction.reply({ content: '❌ That user is not in this server.', flags: MessageFlags.Ephemeral });
    const problem = checkTarget(interaction, member, 'timeout');
    if (problem) return interaction.reply({ content: `❌ ${problem}`, flags: MessageFlags.Ephemeral });

    await member.timeout(minutes === 0 ? null : minutes * 60_000, `${interaction.user.tag}: ${reason}`);
    await interaction.reply(
      minutes === 0
        ? `🔊 Timeout removed from **${member.user.tag}** by ${interaction.user}.`
        : `🔇 **${member.user.tag}** timed out for ${minutes} min by ${interaction.user}. Reason: ${reason}`,
    );
  },
};
