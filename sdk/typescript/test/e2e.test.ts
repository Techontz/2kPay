/**
 * End-to-end against a running 2kPay sandbox:
 *   TWOK_SECRET=sk_test_... TWOK_BASE=http://127.0.0.1:8000 npm run test:e2e
 * Exercises the TAIFA journeys through the public contract only (no database access).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { TwoKPay, TwoKPayError, verifyWebhook } from "../src/index.ts";

const secretKey = process.env.TWOK_SECRET ?? "";
const pay = secretKey ? new TwoKPay({ secretKey, baseUrl: process.env.TWOK_BASE ?? "http://127.0.0.1:8000" }) : null;
const run = (name: string, fn: () => Promise<void>) => test(name, { skip: !pay && "set TWOK_SECRET" }, fn);
const order = () => `SDK-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

async function simulate(id: string, outcome: string) {
  return pay!.request("POST", `/v1/sandbox/payment-intents/${id}/simulate`, { outcome });
}

run("Scan & Pay guest: detect provider, pay, succeed", async () => {
  await pay!.upsertMerchant({ merchant_reference: "MERCHANT_001", name: "Mama Lishe Kariakoo", outlets: ["TABLE_01", "TABLE_02", "TILL_1"] });
  const o = order();
  const pi = await pay!.createPaymentIntent({ amount: 70000, currency: "TZS", source_module: "TAIFA_EXPRESS", interaction_type: "QR_SCAN", merchant_reference: "MERCHANT_001", outlet_reference: "TABLE_01", order_reference: o });
  assert.equal(pi.lifecycle_state, "REQUIRES_PAYMENT_METHOD");
  const again = await pay!.createPaymentIntent({ amount: 70000, currency: "TZS", source_module: "TAIFA_EXPRESS", interaction_type: "QR_SCAN", merchant_reference: "MERCHANT_001", outlet_reference: "TABLE_01", order_reference: o });
  assert.equal(again.id, pi.id, "rescan must return the same payment");

  const d = await pay!.detectProvider("0754 123 456");
  assert.equal(d.provider?.id, "mpesa_tz");
  assert.equal(d.definitive, false);

  const started = await pay!.confirmPaymentIntent(pi.id, { payment_method: d.provider!.id, phone: d.phone }, `confirm:${pi.id}:1`);
  assert.equal(started.lifecycle_state, "REQUIRES_AUTHORISATION");
  await simulate(pi.id, "succeeded");
  const done = await pay!.getPaymentIntent(pi.id);
  assert.equal(done.lifecycle_state, "SUCCEEDED");
  assert.equal(done.settlement_status, "unsettled");
});

run("Tap & Pay with a linked account, and ownership is enforced", async () => {
  const me = `cus_${Date.now()}`;
  const mm = await pay!.linkMobileMoney(me, "0714 555 218");
  assert.equal(mm.masked, "+255 714 ••• 218");
  const list = await pay!.listInstruments(me);
  assert.equal(list.data.length, 1);

  const pi = await pay!.createPaymentIntent({ amount: 12000, currency: "TZS", source_module: "TAIFA_WALLET", interaction_type: "TAP_PAY", merchant_reference: "MERCHANT_001", order_reference: order(), customer_reference: me });
  const started = await pay!.confirmPaymentIntent(pi.id, { payment_instrument_token: mm.id, authorisation_reference: "faceid_sdk" }, `confirm:${pi.id}:1`);
  assert.equal(started.payment_method, "mixx_by_yas");

  const other = await pay!.createPaymentIntent({ amount: 5000, currency: "TZS", source_module: "TAIFA_WALLET", interaction_type: "TAP_PAY", merchant_reference: "MERCHANT_001", order_reference: order(), customer_reference: "cus_someone_else" });
  await assert.rejects(pay!.confirmPaymentIntent(other.id, { payment_instrument_token: mm.id }, `confirm:${other.id}:1`),
    (e: TwoKPayError) => e.code === "payment_instrument_invalid");
  await pay!.unlinkInstrument(me, mm.id);
});

run("Cash is recorded but never becomes an electronic payment", async () => {
  const r = await pay!.reportCash({ merchant_reference: "MERCHANT_001", order_reference: order(), amount: 15000, currency: "TZS", confirmed_by: "cashier:sdk" });
  assert.equal(r.electronic, false);
});

test("webhook verification rejects tampering and old timestamps", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ id: "evt_1", object: "event", type: "payment.succeeded", livemode: false, created: 1, data: { object: {} } });
  const t = Math.floor(Date.now() / 1000);
  const sig = `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
  assert.equal(verifyWebhook(body, sig, secret).type, "payment.succeeded");
  assert.throws(() => verifyWebhook(body + " ", sig, secret), /signature/);
  assert.throws(() => verifyWebhook(body, sig, secret, 300, t + 301), /too old/);
});
