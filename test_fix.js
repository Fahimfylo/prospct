const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://ProspctAdmin:Prospct.io@109.199.103.178:27017/prospct?authSource=admin&replicaSet=rs0');

  // Find the unredeemed vouchers for DEAL1K
  const vouchers = await mongoose.connection.db.collection('vouchers')
    .find({ voucherCode: /^DEAL1K/, redeemedBy: null })
    .sort({createdAt: -1})
    .toArray();

  console.log('Unredeemed DEAL1K vouchers available for redemption:');
  vouchers.forEach(v => {
    console.log(`  ${v.voucherCode} (invoice: ${v.invoiceNumber})`);
  });

  // Check DEAL1K current state
  const deal = await mongoose.connection.db.collection('specialdeals')
    .findOne({ code: 'DEAL1K' });

  console.log(`\nDEAL1K status:`);
  console.log(`  maxRedeems: ${deal.maxRedeems}`);
  console.log(`  timesRedeemed: ${deal.timesRedeemed}`);
  console.log(`  isActive: ${deal.isActive}`);
  console.log(`\n=> maxRedeems=0 means UNLIMITED - usage limit check will be skipped`);

  await mongoose.disconnect();
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
