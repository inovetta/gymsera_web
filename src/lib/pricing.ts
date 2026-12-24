import { MembershipPlan, PlanAudience, PricingOption } from '@/types'
import type { QuoteReferral } from '@/lib/referral'

/**
 * NEW-432: display helpers for server prices. Nothing here adds, subtracts, multiplies or rounds money:
 * the server sends the lines, the total, the saving, the effective monthly price and the labels, and the
 * browser only chooses which of them to show and how to write the number.
 */

export type MoneyValue = string | number | null | undefined

/** Writes a server amount. Whole amounts have no decimals; anything else keeps the server's two. */
export function formatAmount(value: MoneyValue, currency = 'PKR'): string {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return ''
  const whole = Number.isInteger(n)
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n)
}

export interface QuoteLine {
  type: 'MEMBERSHIP' | 'JOINING_FEE' | 'SECURITY_DEPOSIT' | 'DISCOUNT' | 'TAX' | string
  description: string
  quantity?: number
  unitAmount?: MoneyValue
  /** Signed: a discount is negative. */
  amount: MoneyValue
  metadata?: Record<string, unknown>
  /** NEW-434: a family quote has one line per person. */
  memberName?: string | null
  slotNumber?: number
}

export interface Quote {
  /** Absent on an older API that only returns the legacy price fields. */
  quoteId: string | null
  expiresAt: string | null
  currency?: string
  durationLabel: string | null
  effectiveMonthly: MoneyValue
  joiningFeeIncluded: boolean
  lines: QuoteLine[]
  subtotal: MoneyValue
  discountTotal: MoneyValue
  /** null means no tax was charged: no tax row is shown. */
  taxLine: QuoteLine | null
  total: MoneyValue
  period: { startDate: string; endDate: string } | null
  /** NEW-435: the server's verdict on the referral invitation sent with the quote; absent when none was sent. */
  referral: QuoteReferral | null
}

type Raw = Record<string, unknown>
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function readReferral(raw: unknown): QuoteReferral | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Raw
  return {
    eligible: r.eligible === true,
    invitationId: typeof r.invitationId === 'string' ? r.invitationId : undefined,
    partnerDisplayName: typeof r.partnerDisplayName === 'string' ? r.partnerDisplayName : undefined,
    messageCode: typeof r.messageCode === 'string' ? r.messageCode : undefined,
  }
}

/**
 * Reads a quote response. The NEW-432 shape is used as sent. The API before NEW-432 answered
 * `{price, joiningFee, securityFee, totalPrice, currency}`: those server values become the same lines,
 * still without any arithmetic, so the review keeps working until the server is deployed.
 */
export function readQuote(raw: unknown): Quote {
  const q = (raw ?? {}) as Raw
  if (Array.isArray(q.lines)) {
    return {
      quoteId: typeof q.quoteId === 'string' ? q.quoteId : null,
      expiresAt: typeof q.expiresAt === 'string' ? q.expiresAt : null,
      currency: typeof q.currency === 'string' ? q.currency : undefined,
      durationLabel: typeof q.durationLabel === 'string' ? q.durationLabel : null,
      effectiveMonthly: (q.effectiveMonthly as MoneyValue) ?? null,
      joiningFeeIncluded: q.joiningFeeIncluded === true,
      lines: q.lines as QuoteLine[],
      subtotal: q.subtotal as MoneyValue,
      discountTotal: q.discountTotal as MoneyValue,
      taxLine: (q.taxLine as QuoteLine | null | undefined) ?? null,
      total: q.total as MoneyValue,
      period: (q.period as Quote['period']) ?? null,
      referral: readReferral(q.referral),
    }
  }
  const legacyLine = (type: string, description: string, v: unknown): QuoteLine[] =>
    v !== null && v !== undefined && Number(v) > 0 ? [{ type, description, amount: v as MoneyValue }] : []
  return {
    quoteId: null,
    expiresAt: null,
    currency: typeof q.currency === 'string' ? q.currency : undefined,
    durationLabel: null,
    effectiveMonthly: null,
    joiningFeeIncluded: Number(q.joiningFee) > 0,
    lines: [
      ...legacyLine('MEMBERSHIP', 'Membership', q.price),
      ...legacyLine('JOINING_FEE', 'Joining fee', q.joiningFee),
      ...legacyLine('SECURITY_DEPOSIT', 'Security deposit', q.securityFee),
    ],
    subtotal: null,
    discountTotal: null,
    taxLine: null,
    total: (q.total ?? q.totalPrice) as MoneyValue,
    period: null,
    referral: null,
  }
}

/**
 * The rows to print, in the server's order. A tax row appears only when the server sent a `taxLine`:
 * `taxLine: null` means no tax was charged, so nothing is invented and no zero row is drawn.
 */
export function visibleQuoteLines(quote: Quote): QuoteLine[] {
  const lines = quote.lines.filter((l) => l.type !== 'TAX')
  return quote.taxLine ? [...lines, quote.taxLine] : lines
}

/** The options a traveller can buy from a plan card: active, and not the family type (its own flow, Phase 4). */
export function purchasableOptions(plan: MembershipPlan): PricingOption[] {
  return (plan.pricingOptions ?? []).filter(
    (o) => (!o.status || o.status === 'ACTIVE') && o.membershipType !== 'FAMILY'
  )
}

/** The plan-level "from" price: the server's `startingPrice`, else the plan's own legacy price. */
export function fromPrice(plan: MembershipPlan): MoneyValue {
  return plan.startingPrice ?? plan.price
}

/**
 * The option a card starts on: the shortest active monthly option, else the first active option.
 * It only compares the server's `durationValue`; no price is read or computed.
 */
export function defaultOption(options: PricingOption[]): PricingOption | null {
  const monthly = options.filter((o) => o.durationUnit === 'MONTH' && Number.isFinite(Number(o.durationValue)))
  if (monthly.length > 0) return monthly.reduce((a, b) => (Number(b.durationValue) < Number(a.durationValue) ? b : a))
  return options[0] ?? null
}

/** NEW-432: the badge for a plan that is not for everyone. Null for EVERYONE and for an older API without `audience`. */
export function audienceLabel(audience: PlanAudience | string | null | undefined): string | null {
  if (audience === 'WOMEN') return 'Women only'
  if (audience === 'MEN') return 'Men only'
  return null
}

/**
 * Copy the browser itself writes around the server's prices. Server text (labels, comparison sentences, descriptions)
 * is never in here: it is shown as sent. Urdu and Arabic are machine-drafted and need native-speaker review.
 */
export type PriceLocale = 'en' | 'ur' | 'ar'
export const PRICING_COPY = {
  perMonth: { en: '{amount} per month', ur: '{amount} فی مہینہ', ar: '{amount} شهرياً' },
  save: { en: 'Save {amount}', ur: '{amount} بچائیں', ar: 'وفّر {amount}' },
  planPrice: { en: 'Plan price', ur: 'پلان کی قیمت', ar: 'سعر الخطة' },
  durations: { en: '{name} durations', ur: '{name} کی مدتیں', ar: 'مدد {name}' },
} as const
export type PricingKey = keyof typeof PRICING_COPY

export function priceText(key: PricingKey, locale: PriceLocale = 'en', vars: Record<string, string> = {}): string {
  const entry = PRICING_COPY[key]
  let out: string = entry[locale] || entry.en
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v)
  return out
}

/** The text direction of a copy language. The site has no locale setting yet; callers pass it down. */
export const dirOf = (locale: PriceLocale = 'en'): 'ltr' | 'rtl' => (locale === 'en' ? 'ltr' : 'rtl')
