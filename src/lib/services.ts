import { Quote, readQuote, MoneyValue } from '@/lib/pricing'

/**
 * NEW-433 (gymsera_be docs/changes/NEW-433.md): additional services. Display-only helpers. The server owns every
 * price, line, tax and total: nothing here adds, subtracts, multiplies or rounds money, and plan audience does
 * not apply to services.
 */

export interface ServiceOption {
  id: string
  label: string
  durationType?: string | null
  durationValue?: number | null
  /** Server-written, e.g. "1 month". */
  durationLabel?: string | null
  /** null unless the option is month based and recurring: only then is a per-month figure shown. */
  effectiveMonthly?: MoneyValue
  price: MoneyValue
  currency?: string
  sessionCount?: number | null
  trainerId?: string | null
  /** First name plus last initial, as the server wrote it, when `trainerId` is set. */
  trainerName?: string | null
}

export interface ServiceOffer {
  id: string
  name: string
  description?: string | null
  serviceType: 'ONE_TIME' | 'PACKAGE' | 'RECURRING' | string
  branchId: string
  pricingOptions: ServiceOption[]
}

export interface ServiceAction { allowed: boolean; reasonCode?: string | null }

/** GET /me/services row (Next route). */
export interface ServicePurchase {
  id: string
  branchId: string
  serviceId: string
  optionId: string
  trainerId?: string | null
  trainerName?: string | null
  branchName?: string | null
  createdAt?: string
  /** Present on GET /me/services/:id: nested in the purchase. */
  payment?: { id: string; status: string; amount: MoneyValue; currency?: string; businessDate?: string } | null
  invoice?: ServiceInvoice | null
  status: 'PENDING' | 'ACTIVE' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | string
  amount: MoneyValue
  currency?: string
  periodStart?: string | null
  periodEnd?: string | null
  remainingSessions?: number | null
  serviceName?: string | null
  optionName?: string | null
  /** Member actions are only view and renew, each {allowed, reasonCode}. Members cannot cancel: there is no cancel action. */
  allowedActions?: { view?: ServiceAction; renew?: ServiceAction }
}

export interface ServiceInvoiceLine {
  id?: string
  type: 'SERVICE' | 'DISCOUNT' | 'TAX' | string
  description: string
  quantity?: number
  unitAmount?: MoneyValue
  amount: MoneyValue
  currency?: string
}

export interface ServiceInvoice {
  id: string
  invoiceNo?: string
  invoiceType?: string
  status?: string
  subtotal?: MoneyValue
  discountAmount?: MoneyValue
  taxAmount?: MoneyValue
  totalAmount?: MoneyValue
  dueDate?: string | null
  paidAt?: string | null
  currency?: string
  lines?: ServiceInvoiceLine[]
}

/** `servicePurchase` on a SERVICE row of /me/payments and /me/account-statement. */
export type PaymentServicePurchase = Pick<
  ServicePurchase,
  'id' | 'branchId' | 'serviceId' | 'optionId' | 'amount' | 'currency' | 'status' | 'periodStart' | 'periodEnd' | 'remainingSessions' | 'serviceName' | 'optionName'
>

type Raw = Record<string, unknown>

/**
 * Reads POST /services/quote (and renew-quote). The shape is the NEW-432 quote: `readQuote` keeps `lines[]`,
 * `taxLine` (null = no tax row) and the total as sent. The duration and per-month figure may sit on `option`;
 * a per-month figure is kept only when it is not null.
 */
export function readServiceQuote(raw: unknown): Quote {
  const q = (raw ?? {}) as Raw
  const option = (q.option ?? {}) as Raw
  const base = readQuote({ ...q, joiningFeeIncluded: false })
  const durationLabel = base.durationLabel ?? (typeof option.durationLabel === 'string' ? option.durationLabel : null)
  const em = base.effectiveMonthly ?? ((option.effectiveMonthly as MoneyValue) ?? null)
  return { ...base, durationLabel, effectiveMonthly: em, joiningFeeIncluded: false }
}

/** A fresh key. One per attempt: reuse it only to retry the very same quote. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/** Tax rows come only from server lines; `taxAmount` alone never draws a row. */
export const invoiceLinesToShow = (invoice: ServiceInvoice | null | undefined): ServiceInvoiceLine[] => invoice?.lines ?? []

export const serviceTypeLabel = (t: string): string =>
  t === 'PACKAGE' ? 'Package' : t === 'RECURRING' ? 'Recurring' : t === 'ONE_TIME' ? 'One time' : t

export const SERVICE_COPY = {
  payAtReception: "There is no online payment for services. Pay at the gym's reception to activate it.",
  pendingTitle: 'Request sent',
  notYet: 'My services is not available yet. It will appear here once the gym platform enables it.',
} as const
