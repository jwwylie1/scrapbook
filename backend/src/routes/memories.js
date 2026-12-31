const router = require('express').Router();
const Memory = require('../models/Memory');
const { parseMedia, destroyMedia, destroyAll } = require('../media');

const MAX_MEDIA = 200; // keep in sync with frontend/src/media.js

// Cleans the list sent by the browser and drops rows left blank. There is no limit on how many.
function parseLocations(input) {
  if (!Array.isArray(input)) throw Object.assign(new Error('locations must be a list'), { status: 400 });
  const text = v => (typeof v === 'string' && v.trim()) || undefined;
  return input.map(l => {
    const pinned = Number.isFinite(l?.lat) && Number.isFinite(l?.lng);
    return {
      place: text(l?.place), city: text(l?.city), state: text(l?.state), country: text(l?.country),
      lat: pinned ? l.lat : undefined, lng: pinned ? l.lng : undefined
    };
  }).filter(l => Object.values(l).some(v => v !== undefined));
}

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.country) filter['locations.country'] = req.query.country;
    if (req.query.state) filter['locations.state'] = req.query.state;
    if (req.query.city) filter['locations.city'] = req.query.city;
    if (req.query.place) filter['locations.place'] = req.query.place;
    const memories = await Memory.find(filter).sort({ date: -1 });
    res.json(memories);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const memories = await Memory.find({}, 'locations');
    const countries = new Set();
    const states = new Set();
    const cities = new Set();
    const places = new Set();
    memories.flatMap(m => m.locations).forEach(l => {
      if (l.country) countries.add(l.country);
      if (l.state) states.add(l.state);
      if (l.city) cities.add(l.city);
      if (l.place) places.add(l.place);
    });
    res.json({
      countries: countries.size,
      countryList: [...countries].sort(),
      states: states.size,
      stateList: [...states].sort(),
      cities: cities.size,
      cityList: [...cities].sort(),
      placeList: [...places].sort()
    });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, date, locations = [], createdBy } = req.body;
    const photos = parseMedia(req.body.photos, 0, MAX_MEDIA);
    const memory = await Memory.create({
      title, date, createdBy,
      photos,
      locations: parseLocations(locations)
    });
    res.status(201).json(memory);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    const { title, date, locations, coverIndex } = req.body;
    if (title) memory.title = title;
    if (date) memory.date = date;
    if (locations !== undefined) memory.locations = parseLocations(locations);
    memory.photos.push(...parseMedia(req.body.photos, memory.photos.length, MAX_MEDIA));
    if (coverIndex !== undefined) {
      if (!Number.isInteger(coverIndex) || coverIndex < 0 || coverIndex >= Math.max(memory.photos.length, 1)) {
        return res.status(400).json({ error: 'Invalid cover photo' });
      }
      memory.coverIndex = coverIndex;
    }
    await memory.save();
    res.json(memory);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.delete('/:id/photos/:publicId', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    const pid = decodeURIComponent(req.params.publicId);
    const index = memory.photos.findIndex(p => p.publicId === pid);
    if (index === -1) return res.status(404).json({ error: 'Photo not found' });
    await destroyMedia(memory.photos[index]);
    // Keep the same cover when an earlier photo goes; back to the first if the cover itself goes
    if (index === memory.coverIndex) memory.coverIndex = 0;
    else if (index < memory.coverIndex) memory.coverIndex -= 1;
    memory.photos = memory.photos.filter(p => p.publicId !== pid);
    await memory.save();
    res.json(memory);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.post('/:id/comments', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    memory.comments.push({ author: req.body.author, text: req.body.text });
    await memory.save();
    res.json(memory);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    await destroyAll(memory.photos);
    await memory.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

module.exports = router;
