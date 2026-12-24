import { MembershipPlan, PlanAudience, PricingOption } from '@/types'
import type { QuoteReferral } from '@/lib/referral'

/**
 * NEW-432: display helpers for server prices. Nothing here adds, subtracts, multiplies or rounds money:
 * the server sends the lines, the total, the saving, the effective monthly price and the labels, and the
 * browser only chooses which of them to show and how to write the number.
 */

export type MoneyValue = string | number | null | undefined

const NUMBER_LOCALE = { en: 'en-PK', ur: 'ur-PK', ar: 'ar' } as const

/** Writes a server amount. Whole amounts have no decimals; anything else keeps the server's two. */
export function formatAmount(value: MoneyValue, currency = 'PKR', locale: 'en' | 'ur' | 'ar' = 'en'): string {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return ''
  const whole = Number.isInteger(n)
  return new Intl.NumberFormat(NUMBER_LOCALE[locale] ?? 'en-PK', {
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
export function audienceLabel(audience: PlanAudience | string | null | undefined, locale: PriceLocale = 'en'): string | null {
  if (audience === 'WOMEN') return priceText('audWomen', locale)
  if (audience === 'MEN') return priceText('audMen', locale)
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
  trialPlan: { en: 'Trial Plan', ur: 'ٹرائل پلان', ar: 'خطة تجريبية' },
  aMonth: { en: '{amount} a month', ur: '{amount} فی مہینہ', ar: '{amount} شهرياً' },
  from: { en: 'From {amount}', ur: '{amount} سے شروع', ar: 'ابتداءً من {amount}' },
  savePercent: { en: 'Save {percent}%', ur: '{percent}% بچائیں', ar: 'وفّر {percent}%' },
  savePercentOver: { en: 'Save {percent}% over {period}', ur: '{period} پر {percent}% بچائیں', ar: 'وفّر {percent}% خلال {period}' },
  saveOver: { en: 'Save {amount} over {period}', ur: '{period} پر {amount} بچائیں', ar: 'وفّر {amount} خلال {period}' },
  upToVisits: { en: 'Up to {n} visits', ur: 'زیادہ سے زیادہ {n} دورے', ar: 'حتى {n} زيارة' },
  freezeUpTo: { en: 'Freeze up to {n} days', ur: '{n} دن تک فریز کریں', ar: 'تجميد حتى {n} يومًا' },
  joiningFeePlus: { en: '+ {amount} joining fee', ur: '+ {amount} جوائننگ فیس', ar: '+ {amount} رسوم الانضمام' },
  subscribeNow: { en: 'Subscribe Now', ur: 'ابھی سبسکرائب کریں', ar: 'اشترك الآن' },
  startTrial: { en: 'Start Free Trial', ur: 'مفت ٹرائل شروع کریں', ar: 'ابدأ التجربة المجانية' },
  featAccess: { en: 'Full gym access', ur: 'جم تک مکمل رسائی', ar: 'دخول كامل إلى النادي' },
  featLocker: { en: 'Locker room access', ur: 'لاکر روم تک رسائی', ar: 'الدخول إلى غرفة الخزائن' },
  featParking: { en: 'Free parking', ur: 'مفت پارکنگ', ar: 'موقف سيارات مجاني' },
  audWomen: { en: 'Women only', ur: 'صرف خواتین', ar: 'للنساء فقط' },
  audMen: { en: 'Men only', ur: 'صرف مرد', ar: 'للرجال فقط' },
  sizeRange: { en: '{min} to {max} members', ur: '{min} سے {max} ارکان', ar: 'من {min} إلى {max} أعضاء' },
  sizeOne: { en: '{max} members', ur: '{max} ارکان', ar: '{max} أعضاء' },
  quoteDuration: { en: 'Duration', ur: 'مدت', ar: 'المدة' },
  quoteTotal: { en: 'Total', ur: 'کل رقم', ar: 'الإجمالي' },
  quoteThatIs: { en: 'That is {amount} a month.', ur: 'یعنی {amount} فی مہینہ۔', ar: 'أي {amount} شهرياً.' },
  quotePeriod: { en: 'Period', ur: 'عرصہ', ar: 'الفترة' },
  quoteJoiningNote: {
    en: 'This includes the one-time joining fee. You are not charged it again when you renew.',
    ur: 'اس میں ایک بار کی جوائننگ فیس شامل ہے۔ تجدید کے وقت آپ سے دوبارہ نہیں لی جائے گی۔',
    ar: 'يشمل هذا رسوم الانضمام لمرة واحدة. لن تُحتسب عليك مرة أخرى عند التجديد.',
  },
  referralOffer: { en: 'Referral offer', ur: 'ریفرل آفر', ar: 'عرض الإحالة' },
  lineJoiningFee: { en: 'Joining fee', ur: 'جوائننگ فیس', ar: 'رسوم الانضمام' },
  lineSecurityDeposit: { en: 'Security deposit', ur: 'سیکیورٹی ڈپازٹ', ar: 'مبلغ التأمين' },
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

type PluralForms = Partial<Record<'zero' | 'one' | 'two' | 'few' | 'many' | 'other', string>> & { other: string }
/** Names of a length of time, by plural category, for a period the browser has to write itself ({n} is the number). */
const PERIOD_COPY: Record<PriceLocale, Record<'DAY' | 'WEEK' | 'MONTH' | 'YEAR', PluralForms>> = {
  en: {
    DAY: { one: '{n} day', other: '{n} days' }, WEEK: { one: '{n} week', other: '{n} weeks' },
    MONTH: { one: '{n} month', other: '{n} months' }, YEAR: { one: '{n} year', other: '{n} years' },
  },
  ur: {
    DAY: { other: '{n} دن' }, WEEK: { one: '{n} ہفتہ', other: '{n} ہفتے' },
    MONTH: { other: '{n} ماہ' }, YEAR: { other: '{n} سال' },
  },
  ar: {
    DAY: { one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', other: '{n} يوم' },
    WEEK: { one: 'أسبوع واحد', two: 'أسبوعان', few: '{n} أسابيع', many: '{n} أسبوعًا', other: '{n} أسبوع' },
    MONTH: { one: 'شهر واحد', two: 'شهران', few: '{n} أشهر', many: '{n} شهرًا', other: '{n} شهر' },
    YEAR: { one: 'سنة واحدة', two: 'سنتان', few: '{n} سنوات', many: '{n} سنة', other: '{n} سنة' },
  },
}
const PERIOD_TAG = { en: 'en', ur: 'ur', ar: 'ar' } as const

/** "3 months" written in the locale from the option's unit and number. Null when the unit is not one we know. */
export function periodText(unit: string | undefined, value: number | undefined, locale: PriceLocale = 'en'): string | null {
  const n = Number(value)
  if (!unit || !Number.isFinite(n)) return null
  const forms = PERIOD_COPY[locale]?.[unit as 'DAY']
  if (!forms) return null
  const form = forms[new Intl.PluralRules(PERIOD_TAG[locale]).select(n) as keyof PluralForms] ?? forms.other
  return form.replace('{n}', String(n))
}

/**
 * The saving line of a duration. English keeps the server's own sentence ("Save Rs 1,200 3 months at monthly price").
 * Any other language is built from the numbers only, because the server's sentence is English.
 */
export function savingLine(amount: MoneyValue, comparisonLabel: string | undefined, period: string | null, currency: string, locale: PriceLocale): string {
  const money = formatAmount(amount, currency, locale)
  if (locale === 'en') return `${priceText('save', 'en', { amount: money })}${comparisonLabel ? ` ${comparisonLabel}` : ''}`
  return period ? priceText('saveOver', locale, { amount: money, period }) : priceText('save', locale, { amount: money })
}
