import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import RefundPolicyPage from '@/app/(public)/refund-policy/page'

/**
 * NEW-429: the public policy must say what the server does. Each gym sets its own refund window;
 * members cannot cancel; a freeze is a request the gym approves. The old "48 hours / no check-in" rule is gone.
 */
describe('refund policy page', () => {
  it('says each gym sets its own refund window, and no longer promises 48 hours', () => {
    const { container } = render(<RefundPolicyPage />)
    expect(screen.getByText(/Every gym sets its own refund window/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/48/)
    expect(container.textContent).not.toMatch(/Within 48 Hours|No Check-In/i)
    expect(container.textContent).not.toMatch(/shown on the plan page/i)
  })

  it('explains refund-ends-now, no member cancel, freeze as a request, and gym closures', () => {
    const { container } = render(<RefundPolicyPage />)
    const text = container.textContent ?? ''
    expect(text).toMatch(/ends your membership straight away/)
    expect(text).toMatch(/cannot be cancelled by members once active/)
    expect(text).toMatch(/Your membership is not frozen until the gym approves the request/)
    expect(text).toMatch(/Once approved, a freeze can.t be cancelled by you/)
    expect(text).toMatch(/If a gym closes temporarily or permanently, contact the gym\. Each gym decides on extensions or refunds\./)
    expect(text).not.toMatch(/5 km|pro-rated/i)
  })
})
