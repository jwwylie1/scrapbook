const router = require('express').Router();
const Restaurant = require('../models/Restaurant');
const { upload, uploadFiles, cloudinary } = require('../middleware/upload');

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
    res.status(500).json({ error: e.message });
  }
});

router.get('/count', async (req, res) => {
  try {
    const count = await Restaurant.countDocuments();
    res.json({ count });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/', upload.array('photos', 10), async (req, res) => {
  try {
    const { name, cuisine, city, state, country, address, lat, lng, dateVisited, timesVisited, taste, value, vibe, service, notes, addedBy, visitedBy } = req.body;
    const photos = await uploadFiles(req.files);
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
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', upload.array('photos', 10), async (req, res) => {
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
    if (req.files?.length) {
      r.photos.push(...(await uploadFiles(req.files)));
    }
    await r.save();
    res.json(r);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id/photos/:publicId', async (req, res) => {
  try {
    const r = await Restaurant.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found' });
    const pid = decodeURIComponent(req.params.publicId);
    await cloudinary.uploader.destroy(pid).catch(() => {});
    r.photos = r.photos.filter(p => p.publicId !== pid);
    await r.save();
    res.json(r);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const r = await Restaurant.findById(req.params.id);
    if (!r) return res.status(404).json({ error: 'Not found' });
    for (const p of r.photos) {
      await cloudinary.uploader.destroy(p.publicId).catch(() => {});
    }
    await r.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
