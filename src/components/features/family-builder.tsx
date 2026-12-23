'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle, Clock, Mail, Trash2, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/features/error-state'
import { FamilyPayment } from '@/components/features/family-payment'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { CheckoutResult, familiesApi } from '@/lib/api/families'
import { ERROR_COPY_FALLBACK, resolveApiError } from '@/lib/api/error-copy'
import { AccountGenderNotice, genderIssueOf } from '@/components/features/account-gender-notice'
import { GenderIssueCode, genderText } from '@/lib/account-gender'
import {
  famText, FamilyMemberRow, newKey, notReadySlots, NotReadySlot, RELATIONSHIPS, slotStateText,
} from '@/lib/families'
import { formatDate } from '@/lib/utils'

const QUOTE_CHANGED = ['stale_quote', 'quote_already_used', 'quote_amount_mismatch']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface Props {
  familyId: string
  pricingOptionId: string
  /** The family plan's capacity (the server's). Slot 1 is the payer; slots 2..capacity are invitations. */
  capacity: number
  currency?: string
  businessId?: string
  /** The family's tenant id from a server row (optional: the server finds the gym itself). Never a businessId. */
  organizationId?: string
  /** The server's roster (GET /me/families/:id). It is the only source of who is in which slot. */
  serverMembers?: FamilyMemberRow[]
  /** Called after an invitation is sent or removed so the roster is read again. */
  onRosterChanged?: () => void
}

/**
 * NEW-434: the payer's draft family. Invite by verified email into numbered slots, remove a pending invitation, read
 * the server's quote for the whole roster, then check out. The server decides roster readiness and every amount.
 */
export function FamilyBuilder({ familyId, pricingOptionId, capacity, currency, businessId, organizationId, serverMembers, onRosterChanged }: Props) {
  const [blocked, setBlocked] = useState<NotReadySlot[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [genderIssue, setGenderIssue] = useState<GenderIssueCode | null>(null)
  const [wantQuote, setWantQuote] = useState(false)
  const [priceChanged, setPriceChanged] = useState(false)
  const [done, setDone] = useState<CheckoutResult | null>(null)
  const attempt = useRef<{ quoteId: string; key: string } | null>(null)

  const update = () => { setBlocked(null); setWantQuote(false); onRosterChanged?.() }

  const quoteQuery = useQuery({
    queryKey: ['family-quote', familyId, pricingOptionId],
    queryFn: () => familiesApi.quote({ familyId, pricingOptionId }, organizationId),
    enabled: wantQuote && !done,
    gcTime: 0, staleTime: 0, retry: false, refetchOnWindowFocus: false,
  })
  const quote = quoteQuery.data
  // A roster that is not ready is a list of slots, not a generic failure.
  const quoteBlocked = quoteQuery.isError ? notReadySlots(quoteQuery.error) : null
  useEffect(() => { if (quoteBlocked) setBlocked(quoteBlocked) }, [quoteBlocked ? JSON.stringify(quoteBlocked) : ''])  // eslint-disable-line react-hooks/exhaustive-deps

  const checkout = useMutation({
    mutationFn: async () => {
      if (!quote?.quoteId) throw new Error('no quote')
      if (!attempt.current || attempt.current.quoteId !== quote.quoteId) attempt.current = { quoteId: quote.quoteId, key: newKey() }
      return familiesApi.checkout({ familyId, quoteId: quote.quoteId, idempotencyKey: attempt.current.key }, organizationId)
    },
    onSuccess: (res) => { setDone(res ?? {}); setError(null); setGenderIssue(null); setPriceChanged(false) },
    onError: (err) => {
      const ready = notReadySlots(err)
      if (ready) { setBlocked(ready); setWantQuote(false); return }
      const e = resolveApiError(err)
      if (e.code && QUOTE_CHANGED.includes(e.code)) {
        attempt.current = null // a changed quote is a new attempt
        setPriceChanged(true); setError(null); quoteQuery.refetch(); return
      }
      const g = genderIssueOf(err)
      if (g) { setGenderIssue(g); setError(null); return }
      setError(e.message) // any other failure keeps the key, so a retry is the same attempt
    },
  })

  if (done) {
    return (
      <div className="rounded-2xl border bg-white p-6 space-y-3" data-testid="family-done">
        <h2 className="font-bold flex items-center gap-2"><CheckCircle className="h-5 w-5 text-success" />{famText('doneTitle')}</h2>
        <p className="text-sm text-muted-foreground">{famText('doneBody')}</p>
        <FamilyPayment result={done} businessId={businessId} />
      </div>
    )
  }

  // The server's roster is the only source of slot state.
  const bySlot = new Map<number, SlotInfo>()
  {
    for (const m of serverMembers ?? []) {
      if (typeof m.slotNumber === 'number' && m.slotNumber >= 2 && m.state !== 'REMOVED' && m.state !== 'REPLACED') {
        bySlot.set(m.slotNumber, { invitationId: m.invitationId ?? undefined, state: m.state, label: m.displayName || m.emailMasked || undefined })
      }
    }
  }
  const blockedBySlot = new Map((blocked ?? []).map((b) => [b.slotNumber, b.state]))
  const open = Array.from({ length: Math.max(0, capacity - 1) }, (_, i) => i + 2)

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground" data-testid="family-own-gender">{genderText('familyOwnGender')}</p>
      <ol className="space-y-3" data-testid="family-slots">
        <li className="rounded-xl border bg-white p-4 text-sm flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-medium">{famText('slot')} 1</span><span className="text-muted-foreground">· {famText('you')}</span>
        </li>
        {open.map((n) => (
          <SlotRow
            key={n}
            slotNumber={n}
            familyId={familyId}
            organizationId={organizationId}
            invited={bySlot.get(n)}
            blockedState={blockedBySlot.get(n)}
            onInvited={update}
            onRemoved={update}
          />
        ))}
      </ol>

      {blocked && blocked.length > 0 && (
        <div role="alert" className="rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm space-y-1" data-testid="family-not-ready">
          <p className="font-medium flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{famText('notReadyTitle')}</p>
          <ul className="list-disc pl-5">
            {blocked.map((b) => <li key={b.slotNumber}>{famText('slot')} {b.slotNumber}: {slotStateText(b.state)}</li>)}
          </ul>
        </div>
      )}

      {!wantQuote ? (
        <Button onClick={() => { setWantQuote(true); setBlocked(null) }} data-testid="family-get-quote">{famText('getQuote')}</Button>
      ) : (
        <div className="space-y-4">
          <h2 className="font-semibold">{famText('quoteTitle')}</h2>
          {priceChanged && quote && !quoteQuery.isFetching && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm" data-testid="price-changed-notice">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />{ERROR_COPY_FALLBACK.stale_quote.en}
            </p>
          )}
          {quoteQuery.isLoading || (quoteQuery.isFetching && !quote) ? (
            <Skeleton className="h-32 rounded-xl" aria-label="Getting the price…" />
          ) : quoteQuery.isError && !quoteBlocked ? (
            <ErrorState error={quoteQuery.error} what="the family price" onRetry={() => quoteQuery.refetch()} compact genderContext="family" />
          ) : quote ? (
            <>
              <QuoteBreakdown quote={quote} currency={currency} />
              {genderIssue && <AccountGenderNotice code={genderIssue} context="family" onRetry={() => { setGenderIssue(null); checkout.mutate() }} />}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button loading={checkout.isPending || (priceChanged && quoteQuery.isFetching)} disabled={!quote.quoteId} onClick={() => checkout.mutate()} data-testid="family-confirm">
                {priceChanged ? famText('confirmNew') : famText('confirm')}
              </Button>
            </>
          ) : null}
        </div>
      )}
    </div>
  )
}

