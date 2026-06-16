var vouchers = db.vouchers.find({}).sort({createdAt: -1}).limit(5).toArray();
vouchers.forEach(function(v) {
  print(JSON.stringify({
    _id: v._id.valueOf(),
    voucherCode: v.voucherCode,
    invoiceNumber: v.invoiceNumber,
    payload: v.payload,
    redeemedBy: v.redeemedBy ? v.redeemedBy.valueOf() : null,
    redeemedAt: v.redeemedAt,
    expiresAt: v.expiresAt,
    createdAt: v.createdAt
  }));
});
