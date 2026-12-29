import type { BillingPlan } from '@/types'

// The host (gym owner) packages shown on the marketing page come from GET /billing/plans only.
// Nothing here is a price or a limit: it only shapes what the server sent, and drops rows it cannot show honestly.

export type PublicHostPlan = BillingPlan & { tierName?: string | null }

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Plans that carry a real branch count and real prices, cheapest first. Anything else is not shown. */
export function publicHostPlans(plans: PublicHostPlan[] | null | undefined): PublicHostPlan[] {
  if (!Array.isArray(plans)) return []
  return plans
    .filter((p) => !!p && p.id && isNum(p.branchCount) && p.branchCount >= 1 && isNum(p.monthlyPrice) && isNum(p.annualPrice) && !!p.currency)
    .sort((a, b) => a.branchCount - b.branchCount)
}

/** "1 branch", "3 branches": singular for exactly one. */
export function branchCountText(n: number): string {
  return `${n} ${n === 1 ? 'branch' : 'branches'}`
}

/** The server's tier name when it sends one, else the branch count. */
export function ownerPlanTitle(p: PublicHostPlan): string {
  return p.tierName?.trim() || branchCountText(p.branchCount)
}
