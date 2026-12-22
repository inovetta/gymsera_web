import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SubscribeFlowDialog } from '@/components/features/subscribe-flow-dialog'
import { subscriptionsApi } from '@/lib/api/subscriptions'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogContent, AlertDialogFooter } from '@/components/ui/alert-dialog'

/**
 * Layout of the "Confirm Subscription" dialog: the panel is a grid, and a grid column sized to its
 * content grows past the panel when a child cannot wrap (long address, long error, a 36-character
 * reference). The shared dialog now pins the column to the panel width and lets text wrap.
 * jsdom has no layout engine, so these tests check the classes that carry that guarantee.
 */
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
}))

const plan = {
  id: 'plan-1', businessId: 'gym-1', name: 'Monthly Pass', durationType: 'MONTHLY', durationValue: 1,
  price: 3000, currency: 'PKR', status: 'ACTIVE',
} as any
const LONG_ADDRESS = 'Plot 123, Block B, Sector 7, Extremely Long Boulevard Name Commercial Area, Gulberg Phase 5, Lahore, Punjab, Pakistan'
const REF = '123e4567-e89b-12d3-a456-426614174000' // 36 characters
const LONG_MESSAGE = 'Complete the member profile gender before purchasing this plan.'
const branch = { id: 'br-1', branchName: 'Main Branch', address: LONG_ADDRESS }

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
const open = () =>
  wrap(<SubscribeFlowDialog open onOpenChange={() => {}} plan={plan} branch={branch} businessId="gym-1" />)

beforeEach(() => vi.restoreAllMocks())

describe('shared dialog panel', () => {
  it('pins its grid column to the panel, fits small screens, scrolls inside itself', () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockReturnValue(new Promise(() => {}))
    open()
    const panel = screen.getByRole('dialog')
    expect(panel.className).toContain('grid-cols-[minmax(0,1fr)]')
    expect(panel.className).toContain('w-[calc(100%-2rem)]')
    expect(panel.className).toContain('max-h-[calc(100dvh-2rem)]')
    expect(panel.className).toContain('overflow-y-auto')
    expect(panel.className).toContain('overflow-x-hidden')
    expect(panel.className).toContain('[overflow-wrap:anywhere]')
    expect(panel.className).toContain('max-w-md')
  })

  it('keeps a reachable close button at the logical end (RTL-safe)', () => {
    open()
    const close = within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' })
    expect(close.className).toContain('-end-2')
    expect(close.className).not.toMatch(/\bright-/)
    expect(close.parentElement!.className).toContain('sticky')
  })

  it('stacks the footer buttons full width on narrow screens, with a gap that works in RTL', () => {
    render(
      <Dialog open><DialogContent><DialogHeader><DialogTitle>t</DialogTitle></DialogHeader>
        <DialogFooter data-testid="f"><button>Cancel</button><button>Go</button></DialogFooter></DialogContent></Dialog>,
    )
    const f = screen.getByTestId('f').className
    expect(f).toContain('flex-col-reverse')
    expect(f).toContain('[&>*]:w-full')
    expect(f).toContain('gap-2')
    expect(f).not.toContain('space-x-')
  })

  it('applies the same fix to the alert dialog', () => {
    render(
      <AlertDialog open><AlertDialogContent><AlertDialogFooter data-testid="af"><button>No</button></AlertDialogFooter></AlertDialogContent></AlertDialog>,
    )
    expect(screen.getByRole('alertdialog').className).toContain('grid-cols-[minmax(0,1fr)]')
    expect(screen.getByTestId('af').className).not.toContain('space-x-')
  })
})

describe('Confirm Subscription states', () => {
  it('normal confirm: a long address wraps inside the panel; both buttons are present', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockReturnValue(new Promise(() => {})) // still loading
    open()
    const panel = screen.getByRole('dialog')
    const address = within(panel).getByText(LONG_ADDRESS)
    expect(panel).toContainElement(address)
    expect(address.className).toContain('break-words')
    expect(address.className).not.toContain('truncate')
    expect(within(panel).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    // loading: the continue button is present but not usable yet, and still inside the panel
    const next = within(panel).getByRole('button', { name: 'Continue to payment' })
    expect(panel).toContainElement(next)
    expect(next).toBeDisabled()
  })

  it('error state: long message and a 36-character reference render inside the panel and can break', async () => {
    vi.spyOn(subscriptionsApi, 'getQuote').mockRejectedValue({
      response: { status: 400, data: { error: { code: 'member_gender_required', message: LONG_MESSAGE, requestId: REF } } },
    })
    open()
    const panel = screen.getByRole('dialog')
    const alert = await within(panel).findByTestId('error-state')
    expect(panel).toContainElement(alert)
    expect(alert.className).toContain('min-w-0')
    const ref = within(alert).getByText(REF)
    expect(ref).toBeInTheDocument()
    expect(ref.className).toContain('break-all')
    expect(ref.parentElement!.className).toContain('break-words')
    expect(alert.querySelector('p')!.className).toContain('break-words')
    expect(within(panel).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Continue to payment' })).toBeDisabled()
  })
})
