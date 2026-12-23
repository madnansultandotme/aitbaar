# Future: paid tickets with JazzCash and Easypaisa

Status: design only. Nothing here is built. Every ticket type is free today.

**Unverified:** the JazzCash and Easypaisa details below (hosted checkout, request signing, payment notifications,
status inquiry and refunds) come from general knowledge, not from their current official merchant integration
guides. Confirm each point against those guides before building.

## Goal

A ticket type is either **Free** or **Paid** with a price in PKR. Guests pay with JazzCash or Easypaisa during
registration, and become `GOING` once the payment is confirmed.

## Decisions still open

### 1. Whose merchant account receives the money

| Option | How it works | Trade-offs |
| --- | --- | --- |
| **Organizer's own credentials (recommended)** | Each organizer enters their own JazzCash and/or Easypaisa merchant credentials. Money goes straight to them. | Aitbaar never holds funds. Each organizer needs a business merchant account. Credentials must be stored encrypted. |
| One Aitbaar merchant account | Aitbaar collects every payment and pays organizers later. | Needs a payout ledger, settlement and reconciliation. Collecting on other businesses' behalf may need State Bank of Pakistan approval. Get legal advice first. |
| Manual verification (interim) | The organizer lists their wallet number. The guest pays outside Aitbaar and enters the transaction ID (optionally a screenshot). The organizer marks it received. | Works with no merchant account. Manual, slower, and open to mistakes and fake IDs. |

### 2. Paid tickets with approval or the waitlist

The wallets have no authorise-then-capture (Luma holds a card payment and charges it on approval). Choose one:

- **Pay after approval:** pending and waitlisted guests are not charged. On approval they get a "Pay now" button on
  the event page and in `/certificates`, and their seat is held for a set time (for example 24 hours). They become
  `GOING` when the payment succeeds; an expired hold frees the seat.
- **Pay first, refund on decline or cancel:** the guest pays when registering. Declining or cancelling triggers a
  refund through the gateway's API where one exists, otherwise by the organizer by hand.

## Data model additions

- `TicketType.priceType` (`FREE` | `PAID`) and `TicketType.pricePaisa` (integer, PKR × 100; never floats).
- `Payment`: id, registrationId, provider (`JAZZCASH` | `EASYPAISA` | `MANUAL`), amountPaisa, status
  (`CREATED` | `PENDING` | `PAID` | `FAILED` | `EXPIRED` | `REFUNDED`), providerRef (unique per provider),
  raw callback JSON, createdAt, paidAt, refundedAt.
- `PaymentCredential` per organizer and provider: merchant id and secrets encrypted at rest with a key from the
  environment (never in the database or logs), plus a sandbox flag.
- A registration status or flag for "approved, awaiting payment" with a hold expiry, if "pay after approval" is chosen.

## Provider interface

```ts
interface PaymentProvider {
  createCheckout(input: { payment: Payment; returnUrl: string; callbackUrl: string }): Promise<{ redirectUrl: string; formFields?: Record<string, string> }>;
  verifyCallback(request: Request): Promise<{ providerRef: string; status: "PAID" | "FAILED"; amountPaisa: number } | null>;
  queryStatus(payment: Payment): Promise<"PAID" | "PENDING" | "FAILED">;
  refund?(payment: Payment, amountPaisa: number): Promise<void>;
}
```

## Rules to keep

- **Signed callbacks:** verify every callback's signature (JazzCash is believed to use an HMAC-SHA256 "integrity salt",
  Easypaisa a hash key) before trusting it. Compare in constant time. Reject amount or currency mismatches.
- **Idempotency:** process each `providerRef` once (unique constraint). Repeated callbacks are no-ops.
- **Never trust the browser return URL** as proof of payment; only a verified callback or a status inquiry.
- **Seats:** confirm the payment and move the guest to `GOING` inside the event lock, re-checking capacity. If the
  seat is gone, refund or move the guest to the waitlist per the chosen policy.
- **Reconciliation job:** periodically query `PENDING` payments older than a few minutes and settle them.
- **Refunds:** recorded on the payment and audited.
- **Audit:** `PAYMENT_CREATED`, `PAYMENT_CONFIRMED`, `PAYMENT_FAILED`, `PAYMENT_REFUNDED`.
- **CSV export:** add `amount_paid`, `payment_provider`, `payment_ref`.

## Needed before building

- Merchant accounts with JazzCash and Easypaisa (for testing at least).
- Their sandbox credentials.
- Their current official integration guides (hosted checkout, notifications, inquiry and refund APIs).
- A decision on question 1 and question 2 above.
