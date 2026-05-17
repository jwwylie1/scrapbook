const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
  taste: { type: Number, min: 1, max: 10 },
  value: { type: Number, min: 1, max: 10 },
  vibe: { type: Number, min: 1, max: 10 },
  service: { type: Number, min: 1, max: 10 }
});

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true },
  cuisine: String,
  location: {
    city: String,
    state: String,
    lat: Number,
    lng: Number,
    country: String,
    address: String
  },
  dateVisited: Date,
  timesVisited: { type: Number, default: 1 },
  ratings: ratingSchema,
  notes: String,
  photos: [{ url: String, publicId: String }],
  addedBy: { type: String, enum: ['Jonathan', 'Panayiota'], required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

restaurantSchema.virtual('overallScore').get(function () {
  const r = this.ratings;
  if (!r || !r.taste) return null;
  const scores = [r.taste, r.value, r.vibe, r.service].filter(Boolean);
  return scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null;
});

restaurantSchema.set('toJSON', { virtuals: true });

restaurantSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Restaurant', restaurantSchema);
