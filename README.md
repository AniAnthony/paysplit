# PaySplit

Splits an incoming salary into savings wallets and beneficiaries, by fixed amount or percentage.

## Run locally (Node 20+)
    npm install
    npm run dev          # http://localhost:3000
No database or keys needed. Data is kept in ./.data. To reset, stop the server and delete that folder.

Optional: copy `.env.example` to `.env.local` and fill in values. Never commit it.

## Try it
1. Get Started, sign up (the 6-digit code prints in the terminal unless SMTP is set), then verify with BVN `22222222222` (simulator).
2. Split rules: create a wallet and beneficiaries, then rules.
3. Dashboard: simulate a salary pay-in.
Account numbers ending `0000` fail (money returns, Retry appears). Ending `9999` stays pending until you refresh.

## Automatic run on payday
    curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron
On a host, schedule that call daily.

## Real sandboxes
- Paystack: `PAYMENT_PROVIDER=paystack`, webhook `<public url>/api/webhooks/paystack` (use a tunnel locally).
- Dojah: `KYC_PROVIDER=dojah`.
- HePaid: implement the `Payments` interface in `lib/providers.ts`.

## Approach
- Next.js (App Router) + TypeScript: one codebase for UI and backend.
- Postgres (embedded PGlite locally, `DATABASE_URL` in production).
- Money in integer kobo; percentages round down and the remainder stays in the balance.
- Double-entry, append-only ledger. Balances are computed from it.
- One run per user per month for automatic splits (unique key). Transfers reuse the same reference when re-checked.
- Unknown provider outcomes stay "processing" until verified.

## Tests
    npm test

## Not done yet
HePaid adapter, Figma styling, run against live Paystack/Dojah sandboxes, password reset, bank account name lookup,
deployment, demo video.
