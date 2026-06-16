var deals = db.specialdeals.find({}).sort({createdAt: -1}).limit(10).toArray();
deals.forEach(function(d) {
  print(JSON.stringify({
    _id: d._id.valueOf(),
    code: d.code,
    codes: d.codes,
    priceUSD: d.priceUSD,
    isActive: d.isActive,
    maxRedeems: d.maxRedeems,
    timesRedeemed: d.timesRedeemed,
    emailCredits: d.emailCredits,
    phoneCredits: d.phoneCredits,
    description: d.description
  }));
});
