/** Code shown beside the API guide lessons. Every sample calls the public API with a sandbox key. */
export type Sample = { lang: string; code: string };

export const SAMPLES = {
  "first": [
    { lang: "curl", code: 'curl "https://2kpay.co.tz/v1/payment-intents" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Idempotency-Key: order-2041" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"amount": 25000, "currency": "TZS",\n       "customer": {"phone": "0754123456"}}\'' },
  ],
  "keys": [
    { lang: "curl", code: 'curl "https://2kpay.co.tz/v1/payment-methods" \\\n  -H "Authorization: Bearer sk_test_..."' },
    { lang: "Node", code: 'const res = await fetch(`https://2kpay.co.tz/v1/payment-methods`, {\n  headers: { Authorization: `Bearer ${process.env.TWOK_SECRET_KEY}` },\n});\nconsole.log(res.headers.get("request-id"), await res.json());' },
  ],
  "collect": [
    {
      lang: "curl",
      code: '# 1. Create\ncurl "https://2kpay.co.tz/v1/payment-intents" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Idempotency-Key: order-2041" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"amount": 25000, "currency": "TZS",\n       "reference": "ORDER-2041",\n       "customer": {"phone": "0754123456"}}\'\n\n# 2. Confirm (send a NEW idempotency key)\ncurl "https://2kpay.co.tz/v1/payment-intents/pi_.../confirm" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Idempotency-Key: order-2041-confirm" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"payment_method": "mpesa_tz", "phone": "0754123456"}\'',
    },
    {
      lang: "Node",
      code: 'const headers = (key) => ({\n  Authorization: `Bearer ${process.env.TWOK_SECRET_KEY}`,\n  "Content-Type": "application/json",\n  "Idempotency-Key": key,\n});\n\nconst intent = await fetch(`https://2kpay.co.tz/v1/payment-intents`, {\n  method: "POST", headers: headers(`order-${order.id}`),\n  body: JSON.stringify({ amount: 25000, currency: "TZS", reference: `ORDER-${order.id}` }),\n}).then((r) => r.json());\n\nconst confirmed = await fetch(`https://2kpay.co.tz/v1/payment-intents/${intent.id}/confirm`, {\n  method: "POST", headers: headers(`order-${order.id}-confirm`),\n  body: JSON.stringify({ payment_method: "mpesa_tz", phone: customer.phone }),\n}).then((r) => r.json());\n// confirmed.status === "requires_customer_action"',
    },
  ],
  "test": [{ lang: "curl", code: 'curl "https://2kpay.co.tz/v1/sandbox/payment-intents/pi_.../simulate" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Content-Type: application/json" \\\n  -d \'{"outcome": "succeeded"}\'' }],
  "checkout": [
    {
      lang: "curl",
      code: 'curl "https://2kpay.co.tz/v1/checkout-sessions" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Content-Type: application/json" \\\n  -d \'{\n    "amount": 33000,\n    "description": "Order 2041",\n    "line_items": [\n      {"name": "Coffee beans 1kg", "quantity": 1, "unit_price": 28000},\n      {"name": "Delivery", "quantity": 1, "unit_price": 5000}\n    ],\n    "custom_fields": [\n      {"key": "address", "label": "Delivery address", "type": "textarea", "required": true}\n    ],\n    "redirect_url": "https://yourshop.co.tz/thanks",\n    "metadata": {"order_id": "2041"}\n  }\'\n\n# → { "id": "chk_...", "url": "https://2kpay.co.tz/pay/Ax7kM2Pq", "status": "pending", ... }',
    },
  ],
  "links-api": [{ lang: "curl", code: 'curl "https://2kpay.co.tz/v1/checkout-sessions" \\\n  -H "Authorization: Bearer plk_test_..." \\\n  -H "Content-Type: application/json" \\\n  -d \'{"amount": 15000, "description": "Tuition, March", "expires_in": 86400}\'' }],
  "webhooks": [
    {
      lang: "Node",
      code: 'import crypto from "node:crypto";\n\nexport function verify(rawBody, header, secret, toleranceSec = 300) {\n  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=")));\n  const t = Number(parts.t);\n  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;\n  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");\n  const a = Buffer.from(expected), b = Buffer.from(parts.v1 ?? "");\n  return a.length === b.length && crypto.timingSafeEqual(a, b);\n}\n\n// Express: app.post("/webhooks/2kpay", express.raw({ type: "application/json" }), (req, res) => {\n//   if (!verify(req.body.toString(), req.get("2K-Signature"), process.env.TWOK_WEBHOOK_SECRET)) return res.sendStatus(400);\n//   res.sendStatus(200); // then process the event\n// });',
    },
    {
      lang: "PHP",
      code: '<?php\nfunction verify2k(string $raw, string $header, string $secret, int $tolerance = 300): bool {\n    parse_str(str_replace(\',\', \'&\', $header), $p);\n    $t = (int) ($p[\'t\'] ?? 0);\n    if ($t === 0 || abs(time() - $t) > $tolerance) return false;\n    $expected = hash_hmac(\'sha256\', "{$t}.{$raw}", $secret);\n    return hash_equals($expected, (string) ($p[\'v1\'] ?? \'\'));\n}\n\n$raw = file_get_contents(\'php://input\');\nif (!verify2k($raw, $_SERVER[\'HTTP_2K_SIGNATURE\'] ?? \'\', getenv(\'TWOK_WEBHOOK_SECRET\'))) {\n    http_response_code(400); exit;\n}\n$event = json_decode($raw, true);',
    },
    {
      lang: "Python",
      code: 'import hmac, hashlib, time\n\ndef verify(raw: bytes, header: str, secret: str, tolerance: int = 300) -> bool:\n    parts = dict(p.strip().split("=", 1) for p in header.split(","))\n    t = int(parts.get("t", 0))\n    if not t or abs(time.time() - t) > tolerance:\n        return False\n    expected = hmac.new(secret.encode(), f"{t}.".encode() + raw, hashlib.sha256).hexdigest()\n    return hmac.compare_digest(expected, parts.get("v1", ""))',
    },
  ],
  "refunds": [{ lang: "curl", code: 'curl "https://2kpay.co.tz/v1/refunds" \\\n  -H "Authorization: Bearer sk_test_..." \\\n  -H "Idempotency-Key: refund-2041-1" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"payment_intent": "pi_...", "amount": 5000, "reason": "requested_by_customer"}\'' }],
  "errors": [{ lang: "JSON", code: '{\n  "error": {\n    "type": "invalid_request_error",\n    "code": "amount_out_of_range",\n    "message": "M-Pesa accepts amounts between 100 and 5000000 TZS.",\n    "param": "amount",\n    "request_id": "req_01jf..."\n  }\n}' }],
} satisfies Record<string, Sample[]>;
