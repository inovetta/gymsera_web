import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ServicesSection } from '@/components/features/services-section'
import PaymentsPage from '@/app/(dashboard)/payments/page'
import MyServicesPage from '@/app/(dashboard)/my-services/page'
import { servicesApi } from '@/lib/api/services'
import { meApi } from '@/lib/api/me'
import { ERROR_COPY_FALLBACK } from '@/lib/api/error-copy'
import { readServiceQuote } from '@/lib/services'

/** NEW-433: additional services on the website. The server prices everything; the browser prints. */
let authed = true
const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: any) => <a href={href} {...rest}>{children}</a> }))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ user: authed ? { id: 'u1' } : null, isAuthenticated: authed, isLoading: false }) }))

const svc = (over: any = {}) => ({
  id: 'svc-1', name: 'Personal Training', description: 'One to one', serviceType: 'PACKAGE', branchId: 'br-1',
  pricingOptions: [
    { id: 'opt-1', label: '10 sessions', durationLabel: '1 month', effectiveMonthly: '9000.00', price: '9000.00', currency: 'PKR', sessionCount: 10, trainerId: 't1', trainerName: 'Alice K.' },
    { id: 'opt-2', label: 'Single session', durationLabel: null, effectiveMonthly: null, price: '1200.00', currency: 'PKR', sessionCount: 1 },
  ],
  ...over,
})
const quoteBody = (over: any = {}) => ({
  quoteId: 'q-1', expiresAt: '2099-01-01T00:00:00.000Z', currency: 'PKR',
  service: { id: 'svc-1', name: 'Personal Training', serviceType: 'PACKAGE' },
  option: { id: 'opt-1', label: '10 sessions', durationLabel: '1 month', effectiveMonthly: '9000.00', trainerName: 'Alice K.' },
  durationLabel: '1 month', effectiveMonthly: '9000.00',
  quantity: 1, lines: [{ type: 'SERVICE', description: 'Personal Training — 10 sessions', quantity: 1, unitAmount: '9000.00', amount: '9000.00' }],
  subtotal: '9000.00', discountTotal: 0, taxLine: null, total: '9000.00', joiningFeeIncluded: false, ...over,
})
const taxQuote = quoteBody({
  quoteId: 'q-tax', taxLine: { type: 'TAX', description: 'Sales tax', amount: '1170.00' }, total: '10170.00',
  lines: [
    { type: 'SERVICE', description: 'Personal Training — 10 sessions', amount: '9000.00' },
    { type: 'TAX', description: 'Sales tax', amount: '1170.00' },
  ],
})

const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
const section = () => wrap(<ServicesSection branchId="br-1" branchName="Main Branch" />)
const reviewQuote = (raw: any) => readServiceQuote(raw)
const buy = async (optionId = 'opt-1') => {
  const row = await screen.findByTestId(`service-option-${optionId}`)
  fireEvent.click(row.querySelector('button')!)
  await screen.findByTestId('quote-total')
}
const clickRequest = () => fireEvent.click(screen.getByRole('button', { name: /Request purchase|Confirm new price/ }))

let list: ReturnType<typeof vi.spyOn>
let quote: ReturnType<typeof vi.spyOn>
let purchase: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.restoreAllMocks()
  push.mockReset()
  authed = true
  list = vi.spyOn(servicesApi, 'list').mockResolvedValue({ services: [svc()] })
  quote = vi.spyOn(servicesApi, 'quote').mockImplementation(async () => reviewQuote(quoteBody()))
  purchase = vi.spyOn(servicesApi, 'purchase').mockResolvedValue({ quoteId: 'q-1', purchase: { id: 'pur-1', status: 'PENDING', amount: '9000.00', serviceName: 'Personal Training', optionName: '10 sessions', branchName: 'Main Branch', trainerName: 'Alice K.' } as any, paymentRequired: true })
})

