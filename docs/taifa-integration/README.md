# TAIFA × 2kPay integration (phase 1–2, 2kPay side)

Owner: The Next Technology Company Limited. Contract version: v1. Environment: sandbox.

**TAIFA owns the customer experience. 2kPay owns payment execution.** TAIFA is 2kPay's first
institutional client. TAIFA CONNECT is out of scope.

## 1. Repository inspection (what was found)

| Item | Finding |
|---|---|
| Repository | This repository is **2kPay** (Laravel 13 API in `backend/`, Next.js dashboard and site in `web/`, Postgres 17). |
| TAIFA repository | `~/Desktop/PROJECTS/TAIFA SUPER APP` exists but is **empty**. No TAIFA code, API, wallet, QR or POS integration could be inspected or changed. |
| Reusable 2kPay payment core | Payment intents with a strict state machine, one-open-attempt rule (DB partial unique index), idempotency keys, provider adapter interface, sandbox provider with signed callbacks, refunds, an immutable double-entry ledger (balance enforced by a deferred Postgres trigger), events with a transactional outbox, signed webhooks with backoff and dead-lettering, request logs, checkout sessions and payment links, KYC/KYB. |
| Gaps for TAIFA | No institutional client concept, no merchant subaccounts, no payment origin (module, journey, order), no linked instruments, no settlement records, no cash reporting, no scoped keys, no shared contract. |
| Duplicate payment infrastructure | None inside 2kPay. TAIFA's legacy payment code could not be inspected (empty repository), so its migration is not done (see §6). |
| Baseline tests | 67 backend tests passing before changes. |

## 2. Architecture

```
TAIFA app (Express scanner, Wallet carousel, module checkouts)
        │  HTTPS, TAIFA's own session
        ▼
TAIFA backend ── TaifaPaymentService (to be built in TAIFA, uses sdk/typescript or the OpenAPI spec)
        │  server-to-server: scoped secret key, Idempotency-Key, TLS
        ▼
2kPay API  /v1  ── institutional layer (client, merchants, origin, instruments, cash, settlements)
        │            └─ payment core (intents, attempts, state machine, ledger, events, webhooks)
        ▼
Provider adapters  ── sandbox simulator today; M-Pesa, Mixx by Yas, Airtel Money, HaloPesa, card acquirer, NMB when contracted
        │
        └─► signed webhooks back to TAIFA backend (payment.*, refund.*, settlement.*, cash.reported)
```

Data ownership: 2kPay's database is the single financial source of truth (intents, attempts,
instrument tokens, ledger, refunds, settlements, events, audit). TAIFA keeps orders, bills,
bookings and customer profiles, and stores only 2kPay ids plus status projections received from
webhooks or `GET /v1/payment-intents/{id}`.

### What was added in 2kPay

