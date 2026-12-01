'use strict';

const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  AttachmentBuilder,
  MessageFlags,
} = require('discord.js');
const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  EndBehaviorType,
  entersState,
} = require('@discordjs/voice');
const prism = require('prism-media');
const { modRoleIds } = require('../../config');
const { VoiceBuffer, OUTPUT_BYTES_PER_SECOND } = require('../../utils/voiceBuffer');
const logger = require('../../utils/logger');

const BUFFER_SECONDS = 300; // rolling window kept in memory
const SAVED_CHANNEL_NAME = 'saved voice';

/** guildId -> { buffer, channelId, subscribed:Set } */
const sessions = new Map();

const normalize = (name) => name.toLowerCase().replace(/[\s_-]+/g, ' ').trim();

/** Find the "Saved Voice" text channel (Discord stores it as "saved-voice"), or create it (private). */
async function findOrCreateSavedChannel(guild, reason) {
  const existing = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && normalize(c.name) === SAVED_CHANNEL_NAME,
  );
  if (existing) return existing;

  const allowed = modRoleIds().filter((id) => guild.roles.cache.has(id));
  return guild.channels.create({
    name: 'saved-voice',
    type: ChannelType.GuildText,
    reason,
    permissionOverwrites: [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: guild.members.me.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles],
      },
      ...allowed.map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel] })),
    ],
  });
}

function startListening(connection, session, botId) {
  const { receiver } = connection;
  receiver.speaking.on('start', (userId) => {
    if (userId === botId || session.subscribed.has(userId)) return;
    session.subscribed.add(userId);

    const opus = receiver.subscribe(userId, { end: { behavior: EndBehaviorType.Manual } });
    const decoder = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
    opus.pipe(decoder);
    decoder.on('data', (pcm) => session.buffer.addPcm(userId, pcm));
    const cleanup = () => session.subscribed.delete(userId);
    opus.on('error', cleanup);
    decoder.on('error', (err) => {
      logger.warn(`Voice decode error for ${userId}: ${err.message}`);
      cleanup();
    });
    opus.on('close', cleanup);
  });
}

function endSession(guildId) {
  sessions.get(guildId)?.buffer.clear();
  sessions.delete(guildId);
  getVoiceConnection(guildId)?.destroy();
}

const fail = (interaction, msg) =>
  interaction.reply({ content: `❌ ${msg}`, flags: MessageFlags.Ephemeral });

module.exports = {
  data: new SlashCommandBuilder()
    .setName('voice')
    .setDescription('Keep the last minutes of a voice channel and save clips to #saved-voice.')
    .addSubcommand((s) =>
      s
        .setName('join')
        .setDescription('Join a voice channel and start keeping a rolling audio buffer.')
        .addChannelOption((o) =>
          o
            .setName('channel')
            .setDescription('Voice channel to listen to (default: the one you are in).')
            .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('save')
        .setDescription('Save the last N seconds of the voice channel to #saved-voice.')
        .addIntegerOption((o) =>
          o
            .setName('seconds')
            .setDescription(`How many seconds back to save (1-${BUFFER_SECONDS}).`)
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(BUFFER_SECONDS),
        ),
    )
    .addSubcommand((s) =>
      s.setName('leave').setDescription('Stop listening, leave the channel and discard the buffer.'),
    ),
  guildOnly: true,
  modOnly: true,
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;

    if (sub === 'join') {
      const channel = interaction.options.getChannel('channel') ?? interaction.member.voice?.channel;
      if (!channel) return fail(interaction, 'Pick a voice channel, or join one first.');
      const perms = channel.permissionsFor(guild.members.me);
      if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect])) {
        return fail(interaction, "I don't have permission to view and connect to that voice channel.");
      }
      if (sessions.has(guild.id)) {
        return fail(interaction, 'Already listening. Use `/voice leave` first to switch channels.');
      }

      await interaction.deferReply();
      const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfDeaf: false, // must be undeafened to receive audio
        selfMute: true,
      });
      try {
        await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
      } catch {
        connection.destroy();
        return interaction.editReply('❌ Could not connect to the voice channel in time.');
      }

      const session = { buffer: new VoiceBuffer(BUFFER_SECONDS), channelId: channel.id, subscribed: new Set() };
      sessions.set(guild.id, session);
      startListening(connection, session, interaction.client.user.id);
      connection.on(VoiceConnectionStatus.Disconnected, async () => {
        try {
          await Promise.race([
            entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
            entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
          ]);
        } catch {
          endSession(guild.id);
        }
      });
      connection.on(VoiceConnectionStatus.Destroyed, () => sessions.delete(guild.id));

      const notice =
        `🔴 **Audio buffer active in ${channel}.** The bot keeps the last ${BUFFER_SECONDS / 60} minutes of ` +
        'this channel in memory (not on disk). Only a moderator running `/voice save` can save a clip, ' +
        'which is posted to #saved-voice.';
      // Voice channels have their own text chat: tell everyone inside that audio is being kept.
      if (channel.isTextBased()) await channel.send(notice).catch(() => {});
      return interaction.editReply(notice);
    }

    if (sub === 'save') {
      const session = sessions.get(guild.id);
      if (!session) return fail(interaction, 'Not listening. Use `/voice join` first.');

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const limit = guild.maximumUploadLimit ?? 10 * 1024 * 1024;
      const maxByUpload = Math.floor((limit * 0.95 - 44) / OUTPUT_BYTES_PER_SECOND);
      const requested = interaction.options.getInteger('seconds', true);
      const seconds = Math.min(requested, maxByUpload);

      const { wav, hasAudio } = session.buffer.toWav(seconds);
      if (!hasAudio) return interaction.editReply('❌ No audio was captured in that time window.');

      let target;
      try {
        target = await findOrCreateSavedChannel(guild, `${interaction.user.tag} via /voice save`);
      } catch {
        return interaction.editReply('❌ I could not find or create a **#saved-voice** channel.');
      }

      const name = `voice-${Date.now()}-${seconds}s.wav`;
      await target.send({
        content: `🎙️ Last **${seconds}s** of <#${session.channelId}>, saved by ${interaction.user}.`,
        files: [new AttachmentBuilder(wav, { name })],
        allowedMentions: { parse: [] },
      });
      const clamped = seconds < requested ? ` (shortened from ${requested}s to fit the upload limit)` : '';
      return interaction.editReply(`✅ Saved ${seconds}s to ${target}${clamped}.`);
    }

    // leave
    if (!sessions.has(guild.id)) return fail(interaction, 'Not listening in this server.');
    endSession(guild.id);
    return interaction.reply('⏹️ Stopped listening and discarded the audio buffer.');
  },
};
