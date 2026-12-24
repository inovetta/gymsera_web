'use client'

import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import { familiesApi } from '@/lib/api/families'
import { famText } from '@/lib/families'

/** NEW-434: /traveler/family-invitations/:id (the notification deep link). The id must be one of the caller's own invitations. */
export default function FamilyInvitationPage() {
  const { id } = useParams<{ id: string }>()
  // Follows the server's cursors (at most 5 pages of 20) until the invitation is found; never one large request.
  const { data: invitation, isLoading, error, refetch } = useQuery({ queryKey: ['family-invitation', id], queryFn: () => familiesApi.findInvitation(id), retry: false })
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('inviteTitle')}</h1>
      {isLoading ? <Skeleton className="h-28 rounded-xl" />
        : error ? <ErrorState error={error} what="your invitation" onRetry={() => refetch()} />
        : invitation ? <FamilyInvitationCard invitation={invitation} />
        : <EmptyState icon={Users} title={famText('familyInvitations')} description={famText('invitationGone')} actionLabel="Home" actionHref="/dashboard" />}
    </div>
  )
}
