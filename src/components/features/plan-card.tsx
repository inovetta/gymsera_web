'use client'

import React, { useState } from 'react'
import { Check, Zap } from 'lucide-react'
import { MembershipPlan, PricingOption } from '@/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { formatCurrency, formatDuration } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { famText, familyOptions, sizeText } from '@/lib/families'
import { audienceLabel, defaultOption, dirOf, formatAmount, fromPrice, periodText, priceText, purchasableOptions, savingLine, PriceLocale } from '@/lib/pricing'

interface PlanCardProps {
  plan: MembershipPlan
  /** `option` is set when the plan has server pricing options; a plan without them is bought as before. */
  onSubscribe?: (plan: MembershipPlan, option?: PricingOption) => void
  highlighted?: boolean
  /** NEW-434: starts the family flow for a FAMILY option that carries the server's family plan. */
  onStartFamily?: (plan: MembershipPlan, option: PricingOption) => void
  /** Language of the copy the browser writes around server prices. The site has no locale setting yet: English by default. */
  locale?: PriceLocale
}

const defaultFeatureKeys = ['featAccess', 'featLocker', 'featParking'] as const

export function PlanCard({ plan, onSubscribe, highlighted = false, onStartFamily, locale = 'en' }: PlanCardProps) {
  const features = plan.features?.length ? plan.features : defaultFeatureKeys.map((k) => priceText(k, locale))
  // NEW-432: one card per plan; the durations are chips and every number on them is the server's.
  const options = purchasableOptions(plan)
  const [pickedId, setPickedId] = useState<string | null>(null)
  // The shortest monthly option is chosen to begin with, so the price shows at once.
  const picked = options.find((o) => o.id === pickedId) ?? defaultOption(options)
  const pickedDiscount = picked?.discount ?? null
  const currency = plan.currency
  const audienceBadge = audienceLabel(plan.audience, locale)
  const family = onStartFamily ? familyOptions(plan) : []
  // English keeps the server's sentence. Any other language is built from the numbers: the percent, and the period of the
  // option that carries the same saving, so no English comparison text is mixed in.
  const legacyUnit = ({ DAILY: 'DAY', WEEKLY: 'WEEK', MONTHLY: 'MONTH', YEARLY: 'YEAR' } as Record<string, string>)[plan.durationType]
  const legacyDuration = locale === 'en' ? formatDuration(plan.durationType, plan.durationValue) : (periodText(legacyUnit, plan.durationValue, locale) ?? String(plan.durationValue))
  const planSavingText = (() => {
    if (!plan.savings) return ''
    const percent = String(plan.savings.percent)
    if (locale === 'en') return `${priceText('savePercent', 'en', { percent })}${plan.savings.comparisonLabel ? ` ${plan.savings.comparisonLabel}` : ''}`
    const same = options.find((o) => o.savings && String(o.savings.amount) === String(plan.savings!.amount))
    const period = same ? periodText(same.durationUnit, same.durationValue, locale) : null
    return period ? priceText('savePercentOver', locale, { percent, period }) : priceText('savePercent', locale, { percent })
  })()

  // A radio group has one tab stop (the checked row); arrows move and select, Space selects. In a right-to-left page the
  // horizontal arrows swap, as the ARIA pattern says.
  const onRadioKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const rtl = dirOf(locale) === 'rtl'
    const next = ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight']
    const prev = ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft']
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
    const at = rows.findIndex((r) => r === document.activeElement)
    if (at < 0) return
    let to = at
    if (next.includes(e.key)) to = (at + 1) % rows.length
    else if (prev.includes(e.key)) to = (at - 1 + rows.length) % rows.length
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = rows.length - 1
    else if (e.key !== ' ') return
    e.preventDefault()
    const id = options[to]?.id
    if (!id) return
    setPickedId(id)
    rows[to].focus()
  }

  return (
    <Card className={cn(
      'relative flex flex-col transition-all duration-300',
      highlighted
        ? 'border-primary shadow-lg shadow-primary/20 scale-105'
        : 'hover:border-primary/50 hover:shadow-md'
    )}>
      {plan.isTrial && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge className="bg-primary text-primary-foreground px-3 py-1">
            <Zap className="h-3 w-3 me-1" />
            {priceText('trialPlan', locale)}
          </Badge>
        </div>
      )}

      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-lg">{plan.name}</h3>
            {audienceBadge && (
              <Badge variant="secondary" className="mt-1" data-testid="plan-audience">{audienceBadge}</Badge>
            )}
            {plan.description && (
              <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
            )}
          </div>
        </div>

        <div className="mt-4">
          {options.length > 0 ? (
            <>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-primary" data-testid="plan-price">{formatAmount(pickedDiscount?.priceAfter ?? picked?.price, picked?.currency || currency, locale)}</span>
                {picked?.durationLabel && <span className="text-muted-foreground text-sm">/ {picked.durationLabel}</span>}
              </div>
              {pickedDiscount && (
                <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground" data-testid="plan-discount-price">
                  <del>{formatAmount(pickedDiscount.priceBefore, picked?.currency || currency, locale)}</del>
                  <Badge variant="success" data-testid="plan-discount-label">{pickedDiscount.label}</Badge>
                </p>
              )}
              {picked && (pickedDiscount?.monthlyAfter ?? picked.effectiveMonthly) !== null && (pickedDiscount?.monthlyAfter ?? picked.effectiveMonthly) !== undefined && (pickedDiscount?.monthlyAfter ?? picked.effectiveMonthly) !== '' && (
                <p className="text-xs text-muted-foreground mt-1" data-testid="plan-effective-monthly">
                  {priceText('aMonth', locale, { amount: formatAmount(pickedDiscount?.monthlyAfter ?? picked.effectiveMonthly, picked.currency || currency, locale) })}
                </p>
              )}
              {plan.startingPrice != null && plan.startingPrice !== '' && (
                <p className="text-xs text-muted-foreground mt-1" data-testid="plan-from-price">{priceText('from', locale, { amount: formatAmount(fromPrice(plan), currency, locale) })}</p>
              )}
              {plan.savings && (
                <Badge variant="success" className="mt-2" data-testid="plan-savings">
                  {planSavingText}
                </Badge>
              )}
              <div role="radiogroup" aria-label={priceText('durations', locale, { name: plan.name })} data-testid="plan-durations" dir={dirOf(locale)} className="mt-3 space-y-2" onKeyDown={onRadioKey}>
                {options.map((o) => {
                  const cur = o.currency || currency
                  const selected = o.id === picked?.id
                  // Every figure below is the server's: price, per-month rate, saving amount and its comparison text.
                  const monthly = o.discount?.monthlyAfter ?? o.effectiveMonthly
                  const perMonth = o.durationUnit === 'MONTH' && Number(o.durationValue) > 1 && monthly !== null && monthly !== undefined && monthly !== ''
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={selected ? 0 : -1}
                      data-testid={`duration-${o.id}`}
                      onClick={() => setPickedId(o.id)}
                      className={cn(
                        'w-full rounded-xl border px-3 py-2 text-start text-sm transition-colors',
                        selected ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:border-primary/60'
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-medium">{o.durationLabel || o.label}</span>
                        <span className="flex items-baseline gap-2 font-semibold">
                          {o.discount ? <del className="text-xs text-muted-foreground">{formatAmount(o.discount.priceBefore, cur, locale)}</del> : null}
                          <span>{formatAmount(o.discount?.priceAfter ?? o.price, cur, locale)}</span>
                          {o.discount ? <Badge variant="success" data-testid={`duration-discount-${o.id}`}>{o.discount.label}</Badge> : null}
                        </span>
                      </span>
                      {perMonth && (
                        <span className="block text-xs text-muted-foreground" data-testid={`duration-per-month-${o.id}`}>
                          {priceText('perMonth', locale, { amount: formatAmount(monthly, cur, locale) })}
                        </span>
                      )}
                      {o.savings && (
                        <span className="block text-xs text-success" data-testid={`duration-saving-${o.id}`}>
                          {savingLine(o.savings.amount, o.savings.comparisonLabel, periodText(o.durationUnit, o.durationValue, locale), cur ?? 'PKR', locale)}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-primary">{locale === 'en' ? formatCurrency(Number(plan.price), plan.currency) : formatAmount(plan.price, plan.currency, locale)}</span>
                <span className="text-muted-foreground text-sm">/{legacyDuration}</span>
              </div>
              {Number(plan.joiningFee) > 0 && (
                <p className="text-xs text-muted-foreground mt-1">{priceText('joiningFeePlus', locale, { amount: locale === 'en' ? formatCurrency(Number(plan.joiningFee), plan.currency) : formatAmount(plan.joiningFee, plan.currency, locale) })}</p>
              )}
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        <ul className="space-y-2">
          {features.map((feature, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              <div className="w-4 h-4 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Check className="h-3 w-3 text-primary" />
              </div>
              {feature}
            </li>
          ))}
          {plan.visitLimit && (
            <li className="flex items-center gap-2 text-sm">
              <div className="w-4 h-4 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Check className="h-3 w-3 text-primary" />
              </div>
              {priceText('upToVisits', locale, { n: String(plan.visitLimit) })}
            </li>
          )}
          {plan.freezeLimitDays > 0 && (
            <li className="flex items-center gap-2 text-sm">
              <div className="w-4 h-4 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Check className="h-3 w-3 text-primary" />
              </div>
              {priceText('freezeUpTo', locale, { n: String(plan.freezeLimitDays) })}
            </li>
          )}
        </ul>
      </CardContent>

      {family.length > 0 && (
        <CardContent className="pt-0" data-testid="plan-family">
          {family.map((o) => (
            <div key={o.id} className="rounded-xl border border-dashed p-3 space-y-1" data-testid={`family-option-${o.id}`}>
              <p className="text-sm font-semibold">{famText('planTitle', locale)} · {sizeText(o.familyPlan!, locale)}</p>
              {(o.familyPlan!.summary ?? []).map((line) => (
                <p key={line} className="text-xs text-muted-foreground">{line}</p>
              ))}
              <p className="text-xs text-muted-foreground">{famText('priceRules', locale)}</p>
              <Button size="sm" variant="outline" className="w-full mt-2" onClick={() => onStartFamily?.(plan, o)}>
                {famText('startFamily', locale)}
              </Button>
            </div>
          ))}
        </CardContent>
      )}

      <CardFooter>
        <Button
          className="w-full"
          variant={highlighted ? 'default' : 'outline'}
                    onClick={() => onSubscribe?.(plan, picked ?? undefined)}
        >
          {priceText(plan.isTrial ? 'startTrial' : 'subscribeNow', locale)}
        </Button>
      </CardFooter>
    </Card>
  )
}
