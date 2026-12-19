'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Gift, MailCheck, Info } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { isInvitationId, rememberInvitation } from '@/lib/referral'

/**
 * NEW-435 (gymsera_be docs/changes/NEW-435.md §7 "Web"): the page a friend's invitation link opens.
 * It explains the offer in plain words and sends the visitor to sign up or log in. It shows no price,
 * discount or partner: the server prices, and only for a verified invited email. There is no phone claim,
 * OTP or SMS path. The page never says whether an account exists for any address.
 */
export const REFERRAL_PAGE_COPY = {
  title: 'You have been invited to GymsEra',
  intro: 'A friend invited you to join a gym on GymsEra. If your invitation is still valid, you get a referral offer on your first membership.',
  stepsTitle: 'How it works',
  steps: [
    'Sign up or log in with the email address your invitation was sent to.',
    'Verify that email address with the code we send you.',
    'Choose a gym and an individual plan. Your referral offer is shown on the price review when it applies.',
  ],
  fineprint: 'The offer is for a first individual membership. The gym and GymsEra confirm it when you choose a plan. The price you see on the review is the price you pay.',
  invalid: 'This invitation link is not valid. Ask your friend to send it again.',
} as const

export function ReferralInvitation({ invitationId }: { invitationId: string }) {
  const { isAuthenticated } = useAuth()
  const valid = isInvitationId(invitationId)

  // Kept in this browser so the offer survives sign-up and email verification.
  useEffect(() => {
    if (valid) rememberInvitation(invitationId)
  }, [valid, invitationId])

  return (
    <div className="pt-24 pb-20 bg-slate-50 min-h-screen">
      <div className="mx-auto max-w-xl px-4">
        <div className="rounded-2xl border bg-white p-6 sm:p-8 shadow-sm space-y-6" data-testid="referral-invitation">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Gift className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold">{REFERRAL_PAGE_COPY.title}</h1>
          </div>

          {!valid ? (
            <p role="alert" className="text-sm text-muted-foreground" data-testid="referral-invalid">{REFERRAL_PAGE_COPY.invalid}</p>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{REFERRAL_PAGE_COPY.intro}</p>
              <div className="space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <MailCheck className="h-4 w-4 text-primary" aria-hidden="true" />{REFERRAL_PAGE_COPY.stepsTitle}
                </h2>
                <ol className="list-decimal pl-5 space-y-1.5 text-sm text-muted-foreground">
                  {REFERRAL_PAGE_COPY.steps.map((s) => <li key={s}>{s}</li>)}
                </ol>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                {isAuthenticated ? (
                  <Link href="/gyms" className={cn(buttonVariants(), 'flex-1')}>Find a gym</Link>
                ) : (
                  <>
                    <Link href="/auth/register" className={cn(buttonVariants(), 'flex-1')}>Sign up</Link>
                    <Link href="/auth/login?from=/gyms" className={cn(buttonVariants({ variant: 'outline' }), 'flex-1')}>Log in</Link>
                  </>
                )}
              </div>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />{REFERRAL_PAGE_COPY.fineprint}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
