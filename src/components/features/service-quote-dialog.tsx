'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ErrorState } from '@/components/features/error-state'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { isRouteNotLive, ServicePurchaseResult } from '@/lib/api/services'
import { Quote } from '@/lib/pricing'
import { newIdempotencyKey, SERVICE_COPY } from '@/lib/services'

/** The server refused the quote the member was looking at: a fresh one is read and confirmed again. */
const QUOTE_CHANGED_CODES = ['stale_quote', 'quote_already_used', 'quote_amount_mismatch']

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Rows above the price: what is being bought and where. */
  summary: Array<{ label: string; value: string }>
  /** Identifies the thing quoted; a new value starts a fresh quote and a fresh attempt. */
  queryKey: Array<string | number | null | undefined>
  getQuote: () => Promise<Quote>
  submit: (body: { quoteId: string; idempotencyKey: string }) => Promise<ServicePurchaseResult>
  confirmLabel?: string
  currency?: string
}

/**
 * NEW-433: quote → review `lines[]` → request. The result is a PENDING purchase; there is no online payment for
 * services, so the member is told to pay at the gym's reception. The idempotency key is one per attempt: it is
 * reused when the same quote is retried (network error) and replaced whenever the quote changes.
 */
export function ServiceQuoteDialog({ open, onOpenChange, title, summary, queryKey, getQuote, submit, confirmLabel = 'Request purchase', currency }: Props) {
  const router = useRouter()
  const attempt = useRef<{ quoteId: string; key: string } | null>(null)
  const [done, setDone] = useState<ServicePurchaseResult | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [priceChanged, setPriceChanged] = useState(false)
  const [notLive, setNotLive] = useState(false)

  useEffect(() => {
    if (open) return
    attempt.current = null
    setDone(null)
    setFormError(null)
    setPriceChanged(false)
    setNotLive(false)
  }, [open, ...queryKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const quoteQuery = useQuery({
    queryKey: ['service-quote', ...queryKey],
    queryFn: getQuote,
    enabled: open && !done,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const quote = quoteQuery.data
  const quoteNotLive = quoteQuery.isError && isRouteNotLive(quoteQuery.error)

  const request = useMutation({
    mutationFn: async () => {
      if (!quote?.quoteId) throw new Error('no quote')
      if (!attempt.current || attempt.current.quoteId !== quote.quoteId) {
        attempt.current = { quoteId: quote.quoteId, key: newIdempotencyKey() }
      }
      return submit({ quoteId: quote.quoteId, idempotencyKey: attempt.current.key })
    },
    onSuccess: (res) => {
      setDone(res)
      setFormError(null)
      setPriceChanged(false)
    },
    onError: (err) => {
      if (isRouteNotLive(err)) { setNotLive(true); return }
      const e = resolveApiError(err)
      if (e.code && QUOTE_CHANGED_CODES.includes(e.code)) {
        attempt.current = null // a new quote is a new attempt
        setPriceChanged(true)
        setFormError(null)
        quoteQuery.refetch()
        return
      }
      // Any other answer (including a network failure) keeps the key so a retry is the same attempt.
      setFormError(e.message)
    },
  })

  const purchase = done?.purchase
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{done ? SERVICE_COPY.pendingTitle : title}</DialogTitle>
        </DialogHeader>

        {done ? (
          <div className="space-y-3 py-2 text-sm" data-testid="service-pending">
            <p className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span>Your request is pending. {SERVICE_COPY.payAtReception}</span>
            </p>
            {(purchase?.serviceName || purchase?.branchName) && (
              <p className="text-xs text-muted-foreground" data-testid="service-pending-names">
                {[[purchase.serviceName, purchase.optionName].filter(Boolean).join(' — '), purchase.branchName].filter(Boolean).join(' at ')}
                {purchase.trainerName ? ` · with ${purchase.trainerName}` : ''}
              </p>
            )}
            {purchase?.status && <p className="text-xs text-muted-foreground">Status: {purchase.status}</p>}
          </div>
        ) : notLive || quoteNotLive ? (
          <p className="py-2 text-sm text-muted-foreground" data-testid="service-not-available">{SERVICE_COPY.notYet}</p>
        ) : (
          <div className="space-y-4 py-2">
            <div className="bg-muted rounded-xl p-4 space-y-2">
              {summary.map((r) => (
                <div key={r.label} className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{r.label}</span>
                  <span className="font-medium">{r.value}</span>
                </div>
              ))}
            </div>
            {priceChanged && quote && !quoteQuery.isFetching && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm" data-testid="price-changed-notice">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                {ERROR_COPY_FALLBACK.stale_quote.en}
              </p>
            )}
            {quoteQuery.isLoading || (quoteQuery.isFetching && !quote) ? (
              <Skeleton className="h-28 rounded-xl" aria-label="Getting the price…" />
            ) : quoteQuery.isError ? (
              <ErrorState error={quoteQuery.error} what="the price" onRetry={() => quoteQuery.refetch()} compact />
            ) : quote ? (
              <QuoteBreakdown quote={quote} currency={currency} />
            ) : null}
            <p className="text-xs text-muted-foreground">{SERVICE_COPY.payAtReception}</p>
          </div>
        )}

        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}

        <DialogFooter>
          {done ? (
            <Button className="w-full" onClick={() => { onOpenChange(false); router.push('/payments') }}>
              View my payments
            </Button>
          ) : notLive || quoteNotLive ? (
            <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                loading={request.isPending || (priceChanged && quoteQuery.isFetching)}
                disabled={!quote?.quoteId || quoteQuery.isFetching}
                onClick={() => request.mutate()}
              >
                {priceChanged ? 'Confirm new price' : confirmLabel}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
