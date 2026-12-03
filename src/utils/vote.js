'use strict';

/** Yes votes needed to pass: strictly more than half (6 voters -> 4, 5 voters -> 3). */
const votesNeeded = (voters) => Math.floor(voters / 2) + 1;

/** Returns 'passed', 'failed' (can no longer pass) or 'pending'. */
function tally(voters, yes, no) {
  const needed = votesNeeded(voters);
  if (yes >= needed) return 'passed';
  if (voters - no < needed) return 'failed';
  return 'pending';
}

module.exports = { votesNeeded, tally };
