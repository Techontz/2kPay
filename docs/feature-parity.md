# 2kPay feature parity with Snippe

Source: Snippe's signed-in merchant dashboard (35 pages, read only, no forms submitted) and its public
API docs (docs.snippe.sh, version 2026-01-25), reviewed 5 Dec 2026. Only product features are recorded
here; no account data.

Status: `have` already in 2kPay · `todo` to build · `adapted` built differently on purpose (reason given).

## Phase 1: Collect without code

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Payment profiles: logo, name, website, brand colour, locale (EN/SW), methods, redirect URL, webhook URL, collect email | have | One default per project. Events go to the project's webhook endpoints, not a per-profile URL |
| Payment links: profile, amount or customer-chosen amount (min/max), display currency, description, expiry (1h–7d), list/search/filter, cancel | have | Short link `/p/{code}`, WhatsApp share. Display currency is TZS only until an FX rate source exists |
| Link key `plk_`: low-privilege key that can only create/read links | have | Regenerating revokes the old key at once |
| Hosted checkout sessions API: line items, custom fields, display options, metadata, redirect, expiry | have | `POST /v1/checkout-sessions` |
| Public checkout page: pay by mobile money, poll status, cancel attempt, success/redirect | have | `/pay/{code}`, English and Swahili, sandbox approve/decline panel |
| Dashboard "New payment": push a mobile-money prompt to a customer phone | have | Sandbox approve/decline in the modal |

## Phase 2: Storefront (payment pages)

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Payment pages: catalog or fixed, slug URL, profile, rich description, products, custom fields | todo | Public `/shop/{slug}` |
| Products: image, name, description, price, category, stock tracking, digital product | todo | |
| Categories with ordering | todo | |
| Media library (uploads, 5 MB images) | todo | Local disk storage |
| Content delivery for digital products after payment | todo | Signed download link |
| Receipts (receipt #, amount, fee, net) | todo | Generated on success |
| Storage usage | todo | Usage only; no paid tiers |

## Phase 3: Money out

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Balance: available and total | todo | From the ledger |
| Settlement account: mobile money or bank | todo | |
| Payouts (withdraw) to mobile money and banks, list, statuses incl. reversed | adapted | Sandbox only. Live payouts stay **Restricted** until a licensed disbursement partner is signed (PDF) |
| Payout fee calculator | todo | Flat fee from pricing rules |

## Phase 4: Insight and preferences

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Overview: balances, this week vs last week, hide-amounts toggle | todo | |
| Analytics: Today / 7D / 30D / 90D / All / Custom; payments, payouts, success rate | partial | Have 7/30/90 |
| Notifications centre (bell) | todo | |
| Email notification preferences per event | todo | Stored preferences; mail sent via the log driver in dev |
| Fee structure shown to merchant | todo | From pricing rules |
| Dark/light theme toggle | todo | |

## Phase 5: Account, security and developer

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Verification overview: identity + business status, transaction limits | todo | |
| KYC / KYB document upload (ID, BRELA, licence, TIN) and business info | todo | Reviewed by staff; never auto-approved |
| Security: sign-in one-time code on new devices, trusted devices (7 days) | todo | Code goes to the log in dev |
| Connected apps (revoke third-party access) | todo | Lists personal access tokens |
| API key scopes (collection/disbursement read/create) | partial | Column exists, not enforced per scope |
| Rate-limit headers `X-RateLimit-*` | todo | |
| Webhook signing secret: view and regenerate | partial | Per endpoint today |
| Webhook delivery log with attempts | have | |
| API versions page | todo | |
| Sandbox / live switch | have | |
| Payments: list, status, search, refunds, events | have | |

## Phase 6: Help and growth

| Snippe feature | 2kPay | Notes |
|---|---|---|
| Support tickets with conversation | todo | |
| Academy (video lessons, EN/SW) | adapted | Written guides until real videos exist |
| Marketing campaigns / affiliates for catalog pages | todo | Referral codes and commission tracking |
| Status page link in footer | todo | Links to `/v1/status` |
| SDKs, WooCommerce/WHMCS plugins, MCP server, agent skill | later | Separate repositories |
