'use strict';

const { Events } = require('discord.js');
const { welcomeChannelId } = require('../config');
const logger = require('../utils/logger');

// Greet new members. Needs the privileged "Server Members Intent".
module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    if (member.user.bot) return;

    const { guild } = member;
    const id = welcomeChannelId();
    // A configured ID only matches in its own server; others use their system channel.
    const channel = (id && guild.channels.cache.get(id)) || guild.systemChannel;
    if (!channel?.isTextBased()) {
      logger.warn(`No welcome channel in ${guild.id}: set WELCOME_CHANNEL_ID or a system messages channel.`);
      return;
    }

    await channel.send({
      content: `👋 Hello ${member}, welcome to **${guild.name}**!`,
      allowedMentions: { users: [member.id] },
    });
  },
};
