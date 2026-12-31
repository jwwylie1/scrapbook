const router = require('express').Router();
const Memory = require('../models/Memory');
const { parseMedia, destroyMedia, destroyAll } = require('../media');

const MAX_MEDIA = 200; // keep in sync with frontend/src/media.js

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.country) filter['location.country'] = req.query.country;
    if (req.query.state) filter['location.state'] = req.query.state;
    if (req.query.city) filter['location.city'] = req.query.city;
    if (req.query.place) filter['location.place'] = req.query.place;
    const memories = await Memory.find(filter).sort({ date: -1 });
    res.json(memories);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const memories = await Memory.find({}, 'location');
    const countries = new Set();
    const states = new Set();
    const cities = new Set();
    const places = new Set();
    memories.forEach(m => {
      if (m.location?.country) countries.add(m.location.country);
      if (m.location?.state) states.add(m.location.state);
      if (m.location?.city) cities.add(m.location.city);
      if (m.location?.place) places.add(m.location.place);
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
    const { title, date, place, city, state, country, lat, lng, createdBy } = req.body;
    const photos = parseMedia(req.body.photos, 0, MAX_MEDIA);
    const memory = await Memory.create({
      title, date, createdBy,
      photos,
      location: { place: place?.trim(), city, state, country, lat: +lat || undefined, lng: +lng || undefined }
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
    const { title, date, place, city, state, country, lat, lng } = req.body;
    if (title) memory.title = title;
    if (date) memory.date = date;
    if (place !== undefined) memory.location.place = place.trim();
    if (city !== undefined) memory.location.city = city;
    if (state !== undefined) memory.location.state = state;
    if (country !== undefined) memory.location.country = country;
    if (lat) memory.location.lat = +lat;
    if (lng) memory.location.lng = +lng;
    memory.photos.push(...parseMedia(req.body.photos, memory.photos.length, MAX_MEDIA));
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
    const photo = memory.photos.find(p => p.publicId === pid);
    if (!photo) return res.status(404).json({ error: 'Photo not found' });
    await destroyMedia(photo);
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
