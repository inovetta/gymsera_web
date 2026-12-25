'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Clock, Info, Landmark, Lock, MapPin, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ErrorState } from '@/components/features/error-state'
import { discoveryApi, HostPaymentDetails } from '@/lib/api/discovery'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { referralsApi } from '@/lib/api/referrals'
import { forgetInvitation, isReferralLine, recalledInvitation, REFERRAL_COPY, REFERRAL_DEAD_CODES, REFERRAL_UNAVAILABLE_CODES } from '@/lib/referral'
import { meApi } from '@/lib/api/me'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { MembershipPlan, PricingOption } from '@/types'
import type { PriceLocale } from '@/lib/pricing'
import { formatCurrency } from '@/lib/utils'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { AccountGenderNotice, genderIssueOf } from '@/components/features/account-gender-notice'
import { GenderIssueCode } from '@/lib/account-gender'

/**
 * Phase 7 P9c (B): the website books a plan the way the app does
 * (gyms_era subscriptions/presentation/screens/payment_screen.dart):
 *   1. review the plan → the server creates the pending booking and prices it (no fee, R-74);
 *   2. the gym's own bank / wallet details and the server's amount → the traveller transfers,
 *      then picks the receipt (required) → payment request + receipt upload;
 *      a gym with no bank details: "Send request" and pay at the gym (no receipt);
 *   3. "Awaiting Host Approval".
 * The old dialog sent the booking on "Confirm Subscription" and said "Your membership has been
 * activated", which was not true.
 */

// The API's own limits (gymsera_be src/middleware/upload.js) and wording.
export const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PROOF_MAX_BYTES = 10 * 1024 * 1024
export const COPY = {
  proofRequired: 'Screenshot proof is required to submit manual bank transfer payment.',
  proofType: 'Only JPEG, PNG and WebP images are accepted',
  proofSize: 'File size must not exceed 10 MB',
  noBank: "This gym hasn't added bank details yet — send a request instead. You pay the gym directly and the host confirms your plan.",
  payDirect: 'You pay the gym directly by bank transfer or mobile wallet. GymsEra never asks for your card details.',
  awaitingTitle: 'Awaiting Host Approval',
  awaitingBody: 'Your payment proof has been uploaded. The host is verifying your transfer. Please check back shortly.',
  requestBody: 'Your request has been sent. Pay the gym directly; the host confirms your plan.',
} as const

const present = (v?: string | null): v is string => !!v && v.trim().length > 0
const hasBankAccount = (d: HostPaymentDetails | null | undefined) => !!d && (present(d.accountNumber) || present(d.iban))

type Step = 'review' | 'payment' | 'done'

/** NEW-432: the server refused the price the member was looking at. The review gets a fresh quote and asks again. */
const QUOTE_CHANGED_CODES = ['stale_quote', 'quote_amount_mismatch', 'quote_already_used']

interface SubscribeFlowDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: MembershipPlan | null
  /** The pricing option picked on the plan card; none for a plan without options (bought as before). */
  option?: PricingOption | null
  /** Language of the copy the browser writes around server prices (default English; the site has no locale setting yet). */
  locale?: PriceLocale
  branch: { id: string; branchName: string; address?: string | null } | null
  businessId: string
}

