import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ContactPage from '@/app/(public)/contact/page'

/**
 * NEW-429: the contact FAQ must match the current rules (same as the refund policy page):
 * no member Cancel button, refund requests only inside the gym's window, freeze is a request the gym approves.
 */
describe('contact page FAQ about cancelling, refunds and freezing', () => {
  const openAnswer = () => {
    const { container } = render(<ContactPage />)
    fireEvent.click(screen.getByRole('button', { name: /How do I get a refund or freeze my gym membership\?/ }))
    return container.textContent ?? ''
  }

  it('no longer tells members to tap Cancel Subscription', () => {
    const text = openAnswer()
    expect(text).not.toMatch(/Cancel Subscription/i)
    expect(text).not.toMatch(/How can I cancel/i)
  })

  it('says refunds are requested inside the gym\'s window and end the membership', () => {
    const text = openAnswer()
    expect(text).toMatch(/Members cannot cancel an active membership/)
    expect(text).toMatch(/refund window is still open/)
    expect(text).toMatch(/Request refund/)
    expect(text).toMatch(/ends your membership straight away/)
  })

  it('says a freeze is a request that waits for the gym', () => {
    const text = openAnswer()
    expect(text).toMatch(/Request freeze/)
    expect(text).toMatch(/nothing changes until the gym approves it/)
  })
})
