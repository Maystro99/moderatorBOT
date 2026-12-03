'use strict';

const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  AttachmentBuilder,
  MessageFlags,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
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
const { votesNeeded, tally } = require('../../utils/vote');
const { VoiceBuffer, OUTPUT_BYTES_PER_SECOND } = require('../../utils/voiceBuffer');
const logger = require('../../utils/logger');

const BUFFER_SECONDS = 300; // rolling window kept in memory
const SAVED_CHANNEL_NAME = 'saved voice';
const VOTE_SECONDS = 60;

/** guildId -> { buffer, channelId, subscribed:Set, voting:boolean, collector } */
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

/** Discard the buffer, cancel any open vote and leave. Returns false if there was no session. */
function endSession(guildId) {
  const session = sessions.get(guildId);
  if (!session) return false;
  sessions.delete(guildId);
  session.buffer.clear();
  session.collector?.stop('cancelled');
  getVoiceConnection(guildId)?.destroy();
  return true;
}

/** Ask everyone in the voice channel to approve a save. Resolves to true only if it passed. */
async function runVote(interaction, session, voterIds, seconds) {
  const total = voterIds.size;
  const needed = votesNeeded(total);
  const votes = new Map(); // userId -> boolean
  const count = (choice) => [...votes.values()].filter((v) => v === choice).length;
  const text = () =>
    `🗳️ ${interaction.user} wants to save the last **${seconds}s** of <#${session.channelId}>.\n` +
    `${[...voterIds].map((id) => `<@${id}>`).join(' ')}\n` +
    `**${needed}** of **${total}** must vote yes within ${VOTE_SECONDS}s. Yes: ${count(true)} · No: ${count(false)}`;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('voice-yes').setLabel('Yes, save').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('voice-no').setLabel('No').setStyle(ButtonStyle.Danger),
  );

  const message = await interaction.editReply({
    content: text(),
    components: [row],
    allowedMentions: { users: [...voterIds] },
  });
  // The session may have ended while the message was being sent.
  if (sessions.get(interaction.guildId) !== session) return false;

  return new Promise((resolve) => {
    const collector = message.createMessageComponentCollector({
      componentType: ComponentType.Button,
      time: VOTE_SECONDS * 1000,
    });
    session.collector = collector;
    collector.on('collect', async (button) => {
      try {
        const id = button.user.id;
        const refuse = (content) => button.reply({ content, flags: MessageFlags.Ephemeral });
        if (!voterIds.has(id)) return await refuse('Only people who were in the voice channel can vote.');
        if (votes.has(id)) return await refuse('You already voted.');
        votes.set(id, button.customId === 'voice-yes');
        const result = tally(total, count(true), count(false));
        await button.update({ content: text(), allowedMentions: { parse: [] } });
        if (result !== 'pending') collector.stop(result);
      } catch (err) {
        logger.warn(`Voice vote button failed: ${err.message}`);
      }
    });
    collector.on('end', (_, reason) => {
      session.collector = null;
      // Count the votes themselves, so a late or failed button update cannot lose a passed vote.
      resolve(reason !== 'cancelled' && tally(total, count(true), count(false)) === 'passed');
    });
  });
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
  cooldown: 3,
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;
    const isOwner = interaction.user.id === guild.ownerId;

    if (sub === 'join') {
      const channel = interaction.options.getChannel('channel') ?? interaction.member.voice?.channel;
      if (!channel) return fail(interaction, 'Pick a voice channel, or join one first.');
      if (!isOwner && interaction.member.voice?.channelId !== channel.id) {
        return fail(interaction, 'You can only bring me into the voice channel you are in.');
      }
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

      const session = {
        buffer: new VoiceBuffer(BUFFER_SECONDS),
        channelId: channel.id,
        subscribed: new Set(),
        voting: false,
        collector: null,
      };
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
      connection.on(VoiceConnectionStatus.Destroyed, () => endSession(guild.id));

      const notice =
        `🔴 **Audio buffer active in ${channel}.** The bot keeps the last ${BUFFER_SECONDS / 60} minutes of ` +
        'this channel in memory (not on disk). Anyone can ask to save a clip with `/voice save`; it is posted to ' +
        '#saved-voice only if more than half of the people here vote yes, or if the server owner saves it.';
      // Voice channels have their own text chat: tell everyone inside that audio is being kept.
      if (channel.isTextBased()) await channel.send(notice).catch(() => {});
      return interaction.editReply(notice);
    }

    if (sub === 'save') {
      const session = sessions.get(guild.id);
      if (!session) return fail(interaction, 'Not listening. Use `/voice join` first.');
      if (session.voting) return fail(interaction, 'A vote is already open. Wait for it to finish.');

      const limit = guild.maximumUploadLimit ?? 10 * 1024 * 1024;
      const maxByUpload = Math.floor((limit * 0.95 - 44) / OUTPUT_BYTES_PER_SECOND);
      const requested = interaction.options.getInteger('seconds', true);
      const seconds = Math.min(requested, maxByUpload);

      // Cut the clip now, so the time spent voting does not shift what gets saved.
      const { wav, hasAudio } = session.buffer.toWav(seconds);
      if (!hasAudio) return fail(interaction, 'No audio was captured in that time window.');

      const voice = guild.channels.cache.get(session.channelId);
      const voterIds = new Set(voice?.members.filter((m) => !m.user.bot).map((m) => m.id));
      if (!isOwner && !voterIds.size) return fail(interaction, 'Nobody is in the voice channel to vote.');

      // The owner saves privately; everyone else opens a public vote.
      await interaction.deferReply(isOwner ? { flags: MessageFlags.Ephemeral } : {});
      const finish = (content) =>
        interaction.editReply({ content, components: [], allowedMentions: { parse: [] } });

      if (!isOwner) {
        session.voting = true;
        let passed;
        try {
          passed = await runVote(interaction, session, voterIds, seconds);
        } finally {
          session.voting = false;
        }
        if (sessions.get(guild.id) !== session) {
          return finish('⏹️ Vote cancelled: I stopped listening. Nothing was saved.');
        }
        if (!passed) return finish('❌ Vote did not pass. Nothing was saved.');
      }

      let target;
      try {
        target = await findOrCreateSavedChannel(guild, `${interaction.user.tag} via /voice save`);
      } catch {
        return finish('❌ I could not find or create a **#saved-voice** channel.');
      }

      const name = `voice-${Date.now()}-${seconds}s.wav`;
      await target.send({
        content: `🎙️ Last **${seconds}s** of <#${session.channelId}>, saved by ${interaction.user}.`,
        files: [new AttachmentBuilder(wav, { name })],
        allowedMentions: { parse: [] },
      });
      const clamped = seconds < requested ? ` (shortened from ${requested}s to fit the upload limit)` : '';
      return finish(`✅ Saved ${seconds}s to ${target}${clamped}.`);
    }

    // leave
    const session = sessions.get(guild.id);
    if (!session) return fail(interaction, 'Not listening in this server.');
    if (!isOwner && interaction.member.voice?.channelId !== session.channelId) {
      return fail(interaction, 'Join my voice channel first to make me leave.');
    }
    endSession(guild.id);
    return interaction.reply('⏹️ Stopped listening and discarded the audio buffer.');
  },
  endSession,
};
