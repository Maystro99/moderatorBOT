'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Delete recent messages in this channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) =>
      o.setName('amount').setDescription('Number of messages (1-100).').setRequired(true).setMinValue(1).setMaxValue(100),
    ),
  guildOnly: true,
  modOnly: true,
  cooldown: 3,
  botPermissions: [PermissionFlagsBits.ManageMessages],
  async execute(interaction) {
    const amount = interaction.options.getInteger('amount', true);
    const deleted = await interaction.channel.bulkDelete(amount, true); // skips messages older than 14 days
    await interaction.reply({ content: `🧹 Deleted ${deleted.size} message(s).`, flags: MessageFlags.Ephemeral });
  },
};
