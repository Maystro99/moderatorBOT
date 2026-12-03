'use strict';

const { Events } = require('discord.js');
const { endSession } = require('../commands/management/voice');
const logger = require('../utils/logger');

// If the bot is moved or disconnected, drop the buffer: it belongs to the people
// in the original channel, and only they should vote on saving it.
module.exports = {
  name: Events.VoiceStateUpdate,
  execute(oldState, newState, client) {
    if (newState.id !== client.user.id) return;
    if (!oldState.channelId || oldState.channelId === newState.channelId) return;
    if (endSession(newState.guild.id)) {
      logger.info(`Voice buffer discarded in ${newState.guild.id}: bot was moved or disconnected.`);
    }
  },
};
