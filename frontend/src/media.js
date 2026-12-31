import axios from 'axios';
import { getUploadSignature } from './api';
import { isGif, shrinkPhoto, shrinkVideo } from './shrink';

export const MAX_MEMORY_MEDIA = 200;     // keep in sync with backend/src/routes/memories.js
export const MAX_RESTAURANT_MEDIA = 10;  // keep in sync with backend/src/routes/restaurants.js

// Cloudinary Free plan limits
const MB = 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * MB;
const MAX_VIDEO_BYTES = 100 * MB;
const MAX_VIDEO_TRANSFORM_BYTES = 40 * MB;
const PARALLEL_UPLOADS = 3;

const isVideoFile = f => f.type.startsWith('video/') || /\.(mov|mp4|m4v|webm)$/i.test(f.name);
export const isVideo = m => m.resourceType === 'video';

// Splits picked files into items ready to preview and a message about any left out.
// Files over the limit are shrunk when uploaded, except GIFs, which would lose their animation.
export function pickFiles(fileList, room) {
  const problems = [];
  const ok = Array.from(fileList).filter(f => {
    if (f.size <= MAX_IMAGE_BYTES || !isGif(f)) return true;
    problems.push(`${f.name} is ${(f.size / MB).toFixed(1)} MB (limit 10 MB per GIF).`);
    return false;
  });
  if (ok.length > room) problems.push(`Only ${room} more can be added, so ${ok.length - room} were left out.`);
  return {
    items: ok.slice(0, room).map(file => ({ file, video: isVideoFile(file), preview: URL.createObjectURL(file) })),
    problem: problems.join(' ')
  };
}

async function uploadOne(item, onBytes, onShrink) {
  const limit = item.video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (item.file.size > limit) {
    try {
      item.file = item.video
        ? await shrinkVideo(item.file, limit, done => onShrink(`Shrinking video ${Math.floor(done * 100)}%…`))
        : await shrinkPhoto(item.file, limit);
    } catch (e) {
      console.error(e);
      throw Object.assign(new Error(), { cantShrink: item.video ? 'video' : 'photo' });
    } finally {
      onShrink(null);
    }
  }
  const { data } = await getUploadSignature();
  const fd = new FormData();
  Object.entries(data.fields).forEach(([k, v]) => fd.append(k, v));
  fd.append('file', item.file);
  // Plain axios: the site's login token must not be sent to Cloudinary
  const { data: r } = await axios.post(data.uploadUrl, fd, { onUploadProgress: e => onBytes(e.loaded) });
  return {
    publicId: r.public_id, version: r.version, format: r.format, resourceType: r.resource_type,
    width: r.width, height: r.height, bytes: r.bytes
  };
}

// Finished uploads are remembered on each item, so saving again after a failure only sends the rest
// Calls onProgress with text to show, such as "Uploading 40%…"
export async function uploadAll(items, user, onProgress) {
  let shrinking = null; // shown instead of the upload percentage, being the slower part
  const sent = items.map(i => (i.uploaded ? i.file.size : 0));
  const report = (idx, bytes) => {
    sent[idx] = Math.min(bytes, items[idx].file.size);
    const total = items.reduce((n, i) => n + i.file.size, 0) || 1; // changes when a photo is shrunk
    onProgress(shrinking || `Uploading ${Math.floor((sent.reduce((a, b) => a + b, 0) / total) * 100)}%…`);
  };
  const showShrinking = idx => text => { shrinking = text; report(idx, 0); };
  let next = 0;
  let failed = null;
  async function worker() {
    while (next < items.length && !failed) {
      const idx = next++;
      const item = items[idx];
      if (item.uploaded) continue;
      try {
        item.uploaded = await uploadOne(item, b => report(idx, b), showShrinking(idx));
      } catch (e) {
        failed = failed || Object.assign(e, { fileName: item.file.name });
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker));
  if (failed) throw failed;
  return items.map(i => ({ ...i.uploaded, addedBy: user }));
}

export function saveError(e) {
  if (e.cantShrink === 'video') return `${e.fileName} is over 100 MB and this browser couldn't shrink it. Remove it, or try again in an up-to-date Chrome or Safari.`;
  if (e.cantShrink) return `${e.fileName} is over 10 MB and this browser couldn't shrink it. Remove it, or add a JPEG copy instead.`;
  const reason = e.response?.data?.error?.message || e.response?.data?.error || 'Connection problem.';
  return e.fileName
    ? `Couldn't upload ${e.fileName}: ${reason} Save again to retry; finished uploads are kept.`
    : `Couldn't save: ${reason}`;
}

const transform = (url, t) => url.replace('/upload/', `/upload/${t}/`);
const SIZES = { medium: 'c_limit,h_1000,w_1000', large: 'c_limit,h_2048,w_2048' };

// How much each person added, such as ["3 photos by Jonathan"]. People who added none are left out.
export function addedByLabels(list) {
  return ['Jonathan', 'Panayiota'].flatMap(name => {
    const added = list.filter(m => m.addedBy === name);
    if (!added.length) return [];
    const videos = added.filter(isVideo).length;
    const noun = !videos ? 'photo' : videos === added.length ? 'video' : 'photos & video';
    return `${added.length} ${noun}${added.length === 1 ? '' : 's'} by ${name}`;
  });
}

// Still image for display. Null when Cloudinary can't make one (large videos).
export function imageUrl(m, size = 'medium') {
  if (!isVideo(m)) return transform(m.url, `${SIZES[size]}/f_auto,q_auto`);
  if (m.bytes > MAX_VIDEO_TRANSFORM_BYTES) return null;
  return transform(m.url, `${SIZES[size]},so_0/q_auto`).replace(/\.\w+$/, '.jpg');
}

// H.264 copy for browsers that can't play the original (such as iPhone HEVC)
export function compatibleVideoUrl(m) {
  if (m.bytes > MAX_VIDEO_TRANSFORM_BYTES) return null;
  return transform(m.url, 'c_limit,h_1280,w_1280/q_auto,vc_h264').replace(/\.\w+$/, '.mp4');
}

// Every pixel, in a format browsers can open
export function fullSizeUrl(m) {
  return /^hei[cf]$/i.test(m.format || '') ? transform(m.url, 'q_95').replace(/\.\w+$/, '.jpg') : m.url;
}

// Without an index (restaurants), or when the chosen video has no still, uses the first photo.
export function coverUrl(list, index) {
  if (!list?.length) return null;
  const chosen = list[index] && imageUrl(list[index]);
  return chosen || imageUrl(list.find(m => !isVideo(m)) || list[0]);
}

// Saves the exact stored file
export async function downloadOriginal(m) {
  const { data } = await axios.get(m.url, { responseType: 'blob' });
  const href = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = href;
  a.download = m.url.split('/').pop();
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}
