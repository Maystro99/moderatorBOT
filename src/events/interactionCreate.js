'use strict';

const { Events, MessageFlags, PermissionsBitField } = require('discord.js');
const logger = require('../utils/logger');
const { modRoleIds } = require('../config');

const cooldowns = new Map(); // "command:userId" -> expiry timestamp

function names(perms) {
  return new PermissionsBitField(perms).toArray().join(', ');
}

/** Returns an error message if the interaction is not allowed, otherwise null. */
function validate(interaction, command) {
  if (command.guildOnly && !interaction.inGuild()) {
    return 'This command can only be used inside a server.';
  }
  if (command.modOnly) {
    if (!interaction.inGuild()) return 'This command can only be used inside a server.';
    const allowed = modRoleIds();
    const isAdmin = interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator);
    const roles = interaction.member?.roles;
    const hasRole = allowed.some((id) => (Array.isArray(roles) ? roles.includes(id) : roles?.cache?.has(id)));
    if (!isAdmin && !hasRole) {
      return allowed.length
        ? 'You need a moderator role to use this command.'
        : 'No moderator roles are configured (set MOD_ROLE_IDS). Only administrators can use this.';
    }
  }
  if (command.userPermissions?.length && interaction.inGuild()) {
    if (!interaction.memberPermissions?.has(command.userPermissions)) {
      return `You need these permissions: ${names(command.userPermissions)}.`;
    }
  }
  if (command.botPermissions?.length && interaction.inGuild()) {
    const mine = interaction.guild?.members.me?.permissionsIn(interaction.channel);
    if (!mine?.has(command.botPermissions)) {
      return `I need these permissions here: ${names(command.botPermissions)}.`;
    }
  }
  if (command.cooldown) {
    const key = `${command.data.name}:${interaction.user.id}`;
    const now = Date.now();
    const expires = cooldowns.get(key) ?? 0;
    if (now < expires) {
      return `Please wait ${Math.ceil((expires - now) / 1000)}s before using /${command.data.name} again.`;
    }
    cooldowns.set(key, now + command.cooldown * 1000);
    setTimeout(() => cooldowns.delete(key), command.cooldown * 1000).unref();
  }
  return null;
}

async function reply(interaction, content) {
  const payload = { content, flags: MessageFlags.Ephemeral };
  if (interaction.replied || interaction.deferred) return interaction.followUp(payload);
  return interaction.reply(payload);
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction, client) {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) {
      logger.warn(`Unknown command: ${interaction.commandName}`);
      return reply(interaction, 'That command no longer exists.').catch(() => {});
    }

    const problem = validate(interaction, command);
    if (problem) return reply(interaction, `❌ ${problem}`).catch(() => {});

    try {
      await command.execute(interaction, client);
    } catch (err) {
      logger.error(`Error running /${interaction.commandName}:`, err);
      await reply(interaction, '❌ Something went wrong while running that command.').catch(() => {});
    }
  },
};
