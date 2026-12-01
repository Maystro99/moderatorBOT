'use strict';

const path = require('node:path');
const { walk } = require('../utils/loader');
const logger = require('../utils/logger');

const EVENTS_DIR = path.join(__dirname, '..', 'events');

/** Load every file in src/events. Each exports { name, once?, execute(...args, client) }. */
function loadEvents(client) {
  for (const file of walk(EVENTS_DIR)) {
    try {
      const event = require(file);
      if (!event?.name || typeof event.execute !== 'function') {
        logger.warn(`Skipping event ${path.basename(file)}: missing "name" or "execute".`);
        continue;
      }
      const run = async (...args) => {
        try {
          await event.execute(...args, client);
        } catch (err) {
          logger.error(`Error in event "${event.name}":`, err);
        }
      };
      if (event.once) client.once(event.name, run);
      else client.on(event.name, run);
    } catch (err) {
      logger.error(`Failed to load event ${file}:`, err);
    }
  }
}

module.exports = { loadEvents };
