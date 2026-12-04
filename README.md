# Moderator Bot

A private Discord bot for friends, built with **Node.js 22**, **discord.js v14** and slash commands. No database or paid service required.

## Commands

| Command | Description |
| --- | --- |
| `/ping` | Bot latency |
| `/help` | List all commands |
| `/userinfo [user]` | Info about a user |
| `/serverinfo` | Info about the current server |
| `/avatar [user]` | Show a user's avatar |
| `/8ball <question>` | Ask the magic 8-ball |
| `/poll <question> [options]` | Reaction poll (up to 5 options, or yes/no) |
| `/roll [NdS]` | Roll dice, e.g. `2d6` |
| `/ban <user> [reason] [delete_days]` | Ban a user (mods only) |
| `/unban <user_id>` | Unban a user (mods only) |
| `/kick <user> [reason]` | Kick a member (mods only) |
| `/timeout <user> <minutes>` | Timeout a member, 0 removes (mods only) |
| `/purge <amount>` | Bulk delete messages (mods only) |
| `/role add|remove <user> <role>` | Give or remove a role (mods only) |
| `/role create <name> [color]` / `/role delete <role>` | Create or delete a role (mods only) |
| `/channel create <name> [type] [role] [role2] [role3] [category]` | Create a channel, private to the given roles if any (mods only) |
| `/channel delete <channel>` | Delete a channel (mods only) |
| `/channel lock|unlock [channel]` | Block or allow @everyone from sending messages (mods only) |
| `/voice join [channel]` / `/voice save <seconds>` / `/voice leave` | Keep a rolling in-memory buffer of a voice channel and save the last N seconds as a WAV to #saved-voice (anyone; saving needs a vote) |

### Welcome message

The bot says hello when a new member joins (bots are ignored). It posts in `WELCOME_CHANNEL_ID` if set,
otherwise in the server's system messages channel, and needs View Channel and Send Messages there.

### Moderation permissions

Moderation and management commands (`/ban`, `/kick`, `/role`, `/channel`, ...) only
work for members who have one of the roles listed in `MOD_ROLE_IDS`
(comma-separated role IDs in `.env` / your host's variables), or who are the
server owner. Having Discord's Administrator permission is not enough. They also respect role hierarchy: you can't act on
someone with an equal or higher role, and the bot's role must be above the
target's role. The bot needs the Ban/Kick/Moderate Members and Manage Messages
permissions.

### Voice clips

`/voice join` makes the bot join a voice channel (visibly) and post a notice there that audio is being buffered.
It keeps only the last 5 minutes **in memory**; nothing is stored until a clip is saved.

Anyone can use `/voice`. `/voice save <seconds>` opens a 60 second vote for the people in the voice channel,
and the clip is saved only if **more than half** of them vote yes (4 of 6, 3 of 5). People who do not vote count
against. The server owner saves without a vote. Members other than the owner can only use `join` and `leave`
for the voice channel they are in. If the bot is moved or disconnected, the buffer is discarded.

Clips are posted as a WAV to the text channel named **saved-voice** (created private to mod roles if missing).
They are mono 24 kHz and shortened automatically to fit the server's upload limit. The bot needs View Channel,
Connect and Attach Files, plus Manage Channels to create that channel.

## Project structure

```
src/
  index.js              entry point, graceful shutdown, optional health server
  deploy-commands.js    manual command registration (npm run deploy)
  config.js             environment loading and validation
  commands/<category>/  one file per slash command (auto-loaded)
  events/               one file per Discord event (auto-loaded)
  handlers/             command + event loaders, command registration
  utils/                logger, file walker
scripts/
  test.js               offline smoke tests (npm test)
  make-zip.js           builds dist/moderator-bot.zip (npm run zip)
```

### Adding a command

Create `src/commands/<category>/<name>.js`:

```js
const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('hello').setDescription('Say hello.'),
  cooldown: 3,                                    // optional, seconds
  guildOnly: true,                                // optional
  userPermissions: [PermissionFlagsBits.KickMembers], // optional
  botPermissions: [PermissionFlagsBits.SendMessages], // optional
  async execute(interaction, client) {
    await interaction.reply('Hello!');
  },
};
```

It is registered automatically on the next start and shows up in `/help`. Events work the same way in `src/events/`.

## Setup

1. Create an app at the [Discord Developer Portal](https://discord.com/developers/applications), add a **Bot**, and copy the token. On the same **Bot** page, enable **Server Members Intent** (the bot cannot log in without it).
2. Invite the bot: **OAuth2 > URL Generator**, scopes `bot` and `applications.commands`, then open the generated URL.
3. Locally:
   ```bash
   npm install
   cp .env.example .env     # then fill in DISCORD_TOKEN (CLIENT_ID is auto-detected from the token)
   npm test
   npm start
   ```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DISCORD_TOKEN` | yes | Bot token |
| `CLIENT_ID` | no | Application ID (derived from the token if omitted) |
| `GUILD_ID` | no | Register commands to one server instantly instead of globally (global can take up to ~1 hour) |
| `WELCOME_CHANNEL_ID` | no | Channel for welcome messages (default: system messages channel) |
| `LOG_LEVEL` | no | `debug`, `info`, `warn`, `error` |
| `PORT` | no | If the host assigns a port, a tiny health endpoint (`/`) starts on it |

Commands are re-registered automatically on every start; `npm run deploy` does it without starting the bot.

## Security

- The token only lives in environment variables. `.env` is git-ignored and excluded from the ZIP.
- If a token is ever pasted anywhere public or in chat, **reset it** in the Developer Portal (Bot > Reset Token).

## Deployment (Quaxly or any Node host)

Use these settings on the host:

- **Runtime:** Node.js 22
- **Install command:** `npm install` (or `npm ci`)
- **Start command:** `npm start` (runs `node src/index.js`)
- **Environment variables:** set `DISCORD_TOKEN` (and optionally `CLIENT_ID`, `GUILD_ID`) in the host's dashboard. Never upload `.env`.

### Option A: deploy from GitHub

Connect your GitHub repo in the host's dashboard, choose this repository, and apply the settings above.

### Option B: upload a ZIP

```bash
npm run zip
```

This creates `dist/moderator-bot.zip` containing only `src/`, `package.json`, `package-lock.json`, `.env.example` and this README. Upload it, set the environment variables, and set the start command to `npm start`.

### If the host needs an open port

Set/keep the `PORT` variable the host provides; the bot answers `200 OK` on it so health checks pass.

### Troubleshooting

- **Missing required environment variable**: set `DISCORD_TOKEN` on the host.
- **Slash commands don't appear**: global commands can take up to an hour; set `GUILD_ID` for instant updates. Make sure the invite included `applications.commands`.
- **Disallowed intents / invalid token**: reset the token and update the env var.
