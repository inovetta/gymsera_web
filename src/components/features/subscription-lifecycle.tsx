'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Pause, RefreshCw, Undo2, Receipt } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { subscriptionsApi, ReminderDays } from '@/lib/api/subscriptions'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { AccountGenderNotice, genderIssueOf } from '@/components/features/account-gender-notice'
import { GenderIssueCode } from '@/lib/account-gender'
import { newRequestId } from '@/lib/api/request-id'
import { useToast } from '@/hooks/use-toast'
import { formatCalendarDate, formatCurrency, cn } from '@/lib/utils'
import { MemberSubscription } from '@/types'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { Skeleton } from '@/components/ui/skeleton'

/**
 * NEW-429: the "Recent Packages" parts of a membership. Every number, date and yes/no here comes from
 * the server (branch timezone); this file only shows it. Each lifecycle field is optional, so an
 * older API response simply shows fewer actions and never throws.
 */

const REMINDER_CHOICES: ReminderDays[] = [1, 3, 7]

const QUERY_KEYS = [['my-subscriptions'], ['my-subscription-detail']]

/** The server's own sentence for a blockedReason / reasonCode when we have one, else nothing. */
const reasonText = (code?: string | null): string | null => (code && ERROR_COPY_FALLBACK[code]?.en) || null

const money = (value: string | null | undefined, currency?: string) => {
  const n = Number(value)
  return value != null && value !== '' && Number.isFinite(n) ? formatCurrency(n, currency) : null
}

