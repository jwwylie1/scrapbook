const crypto = require('crypto');

const PASSWORD = process.env.SITE_PASSWORD;
const SECRET = process.env.CLOUDINARY_API_SECRET;
if (!PASSWORD || !SECRET) {
  throw new Error('SITE_PASSWORD and CLOUDINARY_API_SECRET must be set');
}

const MAX_FAILURES = 20;
const WINDOW_MS = 15 * 60 * 1000;
let failures = 0;
let windowStart = Date.now();

// Depends on both values, so changing the password signs everyone out
const TOKEN = crypto.createHmac('sha256', SECRET).update(`jonayota:${PASSWORD}`).digest('hex');

function matches(input, expected) {
  const hash = s => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(hash(input), hash(expected));
}

function login(req, res) {
  if (Date.now() - windowStart > WINDOW_MS) {
    failures = 0;
    windowStart = Date.now();
  }
  // Shared by all visitors; people already signed in are unaffected
  if (failures >= MAX_FAILURES) {
    return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  }
  if (!matches(req.body?.password ?? '', PASSWORD)) {
    failures++;
    return res.status(401).json({ error: 'Wrong password' });
  }
  res.json({ token: TOKEN });
}

function requireAuth(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  if (!matches(token, TOKEN)) return res.status(401).json({ error: 'Not signed in' });
  next();
}

module.exports = { login, requireAuth };
