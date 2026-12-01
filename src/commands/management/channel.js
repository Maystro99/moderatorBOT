'use strict';

const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} = require('discord.js');

const fail = (interaction, msg) =>
  interaction.reply({ content: `❌ ${msg}`, flags: MessageFlags.Ephemeral });

const TYPES = {
  text: ChannelType.GuildText,
  voice: ChannelType.GuildVoice,
  category: ChannelType.GuildCategory,
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('channel')
    .setDescription('Manage channels.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addSubcommand((s) =>
      s
        .setName('create')
        .setDescription('Create a channel, optionally private to one or more roles.')
        .addStringOption((o) =>
          o.setName('name').setDescription('Channel name.').setRequired(true).setMaxLength(100),
        )
        .addStringOption((o) =>
          o
            .setName('type')
            .setDescription('Channel type (default: text).')
            .addChoices(
              { name: 'Text', value: 'text' },
              { name: 'Voice', value: 'voice' },
              { name: 'Category', value: 'category' },
            ),
        )
        .addRoleOption((o) => o.setName('role').setDescription('Make it visible only to this role.'))
        .addRoleOption((o) => o.setName('role2').setDescription('A second role that can see it.'))
        .addRoleOption((o) => o.setName('role3').setDescription('A third role that can see it.'))
        .addChannelOption((o) =>
          o
            .setName('category')
            .setDescription('Category to put it in.')
            .addChannelTypes(ChannelType.GuildCategory),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('delete')
        .setDescription('Delete a channel.')
        .addChannelOption((o) => o.setName('channel').setDescription('Channel to delete.').setRequired(true)),
    )
    .addSubcommand((s) =>
      s
        .setName('lock')
        .setDescription('Stop @everyone from sending messages in a channel.')
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel (default: this one).')
            .addChannelTypes(ChannelType.GuildText),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('unlock')
        .setDescription('Let @everyone send messages in a channel again.')
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Channel (default: this one).')
            .addChannelTypes(ChannelType.GuildText),
        ),
    ),
  guildOnly: true,
  modOnly: true,
  cooldown: 2,
  botPermissions: [PermissionFlagsBits.ManageChannels],
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const reason = `${interaction.user.tag} via /channel ${sub}`;
    const guild = interaction.guild;

    if (sub === 'create') {
      const name = interaction.options.getString('name', true);
      const type = TYPES[interaction.options.getString('type') ?? 'text'];
      const parent = interaction.options.getChannel('category');
      const roles = ['role', 'role2', 'role3']
        .map((n) => interaction.options.getRole(n))
        .filter(Boolean);

      const options = { name, type, reason };
      if (parent && type !== ChannelType.GuildCategory) options.parent = parent.id;

      if (roles.length) {
        // Private: hide from @everyone, show to the chosen roles, keep the bot able to manage it.
        const allow = [PermissionFlagsBits.ViewChannel];
        options.permissionOverwrites = [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels] },
          ...roles.map((r) => ({ id: r.id, allow })),
        ];
      }

      const channel = await guild.channels.create(options);
      const who = roles.length ? ` (private to ${roles.map((r) => r.toString()).join(', ')})` : '';
      return interaction.reply({ content: `✅ Created ${channel}${who}.`, allowedMentions: { parse: [] } });
    }

    if (sub === 'delete') {
      const channel = interaction.options.getChannel('channel', true);
      if (channel.id === guild.rulesChannelId || channel.id === guild.publicUpdatesChannelId) {
        return fail(interaction, 'That is a required community channel and cannot be deleted.');
      }
      const name = channel.name;
      const wasHere = channel.id === interaction.channelId;
      await channel.delete(reason);
      if (wasHere) return interaction.user.send(`🗑️ Deleted **#${name}**.`).catch(() => {});
      return interaction.reply(`🗑️ Deleted **#${name}**.`);
    }

    // lock / unlock
    const channel = interaction.options.getChannel('channel') ?? interaction.channel;
    if (!channel?.permissionOverwrites) return fail(interaction, 'That channel cannot be locked.');
    const locking = sub === 'lock';
    await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: locking ? false : null }, { reason });
    return interaction.reply(locking ? `🔒 Locked ${channel}.` : `🔓 Unlocked ${channel}.`);
  },
};
