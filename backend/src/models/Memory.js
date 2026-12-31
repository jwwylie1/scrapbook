const mongoose = require('mongoose');
const { mediaFields } = require('../media');

const commentSchema = new mongoose.Schema({
  author: { type: String, enum: ['Jonathan', 'Panayiota'], required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const locationSchema = new mongoose.Schema({
  place: String, // free text, e.g. a venue
  city: String,
  state: String,
  country: String,
  lat: Number,
  lng: Number
}, { _id: false });

const memorySchema = new mongoose.Schema({
  title: { type: String, required: true },
  date: { type: Date, required: true },
  photos: [mediaFields],
  coverIndex: { type: Number, default: 0 }, // position in photos
  locations: [locationSchema],
  comments: [commentSchema],
  createdBy: { type: String, enum: ['Jonathan', 'Panayiota'], required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

memorySchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Memory', memorySchema);
