// Gets a photo under a size limit in the browser: lossless first, then lossy.

// Older iPhones can't make a canvas bigger than this
const SAFE_PIXELS = 16777216;
// Tried in order at full size; after that the photo is also scaled down until it fits
const QUALITIES = [0.95, 0.9, 0.85, 0.8, 0.7];

export const isGif = f => f.type === 'image/gif' || /\.gif$/i.test(f.name);

// JPEG and HEIC are already lossy, so storing their exact pixels would only make them bigger
const canTryLossless = f => /^image\/(png|bmp|x-ms-bmp|tiff)$/.test(f.type);

const toBlob = (canvas, type, quality) => new Promise(done => canvas.toBlob(done, type, quality));

const rename = (blob, name, ext) => new File([blob], name.replace(/\.\w+$/, '') + ext, { type: blob.type });

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const finish = fn => () => { URL.revokeObjectURL(url); fn(); };
    img.onload = finish(() => resolve(img));
    img.onerror = finish(() => reject(new Error("can't open image")));
    img.src = url;
  });
}

// Null when the browser can't handle a canvas this big. Some fail silently and leave it
// blank, so paint it and check that a pixel took.
function draw(img, scale, background) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  try {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (ctx.getImageData(0, 0, 1, 1).data[3] !== 255) return null;
    if (!background) ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch {
    return null;
  }
}

// Browsers differ on whether WebP at quality 1 is lossless, so look for the lossless marker
async function isLosslessWebp(blob) {
  if (blob?.type !== 'image/webp') return false;
  const bytes = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
  return String.fromCharCode(...bytes).includes('VP8L');
}

async function lossless(img, file, limit) {
  const canvas = draw(img, 1, false);
  if (!canvas) return null;
  const webp = await toBlob(canvas, 'image/webp', 1);
  if (webp?.size <= limit && await isLosslessWebp(webp)) return rename(webp, file.name, '.webp');
  const png = await toBlob(canvas, 'image/png');
  return png?.size <= limit ? rename(png, file.name, '.png') : null;
}

async function lossy(img, file, limit) {
  let scale = 1;
  let canvas = draw(img, scale, true);
  if (!canvas) {
    scale = Math.min(1, Math.sqrt(SAFE_PIXELS / (img.naturalWidth * img.naturalHeight)) * 0.999);
    canvas = draw(img, scale, true);
  }
  for (const quality of QUALITIES) {
    const blob = canvas && await toBlob(canvas, 'image/jpeg', quality);
    if (blob?.size <= limit) return rename(blob, file.name, '.jpg');
  }
  while (img.naturalWidth * scale > 100 && img.naturalHeight * scale > 100) {
    scale *= 0.8;
    canvas = draw(img, scale, true);
    const blob = canvas && await toBlob(canvas, 'image/jpeg', 0.8);
    if (blob?.size <= limit) return rename(blob, file.name, '.jpg');
  }
  throw new Error("can't shrink image");
}

async function shrink(file, limit) {
  const img = await loadImage(file);
  return (canTryLossless(file) && await lossless(img, file, limit)) || lossy(img, file, limit);
}

// One at a time: a photo or video being shrunk can take hundreds of MB of memory
let queue = Promise.resolve();
function inTurn(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

export const shrinkPhoto = (file, limit) => inTurn(() => shrink(file, limit));

export const shrinkVideo = (file, limit, onProgress) => inTurn(async () => {
  const video = await import('./shrinkVideo');
  return video.shrinkVideo(file, limit, onProgress);
});
