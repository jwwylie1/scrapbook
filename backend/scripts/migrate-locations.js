// One-time change: memories.location (one object) becomes memories.locations (a list).
//   npm run migrate:locations              shows what would change, writes nothing
//   npm run migrate:locations -- --apply   saves a backup file, then converts
// Safe to run again: memories already converted are skipped.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const FIELDS = ['place', 'city', 'state', 'country', 'lat', 'lng'];

function toList(location) {
  const kept = Object.fromEntries(
    FIELDS.filter(f => location?.[f] != null && location[f] !== '').map(f => [f, location[f]])
  );
  return Object.keys(kept).length ? [kept] : [];
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const memories = mongoose.connection.collection('memories');
  const old = await memories.find({ location: { $exists: true } }).toArray();
  // Keep a list that was already entered with the new version of the site
  const changes = old.map(m => ({ _id: m._id, locations: m.locations?.length ? m.locations : toList(m.location) }));

  console.log(`Database "${mongoose.connection.name}": ${await memories.countDocuments()} memories, ${old.length} to convert`);
  console.log(`  ${changes.filter(c => c.locations.length).length} with a location, ${changes.filter(c => !c.locations.length).length} without`);

  if (!process.argv.includes('--apply')) {
    console.log('Nothing was changed. Add "-- --apply" to convert.');
    return;
  }
  if (!old.length) return;

  const file = path.join(__dirname, '..', `locations-backup-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(old.map(({ _id, title, location, locations }) => ({ _id, title, location, locations })), null, 2), { flag: 'wx' });
  console.log(`Backup saved to ${file}`);

  const result = await memories.bulkWrite(changes.map(({ _id, locations }) => ({
    updateOne: { filter: { _id, location: { $exists: true } }, update: { $set: { locations }, $unset: { location: '' } } }
  })));
  console.log(`Converted ${result.modifiedCount}. Left to convert: ${await memories.countDocuments({ location: { $exists: true } })}`);
}

main()
  .catch(e => { console.error('Failed:', e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
