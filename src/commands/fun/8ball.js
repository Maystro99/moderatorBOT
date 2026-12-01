'use strict';

const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

const ANSWERS = [
  ['It is certain.', 0x57f287],
  ['Without a doubt.', 0x57f287],
  ['Yes, definitely.', 0x57f287],
  ['Most likely.', 0x57f287],
  ['Reply hazy, try again.', 0xfee75c],
  ['Ask again later.', 0xfee75c],
  ['Cannot predict now.', 0xfee75c],
  ["Don't count on it.", 0xed4245],
  ['My sources say no.', 0xed4245],
  ['Very doubtful.', 0xed4245],
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Ask the magic 8-ball a question.')
    .addStringOption((o) =>
      o.setName('question').setDescription('Your question.').setRequired(true).setMaxLength(200),
    ),
  cooldown: 3,
  async execute(interaction) {
    const question = interaction.options.getString('question', true);
    const [answer, color] = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
    const embed = new EmbedBuilder()
      .setTitle('🎱 Magic 8-ball')
      .addFields({ name: 'Question', value: question }, { name: 'Answer', value: answer })
      .setColor(color);
    await interaction.reply({ embeds: [embed] });
  },
};
