'use strict';

const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { checkTarget, checkRole } = require('../../utils/moderation');

const fail = (interaction, msg) =>
  interaction.reply({ content: `❌ ${msg}`, flags: MessageFlags.Ephemeral });

module.exports = {
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Manage roles.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('Give a role to a member.')
        .addUserOption((o) => o.setName('user').setDescription('Member.').setRequired(true))
        .addRoleOption((o) => o.setName('role').setDescription('Role to give.').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('Remove a role from a member.')
        .addUserOption((o) => o.setName('user').setDescription('Member.').setRequired(true))
        .addRoleOption((o) => o.setName('role').setDescription('Role to remove.').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('create')
        .setDescription('Create a new role.')
        .addStringOption((o) => o.setName('name').setDescription('Role name.').setRequired(true).setMaxLength(100))
        .addStringOption((o) => o.setName('color').setDescription('Hex color, e.g. #ff8800.').setMaxLength(7))
        .addBooleanOption((o) => o.setName('hoist').setDescription('Show members separately in the list.'))
        .addBooleanOption((o) => o.setName('mentionable').setDescription('Let anyone @mention the role.')),
    )
    .addSubcommand((s) =>
      s
        .setName('delete')
        .setDescription('Delete a role.')
        .addRoleOption((o) => o.setName('role').setDescription('Role to delete.').setRequired(true)),
    ),
  guildOnly: true,
  modOnly: true,
  cooldown: 2,
  botPermissions: [PermissionFlagsBits.ManageRoles],
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const reason = `${interaction.user.tag} via /role ${sub}`;

    if (sub === 'add' || sub === 'remove') {
      const member = interaction.options.getMember('user');
      const role = interaction.options.getRole('role', true);
      if (!member) return fail(interaction, 'That user is not in this server.');
      const problem = checkRole(interaction, role, sub === 'add' ? 'give' : 'remove');
      if (problem) return fail(interaction, problem);
      // Changing your own roles is fine as long as the role is below yours; others need a hierarchy check.
      if (member.id !== interaction.user.id) {
        const targetProblem = checkTarget(interaction, member, 'manage');
        if (targetProblem) return fail(interaction, targetProblem);
      }
      if (sub === 'add') {
        await member.roles.add(role, reason);
        return interaction.reply({
          content: `✅ Gave ${role} to ${member}.`,
          allowedMentions: { parse: [] },
        });
      }
      await member.roles.remove(role, reason);
      return interaction.reply({
        content: `✅ Removed ${role} from ${member}.`,
        allowedMentions: { parse: [] },
      });
    }

    if (sub === 'create') {
      const name = interaction.options.getString('name', true);
      const colorInput = interaction.options.getString('color');
      let color;
      if (colorInput) {
        if (!/^#?[0-9a-f]{6}$/i.test(colorInput.trim())) {
          return fail(interaction, 'Color must be a hex code like `#ff8800`.');
        }
        color = parseInt(colorInput.trim().replace('#', ''), 16);
      }
      const role = await interaction.guild.roles.create({
        name,
        color,
        hoist: interaction.options.getBoolean('hoist') ?? false,
        mentionable: interaction.options.getBoolean('mentionable') ?? false,
        reason,
      });
      return interaction.reply({ content: `✅ Created role ${role}.`, allowedMentions: { parse: [] } });
    }

    // delete
    const role = interaction.options.getRole('role', true);
    const problem = checkRole(interaction, role, 'delete');
    if (problem) return fail(interaction, problem);
    const name = role.name;
    await role.delete(reason);
    return interaction.reply(`🗑️ Deleted role **${name}**.`);
  },
};
