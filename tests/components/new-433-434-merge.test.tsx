import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { middleware } from '@/middleware'
import { ERROR_COPY_FALLBACK } from '@/lib/api/error-copy'
import fs from 'fs'
import path from 'path'

// NEW-433 (services) and NEW-434 (family) merged: both features must stay wired.
describe('NEW-433 + NEW-434 together', () => {
  it.each(['/my-services', '/my-services/p1', '/traveler/families', '/traveler/families/f1', '/traveler/family-invitations/i1'])(
    'middleware sends a signed-out visitor from %s to log in', (p) => {
      const res = middleware(new NextRequest(`http://localhost:3000${p}`))
      expect(res.status).toBe(307)
      expect(res.headers.get('location')).toContain('/auth/login')
    })

  it('the dashboard navigation keeps both My Services and My Family', () => {
    const src = fs.readFileSync(path.resolve(process.cwd(), 'src/app/(dashboard)/layout.tsx'), 'utf8')
    expect(src).toContain("href: '/my-services'")
    expect(src).toContain("href: '/traveler/families'")
  })

  it.each([
    'service_purchase_not_found', 'service_purchase_not_renewable', 'service_not_found', 'service_option_not_found', 'service_inactive', 'pending_payment_exists', 'branch_required',
    'verified_email_not_found', 'member_subscription_exists', 'family_capacity_reached', 'family_members_not_ready', 'family_not_found', 'qr_member_inactive', 'stale_quote',
  ])('error copy %s has English, Urdu and Arabic', (code) => {
    const e = ERROR_COPY_FALLBACK[code]
    expect(e?.en).toBeTruthy()
    expect(e?.ur).toBeTruthy()
    expect(e?.ar).toBeTruthy()
  })
})