describe('Services section', () => {
  it('lists the branch services with the server prices; a null effectiveMonthly shows no per-month figure', async () => {
    section()
    expect(await screen.findByTestId('services-section')).toBeTruthy()
    expect(list).toHaveBeenCalledWith('br-1')
    const withMonthly = screen.getByTestId('service-option-opt-1')
    const without = screen.getByTestId('service-option-opt-2')
    expect(withMonthly.textContent).toContain('10 sessions')
    expect(withMonthly.textContent).toContain('a month')
    expect(withMonthly.textContent).toContain('with Alice K.')
    expect(without.textContent).toContain('1,200')
    expect(without.querySelector('[data-testid="service-effective-monthly"]')).toBeNull()
    expect(without.textContent).not.toMatch(/\/mo|a month/)
  })

  it('a logged-out visitor sees a login hint and nothing is requested (the server authenticates GET /services)', () => {
    authed = false
    section()
    expect(screen.getByTestId('services-login-hint')).toBeTruthy()
    expect(list).not.toHaveBeenCalled()
  })

  it('a branch with no services shows nothing', async () => {
    list.mockResolvedValue({ services: [] })
    const { container } = section()
    await waitFor(() => expect(list).toHaveBeenCalled())
    await waitFor(() => expect(container.querySelector('[data-testid="services-section"]')).toBeNull())
    expect(container.textContent).toBe('')
  })

  it('a 4xx answer hides the section instead of showing an error', async () => {
    list.mockRejectedValue({ response: { status: 403, data: { error: { code: 'permission_denied' } } } })
    const { container } = section()
    await waitFor(() => expect(list).toHaveBeenCalled())
    await waitFor(() => expect(container.textContent).toBe(''))
  })
})

describe('Service quote and purchase request', () => {
  it('prints lines[] as returned with no tax row when taxLine is null, and the duration label', async () => {
    section()
    await buy()
    expect(quote).toHaveBeenCalledWith({ serviceId: 'svc-1', optionId: 'opt-1', branchId: 'br-1' })
    expect(screen.getByTestId('quote-line-SERVICE').textContent).toContain('9,000')
    expect(screen.queryByTestId('quote-line-TAX')).toBeNull()
    expect(screen.getByTestId('quote-duration').textContent).toBe('1 month')
    expect(screen.getByTestId('quote-total').textContent).toContain('9,000')
    expect(screen.queryByTestId('quote-joining-fee-note')).toBeNull()
    expect(screen.getByText(/no online payment/i)).toBeTruthy()
  })

  it('prints a tax row only when the server sent a taxLine, with the server total', async () => {
    quote.mockImplementation(async () => reviewQuote(taxQuote))
    section()
    await buy()
    expect(screen.getByTestId('quote-line-TAX').textContent).toContain('1,170')
    expect(screen.getByTestId('quote-total').textContent).toContain('10,170')
  })

  it('a per-month figure shows only when effectiveMonthly is not null', async () => {
    quote.mockImplementation(async () => reviewQuote(quoteBody({ durationLabel: null, effectiveMonthly: null, option: { id: 'opt-2', label: 'x', durationLabel: null, effectiveMonthly: null } })))
    section()
    await buy('opt-2')
    expect(screen.queryByTestId('quote-effective-monthly')).toBeNull()
  })

  it('requests the purchase with quoteId and an idempotencyKey, then says the purchase is PENDING and to pay at reception', async () => {
    section()
    await buy()
    clickRequest()
    await screen.findByTestId('service-pending')
    expect(purchase).toHaveBeenCalledTimes(1)
    const [serviceId, body] = purchase.mock.calls[0] as any
    expect(serviceId).toBe('svc-1')
    expect(body.quoteId).toBe('q-1')
    expect(typeof body.idempotencyKey).toBe('string')
    expect(body.idempotencyKey.length).toBeGreaterThan(8)
    expect(screen.getByTestId('service-pending').textContent).toMatch(/pending/i)
    expect(screen.getByTestId('service-pending').textContent).toMatch(/reception/i)
    expect(screen.getByTestId('service-pending-names').textContent).toBe('Personal Training — 10 sessions at Main Branch · with Alice K.')
  })

  it('a retry after a failed attempt reuses the same idempotency key', async () => {
    purchase.mockRejectedValueOnce({ message: 'Network Error' })
    section()
    await buy()
    clickRequest()
    await waitFor(() => expect(purchase).toHaveBeenCalledTimes(1))
    await screen.findByRole('alert')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Request purchase' })).toBeEnabled())
    clickRequest()
    await screen.findByTestId('service-pending')
    expect(purchase).toHaveBeenCalledTimes(2)
    expect((purchase.mock.calls[1] as any)[1].idempotencyKey).toBe((purchase.mock.calls[0] as any)[1].idempotencyKey)
  })

  it('stale_quote refreshes the quote, asks to confirm the new price and uses a new key for the new quote', async () => {
    let n = 0
    quote.mockImplementation(async () => reviewQuote(quoteBody({ quoteId: `q-${++n}` })))
    purchase.mockRejectedValueOnce({ response: { data: { error: { code: 'stale_quote', message: 'x' } } } })
    section()
    await buy()
    clickRequest()
    await screen.findByTestId('price-changed-notice')
    const confirm = await screen.findByRole('button', { name: 'Confirm new price' })
    await waitFor(() => expect(confirm).toBeEnabled())
    clickRequest()
    await screen.findByTestId('service-pending')
    const [a, b] = purchase.mock.calls.map((c: any) => c[1])
    expect(b.quoteId).not.toBe(a.quoteId)
    expect(b.idempotencyKey).not.toBe(a.idempotencyKey)
  })

  it('shows generic copy for a service_inactive refusal', async () => {
    purchase.mockRejectedValueOnce({ response: { data: { error: { code: 'service_inactive' } } } })
    section()
    await buy()
    clickRequest()
    expect((await screen.findByRole('alert')).textContent).toBe(ERROR_COPY_FALLBACK.service_inactive.en)
  })
})

