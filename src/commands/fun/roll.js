'use strict';

const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('roll')
    .setDescription('Roll dice, e.g. 2d6.')
    .addStringOption((o) =>
      o.setName('dice').setDescription('Format NdS, e.g. 2d6 (default 1d6).').setMaxLength(10),
    ),
  cooldown: 2,
  async execute(interaction) {
    const input = (interaction.options.getString('dice') ?? '1d6').toLowerCase().trim();
    const match = /^(\d{1,2})d(\d{1,4})$/.exec(input);
    const count = match ? Number(match[1]) : 0;
    const sides = match ? Number(match[2]) : 0;
    if (count < 1 || sides < 2) {
      return interaction.reply({ content: 'Use the format `NdS`, e.g. `2d6` (max 99 dice, 2-9999 sides).', ephemeral: true });
    }
    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    const total = rolls.reduce((a, b) => a + b, 0);
    const detail = count > 1 ? ` (${rolls.join(' + ')})` : '';
    await interaction.reply(`🎲 ${interaction.user} rolled **${count}d${sides}**: **${total}**${detail}`);
  },
};
