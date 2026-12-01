'use strict';

const { SlashCommandBuilder, EmbedBuilder, ChannelType, time, TimestampStyles } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Show information about this server.')
    .setContexts(0), // guild only
  guildOnly: true,
  cooldown: 5,
  async execute(interaction) {
    const guild = interaction.guild;
    const owner = await guild.fetchOwner().catch(() => null);
    const channels = guild.channels.cache;
    const count = (type) => channels.filter((c) => c.type === type).size;

    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setColor(0x5865f2)
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: 'ID', value: guild.id, inline: true },
        { name: 'Owner', value: owner ? owner.toString() : 'Unknown', inline: true },
        { name: 'Members', value: String(guild.memberCount), inline: true },
        {
          name: 'Channels',
          value: `Text: ${count(ChannelType.GuildText)} | Voice: ${count(ChannelType.GuildVoice)} | Categories: ${count(ChannelType.GuildCategory)}`,
        },
        { name: 'Roles', value: String(guild.roles.cache.size - 1), inline: true },
        { name: 'Emojis', value: String(guild.emojis.cache.size), inline: true },
        { name: 'Boosts', value: `${guild.premiumSubscriptionCount ?? 0} (tier ${guild.premiumTier})`, inline: true },
        {
          name: 'Created',
          value: `${time(guild.createdAt, TimestampStyles.LongDate)} (${time(guild.createdAt, TimestampStyles.RelativeTime)})`,
        },
      );
    if (guild.description) embed.setDescription(guild.description);

    await interaction.reply({ embeds: [embed] });
  },
};
