const multer = require('multer');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Store in memory, upload manually to Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }
});

async function uploadToCloudinary(buffer, mimetype) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'jonayota',
        resource_type: 'image',
        transformation: [{ width: 1920, height: 1920, crop: 'limit', quality: 'auto' }]
      },
      (err, result) => err ? reject(err) : resolve({ url: result.secure_url, publicId: result.public_id })
    );
    stream.end(buffer);
  });
}

async function uploadFiles(files) {
  if (!files?.length) return [];
  return Promise.all(files.map(f => uploadToCloudinary(f.buffer, f.mimetype)));
}

module.exports = { upload, uploadFiles, cloudinary };
