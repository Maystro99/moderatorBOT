'use strict';

const http = require('node:http');
const { Client, GatewayIntentBits } = require('discord.js');
const config = require('./config');
const logger = require('./utils/logger');
const { loadCommands, registerCommands } = require('./handlers/commandHandler');
const { loadEvents } = require('./handlers/eventHandler');

let client;
let server;
let shuttingDown = false;

async function main() {
  const cfg = config.load();

  // GuildMembers is privileged: enable "Server Members Intent" in the Developer Portal.
  client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMembers],
  });
  client.commands = loadCommands();
  loadEvents(client);
  logger.info(`Loaded ${client.commands.size} command(s).`);

  // Keep slash commands in sync with the code on every start.
  try {
    await registerCommands(client.rest.setToken(cfg.token), client.commands, cfg);
  } catch (err) {
    logger.error('Command registration failed (bot will still start):', err);
  }

  // Optional health endpoint for hosts that require an open port.
  if (cfg.port) {
    server = http
      .createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(client?.isReady() ? 'OK' : 'STARTING');
      })
      .listen(cfg.port, () => logger.info(`Health server listening on port ${cfg.port}.`));
  }

  await client.login(cfg.token);
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down...`);
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  try {
    server?.close();
    await client?.destroy();
  } catch (err) {
    logger.error('Error during shutdown:', err);
  }
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection:', reason));
process.on('uncaughtException', (err) => logger.error('Uncaught exception:', err));

main().catch((err) => {
  logger.error('Fatal startup error:', err);
  process.exit(1);
});
