const cloudinary = require('cloudinary').v2;

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const FOLDER = 'jonayota';

cloudinary.config({
  cloud_name: CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Used by both models. Photos saved before videos were supported have only url and publicId.
const mediaFields = {
  url: String,
  publicId: String,
  resourceType: { type: String, enum: ['image', 'video'], default: 'image' },
  format: String,
  width: Number,
  height: Number,
  bytes: Number,
  addedBy: { type: String, enum: ['Jonathan', 'Panayiota'] }
};

// Approves one direct browser-to-Cloudinary upload (valid for an hour).
// No transformation is set, so Cloudinary keeps the original file.
function signUpload(req, res) {
  const params = { folder: FOLDER, timestamp: Math.floor(Date.now() / 1000) };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);
  res.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`,
    fields: { ...params, api_key: process.env.CLOUDINARY_API_KEY, signature }
  });
}

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

// Turns the upload details sent by the browser into documents to store
function parseMedia(input, existingCount, max) {
  if (input === undefined) return [];
  if (!Array.isArray(input)) throw badRequest('photos must be a list');
  if (existingCount + input.length > max) throw badRequest(`Limit is ${max} photos and videos`);
  return input.map(m => {
    const valid = m && ['image', 'video'].includes(m.resourceType)
      && /^[\w/-]+$/.test(m.publicId) && /^\w+$/.test(m.format) && /^\d+$/.test(m.version);
    if (!valid) throw badRequest('Invalid photo or video');
    return {
      url: `https://res.cloudinary.com/${CLOUD_NAME}/${m.resourceType}/upload/v${m.version}/${m.publicId}.${m.format}`,
      publicId: m.publicId,
      resourceType: m.resourceType,
      format: m.format,
      width: m.width,
      height: m.height,
      bytes: m.bytes,
      addedBy: ['Jonathan', 'Panayiota'].includes(m.addedBy) ? m.addedBy : undefined
    };
  });
}

function destroyMedia(item) {
  return cloudinary.uploader.destroy(item.publicId, {
    resource_type: item.resourceType || 'image',
    invalidate: true
  });
}

async function destroyAll(items) {
  for (let i = 0; i < items.length; i += 10) {
    await Promise.allSettled(items.slice(i, i + 10).map(destroyMedia));
  }
}

module.exports = { mediaFields, signUpload, parseMedia, destroyMedia, destroyAll };
