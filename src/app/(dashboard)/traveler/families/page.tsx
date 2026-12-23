'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { familiesApi } from '@/lib/api/families'
import { famText, familyHref } from '@/lib/families'

const PAGE_SIZE = 10

/**
 * NEW-434: My family. GET /me/families lists every family where the caller is the payer or an accepted member, any state,
 * newest first, with plan, gym, payer name, role and paging. Everything shown is what the server sent.
 */
export default function FamiliesPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['my-families', page],
    queryFn: () => familiesApi.listFamilies({ page, limit: PAGE_SIZE }),
    retry: false,
    placeholderData: (prev) => prev,
  })
  const families = data?.families ?? []
  const totalPages = data?.pagination?.totalPages ?? 1
  // The server's hasMore decides whether Next works (the 200-row window can end before totalPages). `partial` is only the gym note.
  const hasNext = typeof data?.hasMore === 'boolean' ? data.hasMore : page < totalPages
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{famText('myFamily')}</h1>
        <Link href="/traveler/family-invitations" className="text-sm text-primary hover:underline">{famText('familyInvitations')}</Link>
      </div>
      {isLoading ? <Skeleton className="h-24 rounded-xl" />
        : error ? <ErrorState error={error} what="your families" onRetry={() => refetch()} />
        : families.length === 0 && !data?.partial ? <EmptyState icon={Users} title={famText('myFamily')} description="Start a family plan from a gym's plans." actionLabel="Browse gyms" actionHref="/gyms" />
        : (
          <div className="space-y-3">
            {data?.partial && <p role="status" className="text-xs text-muted-foreground rounded-lg border bg-muted/40 p-3" data-testid="list-partial">{famText('listPartial')}</p>}
            {families.map((f) => (
              <Card key={String(f.id)} data-testid={`family-${f.id}`}>
                <CardContent className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={familyHref(f)} className="font-medium text-sm hover:underline">
                      {f.planName || famText('planTitle')}{f.branchName ? ` · ${f.branchName}` : ''}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {[f.role === 'MEMBER' ? famText('roleMember') : f.role === 'PAYER' ? famText('rolePayer') : null,
                        f.role === 'MEMBER' && f.primaryName ? `${famText('payerIs')}: ${f.primaryName}` : null,
                        typeof f.memberCount === 'number' ? `${f.memberCount} ${famText('members')}` : null].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Badge variant="outline" data-testid={`family-${f.id}-state`}>{f.isDraft ? famText('draft') : f.state}</Badge>
                </CardContent>
              </Card>
            ))}
            {(totalPages > 1 || hasNext || page > 1) && (
              <div className="flex items-center justify-between pt-2" data-testid="families-paging">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{famText('prevPage')}</Button>
                <span className="text-xs text-muted-foreground">{page}{totalPages > 1 && typeof data?.hasMore !== 'boolean' ? ` / ${totalPages}` : ''}</span>
                <Button size="sm" variant="outline" disabled={!hasNext} onClick={() => setPage((p) => p + 1)}>{famText('nextPage')}</Button>
              </div>
            )}
          </div>
        )}
    </div>
  )
}
