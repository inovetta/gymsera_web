'use client'

import { Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { FamilyBuilder } from '@/components/features/family-builder'
import { FamilyMemberView, FamilyView } from '@/components/features/family-view'
import { discoveryApi } from '@/lib/api/discovery'
import { familiesApi } from '@/lib/api/families'
import { famText, FamilyView as FamilyViewRow } from '@/lib/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { MembershipPlan } from '@/types'

/**
 * NEW-434: /traveler/families/:id (the notification deep link). GET /me/families/:id is live. An unpaid draft (PENDING) keeps
 * the builder; the plan, gym and option come from the page link when it has them, otherwise from the draft in GET /me/families
 * (businessId, membershipPlanId, pricingOptionId). Any other state shows My family.
 */
function FamilyPage() {
  const { id } = useParams<{ id: string }>()
  const sp = useSearchParams()

  const linkBusinessId = sp.get('businessId') || ''
  const detail = useQuery({ queryKey: ['my-family', id], queryFn: () => familiesApi.getFamily(id), retry: false })
  // A member (role MEMBER) never gets the payer's builder, even while the family is still a draft.
  const isMember = detail.data?.family?.role === 'MEMBER'
  const isDraft = detail.data?.family?.state === 'PENDING' && !isMember
  const needDraftRow = isDraft && !(sp.get('optionId') && sp.get('businessId'))
  // A payer-only detail answers a member with 403/404: then the member's own row from the list is shown instead.
  const status = (detail.error as { response?: { status?: number } } | null)?.response?.status
  // 404 family_not_found is also what a person who was declined, removed, replaced or has expired now gets.
  const left = detail.isError && status === 404 && resolveApiError(detail.error).code === 'family_not_found'
  const notPayer = detail.isError && (status === 403 || status === 404)
  const drafts = useQuery({ queryKey: ['my-families', 'all'], queryFn: () => familiesApi.listFamilies({ limit: 100 }), enabled: needDraftRow || notPayer || isMember, retry: false })
  const row = (drafts.data?.families ?? []).find((f) => f.id === id)
  // The page address (?businessId=) is only a hint for loading the plan; the server finds the gym itself.
  const businessId = linkBusinessId || row?.businessId || detail.data?.family?.businessId || ''
  const organizationId = detail.data?.family?.organizationId || row?.organizationId || undefined
  const planId = sp.get('planId') || row?.membershipPlanId || ''
  const optionId = sp.get('optionId') || row?.pricingOptionId || detail.data?.family?.pricingOptionId || ''

  const draftMode = isDraft && !!optionId && !!businessId
  const business = useQuery({
    queryKey: ['family-business', businessId],
    queryFn: () => discoveryApi.getBusiness(businessId),
    enabled: draftMode,
  })
  const plans: MembershipPlan[] = (business.data?.data as any)?.membershipPlans ?? []
  const option = plans.flatMap((p) => p.pricingOptions ?? []).find((o) => o.id === optionId)
  const plan = plans.find((p) => p.id === planId) ?? plans.find((p) => p.pricingOptions?.some((o) => o.id === optionId))

  let body: React.ReactNode
  if (detail.isLoading || ((needDraftRow || notPayer || isMember) && drafts.isLoading)) body = <Skeleton className="h-40 rounded-xl" />
  else if (draftMode) {
    body = business.isLoading ? <Skeleton className="h-40 rounded-xl" />
      : option?.familyPlan ? <FamilyBuilder familyId={id} pricingOptionId={option.id} capacity={option.familyPlan.maxMembers ?? option.familyPlan.capacity} currency={option.currency || plan?.currency} businessId={businessId} organizationId={organizationId} serverMembers={detail.data?.members} onRosterChanged={() => detail.refetch()} />
      : <EmptyState icon={Users} title={famText('myFamily')} description={famText('notAvailable')} />
  } else if (isMember && detail.data) {
    // Server 338c6111: a member's detail holds only their own roster row, the payer's short name, plan, state and no payer ids.
    // The QR flag and the caller's own roster id come from the member's row in GET /me/families, so the member view is built from both.
    const f = detail.data.family
    const own = detail.data.members?.[0]
    body = <FamilyMemberView familyId={id} organizationId={organizationId}
      row={{ ...f, ...(row ?? {}), id, branchName: own?.branchName || row?.branchName || f.branchName, myFamilyMemberId: row?.myFamilyMemberId ?? own?.familyMemberId ?? null, allowedActions: { ...(own?.allowedActions ?? {}), ...(row?.allowedActions ?? {}) } } as FamilyViewRow} />
  } else if (notPayer && row?.role === 'MEMBER') {
    body = <FamilyMemberView familyId={id} row={row} organizationId={organizationId} />
  } else if (detail.isError && left) body = <EmptyState icon={Users} title={famText('myFamily')} description={famText('familyLeft')} actionLabel="My families" actionHref="/traveler/families" />
  else if (detail.isError) body = <ErrorState error={detail.error} what="this family" onRetry={() => detail.refetch()} />
  else if (detail.data) body = <FamilyView familyId={id} detail={detail.data} organizationId={organizationId} onChanged={() => detail.refetch()} />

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
