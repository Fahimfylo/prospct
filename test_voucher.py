import json, urllib.request

payload = {"invoice_number": "TEST123", "plan": {"codes": "test"}}
data = json.dumps(payload).encode('utf-8')

req = urllib.request.Request(
    'https://app.prospct.io/admin/special-deals/requests',
    data=data,
    headers={'Content-Type': 'application/json'},
    method='POST'
)

# Disable SSL verification
import ssl
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

try:
    resp = urllib.request.urlopen(req, context=ctx)
    print(f"HTTP {resp.status}")
    print(resp.read().decode())
except urllib.request.HTTPError as e:
    print(f"HTTP {e.code}")
    print(e.read().decode())
except Exception as e:
    print(f"Error: {e}")
