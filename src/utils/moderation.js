'use strict';

/**
 * Checks whether the invoker and the bot may act on a target member.
 * Returns an error string, or null if the action is allowed.
 */
function checkTarget(interaction, member, verb) {
  if (!member) return null; // not in the server (e.g. banning by user)
  if (member.id === interaction.user.id) return `You can't ${verb} yourself.`;
  if (member.id === interaction.client.user.id) return `I can't ${verb} myself.`;
  if (member.id === interaction.guild.ownerId) return `You can't ${verb} the server owner.`;
  const invokerTop = interaction.member.roles.highest;
  if (interaction.user.id !== interaction.guild.ownerId && member.roles.highest.position >= invokerTop.position) {
    return `You can't ${verb} someone with an equal or higher role than yours.`;
  }
  const botTop = interaction.guild.members.me.roles.highest;
  if (member.roles.highest.position >= botTop.position) {
    return `I can't ${verb} that user: their role is equal to or higher than mine.`;
  }
  return null;
}

/**
 * Checks whether the invoker and the bot may manage (assign, edit, delete) a role.
 * Returns an error string, or null if the action is allowed.
 */
function checkRole(interaction, role, verb) {
  if (role.id === interaction.guild.id) return `You can't ${verb} the @everyone role.`;
  if (role.managed) return `You can't ${verb} a role managed by an integration or bot.`;
  if (
    interaction.user.id !== interaction.guild.ownerId &&
    role.position >= interaction.member.roles.highest.position
  ) {
    return `You can't ${verb} a role equal to or higher than your highest role.`;
  }
  if (role.position >= interaction.guild.members.me.roles.highest.position) {
    return `I can't ${verb} that role: it is equal to or higher than my highest role.`;
  }
  return null;
}

module.exports = { checkTarget, checkRole };
