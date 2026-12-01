'use strict';

const path = require('node:path');
const { Collection, Routes } = require('discord.js');
const { walk } = require('../utils/loader');
const logger = require('../utils/logger');

const COMMANDS_DIR = path.join(__dirname, '..', 'commands');

/**
 * Load every command module under src/commands. A command exports:
 *   data (SlashCommandBuilder), execute(interaction, client)
 * and optionally: category, cooldown (seconds), guildOnly (bool),
 *   userPermissions / botPermissions (arrays of PermissionFlagsBits).
 */
function loadCommands() {
  const commands = new Collection();
  for (const file of walk(COMMANDS_DIR)) {
    try {
      const command = require(file);
      if (!command?.data || typeof command.execute !== 'function') {
        logger.warn(`Skipping ${path.relative(COMMANDS_DIR, file)}: missing "data" or "execute".`);
        continue;
      }
      if (!command.category) command.category = path.basename(path.dirname(file));
      if (commands.has(command.data.name)) {
        logger.warn(`Duplicate command name "${command.data.name}" in ${file}; skipping.`);
        continue;
      }
      commands.set(command.data.name, command);
    } catch (err) {
      logger.error(`Failed to load command ${file}:`, err);
    }
  }
  return commands;
}

/** Register (or update) slash commands with Discord. */
async function registerCommands(rest, commands, { clientId, guildId }) {
  const body = [...commands.values()].map((c) => c.data.toJSON());
  const route = guildId
    ? Routes.applicationGuildCommands(clientId, guildId)
    : Routes.applicationCommands(clientId);
  await rest.put(route, { body });
  logger.info(`Registered ${body.length} slash command(s) ${guildId ? `to guild ${guildId}` : 'globally'}.`);
}

module.exports = { loadCommands, registerCommands };