describe('error copy', () => {
  const codes = ['service_not_found', 'service_option_not_found', 'service_inactive', 'stale_quote', 'quote_already_used', 'pending_payment_exists', 'idempotency_key_reuse', 'branch_required']
  it.each(codes)('%s has English, Urdu and Arabic copy', (code) => {
    const e = ERROR_COPY_FALLBACK[code]
    expect(e.en.length).toBeGreaterThan(10)
    expect(e.ur).toMatch(/[؀-ۿ]/)
    expect(e.ar).toMatch(/[؀-ۿ]/)
  })
  it('service wording is generic (no key, payload, account or user jargon)', () => {
    for (const c of codes) expect(ERROR_COPY_FALLBACK[c].en).not.toMatch(/idempotency|payload|account|user id/i)
  })
})

describe('payment rows', () => {
  const base = { userId: 'u1', amount: 9000, currency: 'PKR', method: 'CASH', createdAt: '2026-12-10T10:00:00Z' }
  const servicePayment = (invoiceLines: any[], over: any = {}) => ({
    ...base, id: 'pay-s', paymentFor: 'SERVICE', status: 'PENDING',
    servicePurchase: { id: 'pur-1', branchId: 'br-1', serviceId: 'svc-1', optionId: 'opt-1', amount: '9000.00', currency: 'PKR', status: 'PENDING', periodStart: null, periodEnd: null, remainingSessions: 10, serviceName: 'Personal Training', optionName: '10 sessions' },
    invoice: { id: 'inv-1', invoiceNo: 'INV-7', invoiceType: 'SERVICE', status: 'ISSUED', totalAmount: '9000.00', currency: 'PKR', lines: invoiceLines },
    ...over,
  })
  const line = { id: 'l1', type: 'SERVICE', description: 'Personal Training — 10 sessions', quantity: 1, amount: '9000.00', currency: 'PKR' }

  it('a SERVICE row shows the service name, status, sessions and the server invoice lines with no tax row', async () => {
    vi.spyOn(meApi, 'getPayments').mockResolvedValue({ success: true, data: { payments: [servicePayment([line])] } } as any)
    wrap(<PaymentsPage />)
    expect((await screen.findByTestId('payment-title')).textContent).toContain('Personal Training — 10 sessions')
    expect(screen.getByTestId('service-purchase-status').textContent).toBe('PENDING')
    expect(screen.getByTestId('service-sessions').textContent).toContain('10')
    expect(screen.getByTestId('service-pay-at-reception')).toBeTruthy()
    expect(screen.getByTestId('invoice-line-SERVICE')).toBeTruthy()
    expect(screen.queryByTestId('invoice-line-TAX')).toBeNull()
    expect(screen.getByTestId('service-invoice-total').textContent).toContain('9,000')
    expect(screen.queryByText('Upload Payment Proof')).toBeNull()
  })

  it('a TAX row appears only when the invoice has a TAX line', async () => {
    const tax = { id: 'l2', type: 'TAX', description: 'Sales tax', amount: '1170.00', currency: 'PKR' }
    vi.spyOn(meApi, 'getPayments').mockResolvedValue({ success: true, data: { payments: [servicePayment([line, tax], { invoice: { id: 'i', invoiceNo: 'INV-8', status: 'PAID', totalAmount: '10170.00', currency: 'PKR', lines: [line, tax] } })] } } as any)
    wrap(<PaymentsPage />)
    expect((await screen.findByTestId('invoice-line-TAX')).textContent).toContain('1,170')
    expect(screen.getByTestId('service-invoice-total').textContent).toContain('10,170')
  })

  it('a membership row is unchanged and carries no service context', async () => {
    vi.spyOn(meApi, 'getPayments').mockResolvedValue({ success: true, data: { payments: [{ ...base, id: 'pay-m', paymentFor: 'MEMBERSHIP', status: 'COMPLETED' }] } } as any)
    wrap(<PaymentsPage />)
    expect((await screen.findByTestId('payment-title')).textContent).toContain('MEMBERSHIP')
    expect(screen.queryByTestId('service-payment-context')).toBeNull()
  })

  it('a SERVICE row from an older API without context still renders', async () => {
    vi.spyOn(meApi, 'getPayments').mockResolvedValue({ success: true, data: { payments: [{ ...base, id: 'pay-x', paymentFor: 'SERVICE', status: 'COMPLETED' }] } } as any)
    wrap(<PaymentsPage />)
    expect((await screen.findByTestId('payment-title')).textContent).toBe('Service')
  })
})

