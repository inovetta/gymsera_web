'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { familiesApi } from '@/lib/api/families'
import { famText } from '@/lib/families'

/** NEW-434: My family. `GET /me/families` lists the payer's unpaid drafts ({familyId,state,isDraft,...}); a paid family opens from its link. */
export default function FamiliesPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['my-families'], queryFn: familiesApi.listFamilies, retry: false })
  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{famText('myFamily')}</h1>
        <Link href="/traveler/family-invitations" className="text-sm text-primary hover:underline">{famText('familyInvitations')}</Link>
      </div>
      {isLoading ? <Skeleton className="h-24 rounded-xl" />
        : error ? <ErrorState error={error} what="your families" onRetry={() => refetch()} />
        : (data ?? []).length === 0 ? <EmptyState icon={Users} title={famText('myFamily')} description="Start a family plan from a gym's plans." actionLabel="Browse gyms" actionHref="/gyms" />
        : (
          <div className="space-y-3">
            {(data ?? []).map((f) => (
              <Card key={String(f.id)} data-testid={`family-${f.id}`}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <Link href={`/traveler/families/${f.id}`} className="font-medium text-sm hover:underline">{f.planName || famText('planTitle')}{f.branchName ? ` · ${f.branchName}` : ''}{typeof f.memberCount === 'number' ? ` · ${f.memberCount}` : ''}</Link>
                  <Badge variant="outline">{f.isDraft ? famText('draft') : f.state}</Badge>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
    </div>
  )
}
