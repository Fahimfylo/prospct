const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://ProspctAdmin:Prospct.io@109.199.103.178:27017/prospct?authSource=admin&replicaSet=rs0');

  const result = await mongoose.connection.db.collection('specialdeals')
    .updateMany({}, { $set: { maxRedeems: 0 } });

  console.log(`Updated ${result.modifiedCount} deals. maxRedeems set to 0 on all.`);

  const deals = await mongoose.connection.db.collection('specialdeals')
    .find({})
    .sort({createdAt: -1})
    .limit(20)
    .toArray();

  console.log('\n=== VERIFICATION ===');
  deals.forEach(d => {
    console.log(`  ${d.code}: maxRedeems=${d.maxRedeems}, timesRedeemed=${d.timesRedeemed}`);
  });

  await mongoose.disconnect();
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
