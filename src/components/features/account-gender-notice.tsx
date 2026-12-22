'use client'

import Link from 'next/link'
import { AlertTriangle, Clock, ShieldAlert } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { resolveApiError } from '@/lib/api/error-copy'
import { genderProfileHref, genderText, GenderContext, GenderIssueCode, isGenderIssueCode } from '@/lib/account-gender'

/** The gender code of an API failure, or null when it is some other error. */
export function genderIssueOf(error: unknown): GenderIssueCode | null {
  const code = resolveApiError(error).code
  return isGenderIssueCode(code) ? code : null
}

const here = () => (typeof window === 'undefined' ? '' : window.location.pathname + window.location.search)

/**
 * The three account-gender answers (purchase, quote and renewal), each with the one thing the traveller can do:
 * set the gender and come back, choose another plan, or retry. Never shows the raw code.
 */
export function AccountGenderNotice({ code, context = 'buy', onRetry, onChoosePlan, returnTo }: {
  code: GenderIssueCode
  context?: GenderContext
  onRetry?: () => void
  /** Mismatch: closes the dialog / goes back to the plan list. Omitted: the notice only explains. */
  onChoosePlan?: () => void
  /** Where to come back to after saving the gender. Default: the page the traveller is on. */
  returnTo?: string
}) {
  if (code === 'profile_gender_required') {
    return (
      <div role="alert" className="min-w-0 space-y-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm" data-testid="gender-required">
        <p className="flex items-start gap-2 font-semibold"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{genderText('requiredTitle')}</p>
        <p>{genderText(context === 'family' ? 'requiredBodyFamily' : 'requiredBody')}</p>
        <Link href={genderProfileHref(returnTo ?? here())} className={buttonVariants({ className: 'w-full sm:w-auto' })} data-testid="gender-required-action">
          {genderText('requiredAction')}
        </Link>
        <p className="text-xs text-muted-foreground">{genderText('requiredReturnHint')}</p>
      </div>
    )
  }
  if (code === 'plan_audience_mismatch') {
    const body = context === 'renew' ? 'mismatchBodyRenew' : context === 'family' ? 'mismatchBodyFamily' : 'mismatchBody'
    return (
      <div role="alert" className="min-w-0 space-y-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm" data-testid="plan-audience-mismatch">
        <p className="flex items-start gap-2 font-semibold"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{genderText('mismatchTitle')}</p>
        <p>{genderText(body)}</p>
        {onChoosePlan && <Button variant="outline" className="w-full sm:w-auto" onClick={onChoosePlan}>{genderText('mismatchAction')}</Button>}
      </div>
    )
  }
  return (
    <div role="alert" className="min-w-0 space-y-2 rounded-xl border bg-muted/60 p-4 text-sm" data-testid="gender-lookup-unavailable">
      <p className="flex items-start gap-2 font-semibold"><Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{genderText('lookupTitle')}</p>
      <p>{genderText('lookupBody')}</p>
      {onRetry && <Button variant="outline" className="w-full sm:w-auto" onClick={onRetry}>{genderText('lookupAction')}</Button>}
    </div>
  )
}
