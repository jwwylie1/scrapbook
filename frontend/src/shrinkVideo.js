// Gets a video under a size limit in the browser, at its full length: lossless first, then lossy.
// Loaded only when needed, because Mediabunny is large.
import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality,
  canEncodeVideo, getFirstEncodableAudioCodec
} from 'mediabunny';

const AUDIO_BITRATE = 128000;  // only when the original audio can't be copied as it is
const MIN_VIDEO_BITRATE = 100000;
// Below roughly this many bits per pixel, a smaller picture looks better than a blocky one
const BITS_PER_PIXEL = 0.04;
// Longest sides to fall back to when the device can't encode the size we want
const FALLBACK_SIDES = [Infinity, 1920, 1280];
const MAX_TRIES = 4;

const even = n => Math.max(2, Math.round(n / 2) * 2); // H.264 needs even sizes

async function convert(input, options, name, onProgress) {
  const target = new BufferTarget();
  const conversion = await Conversion.init({
    input, output: new Output({ format: new Mp4OutputFormat(), target }), showWarnings: false, ...options
  });
  // Never drop the picture or sound. Extra tracks, like the iPhone's second (spatial) audio, may go.
  const has = type => conversion.utilizedTracks.some(t => t.type === type);
  if (!conversion.isValid || !has('video')) throw new Error("can't convert video");
  if (!has('audio') && await input.getPrimaryAudioTrack()) throw new Error("can't convert audio");
  if (options.copy?.mode === 'forced' && conversion.discardedTracks.length) return null;
  conversion.onProgress = onProgress;
  await conversion.execute();
  return new File([target.buffer], name.replace(/\.\w+$/, '') + '.mp4', { type: 'video/mp4' });
}

async function durationOf(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    return await input.computeDuration();
  } finally {
    input.dispose();
  }
}

// Same picture and sound in a new container, without any other data the file carried.
// Videos are already compressed, so this only helps those barely over the limit.
async function lossless(input, file, limit, tracks) {
  const mediaBytes = tracks.reduce((n, t) => n + t.bytes, 0);
  if (mediaBytes > limit) return null;
  try {
    const result = await convert(input, { copy: { mode: 'forced' } }, file.name);
    return result?.size <= limit ? result : null;
  } catch {
    return null; // the lossy step may still work
  }
}

// The largest size that suits the bitrate and that this device can encode
async function pickSize(video, fps, bitrate, shrinkArea) {
  const width = await video.getDisplayWidth();
  const height = await video.getDisplayHeight();
  const suits = Math.sqrt(bitrate / (width * height * fps * BITS_PER_PIXEL));
  for (const side of FALLBACK_SIDES) {
    const scale = Math.min(1, suits, side / Math.max(width, height)) * Math.sqrt(shrinkArea);
    const size = { width: even(width * scale), height: even(height * scale) };
    if (await canEncodeVideo('avc', { ...size, quality: new Quality({ bitrate }) })) return size;
  }
  throw new Error("can't encode video");
}

async function lossy(input, file, limit, tracks, duration, onProgress) {
  const video = tracks.find(t => t.track.type === 'video');
  const audio = tracks.find(t => t.track.type === 'audio');
  const audioCodec = audio && await getFirstEncodableAudioCodec(['aac', 'opus']);
  const copyAudio = audio && await audio.track.getCodec() === 'aac';
  const audioBitrate = !audio ? 0 : copyAudio ? audio.bitrate : AUDIO_BITRATE;

  let bitrate = Math.floor((limit * 0.95 * 8) / duration - audioBitrate);
  let shrinkArea = 1;
  for (let i = 0; i < MAX_TRIES && bitrate >= MIN_VIDEO_BITRATE; i++) {
    const size = await pickSize(video.track, video.fps, bitrate, shrinkArea);
    const result = await convert(input, {
      tracks: 'primary',
      video: { ...size, fit: 'fill', codec: 'avc', quality: new Quality({ bitrate }), forceTranscode: true },
      audio: copyAudio ? {} : { codec: audioCodec || undefined, quality: new Quality({ bitrate: AUDIO_BITRATE }) }
    }, file.name, onProgress);
    if (result.size <= limit) return result;
    // Encoders only aim for a bitrate. Aim lower after one near miss; after a big or
    // second one, the picture is too detailed for its size, so make it smaller too.
    const ratio = limit / result.size;
    bitrate = Math.floor(bitrate * Math.max(ratio, 0.8) * 0.93);
    if (ratio < 0.8 || i > 0) shrinkArea *= ratio * 0.93;
  }
  throw new Error("can't fit video");
}

export async function shrinkVideo(file, limit, onProgress) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  // Phones pause the work when the screen turns off
  const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const primary = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()].filter(Boolean);
    if (primary[0]?.type !== 'video') throw new Error('no video');
    const tracks = await Promise.all(primary.map(async track => {
      const stats = await track.computePacketStats();
      const length = await track.computeDuration() - await track.getFirstTimestamp();
      return { track, fps: stats.averagePacketRate, bitrate: stats.averageBitrate, bytes: stats.averageBitrate * length / 8 };
    }));
    const duration = await input.computeDuration(primary);
    const result = await lossless(input, file, limit, tracks)
      || await lossy(input, file, limit, tracks, duration, onProgress);
    // Better to refuse than to store a video with its end missing
    if (await durationOf(result) < duration - 0.5) throw new Error('video came out shorter');
    return result;
  } finally {
    input.dispose();
    wakeLock?.release().catch(() => {});
  }
}
