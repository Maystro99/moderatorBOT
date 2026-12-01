'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription("Show a user's avatar.")
    .addUserOption((o) => o.setName('user').setDescription('User (default: you).')),
  cooldown: 3,
  async execute(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const url = user.displayAvatarURL({ size: 1024 });
    const embed = new EmbedBuilder()
      .setTitle(`${user.username}'s avatar`)
      .setURL(url)
      .setImage(url)
      .setColor(0x5865f2);
    await interaction.reply({ embeds: [embed] });
  },
};
