'use strict';

const { Events } = require('discord.js');
const logger = require('../utils/logger');

// discord.js reconnects automatically; this event just surfaces client errors in the logs.
module.exports = {
  name: Events.Error,
  execute(error) {
    logger.error('Discord client error:', error);
  },
};
