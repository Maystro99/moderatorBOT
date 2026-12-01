'use strict';

// Manual command registration: `npm run deploy`
const { REST } = require('discord.js');
const config = require('./config');
const logger = require('./utils/logger');
const { loadCommands, registerCommands } = require('./handlers/commandHandler');

(async () => {
  const cfg = config.load();
  const rest = new REST().setToken(cfg.token);
  await registerCommands(rest, loadCommands(), cfg);
})().catch((err) => {
  logger.error('Deploy failed:', err);
  process.exit(1);
});
