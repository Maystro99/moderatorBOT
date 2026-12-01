'use strict';

// Offline smoke tests: no network or token needed.
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadCommands } = require('../src/handlers/commandHandler');
const { walk } = require('../src/utils/loader');

const commands = loadCommands();
for (const name of ['ping', 'help', 'userinfo', 'serverinfo', 'avatar', '8ball', 'poll', 'roll', 'ban', 'unban', 'kick', 'timeout', 'purge', 'role', 'channel']) {
  assert.ok(commands.has(name), `command missing: ${name}`);
}
for (const cmd of commands.values()) {
  const json = cmd.data.toJSON();
  assert.ok(json.description && json.description.length <= 100, `bad description: ${json.name}`);
  assert.equal(typeof cmd.execute, 'function');
}

const events = walk(path.join(__dirname, '..', 'src', 'events'));
for (const file of events) {
  const e = require(file);
  assert.ok(e.name && typeof e.execute === 'function', `bad event: ${file}`);
}

process.env.DISCORD_TOKEN = 'MTU3NzEwODc3MDk0MzY2ODI4NA.x.y';
delete process.env.CLIENT_ID;
assert.equal(require('../src/config').load().clientId, '1577108770943668284');

console.log(`OK: ${commands.size} commands, ${events.length} events, config parsing.`);
