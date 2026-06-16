const mongoose = require('mongoose');

async function main() {
  await mongoose.connect('mongodb://ProspctAdmin:Prospct.io@109.199.103.178:27017/prospct?authSource=admin&replicaSet=rs0');

  const vouchers = await mongoose.connection.db.collection('vouchers')
    .find({})
    .sort({createdAt: -1})
    .limit(5)
    .toArray();

  console.log('=== VOUCHERS ===');
  vouchers.forEach(v => {
    console.log(JSON.stringify({
      voucherCode: v.voucherCode,
      invoiceNumber: v.invoiceNumber,
      planCodes: v.payload?.plan?.codes || v.payload?.plan_codes,
      price: v.payload?.pricing?.amount || v.payload?.pricing?.priceUSD,
      redeemedBy: v.redeemedBy ? v.redeemedBy.toString() : null,
      redeemedAt: v.redeemedAt,
      expiresAt: v.expiresAt,
    }, null, 2));
  });

  const deals = await mongoose.connection.db.collection('specialdeals')
    .find({})
    .sort({createdAt: -1})
    .limit(20)
    .toArray();

  console.log('\n=== SPECIAL DEALS ===');
  deals.forEach(d => {
    console.log(JSON.stringify({
      code: d.code,
      codes: d.codes,
      priceUSD: d.priceUSD,
      isActive: d.isActive,
      maxRedeems: d.maxRedeems,
      timesRedeemed: d.timesRedeemed,
    }, null, 2));
  });

  await mongoose.disconnect();
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