| Area | Implementation |
|---|---|
| Institutional client | `institutional_clients` table, `php artisan twok:institution register` (TAIFA, The Next Technology Company Limited, enterprise, first-party API, TZ, TZS, sandbox). Identity always comes from the API key; a `client_reference` that does not match is rejected. |
| Credentials | Scoped server-to-server secret keys (`payments:*`, `refunds:*`, `instruments:*`, `merchants:*`, `transactions:read`, `settlements:read`, `cash:write`, `events:read`). Only a SHA-256 hash is stored; keys are shown once. Rotation: issue a new key, switch TAIFA, revoke the old one. Live keys refuse to issue until `live_status = approved`. IP allowlists are supported on keys. |
| Rate limit | Per client (`rate_limit_per_minute`, default 1,200). |
| Limits | Per payment (default TZS 10,000,000) and per day (TZS 500,000,000), enforced before an intent exists. |
| Merchant subaccounts | `POST /v1/merchants` with allowed outlets. Settlement destinations are set by staff only (`twok:institution settlement-config`). |
| Payment origin | `source_module`, `interaction_type`, `merchant_reference`, `outlet_reference`, `order_reference`, `customer_reference`, instrument and device-auth reference, stored with the intent atomically. |
| Duplicate protection | Same merchant + order + amount returns the existing open intent (QR rescans, double taps, retries). Paid orders return 409 `order_already_paid`. Existing one-open-attempt rule blocks a second rail while a payment is pending. |
| Lifecycle | `lifecycle_state` (the shared vocabulary from the brief) added beside the existing `status`; a new intent is reported as `REQUIRES_PAYMENT_METHOD`, which covers CREATED. `settlement_status` is reported separately. |
| Provider detection | `POST /v1/payment-methods/detect-provider`: Tanzanian number normalisation and a prefix **hint** with alternatives and `requires_confirmation: true`. |
| Linked instruments | Token registry with encrypted account data, masked display, ownership checks on every payment, unlink erases the stored number. Raw card numbers/CVVs are refused. |
| Settlement | Batches per merchant, ledger posting on completion (merchant payable and provider clearing per provider), `settlement.*` events. |
| Cash | `POST /v1/cash-reports`: informational, refused if an electronic payment exists for the order; no intent, no ledger, no settlement. |
| Financial records | `GET /v1/transactions` over the ledger (payments, refunds, settlements), scoped to the client. |
| Webhooks | New `payment.processing` and `payment.requires_action` events in addition to the existing ones. |
| Staff workspace | Admin → Institutions: volume by module, journey and provider, success rates, pending confirmation, refunds, cash reported, settlement position, API usage and p95 latency, risk counters, provider (including NMB) status, merchants. |
| Contract | `docs/taifa-integration/openapi.yaml` (OpenAPI 3.1; every path checked against the live route table). |
| Client | `sdk/typescript`: dependency-free server-side client with typed models, idempotency, uncertain-outcome detection and webhook verification. |

## 3. TAIFA journeys against the contract

**Scan & Pay (guest).** TAIFA resolves the QR and loads the bill from its own server →
`POST /v1/payment-intents` with the bill total, `TAIFA_EXPRESS`, `QR_SCAN`, merchant, outlet, invoice →
customer types a number → `POST /v1/payment-methods/detect-provider` (show logo and name with a "change"
option) → `POST /v1/payment-intents/{id}/confirm` with `payment_method` and `phone` → the customer
approves the operator's PIN prompt on their phone → TAIFA waits for `payment.succeeded` (or polls the intent)
→ closes the bill, triggers the fiscal receipt, shows the payment reference.

**Tap & Pay (signed-in, in-app).** Carousel from `GET /v1/customers/{ref}/payment-instruments` → TAIFA
asks for Face ID / fingerprint / PIN on the device → `POST /v1/payment-intents` (`TAIFA_WALLET`, `TAP_PAY`,
`customer_reference`) → confirm with `payment_instrument_token` and `authorisation_reference` → the
provider's own authorisation still happens (mobile money prompt or 3-D Secure). Device authentication is
recorded for audit only and never treated as the provider's approval.

**Cash.** Do not call payment endpoints. After the cashier confirms, `POST /v1/cash-reports`.

## 4. Completed, partial and externally blocked

