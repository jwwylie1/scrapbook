const router = require('express').Router();
const Restaurant = require('../models/Restaurant');
const { parseMedia, destroyMedia, destroyAll } = require('../media');

const MAX_MEDIA = 10; // keep in sync with frontend/src/media.js

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.visitedBy === 'Both') {
      filter.$or = [{ visitedBy: 'Both' }, { visitedBy: { $exists: false } }, { visitedBy: null }];
    } else if (req.query.visitedBy === 'Jonathan') {
      filter.$or = [{ visitedBy: 'Jonathan' }, { visitedBy: 'Both' }, { visitedBy: { $exists: false } }, { visitedBy: null }];
    } else if (req.query.visitedBy === 'Panayiota') {
      filter.$or = [{ visitedBy: 'Panayiota' }, { visitedBy: 'Both' }, { visitedBy: { $exists: false } }, { visitedBy: null }];
    }
    const restaurants = await Restaurant.find(filter).sort({ createdAt: -1 });
    res.json(restaurants);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.get('/count', async (req, res) => {
  try {
    const count = await Restaurant.countDocuments();
    res.json({ count });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, cuisine, city, state, country, address, lat, lng, dateVisited, timesVisited, taste, value, vibe, service, notes, addedBy, visitedBy } = req.body;
    const photos = parseMedia(req.body.photos, 0, MAX_MEDIA);
    const restaurant = await Restaurant.create({
      name, cuisine, notes, addedBy, visitedBy: visitedBy || 'Both',
      dateVisited: dateVisited || undefined,
      timesVisited: timesVisited ? +timesVisited : 1,
      location: { city, state, country, address, lat: lat ? +lat : undefined, lng: lng ? +lng : undefined },
      photos,
      ratings: {
        taste: taste ? +taste : undefined,
        value: value ? +value : undefined,
        vibe: vibe ? +vibe : undefined,
        service: service ? +service : undefined
      }
    });
    res.status(201).json(restaurant);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const r = await Restaurant.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found' });
    const fields = ['name', 'cuisine', 'notes', 'visitedBy'];
    fields.forEach(f => { if (req.body[f] !== undefined) r[f] = req.body[f]; });
    if (req.body.city !== undefined) r.location.city = req.body.city;
    if (req.body.state !== undefined) r.location.state = req.body.state;
    if (req.body.country !== undefined) r.location.country = req.body.country;
    if (req.body.address !== undefined) r.location.address = req.body.address;
    if (req.body.dateVisited) r.dateVisited = req.body.dateVisited;
    if (req.body.timesVisited !== undefined) r.timesVisited = +req.body.timesVisited;
    ['taste', 'value', 'vibe', 'service'].forEach(k => {
      if (req.body[k] !== undefined) r.ratings[k] = +req.body[k];
    });
    r.photos.push(...parseMedia(req.body.photos, r.photos.length, MAX_MEDIA));
    await r.save();
    res.json(r);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.delete('/:id/photos/:publicId', async (req, res) => {
  try {
    const r = await Restaurant.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found' });
    const pid = decodeURIComponent(req.params.publicId);
    const photo = r.photos.find(p => p.publicId === pid);
    if (!photo) return res.status(404).json({ error: 'Photo not found' });
    await destroyMedia(photo);
    r.photos = r.photos.filter(p => p.publicId !== pid);
    await r.save();
    res.json(r);
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await Restaurant.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found' });
    await destroyAll(r.photos);
    await r.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
});

module.exports = router;