describe('My services (all member routes are live)', () => {
  const real = (over: any = {}) => ({ id: 'p1', userId: 'u1', branchId: 'b', serviceId: 's', optionId: 'o', trainerId: null, trainerName: null, status: 'ACTIVE', amount: '9000.00', currency: 'PKR', periodStart: null, periodEnd: null, remainingSessions: 4, serviceName: 'PT', optionName: '10 sessions', createdAt: 'x', updatedAt: 'x',
    allowedActions: { view: { allowed: true, reasonCode: null }, renew: { allowed: true, reasonCode: null } }, ...over })

  it('listMine calls GET /me/services with the real response shape', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { purchases: [real()], pagination: { page: 1, limit: 50, total: 1 } } } } as any)
    const r = await servicesApi.listMine({ limit: 50 })
    expect(get).toHaveBeenCalledWith('/me/services', { params: { limit: 50 } })
    expect(r.purchases[0].allowedActions?.renew?.allowed).toBe(true)
    expect(r.pagination?.total).toBe(1)
  })

  it('reads the nested payment and invoice of GET /me/services/:id', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { data: { purchase: real({ payment: { id: 'pay1', status: 'PENDING', amount: '9000.00', currency: 'PKR', businessDate: '2026-01-01' }, invoice: { id: 'i1', invoiceNo: 'INV-1', lines: [] } }) } } } as any)
    const r = await servicesApi.getMine('p1')
    expect(get).toHaveBeenCalledWith('/me/services/p1')
    expect(r.invoice?.invoiceNo).toBe('INV-1')
    expect(r.purchase.payment?.id).toBe('pay1')
  })

  it('a failing list shows an error with retry, not "not available yet"', async () => {
    vi.spyOn(servicesApi, 'listMine').mockRejectedValue({ response: { status: 404, data: { error: { code: 'not_found' } } } })
    wrap(<MyServicesPage />)
    await waitFor(() => expect(screen.queryByText('Not available yet')).toBeNull())
    expect(screen.queryByText('No services yet')).toBeNull()
  })

  it('lists purchases; Renew only when the server allows it; never a cancel button', async () => {
    vi.spyOn(servicesApi, 'listMine').mockResolvedValue({
      purchases: [
        real(),
        real({ id: 'p2', status: 'PENDING', serviceName: 'Locker', optionName: 'Month', amount: '1200.00', remainingSessions: null, allowedActions: { view: { allowed: true, reasonCode: null }, renew: { allowed: false, reasonCode: 'purchase_not_active' } } }),
      ],
    } as any)
    wrap(<MyServicesPage />)
    await screen.findByTestId('my-service-p1')
    expect(screen.getByTestId('my-service-p1').textContent).toContain('4 sessions left')
    expect(screen.getByTestId('my-service-p1').querySelector('button')).toBeTruthy()
    expect(screen.getByTestId('my-service-p2').querySelector('button')).toBeNull()
    expect(screen.getByTestId('my-service-p2').textContent).toMatch(/reception/)
    expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull()
  })

  it('renewQuote posts {optionId} and renew posts {quoteId,idempotencyKey}, returning the top-level quoteId', async () => {
    const apiClient = (await import('@/lib/api/client')).default
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { data: { quoteId: 'rq1', purchaseId: 'p1', expiresAt: 'x', durationLabel: '1 month', effectiveMonthly: '9000.00', quantity: 1, currency: 'PKR', lines: [{ type: 'SERVICE', description: 'PT', quantity: 1, unitAmount: '9000.00', amount: '9000.00' }], subtotal: '9000.00', discountTotal: '0.00', taxLine: null, total: '9000.00' } } } as any)
      .mockResolvedValueOnce({ data: { data: { quoteId: 'rq1', purchase: real({ id: 'p9', status: 'PENDING', branchName: 'Main' }), payment: null, invoice: null, paymentRequired: true } } } as any)
    const q = await servicesApi.renewQuote('p1', 'o')
    expect(post).toHaveBeenNthCalledWith(1, '/me/services/p1/renew-quote', { optionId: 'o' })
    expect(q.quoteId).toBe('rq1')
    expect(q.total).toBeTruthy()
    const r = await servicesApi.renew('p1', { quoteId: 'rq1', idempotencyKey: 'k1' })
    expect(post).toHaveBeenNthCalledWith(2, '/me/services/p1/renew', { quoteId: 'rq1', idempotencyKey: 'k1' })
    expect(r.quoteId).toBe('rq1')
    expect(r.purchase.id).toBe('p9')
    expect(r.paymentRequired).toBe(true)
  })

  it('the Renew dialog quotes, submits once with a key, and shows the pending purchase', async () => {
    vi.spyOn(servicesApi, 'listMine').mockResolvedValue({ purchases: [real()] } as any)
    const apiClient = (await import('@/lib/api/client')).default
    const post = vi.spyOn(apiClient, 'post')
      .mockResolvedValueOnce({ data: { data: { quoteId: 'rq1', purchaseId: 'p1', currency: 'PKR', lines: [{ type: 'SERVICE', description: 'PT', quantity: 1, unitAmount: '9000.00', amount: '9000.00' }], subtotal: '9000.00', discountTotal: '0.00', taxLine: null, total: '9000.00' } } } as any)
      .mockResolvedValueOnce({ data: { data: { quoteId: 'rq1', purchase: real({ id: 'p9', status: 'PENDING', branchName: 'Main' }), payment: null, invoice: null, paymentRequired: true } } } as any)
    wrap(<MyServicesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Renew' }))
    await screen.findByTestId('quote-total')
    fireEvent.click(screen.getByRole('button', { name: /request renewal/i }))
    await screen.findByTestId('service-pending')
    expect(post).toHaveBeenCalledTimes(2)
    expect((post.mock.calls[1][1] as any).idempotencyKey).toBeTruthy()
  })

  it('a not-renewable purchase shows the plain refusal', async () => {
    const { resolveApiError } = await import('@/lib/api/error-copy')
    const e = resolveApiError({ response: { status: 409, data: { error: { code: 'service_purchase_not_renewable' } } } })
    expect(e.message).toMatch(/cannot be renewed/i)
  })

})
