'use strict';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function threshold() {
  return LEVELS[(process.env.LOG_LEVEL || 'info').toLowerCase()] ?? LEVELS.info;
}

function format(value) {
  return value instanceof Error ? value.stack || value.message : String(value);
}

function log(level, ...args) {
  if (LEVELS[level] < threshold()) return;
  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${args
    .map((a) => (typeof a === 'string' ? a : format(a)))
    .join(' ')}`;
  const out = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  out(line);
}

module.exports = {
  debug: (...a) => log('debug', ...a),
  info: (...a) => log('info', ...a),
  warn: (...a) => log('warn', ...a),
  error: (...a) => log('error', ...a),
};
