'use client'

import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { familiesApi } from '@/lib/api/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { famText, familyHref, InboxInvitation } from '@/lib/families'
import { formatDate } from '@/lib/utils'
import { useState } from 'react'

/** NEW-434: one invitation for the invited person: accept or decline. Only the payer's name and plan are shown. */
export function FamilyInvitationCard({ invitation, onHandled }: {
  invitation: InboxInvitation
  /** Called after a successful accept or decline, so the inbox can reload from the first page. */
  onHandled?: (r: { kind: 'accepted' | 'declined'; invitation: InboxInvitation; familyId?: string }) => void
}) {
  const qc = useQueryClient()
  const [outcome, setOutcome] = useState<{ kind: 'accepted'; familyId: string } | { kind: 'declined' } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const settle = (kind: 'accepted' | 'declined') => ({
    onSuccess: (r: unknown) => {
      setError(null)
      const familyId = kind === 'accepted' ? (r as { familyId: string }).familyId : undefined
      setOutcome(kind === 'accepted' ? { kind, familyId: familyId as string } : { kind })
      qc.invalidateQueries({ queryKey: ['family-invitations'] })
      onHandled?.({ kind, invitation, familyId })
    },
    onError: (err: unknown) => setError(resolveApiError(err).message),
  })
  const accept = useMutation({ mutationFn: () => familiesApi.accept(invitation.id, invitation.organizationId), ...settle('accepted') })
  const decline = useMutation({ mutationFn: () => familiesApi.decline(invitation.id, invitation.organizationId), ...settle('declined') })

  return (
    <Card data-testid={`family-invitation-${invitation.id}`}>
      <CardContent className="p-5 space-y-3">
        {outcome ? (
          <div className="text-sm space-y-2" data-testid="family-invitation-outcome">
            <p>{outcome.kind === 'accepted' ? famText('acceptedBody') : famText('declinedBody')}</p>
            {outcome.kind === 'accepted' && <Link className="text-primary hover:underline" href={familyHref({ id: outcome.familyId, businessId: invitation.businessId, branchId: invitation.branchId })}>{famText('myFamily')}</Link>}
          </div>
        ) : (
          <>
            <div className="text-sm space-y-0.5">
              {invitation.planName && <p className="font-medium">{invitation.planName}{invitation.branchName ? ` · ${invitation.branchName}` : ''}</p>}
              {invitation.payerName && <p className="text-muted-foreground">{famText('invitedBy')} {invitation.payerName}</p>}
              <p className="text-xs text-muted-foreground">{famText('expires')} {formatDate(invitation.expiresAt)}</p>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex gap-2">
              <Button loading={accept.isPending} disabled={decline.isPending} onClick={() => accept.mutate()}>{famText('accept')}</Button>
              <Button variant="outline" loading={decline.isPending} disabled={accept.isPending} onClick={() => decline.mutate()}>{famText('decline')}</Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
