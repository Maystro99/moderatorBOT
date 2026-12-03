'use strict';

// Offline smoke tests: no network or token needed.
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadCommands } = require('../src/handlers/commandHandler');
const { walk } = require('../src/utils/loader');

const commands = loadCommands();
for (const name of ['ping', 'help', 'userinfo', 'serverinfo', 'avatar', '8ball', 'poll', 'roll', 'ban', 'unban', 'kick', 'timeout', 'purge', 'role', 'channel', 'voice']) {
  assert.ok(commands.has(name), `command missing: ${name}`);
}
for (const cmd of commands.values()) {
  const json = cmd.data.toJSON();
  assert.ok(json.description && json.description.length <= 100, `bad description: ${json.name}`);
  assert.equal(typeof cmd.execute, 'function');
}

// Voice buffer: mix two speakers, render a clip.
const { VoiceBuffer } = require('../src/utils/voiceBuffer');
const buf = new VoiceBuffer(10);
const frame = Buffer.alloc(960 * 4);
for (let i = 0; i < 960; i++) { frame.writeInt16LE(1000, i * 4); frame.writeInt16LE(1000, i * 4 + 2); }
buf.addPcm('a', frame);
buf.addPcm('b', frame);
const clip = buf.toWav(2);
assert.equal(clip.hasAudio, true);
assert.equal(clip.wav.length, 44 + 2 * 24000 * 2);
assert.equal(clip.wav.toString('ascii', 0, 4), 'RIFF');
assert.equal(new VoiceBuffer(10).toWav(1).hasAudio, false);
const mixed = [...buf.slots.values()][0][0];
assert.equal(mixed, 2000, 'two speakers should be summed');

// Save vote: strictly more than half.
const { votesNeeded, tally } = require('../src/utils/vote');
assert.deepEqual([1, 2, 5, 6].map(votesNeeded), [1, 2, 3, 4]);
assert.equal(tally(6, 3, 0), 'pending');
assert.equal(tally(6, 4, 0), 'passed');
assert.equal(tally(6, 0, 2), 'pending');
assert.equal(tally(6, 0, 3), 'failed');

const events = walk(path.join(__dirname, '..', 'src', 'events'));
for (const file of events) {
  const e = require(file);
  assert.ok(e.name && typeof e.execute === 'function', `bad event: ${file}`);
}

process.env.DISCORD_TOKEN = 'MTU3NzEwODc3MDk0MzY2ODI4NA.x.y';
delete process.env.CLIENT_ID;
assert.equal(require('../src/config').load().clientId, '1577108770943668284');

console.log(`OK: ${commands.size} commands, ${events.length} events, config parsing.`);
