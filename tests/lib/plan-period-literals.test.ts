import { describe, it, expect } from 'vitest'
import { periodText, savingLine, formatAmount } from '@/lib/pricing'

/**
 * Every expected string here is typed out by hand. None is computed with periodText or the copy table, so a wrong plural
 * form cannot agree with itself. Arabic follows CLDR: 1 one, 2 two, 3-10 few, 11-99 many, 100 other.
 * The Urdu and Arabic words are machine-drafted and still need a native speaker's review.
 */
const COUNTS = [1, 2, 3, 10, 11, 12, 100]

describe('periodText: literal expectations', () => {
  it('Arabic days', () => {
    expect(COUNTS.map((n) => periodText('DAY', n, 'ar'))).toEqual(['يوم واحد', 'يومان', '3 أيام', '10 أيام', '11 يومًا', '12 يومًا', '100 يوم'])
  })
  it('Arabic weeks', () => {
    expect(COUNTS.map((n) => periodText('WEEK', n, 'ar'))).toEqual(['أسبوع واحد', 'أسبوعان', '3 أسابيع', '10 أسابيع', '11 أسبوعًا', '12 أسبوعًا', '100 أسبوع'])
  })
  it('Arabic months', () => {
    expect(COUNTS.map((n) => periodText('MONTH', n, 'ar'))).toEqual(['شهر واحد', 'شهران', '3 أشهر', '10 أشهر', '11 شهرًا', '12 شهرًا', '100 شهر'])
  })
  it('Arabic years', () => {
    expect(COUNTS.map((n) => periodText('YEAR', n, 'ar'))).toEqual(['سنة واحدة', 'سنتان', '3 سنوات', '10 سنوات', '11 سنة', '12 سنة', '100 سنة'])
  })

  it('Urdu singular and plural', () => {
    expect([1, 2].map((n) => periodText('DAY', n, 'ur'))).toEqual(['1 دن', '2 دن'])
    expect([1, 2].map((n) => periodText('WEEK', n, 'ur'))).toEqual(['1 ہفتہ', '2 ہفتے'])
    expect([1, 2].map((n) => periodText('MONTH', n, 'ur'))).toEqual(['1 ماہ', '2 ماہ'])
    expect([1, 2].map((n) => periodText('YEAR', n, 'ur'))).toEqual(['1 سال', '2 سال'])
  })

  it('English one and two', () => {
    expect([1, 2].map((n) => periodText('DAY', n, 'en'))).toEqual(['1 day', '2 days'])
    expect([1, 2].map((n) => periodText('WEEK', n, 'en'))).toEqual(['1 week', '2 weeks'])
    expect([1, 2].map((n) => periodText('MONTH', n, 'en'))).toEqual(['1 month', '2 months'])
    expect([1, 2].map((n) => periodText('YEAR', n, 'en'))).toEqual(['1 year', '2 years'])
  })

  it('an unknown unit or a missing count gives null', () => {
    expect(periodText('DECADE', 2, 'ar')).toBeNull()
    expect(periodText('MONTH', undefined, 'ur')).toBeNull()
  })
})

/** Intl puts no-break spaces and direction marks around amounts; the literals below are written with plain spaces. */
const plain = (t: string) => t.replace(/[  ]/g, ' ').replace(/[‎‏]/g, '')

describe('savingLine: literal expectations (3 months, saving 1,200)', () => {
  it('English keeps the server sentence', () => {
    expect(plain(savingLine(1200, '3 months at monthly price', periodText('MONTH', 3, 'en'), 'PKR', 'en'))).toBe('Save Rs 1,200 3 months at monthly price')
  })
  it('Urdu is built from the numbers only', () => {
    expect(plain(savingLine(1200, '3 months at monthly price', periodText('MONTH', 3, 'ur'), 'PKR', 'ur'))).toBe('3 ماہ پر Rs 1,200 بچائیں')
  })
  it('Arabic is built from the numbers only', () => {
    expect(plain(savingLine(1200, '3 months at monthly price', periodText('MONTH', 3, 'ar'), 'PKR', 'ar'))).toBe('وفّر 1,200 PKR خلال 3 أشهر')
  })
  it('12 months in Arabic uses the many form', () => {
    expect(plain(savingLine(6000, '12 months at monthly price', periodText('MONTH', 12, 'ar'), 'PKR', 'ar'))).toBe('وفّر 6,000 PKR خلال 12 شهرًا')
  })
  it('without a period the line is the amount alone', () => {
    expect(plain(savingLine(1200, undefined, null, 'PKR', 'ur'))).toBe('Rs 1,200 بچائیں')
    expect(plain(savingLine(1200, undefined, null, 'PKR', 'ar'))).toBe('وفّر 1,200 PKR')
  })
  it('amounts follow the locale', () => {
    expect(plain(formatAmount(2500, 'PKR', 'en'))).toBe('Rs 2,500')
  })
})
