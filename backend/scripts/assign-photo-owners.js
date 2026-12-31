// One-time change: sets addedBy on photos and videos saved before it was tracked: by upload date,
// or else whoever created the post.
//   npm run migrate:owners              shows what would change, writes nothing
//   npm run migrate:owners -- --apply   saves a backup file, then writes
// Safe to run again: photos that already have an owner (other than Unknown) are skipped.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const OWNERS = { '12/31/2026': 'Panayiota', '12/30/2026': 'Jonathan' };

// Cloudinary's version number, in every photo's URL, is its upload time in seconds.
// Eastern time, because evening uploads are already the next day in UTC.
function uploadDay(photo) {
  const seconds = /\/v(\d{10})\//.exec(photo.url || '')?.[1];
  return seconds && new Date(seconds * 1000).toLocaleDateString('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
  });
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  const apply = process.argv.includes('--apply');
  const plan = [];
  for (const name of ['memories', 'restaurants']) {
    const docs = await mongoose.connection.collection(name).find({ 'photos.0': { $exists: true } }).toArray();
    const counts = {};
    const ops = [];
    for (const d of docs) {
      for (const p of d.photos.filter(x => !x.addedBy || x.addedBy === 'Unknown')) {
        const day = uploadDay(p);
        const addedBy = OWNERS[day] || d.createdBy || d.addedBy;
        const label = `${addedBy} (${day || 'no date'})`;
        counts[label] = (counts[label] || 0) + 1;
        ops.push({ updateOne: {
          filter: { _id: d._id },
          update: { $set: { 'photos.$[p].addedBy': addedBy } },
          arrayFilters: [{ 'p._id': p._id, 'p.addedBy': { $in: [null, 'Unknown'] } }]
        } });
      }
    }
    console.log(name, counts);
    plan.push({ name, docs, ops });
  }

  if (!apply) {
    console.log('Nothing was changed. Add "-- --apply" to write.');
    return;
  }
  if (!plan.some(p => p.ops.length)) return;

  const file = path.join(__dirname, '..', `owners-backup-${Date.now()}.json`);
  fs.writeFileSync(file, JSON.stringify(plan.map(({ name, docs }) => ({ name, docs })), null, 2), { flag: 'wx' });
  console.log(`Backup saved to ${file}`);
  for (const { name, ops } of plan.filter(p => p.ops.length)) {
    const collection = mongoose.connection.collection(name);
    await collection.bulkWrite(ops);
    const totals = await collection.aggregate([
      { $unwind: '$photos' }, { $group: { _id: '$photos.addedBy', photos: { $sum: 1 } } }
    ]).toArray();
    console.log(`${name} now:`, Object.fromEntries(totals.map(t => [t._id, t.photos])));
  }
}

main()
  .catch(e => { console.error('Failed:', e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
