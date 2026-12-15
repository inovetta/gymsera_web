export type UserRole = 'MEMBER' | 'TRAINER' | 'BRANCH_MANAGER' | 'GYM_HOST' | 'PLATFORM_ADMIN'
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'
export type OrganizationStatus = 'DRAFT' | 'PENDING_REVIEW' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'ACTIVE'
export type SubscriptionStatus = 'PENDING' | 'ACTIVE' | 'FROZEN' | 'EXPIRED' | 'CANCELLED'
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED'
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD' | 'WALLET' | 'ONLINE' | 'POS'
export type InvoiceStatus = 'ISSUED' | 'PAID' | 'CANCELLED' | 'OVERDUE'
export type PlanDurationType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY'
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type GenderType = 'MALE' | 'FEMALE' | 'MIXED'
export type BillingCycle = 'MONTHLY' | 'QUARTERLY' | 'YEARLY'

export interface User {
  id: string
  fullName: string
  email: string
  phone?: string
  role: UserRole
  status: UserStatus
  isVerified: boolean
  isHost?: boolean
  profileImageUrl?: string
  lastLoginAt?: string
  createdAt: string
  // GET /me/profile: member details live under `profile`
  profile?: {
    gender?: string | null
    dateOfBirth?: string | null
    heightCm?: number | null
    weightKg?: number | null
    fitnessGoal?: string | null
  } | null
}

/** Contract v2 §3 Organization (host view). Never sent to travellers (D3). */
export interface Organization {
  id: string
  userId: string
  /** The organization's own name, private (was `businessName`). */
  organizationName: string
  email: string
  phone: string
  cityId: number
  status: OrganizationStatus
  selectedPackageId?: string
  createdAt: string
  user?: User
  city?: City
}

export interface City {
  id: number
  name: string
  isActive: boolean
  createdAt: string
  areas?: Area[]
  gymCount?: number
}

export interface Area {
  id: number
  cityId: number
  name: string
}

/**
 * What discovery sends for a branch card or a business (contract v2 §3 BranchCard / BusinessPublic).
 * Travellers see business and branch names only, never the organization (D3, no byline).
 * `id` is the branch id on a branch card and the business id on a business.
 */
export interface GymListing {
  id: string
  businessId?: string
  /** "<Business> · <Branch>" on a branch card. */
  displayName?: string
  businessName?: string
  branchName?: string
  /** D11: the registration document was checked by GymsEra. Never affects visibility. */
  businessVerified?: boolean
  name: string
  description?: string
  latitude?: number
  longitude?: number
  averageRating: number
  totalReviews?: number
  currency?: string
  logoUrl?: string
  coverImageUrl?: string
  genderType: GenderType
  status: string
  featured: boolean
  address?: string
  phone?: string
  email?: string
  openingTime?: string
  closingTime?: string
  facilities?: string[]
  images?: string[]
  imagesJson?: string[]
  branchId?: string
  city?: City
  area?: Area
  branches?: Branch[]
  startingPrice?: number
}

export interface Branch {
  id: string
  businessId: string
  branchName: string
  address: string
  cityId: number
  areaId?: number
  latitude?: number | string
  longitude?: number | string
  phone?: string
  openingTime?: string
  closingTime?: string
  facilities: string[] | Record<string, boolean>
  images: string[]
  status: string
  city?: City
  area?: Area
}

export interface MembershipPlan {
  id: string
  businessId: string
  branchId?: string
  name: string
  description?: string
  durationType: PlanDurationType
  durationValue: number
  price: number
  // BUG-09: the plan is sold in its branch's currency.
  currency?: string
  joiningFee: number
  securityFee: number
  visitLimit?: number
  freezeLimitDays: number
  isTrial: boolean
  status: string
  posterUrl?: string
  branch?: Branch
  features?: string[]
}

