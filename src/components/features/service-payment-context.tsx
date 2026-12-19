import { Dumbbell } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { ServiceInvoiceLines } from '@/components/features/service-invoice-lines'
import { PaymentServicePurchase, ServiceInvoice, SERVICE_COPY } from '@/lib/services'
import { formatDate } from '@/lib/utils'

/** A payment's service name, or null when the row carries no service context (membership rows, older API). */
export function servicePaymentTitle(p: { paymentFor?: string; servicePurchase?: PaymentServicePurchase | null }): string | null {
  if (p.paymentFor !== 'SERVICE') return null
  const sp = p.servicePurchase
  if (!sp) return 'Service'
  return [sp.serviceName, sp.optionName].filter(Boolean).join(' — ') || 'Service'
}

/**
 * NEW-433: what a SERVICE payment row adds, from `servicePurchase` and `invoice` on the payment.
 * No subscription is assumed. Nothing is computed: the invoice lines and totals are the server's.
 */
export function ServicePaymentContext({ servicePurchase, invoice, paymentStatus }: {
  servicePurchase?: PaymentServicePurchase | null
  invoice?: ServiceInvoice | null
  paymentStatus: string
}) {
  const awaiting = paymentStatus === 'PENDING' || paymentStatus === 'STAFF_COLLECTED' || servicePurchase?.status === 'PENDING'
  return (
    <div className="mt-3 pt-3 border-t space-y-2" data-testid="service-payment-context">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
        {servicePurchase?.status && <Badge variant="outline" className="text-xs" data-testid="service-purchase-status">{servicePurchase.status}</Badge>}
        {servicePurchase?.periodStart && servicePurchase?.periodEnd && (
          <span data-testid="service-period">{formatDate(servicePurchase.periodStart)} – {formatDate(servicePurchase.periodEnd)}</span>
        )}
        {typeof servicePurchase?.remainingSessions === 'number' && (
          <span data-testid="service-sessions">{servicePurchase.remainingSessions} sessions left</span>
        )}
      </div>
      {awaiting && servicePurchase?.status !== 'ACTIVE' && (
        <p className="text-xs text-muted-foreground" data-testid="service-pay-at-reception">{SERVICE_COPY.payAtReception}</p>
      )}
      {invoice && <ServiceInvoiceLines invoice={invoice} />}
    </div>
  )
}