const isDateOnly = (v?: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Progress through the paid period: days used of total days. Frozen days are shown apart, never counted as used. */
export function SubscriptionProgress({ subscription }: { subscription: MemberSubscription }) {
  const { totalDays, usedDays, remainingDays, frozenDays } = subscription
  if (!totalDays || totalDays <= 0 || usedDays === undefined) return null
  const used = Math.min(Math.max(usedDays, 0), totalDays)
  const percent = Math.round((used / totalDays) * 100)
  return (
    <div className="space-y-1.5" data-testid="subscription-progress">
      <Progress
        value={percent}
        className="h-2"
        aria-label={`${used} of ${totalDays} days used`}
        aria-valuenow={percent}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{used} of {totalDays} days used</span>
        {remainingDays !== undefined && <span>{remainingDays} {remainingDays === 1 ? 'day' : 'days'} left</span>}
      </div>
      {!!frozenDays && frozenDays > 0 && (
        <p className="text-xs text-warning">{frozenDays} frozen {frozenDays === 1 ? 'day' : 'days'} (not counted as used)</p>
      )}
    </div>
  )
}

/** Short status lines: freeze request / freeze running, reminder, refund deadline and why an action is missing. */
export function SubscriptionLifecycleNotes({ subscription }: { subscription: MemberSubscription }) {
  const { freeze, refund, reminder } = subscription
  const lines: { key: string; text: string; tone?: 'warning' }[] = []

  if (freeze?.pendingRequest) {
    const p = freeze.pendingRequest
    lines.push({
      key: 'freeze-pending',
      tone: 'warning',
      text: `Freeze requested from ${formatCalendarDate(p.startDate)}${p.days ? ` for ${p.days} ${p.days === 1 ? 'day' : 'days'}` : ''}. Waiting for the gym to approve; your membership stays active until then.`,
    })
  }
  if (freeze?.activeFreeze) {
    const end = freeze.activeFreeze.endDate ?? subscription.freezeTo
    lines.push({ key: 'freeze-active', tone: 'warning', text: end ? `Frozen until ${formatCalendarDate(end)}` : 'Your membership is frozen' })
  } else if (subscription.status === 'FROZEN' && subscription.freezeFrom && subscription.freezeTo) {
    lines.push({ key: 'freeze-active', tone: 'warning', text: `Frozen until ${formatCalendarDate(subscription.freezeTo)}` })
  }
  if (reminder?.daysBefore) {
    lines.push({ key: 'reminder', text: `Reminder: ${reminder.daysBefore} ${reminder.daysBefore === 1 ? 'day' : 'days'} before it ends` })
  }
  if (refund?.eligible && isDateOnly(refund.deadlineDate)) {
    lines.push({ key: 'refund', text: `Refund available until ${formatCalendarDate(refund.deadlineDate)}` })
  }
  if (subscription.buyAgainBlockedReason === 'renewal_pending') {
    lines.push({ key: 'renewal', text: 'A renewal request is already waiting for the gym. Buy Again is available after it is decided.' })
  }
  if (!lines.length) return null
  return (
    <ul className="space-y-1" data-testid="subscription-lifecycle-notes">
      {lines.map((l) => (
        <li key={l.key} className={cn('text-xs rounded-md px-2 py-1.5', l.tone === 'warning' ? 'bg-warning/10 text-warning' : 'bg-muted text-muted-foreground')}>
          {l.text}
        </li>
      ))}
    </ul>
  )
}

interface SubscriptionActionsProps {
  subscription: MemberSubscription
  /** The tenant subscription id the API routes use. */
  subscriptionId: string
}

/**
 * What each button needs comes only from the server's flags. A missing flag hides the action, so a
 * response from an older API shows no new action and never throws.
 */
export function actionFlags(subscription: MemberSubscription) {
  const { freeze, refund, reminder, status } = subscription
  const canRequestFreeze = status === 'ACTIVE' && freeze?.allowed === true && freeze.canRequest === true
  const freezeBlocked = status === 'ACTIVE' && freeze?.allowed === true && freeze.canRequest === false && !freeze.pendingRequest
    ? reasonText(freeze.blockedReason)
    : null
  const canWithdrawFreeze = status === 'ACTIVE' && !!freeze?.pendingRequest
  const canRefund = (status === 'ACTIVE' || status === 'FROZEN') && refund?.eligible === true
  const canSetReminder = status === 'ACTIVE' && reminder !== undefined
  // An API that sends no Buy Again flag keeps the old behaviour: renew an expired membership.
  const legacyRenew = subscription.canBuyAgain === undefined && status === 'EXPIRED'
  const canBuyAgain = subscription.canBuyAgain === true || legacyRenew
  const chooseAPlan = subscription.canBuyAgain === false && subscription.buyAgainBlockedReason === 'plan_inactive'
  const canWithdraw = subscription.canWithdraw === true
  return { canRequestFreeze, freezeBlocked, canWithdrawFreeze, canRefund, canSetReminder, canBuyAgain, chooseAPlan, canWithdraw }
}

/** Renders nothing (and runs no hooks) when no action applies. */
export function SubscriptionActions(props: SubscriptionActionsProps) {
  const f = actionFlags(props.subscription)
  if (!Object.values(f).some(Boolean)) return null
  return <SubscriptionActionsInner {...props} />
}

function SubscriptionActionsInner({ subscription, subscriptionId }: SubscriptionActionsProps) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const plan = subscription.membershipPlan
  const currency = plan?.currency
  const { freeze, refund, reminder } = subscription
  const status = subscription.status

  const [freezeOpen, setFreezeOpen] = useState(false)
  const [freezeStart, setFreezeStart] = useState('')
  const [freezeDays, setFreezeDays] = useState('')
  const [freezeReason, setFreezeReason] = useState('')
  const [refundOpen, setRefundOpen] = useState(false)
  const [refundReason, setRefundReason] = useState('')
  const [reminderOpen, setReminderOpen] = useState(false)
  const [buyAgainOpen, setBuyAgainOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  // One key per open dialog: a double tap or a retry cannot create a second request.
  const [idempotencyKey, setIdempotencyKey] = useState('')
  // Renewal refused for the account's gender (409 / 503): explained inside the dialog, never a raw code.
  const [renewGenderIssue, setRenewGenderIssue] = useState<GenderIssueCode | null>(null)

  const refresh = () => QUERY_KEYS.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
  const fail = (title: string) => (error: unknown) =>
    toast({ title, description: resolveApiError(error).message, variant: 'destructive' })

  const freezeMutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.requestFreeze(
        subscriptionId,
        { startDate: freezeStart, days: Number(freezeDays), reason: freezeReason.trim() },
        idempotencyKey,
      ),
    onSuccess: () => {
      toast({ title: 'Freeze request sent', description: 'Your membership stays active until the gym approves it.', variant: 'success' })
      setFreezeOpen(false)
      refresh()
    },
    onError: fail('Could not send the freeze request'),
  })

  const withdrawFreezeMutation = useMutation({
    mutationFn: () => subscriptionsApi.withdrawFreezeRequest(subscriptionId),
    onSuccess: () => {
      toast({ title: 'Freeze request withdrawn', variant: 'success' })
      refresh()
    },
    onError: (e) => { fail('Could not withdraw the freeze request')(e); refresh() },
  })

  const withdrawMutation = useMutation({
    mutationFn: () => subscriptionsApi.withdrawPendingRequest(subscriptionId),
    onSuccess: () => {
      toast({ title: 'Request withdrawn', variant: 'success' })
      setWithdrawOpen(false)
      refresh()
    },
    onError: (e) => { fail('Could not withdraw the request')(e); setWithdrawOpen(false); refresh() },
  })

  const refundMutation = useMutation({
    mutationFn: () => subscriptionsApi.requestRefund(subscriptionId, refundReason.trim() || undefined, idempotencyKey),
    onSuccess: () => {
      toast({ title: 'Refund requested', description: 'Your membership has ended. The gym will review the refund.', variant: 'success' })
      setRefundOpen(false)
      refresh()
    },
    onError: (e) => { fail('Could not request the refund')(e); setRefundOpen(false); refresh() },
  })

  const reminderMutation = useMutation({
    mutationFn: (days: ReminderDays | null) =>
      days === null ? subscriptionsApi.removeReminder(subscriptionId) : subscriptionsApi.setReminder(subscriptionId, days),
    onSuccess: (_d, days) => {
      toast({ title: days === null ? 'Reminder removed' : `We will remind you ${days} ${days === 1 ? 'day' : 'days'} before it ends`, variant: 'success' })
      setReminderOpen(false)
      refresh()
    },
    onError: fail('Could not save the reminder'),
  })

  // NEW-432: Buy Again shows the server's price for the next period and asks before it requests anything.
  const [renewPriceChanged, setRenewPriceChanged] = useState(false)
  const renewQuote = useQuery({
    queryKey: ['renew-quote', subscriptionId, subscription.pricingOptionId ?? null],
    queryFn: () => subscriptionsApi.getRenewQuote(subscriptionId, subscription.pricingOptionId ? { pricingOptionId: subscription.pricingOptionId } : undefined),
    enabled: buyAgainOpen,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const quote = renewQuote.data

  const buyAgainMutation = useMutation({
    mutationFn: () =>
      subscriptionsApi.renewSubscription(subscriptionId, {
        ...(subscription.pricingOptionId ? { pricingOptionId: subscription.pricingOptionId } : {}),
        ...(subscription.membershipType ? { membershipType: subscription.membershipType } : {}),
        ...(quote?.quoteId ? { quoteId: quote.quoteId } : {}),
      }),
    onSuccess: () => {
      setRenewPriceChanged(false)
      setRenewGenderIssue(null)
      toast({ title: 'Renewal requested', description: 'It starts after your current period, once the gym approves and you pay.', variant: 'success' })
      setBuyAgainOpen(false)
      refresh()
    },
    onError: (e) => {
      const code = resolveApiError(e).code
      if (code && ['stale_quote', 'quote_amount_mismatch', 'quote_already_used'].includes(code)) {
        // A fresh quote and a second confirmation, not a silent retry at a different price.
        setRenewPriceChanged(true)
        renewQuote.refetch()
        return
      }
      const g = genderIssueOf(e)
      if (g) { setRenewGenderIssue(g); return }
      fail('Could not request the renewal')(e)
      setBuyAgainOpen(false)
      refresh()
    },
  })

  const { canRequestFreeze, freezeBlocked, canWithdrawFreeze, canRefund, canSetReminder, canBuyAgain, chooseAPlan, canWithdraw } = actionFlags(subscription)

  const openWith = (open: (v: boolean) => void) => { setIdempotencyKey(newRequestId()); open(true) }
  const freezeValid = !!freezeStart && Number(freezeDays) >= 1 && Number.isInteger(Number(freezeDays)) && freezeReason.trim().length > 0
  const refundAmount = money(refund?.amountPreview, currency)

  return (
    <>
      <div className="flex flex-wrap gap-2" data-testid="subscription-actions">
        {canBuyAgain && (
          <Button
            size="sm"
            variant="success"
            className="gap-1"
            loading={buyAgainMutation.isPending}
            onClick={() => { setRenewPriceChanged(false); setRenewGenderIssue(null); setBuyAgainOpen(true) }}
          >
            <RefreshCw className="h-3 w-3" />
            Buy Again
          </Button>
        )}
        {chooseAPlan && (
          <Link href="/gyms">
            <Button size="sm" variant="outline" className="gap-1">
              <RefreshCw className="h-3 w-3" />
              Choose a plan
            </Button>
          </Link>
        )}
        {canSetReminder && (
          <Button size="sm" variant="outline" className="gap-1" onClick={() => setReminderOpen(true)}>
            <Bell className="h-3 w-3" />
            {reminder ? 'Change Reminder' : 'Set Reminder'}
          </Button>
        )}
        {canRequestFreeze && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1"
            onClick={() => { setFreezeStart(''); setFreezeDays(''); setFreezeReason(''); openWith(setFreezeOpen) }}
          >
            <Pause className="h-3 w-3" />
            Request Freeze
          </Button>
        )}
        {canWithdrawFreeze && (
          <Button size="sm" variant="outline" className="gap-1" loading={withdrawFreezeMutation.isPending} onClick={() => withdrawFreezeMutation.mutate()}>
            <Undo2 className="h-3 w-3" />
            Withdraw freeze request
          </Button>
        )}
        {canRefund && (
          <Button size="sm" variant="ghost" className="gap-1 text-destructive hover:text-destructive" onClick={() => { setRefundReason(''); openWith(setRefundOpen) }}>
            <Receipt className="h-3 w-3" />
            Request refund
          </Button>
        )}
        {canWithdraw && (
          <Button size="sm" variant="ghost" className="gap-1" onClick={() => setWithdrawOpen(true)}>
            <Undo2 className="h-3 w-3" />
            Withdraw request
          </Button>
        )}
      </div>
      {freezeBlocked && <p className="text-xs text-muted-foreground">{freezeBlocked}</p>}

      {/* Freeze request */}
      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Request a freeze</DialogTitle>
            <DialogDescription>
              The gym must approve it. Your membership stays active until then, and the days you freeze are added to your end date.
              {freeze?.remainingDays !== undefined && ` You have ${freeze.remainingDays} freeze ${freeze.remainingDays === 1 ? 'day' : 'days'} left on this plan.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label htmlFor="freeze-start" className="mb-2 block">Start date</Label>
              <input
                id="freeze-start"
                type="date"
                value={freezeStart}
                min={isDateOnly(freeze?.minStartDate) ? freeze?.minStartDate ?? undefined : undefined}
                max={isDateOnly(freeze?.maxStartDate) ? freeze?.maxStartDate ?? undefined : undefined}
                onChange={(e) => setFreezeStart(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {isDateOnly(freeze?.minStartDate) && isDateOnly(freeze?.maxStartDate) && (
                <p className="text-xs text-muted-foreground mt-1">
                  Between {formatCalendarDate(freeze?.minStartDate)} and {formatCalendarDate(freeze?.maxStartDate)}.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="freeze-days" className="mb-2 block">Number of days</Label>
              <input
                id="freeze-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={freeze?.remainingDays}
                value={freezeDays}
                onChange={(e) => setFreezeDays(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <Label htmlFor="freeze-reason" className="mb-2 block">Reason</Label>
              <Textarea id="freeze-reason" value={freezeReason} maxLength={500} onChange={(e) => setFreezeReason(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFreezeOpen(false)}>Close</Button>
            <Button onClick={() => freezeMutation.mutate()} loading={freezeMutation.isPending} disabled={!freezeValid}>
              <Pause className="h-4 w-4 mr-2" />
              Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reminder */}
      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Expiry reminder</DialogTitle>
            <DialogDescription>We will notify you at 10:00 gym time, this many days before your membership ends.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-2 py-2" role="group" aria-label="Days before expiry">
            {REMINDER_CHOICES.map((d) => (
              <Button
                key={d}
                variant={reminder?.daysBefore === d ? 'default' : 'outline'}
                aria-pressed={reminder?.daysBefore === d}
                disabled={reminderMutation.isPending}
                onClick={() => reminderMutation.mutate(d)}
              >
                {d} {d === 1 ? 'day' : 'days'}
              </Button>
            ))}
          </div>
          <DialogFooter>
            {reminder && (
              <Button variant="ghost" disabled={reminderMutation.isPending} onClick={() => reminderMutation.mutate(null)}>Remove reminder</Button>
            )}
            <Button variant="outline" onClick={() => setReminderOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Refund confirmation */}
      <AlertDialog open={refundOpen} onOpenChange={setRefundOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request a refund?</AlertDialogTitle>
            <AlertDialogDescription>
              Your membership will end now. This cannot be undone.
              {refundAmount && ` Estimated refund: ${refundAmount}.`}
              {isDateOnly(refund?.deadlineDate) && ` Refunds are available until ${formatCalendarDate(refund?.deadlineDate)}.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div>
            <Label htmlFor="refund-reason" className="mb-2 block">Reason (optional)</Label>
            <Textarea id="refund-reason" value={refundReason} maxLength={500} onChange={(e) => setRefundReason(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my membership</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={refundMutation.isPending}
              onClick={(e) => { e.preventDefault(); refundMutation.mutate() }}
            >
              {refundMutation.isPending ? 'Requesting…' : 'End membership and request refund'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Buy Again: the server's price for the next period, confirmed before anything is requested */}
      <AlertDialog open={buyAgainOpen} onOpenChange={setBuyAgainOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{renewPriceChanged || subscription.priceChanged ? 'The price has changed' : 'Buy Again'}</AlertDialogTitle>
            <AlertDialogDescription>
              {renewPriceChanged
                ? ERROR_COPY_FALLBACK.stale_quote.en
                : 'Your renewal starts after your current period and needs the gym\'s approval and your payment.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {renewQuote.isLoading || (renewQuote.isFetching && !quote) ? (
            <Skeleton className="h-24 rounded-xl" aria-label="Getting the price…" />
          ) : renewQuote.isError && genderIssueOf(renewQuote.error) ? (
            <AccountGenderNotice code={genderIssueOf(renewQuote.error)!} context="renew" onRetry={() => renewQuote.refetch()} />
          ) : renewQuote.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {resolveApiError(renewQuote.error).message}{' '}
              <button type="button" className="underline" onClick={() => renewQuote.refetch()}>Try again</button>
            </p>
          ) : quote ? (
            <QuoteBreakdown quote={quote} currency={currency} />
          ) : null}
          {renewGenderIssue && (
            <AccountGenderNotice code={renewGenderIssue} context="renew" onRetry={() => { setRenewGenderIssue(null); buyAgainMutation.mutate() }} />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Not now</AlertDialogCancel>
            <AlertDialogAction
              disabled={buyAgainMutation.isPending || !quote || renewQuote.isFetching}
              onClick={(e) => { e.preventDefault(); buyAgainMutation.mutate() }}
            >
              {buyAgainMutation.isPending ? 'Requesting…' : renewPriceChanged ? 'Confirm new price' : 'Buy Again'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Withdraw an unpaid request */}
      <AlertDialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw this request?</AlertDialogTitle>
            <AlertDialogDescription>The gym has not approved or collected a payment yet. Nothing will be charged.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep request</AlertDialogCancel>
            <AlertDialogAction disabled={withdrawMutation.isPending} onClick={(e) => { e.preventDefault(); withdrawMutation.mutate() }}>
              {withdrawMutation.isPending ? 'Withdrawing…' : 'Withdraw request'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