/** NEW-429 lifecycle fields. The server computes every one in the branch timezone; all are optional so an older API response still renders. */
export interface FreezeLifecycle {
  allowed?: boolean
  allowanceDays?: number
  usedDays?: number
  remainingDays?: number
  /** Branch-local calendar days (YYYY-MM-DD): the earliest and latest start the server accepts. */
  minStartDate?: string | null
  maxStartDate?: string | null
  pendingRequest?: { id: string; startDate: string; days?: number; status?: string } | null
  activeFreeze?: { id: string; startDate: string; endDate?: string | null } | null
  canRequest?: boolean
  blockedReason?: string | null
}

export interface RefundLifecycle {
  eligible?: boolean
  deadline?: string | null
  deadlineDate?: string | null
  amountPreview?: string | null
  blockedReason?: string | null
}

export interface ReminderLifecycle {
  daysBefore: 1 | 3 | 7
  remindAt?: string | null
}

export interface MemberSubscriptionLifecycle {
  totalDays?: number
  usedDays?: number
  remainingDays?: number
  frozenDays?: number
  canWithdraw?: boolean
  canBuyAgain?: boolean
  buyAgainBlockedReason?: 'first_payment_pending' | 'renewal_pending' | 'plan_inactive' | string | null
  currentPrice?: string | null
  priceChanged?: boolean
  reminder?: ReminderLifecycle | null
  freeze?: FreezeLifecycle | null
  refund?: RefundLifecycle | null
}

export interface MemberSubscription extends MemberSubscriptionLifecycle {
  id: string
  userId: string
  branchId: string
  membershipPlanId: string
  startDate: string
  endDate: string
  status: SubscriptionStatus
  autoRenew: boolean
  qrCode?: string
  remainingVisits?: number
  freezeFrom?: string
  freezeTo?: string
  sourceChannel?: string
  subscriptionId?: string
  businessName?: string
  planName?: string
  organizationId?: string
  businessId?: string
  user?: User
  branch?: Branch
  membershipPlan?: MembershipPlan
  business?: GymListing
}

export interface AttendanceLog {
  id: string
  userId: string
  branchId: string
  subscriptionId?: string
  checkInTime: string
  checkOutTime?: string
  user?: User
  branch?: Branch
}

export interface Payment {
  id: string
  userId: string
  subscriptionId?: string
  paymentFor: string
  amount: number
  currency: string
  method: PaymentMethod
  status: PaymentStatus
  proofUrl?: string
  notes?: string
  createdAt: string
  user?: User
}

export interface Invoice {
  id: string
  userId: string
  invoiceNo: string
  invoiceType: string
  subtotal: number
  totalAmount: number
  status: InvoiceStatus
  dueDate?: string
  paidAt?: string
  createdAt: string
  user?: User
}

export interface Trainer {
  id: string
  userId: string
  specialization: string
  bio?: string
  yearsExperience: number
  certifications: string[]
  status: string
  user?: User
}

export interface GymReview {
  id: string
  businessId: string
  userId: string
  rating: number
  title: string
  body: string
  status: ReviewStatus
  createdAt: string
  user?: User
  business?: GymListing
}

export interface PlatformPackage {
  id: string
  name: string
  description?: string
  price: number
  billingCycle: BillingCycle
  maxBranches: number
  maxTrainers: number
  maxMembers: number
  featureFlags: Record<string, boolean>
  status: string
}

// The central GymsEra plan catalog (BillingPlan on the backend) — branch-
// count tiers with a monthly/annual PKR price, distinct from the legacy
// PlatformPackage above. `?platform=web` shapes in monthlyPriceId/
// annualPriceId (Stripe Price IDs) alongside the display price; the web
// client never hardcodes a price or Price ID, it always asks.
export interface BillingPlan {
  id: string
  branchCount: number
  monthlyPrice: number
  annualPrice: number
  currency: string
  monthlyPriceId?: string | null
  annualPriceId?: string | null
}

export interface AccountStatementEntry {
  id: string
  type: 'SUBSCRIPTION' | 'PAYMENT' | 'INVOICE'
  description: string
  amount: number
  status: string
  date: string
}

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  pagination?: Pagination
}

export interface Pagination {
  total: number
  page: number
  limit: number
  totalPages: number
}
