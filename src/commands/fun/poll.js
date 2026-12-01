'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const NUMBERS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('poll')
    .setDescription('Start a poll with up to 5 options (or yes/no).')
    .addStringOption((o) =>
      o.setName('question').setDescription('Poll question.').setRequired(true).setMaxLength(200),
    )
    .addStringOption((o) => o.setName('option1').setDescription('Option 1.').setMaxLength(100))
    .addStringOption((o) => o.setName('option2').setDescription('Option 2.').setMaxLength(100))
    .addStringOption((o) => o.setName('option3').setDescription('Option 3.').setMaxLength(100))
    .addStringOption((o) => o.setName('option4').setDescription('Option 4.').setMaxLength(100))
    .addStringOption((o) => o.setName('option5').setDescription('Option 5.').setMaxLength(100)),
  cooldown: 5,
  async execute(interaction) {
    const question = interaction.options.getString('question', true);
    const options = [1, 2, 3, 4, 5]
      .map((i) => interaction.options.getString(`option${i}`))
      .filter(Boolean);

    let emojis;
    let description;
    if (options.length === 0) {
      emojis = ['👍', '👎'];
      description = 'React with 👍 or 👎';
    } else if (options.length === 1) {
      return interaction.reply({ content: 'Give at least 2 options, or none for yes/no.', ephemeral: true });
    } else {
      emojis = NUMBERS.slice(0, options.length);
      description = options.map((o, i) => `${emojis[i]} ${o}`).join('\n');
    }

    const embed = new EmbedBuilder()
      .setTitle(`📊 ${question}`)
      .setDescription(description)
      .setColor(0x5865f2)
      .setFooter({ text: `Poll by ${interaction.user.username}` });
    const message = await interaction.reply({ embeds: [embed], fetchReply: true });
    for (const emoji of emojis) await message.react(emoji);
  },
};
