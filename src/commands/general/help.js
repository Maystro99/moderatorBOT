'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('help').setDescription('List all available commands.'),
  cooldown: 3,
  async execute(interaction, client) {
    const byCategory = new Map();
    for (const cmd of client.commands.values()) {
      const list = byCategory.get(cmd.category) ?? [];
      list.push(`**/${cmd.data.name}** - ${cmd.data.description}`);
      byCategory.set(cmd.category, list);
    }

    const embed = new EmbedBuilder()
      .setTitle('Bot commands')
      .setColor(0x5865f2)
      .setFooter({ text: `${client.commands.size} commands` });
    for (const [category, lines] of byCategory) {
      const name = category.charAt(0).toUpperCase() + category.slice(1);
      embed.addFields({ name, value: lines.join('\n') });
    }
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
