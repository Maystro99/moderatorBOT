'use strict';

const { SlashCommandBuilder, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Check the bot latency.'),
  cooldown: 3,
  async execute(interaction, client) {
    const sent = await interaction.reply({
      content: 'Pinging...',
      flags: MessageFlags.Ephemeral,
      withResponse: true,
    });
    const roundtrip = sent.resource.message.createdTimestamp - interaction.createdTimestamp;
    await interaction.editReply(`🏓 Pong! Round-trip: **${roundtrip}ms** | API heartbeat: **${Math.round(client.ws.ping)}ms**`);
  },
};
