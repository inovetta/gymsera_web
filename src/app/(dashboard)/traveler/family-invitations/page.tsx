'use client'

import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import { familiesApi } from '@/lib/api/families'
import { famText } from '@/lib/families'

/** NEW-434: GET /me/family-invitations. Only invitations for the signed-in account appear. */
export default function FamilyInvitationsPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['family-invitations'], queryFn: () => familiesApi.listInvitations(), retry: false })
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('familyInvitations')}</h1>
      {isLoading ? <Skeleton className="h-28 rounded-xl" />
        : error ? <ErrorState error={error} what="your invitations" onRetry={() => refetch()} />
        : (data ?? []).length === 0 ? <EmptyState icon={Users} title={famText('familyInvitations')} description={famText('noInvitations')} />
        : <div className="space-y-3">{(data ?? []).map((i) => <FamilyInvitationCard key={i.id} invitation={i} />)}</div>}
    </div>
  )
}
