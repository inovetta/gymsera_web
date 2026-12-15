# NEW-429 — Traveller membership lifecycle, website

Contract: `gymsera_be` `docs/changes/NEW-429.md` (branch `feat/new-429-traveller-lifecycle`). Phase 1 only.

## What changed (My Subscriptions list and `/subscriptions/[id]`)

- **Card** (`subscription-card.tsx`, `subscription-lifecycle.tsx`): plan, branch, status, progress bar (`usedDays` of `totalDays`, `frozenDays` shown apart and not counted as used), "Expires on", days left, QR link, then the actions below. All numbers come from the server; the browser no longer computes days left.
- **Actions, each shown only when the server's flag allows it** (a missing field hides the action; nothing throws):
  - Buy Again: `canBuyAgain` → `POST /subscriptions/:id/renew`. `priceChanged` asks first with `currentPrice`. `plan_inactive` → "Choose a plan" (`/gyms`). `renewal_pending` shows why it is unavailable. An API with no flag at all keeps the old "renew an expired membership" button.
  - Set / Change Reminder (1, 3 or 7 days) and Remove: `PUT` / `DELETE /subscriptions/:id/reminder`; shown when `reminder` is present (null or an object).
  - Request Freeze: `freeze.allowed && freeze.canRequest` → `POST /subscriptions/:id/freeze` `{startDate, days, reason}` (202, `Idempotency-Key`). Pending request is shown with its dates and "Withdraw freeze request" (`POST /subscriptions/:id/freeze/withdraw`). Active freeze shows "Frozen until …". `freeze.blockedReason` is shown in words when we have copy for it.
  - Request refund: `refund.eligible` → confirmation ("Your membership will end now") → `POST /subscriptions/:id/refund-request` (201, `Idempotency-Key`). Deadline from `refund.deadlineDate`.
  - Withdraw request: only when `canWithdraw` (unpaid pending request) → `POST /subscriptions/:id/cancel`, which the server now limits to that case.
- **Removed:** member Cancel on the card, the list page and the detail page; `cancelSubscription` and `freezeSubscription` in the API client; the immediate freeze dialog; every browser `toISOString` / `Date.now` eligibility calculation.
- **Dates:** server calendar days (`YYYY-MM-DD`, branch timezone) are formatted from their parts (`formatCalendarDate`), so the browser's timezone cannot shift them.
- **Errors:** every member-facing coded error in the contract is mapped in `lib/api/error-copy.ts` (en, ur, ar).

## Assumptions to confirm with Agent A

1. `GET /subscriptions/:id/detail` (the route this site already calls) returns the lifecycle fields on `data.subscription`; the contract names `GET /subscriptions/:id` (same controller).
2. `freeze.pendingRequest` can always be withdrawn by the member (the contract has no flag for it); the server refuses with `freeze_request_decided` if it was already decided.
3. The freeze dialog sends the dates the member typed; the server enforces today-or-later, the notice window and the allowance (shown through the error copy).
