import { formatAmount } from '@/lib/pricing'
import { ServiceInvoice, invoiceLinesToShow } from '@/lib/services'

/**
 * NEW-433: the server's invoice for a service purchase, printed. Rows are the lines as sent (SERVICE, DISCOUNT, TAX);
 * a tax row appears only when the server sent a TAX line, never from `taxAmount` alone. The total is the server's.
 */
export function ServiceInvoiceLines({ invoice }: { invoice: ServiceInvoice }) {
  const lines = invoiceLinesToShow(invoice)
  return (
    <div className="space-y-1.5 text-xs" data-testid="service-invoice">
      <div className="flex justify-between text-muted-foreground">
        <span>Invoice {invoice.invoiceNo ?? ''}</span>
        {invoice.status && <span data-testid="service-invoice-status">{invoice.status}</span>}
      </div>
      {lines.map((l, i) => (
        <div key={l.id ?? `${l.type}-${i}`} className="flex justify-between gap-3" data-testid={`invoice-line-${l.type}`}>
          <span className="text-muted-foreground">{l.description}</span>
          <span className="font-medium shrink-0">{formatAmount(l.amount, l.currency ?? invoice.currency)}</span>
        </div>
      ))}
      {invoice.totalAmount !== undefined && invoice.totalAmount !== null && (
        <div className="flex justify-between border-t pt-1.5 font-bold text-sm">
          <span>Total</span>
          <span data-testid="service-invoice-total">{formatAmount(invoice.totalAmount, invoice.currency)}</span>
        </div>
      )}
    </div>
  )
}