export function SubscribeFlowDialog({ open, onOpenChange, plan, option = null, branch, businessId, locale = 'en' }: SubscribeFlowDialogProps) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('review')
  const [booking, setBooking] = useState<{ subscriptionId: string; amount: number; currency?: string } | null>(null)
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [proof, setProof] = useState<File | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  // The account-gender answers (409 / 503) get their own panel with a way forward, not a red sentence.
  const [genderIssue, setGenderIssue] = useState<GenderIssueCode | null>(null)
  const [sentWithProof, setSentWithProof] = useState(false)
  // Set when the server says the quote no longer matches: the new total must be confirmed again.
  const [priceChanged, setPriceChanged] = useState(false)
  // NEW-435: the invitation remembered from /referrals/{id}. Set once the dialog opens (browser storage), cleared when the server refuses it.
  const [invitationId, setInvitationId] = useState<string | null>(null)
  const [referralRefused, setReferralRefused] = useState(false)
  // Only an INDIVIDUAL option can carry a referral; family options show nothing at all.
  const referralCapable = !!option && (option.membershipType || 'INDIVIDUAL') === 'INDIVIDUAL'

  // A new plan or a reopened dialog starts again at the review.
  useEffect(() => {
    if (open) return
    setStep('review')
    setBooking(null)
    setPaymentId(null)
    setProof(null)
    setProofError(null)
    setFormError(null)
    setGenderIssue(null)
    setPriceChanged(false)
    setReferralRefused(false)
  }, [open, plan?.id, option?.id, branch?.id])

  useEffect(() => {
    if (open) setInvitationId(recalledInvitation())
  }, [open, plan?.id, option?.id])

  // NEW-435: ask the server whether this invitation applies to this option. A failed or negative answer
  // is not an error for the member: the standard quote is shown with a generic note.
  const wantsReferral = open && step === 'review' && !!invitationId && referralCapable && !!branch && !referralRefused
  const offerQuery = useQuery({
    queryKey: ['referral-offer', businessId, branch?.id, option?.id ?? null, invitationId],
    queryFn: () =>
      referralsApi.getOffer({ businessId, branchId: branch!.id, pricingOptionId: option!.id, referralInvitationId: invitationId! }),
    enabled: wantsReferral,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const offerSettled = !wantsReferral || offerQuery.isSuccess || offerQuery.isError
  const referralId = wantsReferral && offerQuery.data?.eligible ? invitationId : null

  // The server prices the booking. The quote is read fresh each time the review opens (never cached).
  const quoteQuery = useQuery({
    queryKey: ['subscription-quote', plan?.id, option?.id ?? null, branch?.id, referralId],
    queryFn: () =>
      subscriptionsApi.getQuote({
        planId: plan!.id,
        businessId,
        branchId: branch!.id,
        ...(option ? { pricingOptionId: option.id, membershipType: option.membershipType || 'INDIVIDUAL' } : {}),
        ...(referralId ? { referralInvitationId: referralId } : {}),
      }),
    enabled: open && step === 'review' && !!plan && !!branch && offerSettled,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const quote = quoteQuery.data
  // The quote carries the discount only when the server put its REFERRAL line there.
  const referralApplied = !!referralId && quote?.referral?.eligible === true && !!quote.lines.some(isReferralLine)
  // The invitation was remembered but did not apply (offer said no, offer failed, or the quote dropped it).
  const referralNote =
    referralRefused ||
    (!!invitationId && referralCapable && !referralApplied && offerSettled && !quoteQuery.isLoading &&
      (offerQuery.isError || offerQuery.data?.eligible === false || quote?.referral?.eligible === false))

  const details = useQuery({
    queryKey: ['business-payment-details', businessId],
    queryFn: () => discoveryApi.getPaymentDetails(businessId),
    enabled: open && step === 'payment',
  })
  const detailsReady = details.isSuccess
  const bank = hasBankAccount(details.data)
  const wallets = [
    present(details.data?.jazzCashNumber) ? { id: 'jazzcash', title: 'JazzCash', number: details.data!.jazzCashNumber! } : null,
    present(details.data?.easyPaisaNumber) ? { id: 'easypaisa', title: 'EasyPaisa', number: details.data!.easyPaisaNumber! } : null,
  ].filter(Boolean) as Array<{ id: string; title: string; number: string }>
  // No bank account and no wallet: the traveller sends the request and pays at the gym (app: requestOnly).
  const requestOnly = detailsReady && !bank && wallets.length === 0

  const book = useMutation({
    mutationFn: () =>
      subscriptionsApi.createSubscription({
        planId: plan!.id,
        businessId,
        branchId: branch!.id,
        ...(option ? { pricingOptionId: option.id, membershipType: option.membershipType || 'INDIVIDUAL' } : {}),
        ...(quote?.quoteId ? { quoteId: quote.quoteId } : {}),
        ...(referralApplied ? { referralInvitationId: referralId! } : {}),
      }),
    onSuccess: (res) => {
      if (referralApplied) forgetInvitation() // single use: it is reserved on the server now
      const amount = Number(res.data.payment?.amount ?? 0)
      setBooking({ subscriptionId: res.data.subscription.id, amount, currency: res.data.payment?.currency })
      setFormError(null)
      setGenderIssue(null)
      setPriceChanged(false)
      // A free plan needs no payment (the app skips the payment request too).
      if (amount === 0) {
        setSentWithProof(false)
        setStep('done')
      } else {
        setStep('payment')
      }
    },
    onError: (err) => {
      const e = resolveApiError(err)
      if (e.code && REFERRAL_UNAVAILABLE_CODES.includes(e.code)) {
        // NEW-435: the offer no longer holds. Generic wording; a fresh standard quote is shown and confirmed again.
        if (REFERRAL_DEAD_CODES.includes(e.code)) {
          forgetInvitation()
          setInvitationId(null)
        }
        setReferralRefused(true)
        setPriceChanged(true)
        setFormError(null)
        return
      }
      if (e.code && QUOTE_CHANGED_CODES.includes(e.code)) {
        // A re-quote, not a retry of the old one: the member sees the new total and confirms it.
        setPriceChanged(true)
        setFormError(null)
        quoteQuery.refetch()
        return
      }
      const g = genderIssueOf(err)
      if (g) { setGenderIssue(g); setFormError(null); return }
      setGenderIssue(null)
      setFormError(e.message)
    },
  })

  const pay = useMutation({
    mutationFn: async () => {
      let id = paymentId
      if (!id) {
        const res = await meApi.submitPaymentRequest({
          subscriptionId: booking!.subscriptionId,
          method: requestOnly ? 'CASH' : 'BANK_TRANSFER',
        })
        id = res.data.payment.id
        setPaymentId(id)
      }
      if (!requestOnly) await meApi.uploadPaymentProof(id, proof!)
    },
    onSuccess: () => {
      setSentWithProof(!requestOnly)
      setFormError(null)
      setStep('done')
    },
    onError: (err) => setFormError(resolveApiError(err).message),
  })

  const pickProof = (file: File | undefined) => {
    setFormError(null)
    if (!file) return
    if (!PROOF_TYPES.includes(file.type)) {
      setProof(null)
      setProofError(COPY.proofType)
      return
    }
    if (file.size > PROOF_MAX_BYTES) {
      setProof(null)
      setProofError(COPY.proofSize)
      return
    }
    setProofError(null)
    setProof(file)
  }

  const submit = () => {
    if (!requestOnly && !proof) {
      setProofError(COPY.proofRequired)
      return
    }
    pay.mutate()
  }

  if (!plan || !branch) return null
  const currency = booking?.currency || plan.currency
  const total = booking ? formatCurrency(booking.amount, currency) : ''

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {step === 'review' ? 'Confirm Subscription' : step === 'payment' ? 'Payment' : COPY.awaitingTitle}
          </DialogTitle>
        </DialogHeader>

        {step === 'review' && (
          <div className="space-y-4 py-2">
            <div className="flex flex-wrap items-center gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold text-primary">{branch.branchName.charAt(0)}</span>
              </div>
              <div className="flex-1 min-w-[9rem]">
                <p className="text-sm font-semibold break-words">{branch.branchName}</p>
                {branch.address && (
                  <p className="text-xs text-muted-foreground flex items-start gap-1 mt-0.5 break-words">
                    <MapPin className="h-3 w-3 shrink-0 mt-0.5" />{branch.address}
                  </p>
                )}
              </div>
              <Badge variant="outline" className="text-success border-success/30 bg-success/10 shrink-0 text-xs">Selected</Badge>
            </div>
            <div className="bg-muted rounded-xl p-4 space-y-3">
              <Row label="Plan" value={plan.name} />
            </div>
            {priceChanged && quote && !quoteQuery.isFetching && (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm" data-testid="price-changed-notice">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                {ERROR_COPY_FALLBACK.stale_quote.en}
              </p>
            )}
            {referralNote && (
              <p className="flex items-start gap-2 text-xs text-muted-foreground" data-testid="referral-unavailable-note">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                {REFERRAL_COPY.unavailable}
              </p>
            )}
            {!offerSettled || quoteQuery.isLoading || (quoteQuery.isFetching && !quote) ? (
              <Skeleton className="h-32 rounded-xl" aria-label="Getting the price…" />
            ) : quoteQuery.isError ? (
              <ErrorState error={quoteQuery.error} what="the price" onRetry={() => quoteQuery.refetch()} compact />
            ) : quote ? (
              <QuoteBreakdown quote={quote} currency={plan.currency} locale={locale} />
            ) : null}
            <p className="text-xs text-muted-foreground">Next you see the gym&apos;s payment details. Your plan starts when the host confirms your payment.</p>
          </div>
        )}

        {step === 'payment' && (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between rounded-xl bg-muted px-4 py-3">
              <span className="text-xs font-bold tracking-wide text-muted-foreground">TOTAL AMOUNT</span>
              <span className="text-lg font-bold" data-testid="amount-due">{total}</span>
            </div>

            {details.isLoading ? (
              <div className="space-y-2" aria-label="Loading the gym's payment details…">
                <Skeleton className="h-24 rounded-xl" />
              </div>
            ) : details.isError ? (
              <ErrorState error={details.error} what="the gym's payment details" onRetry={() => details.refetch()} compact />
            ) : bank ? (
              <div className="rounded-xl border-2 border-primary p-4 space-y-1 text-sm" data-testid="bank-details">
                <p className="font-bold flex items-center gap-2"><Landmark className="h-4 w-4 text-primary" />Bank Transfer</p>
                {present(details.data?.bankName) && <p className="text-xs text-muted-foreground">Bank: {details.data!.bankName}</p>}
                {present(details.data?.accountTitle) && <p className="text-xs text-muted-foreground">Account: {details.data!.accountTitle}</p>}
                {present(details.data?.accountNumber) && <p className="text-xs text-muted-foreground">Account No: {details.data!.accountNumber}</p>}
                {present(details.data?.iban) && <p className="text-xs text-muted-foreground">IBAN: {details.data!.iban}</p>}
                {present(details.data?.branchCode) && <p className="text-xs text-muted-foreground">Branch code: {details.data!.branchCode}</p>}
                {present(details.data?.additionalInstructions) && <p className="text-xs text-muted-foreground">{details.data!.additionalInstructions}</p>}
                <p className="pt-1 text-xs font-medium text-primary">Transfer {total} to the account above. Keep your transfer receipt — you&apos;ll upload it below.</p>
              </div>
            ) : wallets.length === 0 ? (
              <div className="flex items-start gap-3 rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                <Info className="h-5 w-5 shrink-0" />{COPY.noBank}
              </div>
            ) : null}

            {detailsReady && wallets.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-bold">Pay with wallet</p>
                {wallets.map((w) => (
                  <div key={w.id} className="flex justify-between gap-3 rounded-xl border px-4 py-3 text-sm">
                    <span className="font-semibold">{w.title}</span>
                    <span className="text-muted-foreground min-w-0 break-all text-end">{w.number}</span>
                  </div>
                ))}
              </div>
            )}

            {detailsReady && !requestOnly && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Transfer receipt</p>
                <input
                  ref={fileInput}
                  type="file"
                  accept={PROOF_TYPES.join(',')}
                  className="hidden"
                  data-testid="proof-input"
                  onChange={(e) => pickProof(e.target.files?.[0])}
                />
                <Button type="button" variant="outline" className="w-full" onClick={() => fileInput.current?.click()}>
                  <Upload className="mr-2 h-4 w-4" />{proof ? proof.name : 'Choose receipt image'}
                </Button>
                <p className="text-xs text-muted-foreground">JPEG, PNG or WebP, up to 10 MB.</p>
                {proofError && <p role="alert" className="text-xs text-destructive">{proofError}</p>}
              </div>
            )}

            <p className="flex items-start gap-2 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />{COPY.payDirect}</p>
          </div>
        )}

        {step === 'done' && (
          <div className="space-y-3 py-2 text-sm">
            <p className="flex items-start gap-2">
              <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              {booking && booking.amount === 0
                ? 'Your request has been sent. The host confirms your plan.'
                : sentWithProof ? COPY.awaitingBody : COPY.requestBody}
            </p>
          </div>
        )}

        {genderIssue && (
          <AccountGenderNotice code={genderIssue} onRetry={() => { setGenderIssue(null); book.mutate() }} onChoosePlan={() => onOpenChange(false)} />
        )}
        {formError && <p role="alert" className="text-sm text-destructive break-words">{formError}</p>}

        <DialogFooter>
          {step === 'review' && (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                loading={book.isPending || (priceChanged && quoteQuery.isFetching)}
                disabled={!quote || quoteQuery.isFetching}
                onClick={() => book.mutate()}
              >
                {priceChanged ? 'Confirm new price' : 'Continue to payment'}
              </Button>
            </>
          )}
          {step === 'payment' && (
            <Button
              className="w-full"
              loading={pay.isPending}
              disabled={!detailsReady || !booking}
              onClick={submit}
            >
              {requestOnly ? 'Send request' : "I've Paid — Upload Receipt"}
            </Button>
          )}
          {step === 'done' && (
            <Button className="w-full" onClick={() => { onOpenChange(false); router.push('/subscriptions') }}>
              View My Requests
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium capitalize min-w-0 break-words text-end">{value}</span>
    </div>
  )
}
