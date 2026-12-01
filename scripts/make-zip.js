'use strict';

// Builds dist/moderator-bot.zip with only the files needed to run (no .env, no node_modules).
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const zip = path.join(dist, 'moderator-bot.zip');
const items = ['src', 'package.json', 'package-lock.json', '.env.example', 'README.md'];

fs.mkdirSync(dist, { recursive: true });
fs.rmSync(zip, { force: true });

// bsdtar (built into Windows 10+/macOS) writes portable zips with forward slashes; Info-ZIP as fallback.
try {
  execFileSync('tar', ['-a', '-cf', path.relative(root, zip), ...items], { cwd: root, stdio: 'inherit' });
} catch {
  execFileSync('zip', ['-r', path.relative(root, zip), ...items], { cwd: root, stdio: 'inherit' });
}
console.log(`Created ${zip}`);
