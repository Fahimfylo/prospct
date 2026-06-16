import re
with open('/var/PROSPCT/server/controllers/voucherController.js', 'r') as f:
    content = f.read()
old = 'async function generateVoucher(req, res) {'
new = 'async function generateVoucher(req, res) {\n  console.log("[VOUCHER] Incoming request from", req.ip, "body:", JSON.stringify(req.body));'
content = content.replace(old, new, 1)
with open('/var/PROSPCT/server/controllers/voucherController.js', 'w') as f:
    f.write(content)
print('Done')
