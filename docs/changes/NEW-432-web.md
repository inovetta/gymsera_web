# NEW-432 — membership pricing options, website (Phase 2)

Contract: `gymsera_be` `docs/changes/NEW-432.md` (branch `feature/new-432-434-contracts`; `membershipType` is the enum `INDIVIDUAL | FAMILY`). Phase 2 only; no services (Phase 3), no family (Phase 4).

## What changed

- **Plan card** (`plan-card.tsx`): one card per plan, starting on the shortest active monthly option (else the first active option) so the price shows at once (owner decision). "From" is the server's `startingPrice`, shown as a small line; the duration chips are the active, non-family `pricingOptions` with the server's `durationLabel`; the saving badge is the server's `savings` (`percent`, `comparisonLabel`); picking a chip shows that option's `price` and `effectiveMonthly` (hidden when the server sends `null`). A plan with no `pricingOptions` (older API) renders and is bought exactly as before.
- **Review step** (`subscribe-flow-dialog.tsx`, `quote-breakdown.tsx`): calls `GET /subscriptions/quote` with `planId, businessId, branchId` and, for an option, `pricingOptionId, membershipType`. It prints `durationLabel`, every `lines[]` row in the server's order (a discount is a signed negative), `total`, `effectiveMonthly`, `period`, and the joining-fee note when `joiningFeeIncluded`. **No money arithmetic in the browser**: a test feeds a total that is not the sum of its lines and expects the server's total. `taxLine: null` draws no tax row. The old browser-clock "Start Date" row is gone (the quote's `period` replaces it).
- **Purchase**: `POST /subscriptions` sends `pricingOptionId`, `membershipType`, `quoteId`; no amount.
- **`stale_quote`, `quote_amount_mismatch`, `quote_already_used`** on the create call: the review fetches a new quote, shows the contract's sentence, and the button becomes "Confirm new price". Nothing is created until the member confirms the new total.
- **Buy Again** (`subscription-lifecycle.tsx`): opens a dialog with `GET /subscriptions/:id/renew-quote` (sends `pricingOptionId` when the subscription carries one), shows the breakdown, then `POST /subscriptions/:id/renew` with `pricingOptionId`, `membershipType`, `quoteId`. A stale quote re-quotes and asks again. It no longer renews on one click.
- **Older API**: `readQuote` accepts the pre-NEW-432 quote answer (`price, joiningFee, securityFee, totalPrice`) and shows those server values as lines, so the review keeps working before the server is deployed.
- **Error copy** (en, ur, ar): `stale_quote`, `quote_amount_mismatch`, `quote_already_used`, `pricing_option_inactive`, `pricing_option_not_found`, `discount_not_eligible`. English is the contract's sentence.
- The gym-owner register wizard is unchanged (owner decision: one default option).

## Settled by Agent A's final contract (gymsera_be `feat/new-432-pricing-options` `6da06b5`)

1. Discovery `GET /discovery/businesses/:id` carries `pricingOptions`, `startingPrice`, `savings`, `audience` per plan, and top-level `profileGenderMissing?`. The site reads them as sent (`getBusiness` passes `profileGenderMissing` through).
2. Each option has its own `savings {amount, percent, comparisonLabel}` and `effectiveMonthly`; there is no option `label` (the chip uses `durationLabel`).
3. `POST /me/payments` takes the amount from the quote bound at `POST /subscriptions`; the site sends no `quoteId` there. No change.
4. Renew-quote takes `pricingOptionId` and optional `planId`; the site sends `pricingOptionId`.
5. Buy Again with no option: the server reuses the prior option, else the plan's default. The site sends nothing extra.
6. FAMILY options stay hidden from the plan card (Phase 4).

## Plan audience

- `plan.audience` is `EVERYONE | WOMEN | MEN`. A plan card shows a "Women only" / "Men only" badge to every visitor, signed in or not; nothing for EVERYONE.
- The server filters plans for a signed-in traveller by profile gender. When their profile has no gender, discovery sets `profileGenderMissing: true` and lists Everyone plans only; the branch page then shows a note with a link to `/profile`. The plan queries are keyed on sign-in so a login refetches the filtered list.
- `409 plan_audience_mismatch` (and `profile_gender_required`) show the contract's sentence, with ur and ar copy. The site never decides who may buy; the server does.
