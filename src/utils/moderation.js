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

module.exports = { checkTarget };
