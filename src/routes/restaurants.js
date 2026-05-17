const router = require('express').Router();
const Restaurant = require('../models/Restaurant');
const { upload, cloudinary } = require('../middleware/upload');

router.get('/', async (req, res) => {
  try {
    const restaurants = await Restaurant.find().sort({ createdAt: -1 });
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
    const { name, cuisine, city, state, country, address, dateVisited, taste, value, vibe, service, notes, addedBy } = req.body;
    const photos = (req.files || []).map(f => ({ url: f.path, publicId: f.filename }));
    const restaurant = await Restaurant.create({
      name, cuisine, notes, addedBy,
      dateVisited: dateVisited || undefined,
      location: { city, state, country, address },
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
    const fields = ['name', 'cuisine', 'notes'];
    fields.forEach(f => { if (req.body[f] !== undefined) r[f] = req.body[f]; });
    if (req.body.city !== undefined) r.location.city = req.body.city;
    if (req.body.state !== undefined) r.location.state = req.body.state;
    if (req.body.country !== undefined) r.location.country = req.body.country;
    if (req.body.address !== undefined) r.location.address = req.body.address;
    if (req.body.dateVisited) r.dateVisited = req.body.dateVisited;
    ['taste', 'value', 'vibe', 'service'].forEach(k => {
      if (req.body[k] !== undefined) r.ratings[k] = +req.body[k];
    });
    if (req.files?.length) {
      r.photos.push(...req.files.map(f => ({ url: f.path, publicId: f.filename })));
    }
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