| Capability | Status |
|---|---|
| TAIFA registered as first institutional client (sandbox) | **Completed** |
| Scoped keys, rotation, per-client rate limit and limits, client isolation | **Completed** |
| Payment intents with origin, server-side merchant/outlet/amount validation, duplicate-order protection | **Completed** |
| Confirm by number (guest) or linked token (Tap & Pay), ownership checks | **Completed** (sandbox rails) |
| Lifecycle state mapping, separate settlement status | **Completed** |
| Webhooks (signed, timestamped, event ids, retries, dead-letter, outbox) | **Completed** (existing, extended) |
| Refunds, transactions, settlements API, cash reports | **Completed** |
| OpenAPI contract, TypeScript server client, staff workspace | **Completed** |
| Provider detection | **Partial**: prefix hint only. Authoritative lookup needs operator or number-portability agreements. |
| Linked mobile money and cards | **Partial**: sandbox only. Live linking needs each provider's account verification / acquirer tokenisation. |
| Settlement | **Partial**: batching and ledger are real; completing a live settlement needs a licensed settlement partner integration. Sandbox completion via operator command. |
| Live mobile money, card and bank processing | **Externally blocked**: needs signed provider agreements, certification and Bank of Tanzania authorisation (providers stay `live_enabled = false`). |
| NMB (collections, linking, acquiring, settlement, disbursement) | **Externally blocked**: no NMB documentation, credentials or contract. Shown as "Not contracted"; no NMB endpoints were invented. |
| Wallet balances / funding / withdrawal | **Externally blocked**: `GET /v1/wallets/...` returns 403 `capability_restricted` until the e-money or partner-wallet model is approved. |
| Physical NFC terminal payments | **Externally blocked**: needs acquirer, scheme certification and device approval. In-app Tap & Pay is not physical contactless. |
| Passkeys / biometrics | **TAIFA side**: device authentication happens in TAIFA's app; 2kPay only stores the reference. |
| TaifaPaymentService, Express, Wallet and module migrations, POS bill closure, fiscal receipts | **Not started**: the TAIFA repository is empty. Use the SDK and contract when the code is available. |
| Historical reconciliation of TAIFA legacy payments | **Not started**: requires TAIFA's data. |

## 5. Running it (sandbox)

```bash
cd backend
php artisan migrate                              # additive migration 2026_12_05_000005
php artisan twok:institution register            # TAIFA; prints a test key once
php artisan twok:institution key TAIFA --mode=test   # rotate / issue another key
php artisan twok:institution settle TAIFA --mode=test
php artisan twok:institution complete stl_... --ref=SBX-REF      # sandbox only
php artisan twok:institution settlement-config TAIFA MERCHANT_001 <partner-ref> --mode=test
```

Local seed (`php artisan db:seed`, local only) registers TAIFA with merchants `MERCHANT_001`
(outlets `TABLE_01`, `TABLE_02`, `TILL_1`) and `WINGA_014`. Sandbox magic numbers: ending `0002`
insufficient funds, `0003` timeout (pending confirmation), `0004` provider unavailable.
Webhook endpoints are registered per environment in the dashboard (Developers → Webhooks) for the
TAIFA project; store the signing secret in TAIFA's secret manager.

SDK end-to-end tests: `TWOK_SECRET=sk_test_... TWOK_BASE=http://127.0.0.1:8000 npm run test:e2e` in `sdk/typescript`.

## 6. Migration and rollback

* The migration only **adds** six tables; no existing column or row changes. Existing merchant keys hold
  the `*` scope, so their behaviour is unchanged.
* Rollback: `php artisan migrate:rollback --step=1` drops only the new tables. Financial history
  (intents, ledger) is untouched because origins are stored beside intents, not inside them.
  Do not roll back after live settlements exist; reverse with compensating ledger entries instead.
* TAIFA cut-over (when its code is available): feature flag per module, one execution route per
  payment (never legacy and 2kPay for the same order), drain in-flight legacy payments before switching,
  keep legacy reconciliation running until its last payment settles.

## 7. Test results

* Backend: **77 tests, 0 failures** (67 existing + 10 new in `tests/Feature/InstitutionalTest.php`).
  New coverage: registration and isolation, guest Scan & Pay, rescans and amount changes, no second rail
  while pending, merchant/outlet/client/limit validation, linked accounts and cross-customer token use,
  raw card data refusal, bank linking blocked, unlink erasure, scope enforcement, cash never becoming a
  payment, settlement amounts and a balanced ledger, wallet restriction, staff workspace figures.
* SDK end-to-end against the sandbox: **4 / 4 passing** (Scan & Pay, Tap & Pay with ownership checks,
  cash, webhook signature verification).
* All payments in these tests are simulated sandbox payments, not production transactions.
