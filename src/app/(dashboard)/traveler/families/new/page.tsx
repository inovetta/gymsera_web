'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/features/empty-state'
import { ErrorState } from '@/components/features/error-state'
import { discoveryApi } from '@/lib/api/discovery'
import { familiesApi } from '@/lib/api/families'
import { resolveApiError } from '@/lib/api/error-copy'
import { genderText } from '@/lib/account-gender'
import { famText, sizeText } from '@/lib/families'
import { MembershipPlan, PricingOption } from '@/types'

/** NEW-434 step 1: confirm the family plan and create the unpaid draft (POST /me/families). */
function NewFamily() {
  const router = useRouter()
  const sp = useSearchParams()
  const businessId = sp.get('businessId') || ''
  const branchId = sp.get('branchId') || ''
  const planId = sp.get('planId') || ''
  const optionId = sp.get('optionId') || ''

  const business = useQuery({
    queryKey: ['family-new-business', businessId],
    queryFn: () => discoveryApi.getBusiness(businessId),
    enabled: !!businessId,
  })
  const plans: MembershipPlan[] = (business.data?.data as any)?.membershipPlans ?? []
  const plan = plans.find((p) => p.id === planId)
  const option: PricingOption | undefined = plan?.pricingOptions?.find((o) => o.id === optionId)
  const fp = option?.familyPlan ?? null

  const create = useMutation({
    mutationFn: () => familiesApi.createDraft({ familyPlanId: fp!.id, branchId }),
    onSuccess: (d) =>
      router.replace(`/traveler/families/${d.familyId}?businessId=${d.businessId || businessId}&branchId=${d.branchId || branchId}&planId=${planId}&optionId=${optionId}`),
  })

  if (business.isLoading) return <div className="p-6 max-w-xl mx-auto"><Skeleton className="h-40 rounded-xl" /></div>
  if (business.isError) return <div className="p-6 max-w-xl mx-auto"><ErrorState error={business.error} what="this plan" onRetry={() => business.refetch()} /></div>
  if (!plan || !option || !fp) {
    return <div className="p-6"><EmptyState icon={Users} title={famText('planTitle')} description={famText('notAvailable')} actionLabel="Browse gyms" actionHref="/gyms" /></div>
  }

  return (
    <div className="p-6 max-w-xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">{famText('step1')}</h1>
      <div className="rounded-2xl border bg-white p-5 space-y-2" data-testid="family-plan-summary">
        <p className="font-semibold">{plan.name} · {famText('planTitle')}</p>
        <p className="text-sm text-muted-foreground">{sizeText(fp)}{option.durationLabel ? ` · ${option.durationLabel}` : ''}</p>
        {(fp.summary ?? []).map((l) => <p key={l} className="text-xs text-muted-foreground">{l}</p>)}
        <p className="text-xs text-muted-foreground">{famText('priceRules')}</p>
      </div>
      <p className="text-sm text-muted-foreground">{famText('createHint')}</p>
      <p className="text-xs text-muted-foreground" data-testid="family-own-gender">{genderText('familyOwnGender')}</p>
      {create.isError && <p role="alert" className="text-sm text-destructive">{resolveApiError(create.error).message}</p>}
      <Button loading={create.isPending} onClick={() => create.mutate()} data-testid="family-create">{famText('create')}</Button>
    </div>
  )
}

export default function NewFamilyPage() {
  return <Suspense fallback={<div className="p-6"><Skeleton className="h-40 rounded-xl" /></div>}><NewFamily /></Suspense>
}
