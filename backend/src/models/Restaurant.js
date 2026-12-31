const mongoose = require('mongoose');
const { mediaFields } = require('../media');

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
  photos: [mediaFields],
  visitedBy: { type: String, enum: ['Both', 'Jonathan', 'Panayiota'], default: 'Both' },
  addedBy: { type: String, enum: ['Jonathan', 'Panayiota'], required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

restaurantSchema.virtual('overallScore').get(function () {
  const r = this.ratings;
  if (!r || !r.taste) return null;
  const { taste, vibe, service, value } = r;
  if (!taste) return null;
  let score = taste * 0.35;
  let weight = 0.35;
  if (vibe)    { score += vibe    * 0.30;  weight += 0.30; }
  if (service) { score += service * 0.175; weight += 0.175; }
  if (value)   { score += value   * 0.175; weight += 0.175; }
  return +(score / weight).toFixed(1);
});

restaurantSchema.set('toJSON', { virtuals: true });

restaurantSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Restaurant', restaurantSchema);
