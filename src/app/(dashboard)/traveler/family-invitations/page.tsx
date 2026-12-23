'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyInvitationCard } from '@/components/features/family-invitation-card'
import { familiesApi } from '@/lib/api/families'
import { famText } from '@/lib/families'

/** NEW-434: GET /me/family-invitations. Only invitations for the signed-in account appear. */
export default function FamilyInvitationsPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['family-invitations', page], queryFn: () => familiesApi.listInvitationsPage(undefined, { page, limit: 20 }), retry: false, placeholderData: (prev) => prev,
  })
  const hasNext = typeof data?.hasMore === 'boolean' ? data.hasMore : page < (data?.pagination?.totalPages ?? 1)
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('familyInvitations')}</h1>
      {isLoading ? <Skeleton className="h-28 rounded-xl" />
        : error ? <ErrorState error={error} what="your invitations" onRetry={() => refetch()} />
        : (data?.invitations ?? []).length === 0 && !data?.partial ? <EmptyState icon={Users} title={famText('familyInvitations')} description={famText('noInvitations')} />
        : (
          <div className="space-y-3">
            {data?.partial && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-partial">{famText('listPartial')}</p>}
            {(data?.invitations ?? []).map((i) => <FamilyInvitationCard key={i.id} invitation={i} />)}
            {(hasNext || page > 1) && (
              <div className="flex items-center justify-between pt-2" data-testid="invitations-paging">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{famText('prevPage')}</Button>
                <span className="text-xs text-muted-foreground">{page}</span>
                <Button size="sm" variant="outline" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>{famText('nextPage')}</Button>
              </div>
            )}
          </div>
        )}
    </div>
  )
}
