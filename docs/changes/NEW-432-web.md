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

## Assumptions to confirm with Agent A (the contract is silent)

1. **Where the website reads `pricingOptions[]`.** The contract adds them to `/membership-plans*`; this site reads plans from `GET /discovery/businesses/:id` (`membershipPlans`). The code reads `pricingOptions`, `startingPrice` and `savings` from whatever plan objects it gets; discovery must carry them.
2. **Option fields** (`id, label, durationLabel, membershipType, price, effectiveMonthly, status, savings?`) and whether `savings` exists per option or only on the plan. The plan-level badge uses `plan.savings` as sent; chips show a saving only if the option has its own.
3. **`POST /me/payments`**: this site pays through `/me/payments` (no amount) after the booking. The contract names `/payments` with `quoteId`. The quote id is sent on `POST /subscriptions` only.
4. **Renew-quote parameter**: implemented NEW-431 takes `planId`; the NEW-432 contract says `pricingOptionId`. This site sends `pricingOptionId`.
5. **Where Buy Again gets the option**: from `pricingOptionId` / `membershipType` on the subscription, if the server sends them; otherwise it sends neither and the server falls back to its default option.
6. **FAMILY options** are hidden from the plan card (owner decision; family has its own flow in Phase 4).
