'use strict';

/**
 * In-memory rolling audio buffer for a voice channel.
 *
 * Incoming audio (48 kHz, 16-bit, stereo PCM, 20 ms per packet) from every
 * speaker is mixed into one mono timeline of 20 ms "slots" indexed by wall-clock
 * time. Only the last `maxSeconds` are kept; nothing is written to disk until
 * someone explicitly saves a clip.
 */

const SLOT_MS = 20;
const SLOTS_PER_SECOND = 1000 / SLOT_MS; // 50
const SAMPLES_PER_SLOT = 960; // 48 kHz * 20 ms (per channel)
const SOURCE_RATE = 48000;
const OUTPUT_RATE = 24000; // saved clips are downsampled to keep files small
const OUTPUT_BYTES_PER_SECOND = OUTPUT_RATE * 2; // mono, 16-bit

class VoiceBuffer {
  constructor(maxSeconds = 300) {
    this.maxSlots = maxSeconds * SLOTS_PER_SECOND;
    this.maxSeconds = maxSeconds;
    this.slots = new Map(); // slot index -> Int16Array(960) mono
    this.nextSlotByUser = new Map(); // userId -> next free slot for that user
  }

  static slotNow() {
    return Math.floor(Date.now() / SLOT_MS);
  }

  /** Add a chunk of stereo s16le PCM (one or more 20 ms frames) from a user. */
  addPcm(userId, pcm) {
    const frameBytes = SAMPLES_PER_SLOT * 2 * 2;
    const now = VoiceBuffer.slotNow();
    for (let offset = 0; offset + frameBytes <= pcm.length; offset += frameBytes) {
      // Keep one user's consecutive packets contiguous even if they arrive in a burst.
      const slot = Math.max(now, this.nextSlotByUser.get(userId) ?? 0);
      this.nextSlotByUser.set(userId, slot + 1);

      let mixed = this.slots.get(slot);
      if (!mixed) {
        mixed = new Int16Array(SAMPLES_PER_SLOT);
        this.slots.set(slot, mixed);
      }
      for (let i = 0; i < SAMPLES_PER_SLOT; i++) {
        const left = pcm.readInt16LE(offset + i * 4);
        const right = pcm.readInt16LE(offset + i * 4 + 2);
        const value = mixed[i] + ((left + right) >> 1);
        mixed[i] = value > 32767 ? 32767 : value < -32768 ? -32768 : value;
      }
    }
    this.prune(now);
  }

  prune(now = VoiceBuffer.slotNow()) {
    const oldest = now - this.maxSlots;
    for (const slot of this.slots.keys()) {
      if (slot < oldest) this.slots.delete(slot);
    }
  }

  clear() {
    this.slots.clear();
    this.nextSlotByUser.clear();
  }

  /** Render the last `seconds` as a mono 24 kHz 16-bit WAV file. */
  toWav(seconds) {
    const total = Math.min(seconds, this.maxSeconds);
    const end = VoiceBuffer.slotNow() + 1; // include the slot currently being filled
    const start = end - total * SLOTS_PER_SECOND;
    const factor = SOURCE_RATE / OUTPUT_RATE; // 2
    const outSamples = (total * SOURCE_RATE) / factor;
    const data = Buffer.alloc(outSamples * 2);
    let hasAudio = false;

    for (let s = 0; s < total * SLOTS_PER_SECOND; s++) {
      const slot = this.slots.get(start + s);
      if (!slot) continue; // silence
      hasAudio = true;
      const base = (s * SAMPLES_PER_SLOT) / factor;
      for (let i = 0; i < SAMPLES_PER_SLOT; i += factor) {
        data.writeInt16LE((slot[i] + slot[i + 1]) >> 1, (base + i / factor) * 2);
      }
    }

    return { wav: wavFile(data, OUTPUT_RATE), hasAudio, seconds: total };
  }
}

function wavFile(pcm, sampleRate) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16); // fmt chunk size
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

module.exports = { VoiceBuffer, OUTPUT_BYTES_PER_SECOND };