interface SlotInfo { invitationId?: string; state?: string; label?: string; expiresAt?: string }

function SlotRow({ slotNumber, familyId, organizationId, invited, blockedState, onInvited, onRemoved }: {
  slotNumber: number
  familyId: string
  organizationId?: string
  invited?: SlotInfo
  blockedState?: string
  onInvited: () => void
  onRemoved: () => void
}) {
  const [email, setEmail] = useState('')
  const [relationship, setRelationship] = useState<string>(RELATIONSHIPS[0])
  const [error, setError] = useState<string | null>(null)

  const invite = useMutation({
    mutationFn: () => familiesApi.invite(familyId, { slotNumber, email: email.trim(), relationship }, organizationId),
    onSuccess: () => {
      setError(null); setEmail('')
      onInvited()
    },
    onError: (err) => setError(resolveApiError(err).message),
  })
  const remove = useMutation({
    mutationFn: () => familiesApi.removeInvitation(familyId, invited!.invitationId!, organizationId),
    onSuccess: () => { setError(null); onRemoved() },
    onError: (err) => setError(resolveApiError(err).message),
  })

  return (
    <li className="rounded-xl border bg-white p-4 space-y-2 text-sm" data-testid={`family-slot-${slotNumber}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{famText('slot')} {slotNumber}</span>
        {invited && (
          <span className="flex items-center gap-1 text-xs text-muted-foreground" data-testid={`family-slot-${slotNumber}-state`}>
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {invited.label ? `${invited.label} · ` : ''}
            {blockedState ? slotStateText(blockedState)
              : invited.state === 'ACCEPTED' || invited.state === 'DESK_CONSENTED' ? famText('accepted')
              : invited.state && invited.state !== 'INVITED' ? slotStateText(invited.state)
              : `${famText('invited')}${invited.expiresAt ? ` · ${famText('expires')} ${formatDate(invited.expiresAt)}` : ''}`}
          </span>
        )}
      </div>
      {invited ? (
        invited.invitationId && invited.state !== 'ACCEPTED' && invited.state !== 'DESK_CONSENTED' && invited.state !== 'ACTIVE' && (
        <Button size="sm" variant="outline" loading={remove.isPending} onClick={() => remove.mutate()} className="gap-1">
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />{famText('removeInvite')}
        </Button>)
      ) : (
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => { e.preventDefault(); if (EMAIL.test(email.trim())) invite.mutate() }}
        >
          <label className="sr-only" htmlFor={`fam-email-${slotNumber}`}>{famText('emailLabel')}</label>
          <Input id={`fam-email-${slotNumber}`} type="email" inputMode="email" autoComplete="off" placeholder={famText('emailLabel')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className="sr-only" htmlFor={`fam-rel-${slotNumber}`}>{famText('relationship')}</label>
          <select id={`fam-rel-${slotNumber}`} className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={relationship} onChange={(e) => setRelationship(e.target.value)}>
            {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r.charAt(0) + r.slice(1).toLowerCase()}</option>)}
          </select>
          <Button type="submit" size="sm" loading={invite.isPending} disabled={!EMAIL.test(email.trim())} className="gap-1">
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />{famText('invite')}
          </Button>
        </form>
      )}
      {!invited && <p className="text-xs text-muted-foreground">{famText('inviteHint')}</p>}
      {error && <p role="alert" className="text-xs text-destructive" data-testid={`family-slot-${slotNumber}-error`}>{error}</p>}
    </li>
  )
}
