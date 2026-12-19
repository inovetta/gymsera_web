import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'
import { QuoteBreakdown } from '@/components/features/quote-breakdown'
import { readQuote } from '@/lib/pricing'
import { ERROR_COPY_FALLBACK } from '@/lib/api/error-copy'
import fs from 'fs'
import path from 'path'

// NEW-433 (services), NEW-434 (family) and NEW-435 (referral) together.
describe('services + family + referral together', () => {
  it.each(['/my-services', '/my-services/p1', '/traveler/families', '/traveler/family-invitations/i1'])(
    'middleware sends a signed-out visitor from %s to log in', (p) => {
      const res = middleware(new NextRequest(`http://localhost:3000${p}`))
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toContain('/auth/login')
    })

  it('the referral page stays public', () => {
    const res = middleware(new NextRequest('http://localhost:3000/referrals/inv-1'))
    expect(res.headers.get('location')).toBeNull()
  })

  it('the dashboard navigation keeps My Family and My Services', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/app/(dashboard)/layout.tsx'), 'utf8')
    expect(src).toContain("href: '/my-services'")
    expect(src).toContain("href: '/traveler/families'")
  })

  it('the quote breakdown shows a member name with its slot AND the "Referral offer" row from the server', () => {
    const quote = readQuote({
      quoteId: 'q1', currency: 'PKR', subtotal: '6000.00', discountTotal: '500.00', taxLine: null, total: '5500.00',
      lines: [
        { type: 'MEMBERSHIP', description: 'Gold monthly', quantity: 1, unitAmount: '3000.00', amount: '3000.00', memberName: 'Payer', slotNumber: 1 },
        { type: 'MEMBERSHIP', description: 'Gold monthly', quantity: 1, unitAmount: '3000.00', amount: '3000.00', memberName: 'Sam', slotNumber: 2 },
        { type: 'DISCOUNT', description: 'Referred by Ali K.', quantity: 1, unitAmount: '-500.00', amount: '-500.00', metadata: { eligibilityKind: 'REFERRAL' } },
      ],
    })
    render(<QuoteBreakdown quote={quote} currency="PKR" />)
    expect(screen.getAllByTestId('quote-line-member').map((n) => n.textContent)).toEqual(['1. Payer', '2. Sam'])
    expect(screen.getByTestId('quote-referral-offer').textContent).toContain('Referral offer')
    expect(screen.getByTestId('quote-total').textContent).toContain('5,500')
  })

  it.each([
    'service_purchase_not_found', 'service_purchase_not_renewable', 'service_inactive', 'branch_required',
    'verified_email_not_found', 'family_members_not_ready', 'family_not_found', 'member_cancel_not_allowed',
    'referral_invitation_unavailable', 'referral_limit_reached', 'referral_partner_inactive', 'referral_programme_disabled', 'referral_member_ineligible', 'referral_option_ineligible',
    'stale_quote',
  ])('error copy %s has English, Urdu and Arabic', (code) => {
    const e = ERROR_COPY_FALLBACK[code]
    expect(e?.en).toBeTruthy()
    expect(e?.ur).toBeTruthy()
    expect(e?.ar).toBeTruthy()
  })
})
