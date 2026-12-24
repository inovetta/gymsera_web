'use client'

import { Calendar, Info } from 'lucide-react'
import { Quote, formatAmount, visibleQuoteLines, priceText, dirOf, PriceLocale } from '@/lib/pricing'
import { formatCalendarDate } from '@/lib/utils'
import { isReferralLine, REFERRAL_COPY } from '@/lib/referral'

/** The membership line carries the option's label; the migration's generic "Default" is shown as the localized plan-price label. */
function lineLabel(line: { type: string; description: string; memberName?: string | null }, locale: PriceLocale): string {
  if (line.type === 'MEMBERSHIP' && !line.memberName && (!line.description || line.description.trim().toLowerCase() === 'default')) return priceText('planPrice', locale)
  return line.description
}

/**
 * NEW-432: the server's quote, printed. Lines, total, labels and dates are shown exactly as sent; the
 * browser adds nothing up. `taxLine: null` draws no tax row.
 */
export function QuoteBreakdown({ quote, currency, title, locale = 'en' }: { quote: Quote; currency?: string; title?: string; locale?: PriceLocale }) {
  const cur = quote.currency || currency
  const lines = visibleQuoteLines(quote)
  return (
    <div className="space-y-3" data-testid="quote-breakdown" dir={dirOf(locale)}>
      {title && <p className="text-sm font-semibold">{title}</p>}
      <div className="bg-muted rounded-xl p-4 space-y-2">
        {quote.durationLabel && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Duration</span>
            <span className="font-medium" data-testid="quote-duration">{quote.durationLabel}</span>
          </div>
        )}
        {lines.map((line, i) =>
          isReferralLine(line) ? (
            // NEW-435: the server's own discount line and its sentence (who referred you); only the label is ours.
            <div key={`${line.type}-${i}`} className="flex justify-between gap-3 text-sm" data-testid="quote-referral-offer">
              <span className="text-muted-foreground">
                <span className="font-medium text-foreground">{REFERRAL_COPY.offerLabel}</span>
                <span className="block text-xs">{line.description}</span>
              </span>
              <span className="font-medium shrink-0">{formatAmount(line.amount, cur)}</span>
            </div>
          ) : (
          <div key={`${line.type}-${i}`} className="flex justify-between gap-3 text-sm" data-testid={`quote-line-${line.type}`}>
            <span className="text-muted-foreground">
              {line.memberName && (
                <span className="block font-medium text-foreground" data-testid="quote-line-member">
                  {typeof line.slotNumber === 'number' ? `${line.slotNumber}. ` : ''}{line.memberName}
                </span>
              )}
              {lineLabel(line, locale)}
            </span>
            <span className="font-medium shrink-0">{formatAmount(line.amount, cur)}</span>
          </div>
          )
        )}
        <div className="flex justify-between border-t pt-2 text-sm font-bold">
          <span>Total</span>
          <span data-testid="quote-total">{formatAmount(quote.total, cur)}</span>
        </div>
        {quote.effectiveMonthly !== null && quote.effectiveMonthly !== undefined && quote.effectiveMonthly !== '' && (
          <p className="text-xs text-muted-foreground" data-testid="quote-effective-monthly">
            That is {formatAmount(quote.effectiveMonthly, cur)} a month.
          </p>
        )}
        {quote.period && (
          <div className="flex justify-between text-sm" data-testid="quote-period">
            <span className="text-muted-foreground">Period</span>
            <span className="font-medium flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" />
              {formatCalendarDate(quote.period.startDate)} – {formatCalendarDate(quote.period.endDate)}
            </span>
          </div>
        )}
      </div>
      {quote.joiningFeeIncluded && (
        <p className="flex items-start gap-2 text-xs text-muted-foreground" data-testid="quote-joining-fee-note">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          This includes the one-time joining fee. You are not charged it again when you renew.
        </p>
      )}
    </div>
  )
}
