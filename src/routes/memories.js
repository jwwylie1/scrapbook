const router = require('express').Router();
const Memory = require('../models/Memory');
const { upload, cloudinary } = require('../middleware/upload');

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.country) filter['location.country'] = req.query.country;
    if (req.query.state) filter['location.state'] = req.query.state;
    if (req.query.city) filter['location.city'] = req.query.city;
    const memories = await Memory.find(filter).sort({ date: -1 });
    res.json(memories);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const memories = await Memory.find({}, 'location');
    const countries = new Set();
    const states = new Set();
    const cities = new Set();
    memories.forEach(m => {
      if (m.location?.country) countries.add(m.location.country);
      if (m.location?.state) states.add(m.location.state);
      if (m.location?.city) cities.add(m.location.city);
    });
    res.json({
      countries: countries.size,
      countryList: [...countries].sort(),
      states: states.size,
      stateList: [...states].sort(),
      cities: cities.size,
      cityList: [...cities].sort()
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/', upload.array('photos', 20), async (req, res) => {
  try {
    const { title, date, city, state, country, lat, lng, createdBy } = req.body;
    const photos = (req.files || []).map(f => ({ url: f.path, publicId: f.filename }));
    const memory = await Memory.create({
      title, date, createdBy,
      photos,
      location: { city, state, country, lat: +lat || undefined, lng: +lng || undefined }
    });
    res.status(201).json(memory);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/:id', upload.array('photos', 20), async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    const { title, date, city, state, country, lat, lng } = req.body;
    if (title) memory.title = title;
    if (date) memory.date = date;
    if (city !== undefined) memory.location.city = city;
    if (state !== undefined) memory.location.state = state;
    if (country !== undefined) memory.location.country = country;
    if (lat) memory.location.lat = +lat;
    if (lng) memory.location.lng = +lng;
    if (req.files?.length) {
      const newPhotos = req.files.map(f => ({ url: f.path, publicId: f.filename }));
      memory.photos.push(...newPhotos);
    }
    await memory.save();
    res.json(memory);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id/photos/:publicId', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    const pid = decodeURIComponent(req.params.publicId);
    await cloudinary.uploader.destroy(pid);
    memory.photos = memory.photos.filter(p => p.publicId !== pid);
    await memory.save();
    res.json(memory);
  } catch (e) {
    res.status(500).json({ error: e.message });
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
    res.status(500).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const memory = await Memory.findById(req.params.id);
    if (!memory) return res.status(404).json({ error: 'Not found' });
    for (const p of memory.photos) {
      await cloudinary.uploader.destroy(p.publicId).catch(() => {});
    }
    await memory.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
