'use strict';

const { SlashCommandBuilder, EmbedBuilder, time, TimestampStyles } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Show information about a user.')
    .addUserOption((o) => o.setName('user').setDescription('User to look up (default: you).')),
  cooldown: 3,
  async execute(interaction) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const member = interaction.inGuild()
      ? await interaction.guild.members.fetch(user.id).catch(() => null)
      : null;
    const fetched = await user.fetch().catch(() => user); // needed for banner/accent color

    const embed = new EmbedBuilder()
      .setTitle(user.tag)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .setColor(member?.displayColor || fetched.accentColor || 0x5865f2)
      .addFields(
        { name: 'ID', value: user.id, inline: true },
        { name: 'Bot', value: user.bot ? 'Yes' : 'No', inline: true },
        {
          name: 'Account created',
          value: `${time(user.createdAt, TimestampStyles.LongDate)} (${time(user.createdAt, TimestampStyles.RelativeTime)})`,
        },
      );

    if (member) {
      if (member.joinedAt) {
        embed.addFields({
          name: 'Joined server',
          value: `${time(member.joinedAt, TimestampStyles.LongDate)} (${time(member.joinedAt, TimestampStyles.RelativeTime)})`,
        });
      }
      const roles = member.roles.cache
        .filter((r) => r.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => r.toString());
      const shown = roles.slice(0, 15).join(' ');
      embed.addFields({
        name: `Roles (${roles.length})`,
        value: roles.length ? shown + (roles.length > 15 ? ` +${roles.length - 15} more` : '') : 'None',
      });
    }
    if (fetched.bannerURL()) embed.setImage(fetched.bannerURL({ size: 512 }));

    await interaction.reply({ embeds: [embed] });
  },
};
