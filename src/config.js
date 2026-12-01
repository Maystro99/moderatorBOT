'use strict';

require('dotenv').config({ quiet: true });

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name} (see .env.example)`);
  }
  return value;
}

/** Discord bot tokens begin with the base64-encoded application ID. */
function clientIdFromToken(token) {
  try {
    const id = Buffer.from(token.split('.')[0], 'base64').toString('utf8');
    return /^\d{17,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function load() {
  const token = required('DISCORD_TOKEN');
  const clientId = process.env.CLIENT_ID?.trim() || clientIdFromToken(token);
  if (!clientId) throw new Error('Missing CLIENT_ID (see .env.example)');
  return {
    token,
    clientId,
    guildId: process.env.GUILD_ID?.trim() || null,
    port: process.env.PORT ? Number(process.env.PORT) : null,
  };
}

module.exports = { load };
