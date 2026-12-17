'use client'

import { Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyBuilder } from '@/components/features/family-builder'
import { FamilyView } from '@/components/features/family-view'
import { discoveryApi } from '@/lib/api/discovery'
import { familiesApi } from '@/lib/api/families'
import { famText, familyRouteNotLive } from '@/lib/families'
import { MembershipPlan } from '@/types'

/**
 * NEW-434: /traveler/families/:id (the notification deep link). `GET /me/families/:id` is in the contract but not
 * registered yet. Until it is, a draft reached from the plan page (it carries the option) still works; anything else
 * says "not available yet". Once it is live, a PENDING family keeps the builder and any other state shows My family.
 */
function FamilyPage() {
  const { id } = useParams<{ id: string }>()
  const sp = useSearchParams()
  const businessId = sp.get('businessId') || ''
  const planId = sp.get('planId') || ''
  const optionId = sp.get('optionId') || ''

  const detail = useQuery({ queryKey: ['my-family', id], queryFn: () => familiesApi.getFamily(id), retry: false })
  const notLive = detail.isError && familyRouteNotLive(detail.error)

  const draftMode = (notLive || detail.data?.family?.state === 'PENDING') && !!optionId && !!businessId
  const business = useQuery({
    queryKey: ['family-business', businessId],
    queryFn: () => discoveryApi.getBusiness(businessId),
    enabled: draftMode,
  })
  const plans: MembershipPlan[] = (business.data?.data as any)?.membershipPlans ?? []
  const option = plans.find((p) => p.id === planId)?.pricingOptions?.find((o) => o.id === optionId)
  const plan = plans.find((p) => p.id === planId)

  let body: React.ReactNode
  if (detail.isLoading) body = <Skeleton className="h-40 rounded-xl" />
  else if (draftMode) {
    body = business.isLoading ? <Skeleton className="h-40 rounded-xl" />
      : option?.familyPlan ? <FamilyBuilder familyId={id} pricingOptionId={option.id} capacity={option.familyPlan.maxMembers ?? option.familyPlan.capacity} currency={option.currency || plan?.currency} businessId={businessId} serverMembers={detail.data?.members} onRosterChanged={() => { if (!notLive) detail.refetch() }} />
      : <EmptyState icon={Users} title={famText('myFamily')} description={famText('notAvailable')} />
  } else if (notLive) body = <EmptyState icon={Users} title="Not available yet" description={famText('notAvailable')} />
  else if (detail.isError) body = <ErrorState error={detail.error} what="this family" onRetry={() => detail.refetch()} />
  else if (detail.data) body = <FamilyView familyId={id} detail={detail.data} onChanged={() => detail.refetch()} />

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('myFamily')}</h1>
      {body}
    </div>
  )
}

export default function FamilyDetailPage() {
  return <Suspense fallback={<div className="p-6"><Skeleton className="h-40 rounded-xl" /></div>}><FamilyPage /></Suspense>
}
