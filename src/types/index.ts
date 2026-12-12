export type OrderStatus =
  'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';

export interface Collection {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  isVisible: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stockQuantity: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  fitAndSize?: string;
  fabricAndCare?: string;
  priceInr: number;
  compareAtPriceInr?: number;
  collectionId: string;
  category: string;
  images: string[];
  variants: ProductVariant[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isAvailable: boolean;
  isSample?: boolean;
  createdAt: string;
}

export interface LookbookTile {
  id: string;
  imageUrl: string;
  alt: string;
  caption?: string;
  productSlug?: string;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  desktopImage: string;
  mobileImage: string;
}

export interface SeoMetaSettings {
  homeTitle?: string;
  homeDescription?: string;
  defaultOgImage?: string;
}

export interface BrandStoryMilestone {
  id: string;
  chapter: string;
  title: string;
  summary: string;
  isPlaceholder?: boolean;
}

export interface BrandStoryContent {
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImage?: string;
  statementTitle?: string;
  statementQuote?: string;
  meaningHeading?: string;
  meaningBody?: string;
  originHeading?: string;
  originBody?: string;
  craftHeading?: string;
  craftBody?: string;
  craftImage?: string;
  milestones?: BrandStoryMilestone[];
  values?: Array<{ title: string; body: string }>;
  closingTitle?: string;
  closingBody?: string;
}

export interface CommunityStoryEntry {
  id: string;
  title: string;
  tag: string;
  excerpt: string;
  imageUrl?: string;
  isPlaceholder?: boolean;
}

export interface CommunityPageContent {
  heroEyebrow?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroImage?: string;
  cultureHeading?: string;
  cultureBody?: string;
  stories?: CommunityStoryEntry[];
  initiatives?: Array<{
    id: string;
    title: string;
    timing: string;
    description: string;
    isPlaceholder?: boolean;
  }>;
  galleryImages?: Array<{ id: string; imageUrl: string; caption: string }>;
  joinHeading?: string;
  joinBody?: string;
  instagramUrl?: string;
  discordOrChannelUrl?: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface StorefrontSettings {
  id: string;
  announcementText: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroCtaLink: string;
  heroDesktopImage: string;
  heroMobileImage: string;
  heroSlides?: HeroSlide[];
  seoMeta?: SeoMetaSettings;
  brandStoryContent?: BrandStoryContent;
  communityContent?: CommunityPageContent;
  faqItems?: FaqItem[];
  statementTitle: string;
  statementBody: string;
  editorialTitle: string;
  editorialBody: string;
  editorialImage: string;
  editorialCtaLabel: string;
  editorialCtaLink: string;
  lookbookImages: LookbookTile[];
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  giftWrapEnabled?: boolean;
  giftWrapFeeInr?: number;
  dropCountdownLabel: string;
  dropCountdownAt: string | null;
  promoBannerEnabled: boolean;
  promoBannerTitle: string;
  promoBannerSubtitle: string;
  promoBannerCode: string;
  promoBannerDiscountPercent: number;
  promoBannerImage: string;
}

export interface CampaignBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  isActive: boolean;
  sortOrder: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface BrandTestimonial {
  id: string;
  authorName: string;
  location: string;
  rating: number;
  quote: string;
  isApproved: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CustomerProfile {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
}

export type AddressLabel = 'Home' | 'Office' | 'Family' | 'Other';

export interface CustomerAddress {
  id: string;
  userId: string;
  label: AddressLabel;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefaultBilling: boolean;
  isDefaultDelivery: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderAddressSnapshot {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  size: string;
  colorName: string;
  priceInr: number;
  imageUrl: string;
  quantity: number;
}

export interface OrderCustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  notes?: string;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  name: string;
  size: string;
  colorName: string;
  unitPriceInr: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUserId?: string;
  customer: OrderCustomerDetails;
  sameAsBilling?: boolean;
  billingAddress?: OrderAddressSnapshot;
  shippingAddress?: OrderAddressSnapshot;
  giftWrap?: boolean;
  giftWrapFeeInr?: number;
  giftMessage?: string;
  items: OrderItem[];
  subtotalInr: number;
  status: OrderStatus;
  isTestOrder: boolean;
  createdAt: string;
}

export type CommunityRole = 'customer' | 'creator';
export type CommunityPostCategory = 'lookbook' | 'story' | 'design' | 'collab';
export type DesignSubmissionStatus = 'pending' | 'changes_requested' | 'approved' | 'rejected';

export interface CommunitySocialLinks {
  instagram?: string;
  behance?: string;
  website?: string;
}

export interface CommunityProfile {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  portfolioUrl: string;
  socialLinks: CommunitySocialLinks;
  role: CommunityRole;
  isFeatured: boolean;
  isSuspended: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityPost {
  id: string;
  userId: string;
  title: string;
  caption: string;
  imageUrl: string;
  category: CommunityPostCategory;
  status: 'published' | 'hidden';
  isFeatured: boolean;
  createdAt: string;
  author?: CommunityProfile;
  likesCount?: number;
  commentsCount?: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
}

export interface CommunityComment {
  id: string;
  postId: string;
  userId: string;
  body: string;
  status: 'published' | 'hidden';
  createdAt: string;
  author?: CommunityProfile;
}

export interface CreatorApplication {
  id: string;
  userId: string;
  specialty: string;
  portfolioUrl: string;
  pitch: string;
  sampleWorkUrls: string[];
  status: 'pending' | 'approved' | 'rejected';
  adminNotes: string;
  createdAt: string;
  applicant?: CommunityProfile;
}

export interface DesignSubmission {
  id: string;
  creatorUserId: string;
  title: string;
  conceptNotes: string;
  category: string;
  mockupUrls: string[];
  status: DesignSubmissionStatus;
  adminFeedback: string;
  assignedProductId: string | null;
  createdAt: string;
  updatedAt?: string;
  creator?: CommunityProfile;
}

export interface CreatorAgreement {
  id: string;
  creatorUserId: string;
  designSubmissionId: string | null;
  productId: string;
  royaltyRatePercent: number;
  effectiveFrom: string;
  isActive: boolean;
  notes: string;
  createdAt: string;
}

export interface RoyaltyPayment {
  id: string;
  creatorUserId: string;
  agreementId: string | null;
  amountInr: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
  createdAt: string;
}

export interface CreatorRoyalty {
  id: string;
  agreementId: string;
  creatorUserId: string;
  designSubmissionId: string | null;
  productId: string | null;
  orderId: string | null;
  unitsSold: number;
  eligibleSalesInr: number;
  royaltyRatePercent: number;
  royaltyAmountInr: number;
  status: 'accrued' | 'void' | 'paid';
  createdAt: string;
}

export interface CommunityReport {
  id: string;
  reporterUserId: string;
  targetType: 'post' | 'comment' | 'profile' | 'design';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed';
  adminNotes: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Marketing and advertising'
  | 'Manufacturing and purchasing'
  | 'Packaging'
  | 'Shipping and logistics'
  | 'Software and subscriptions'
  | 'Operations'
  | 'Salaries and contractors'
  | 'Miscellaneous';

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amountInr: number;
  expenseDate: string;
  vendor: string;
  description: string;
  paymentMethod: string;
  receiptUrl: string;
  createdBy: string | null;
  createdAt: string;
}

export type TransactionPaymentStatus = 'pending' | 'paid' | 'settled' | 'refunded' | 'failed';

export interface FinancialTransaction {
  id: string;
  orderId: string | null;
  orderNumber: string;
  customerName: string;
  grossAmountInr: number;
  discountInr: number;
  gstAmountInr: number;
  netAmountInr: number;
  shippingCostInr: number;
  gatewayFeeInr: number;
  refundAmountInr: number;
  paymentMethod: string;
  paymentGateway: string;
  transactionId: string;
  paymentStatus: TransactionPaymentStatus;
  refundStatus: 'none' | 'partial' | 'full';
  settledAt: string | null;
  transactionDate: string;
}

export interface ProductCostRecord {
  productId: string;
  costPriceInr: number;
  packagingCostInr: number;
  gstRatePercent: number;
  hsnCode?: string;
  taxInclusive?: boolean;
  taxCategory?: string;
  updatedAt?: string;
}

export interface TaxCategoryRule {
  id: string;
  name: string;
  hsnOrSac: string;
  gstRatePercent: number;
  taxInclusive: boolean;
}

export interface HsnSacEntry {
  code: string;
  type: 'HSN' | 'SAC';
  description: string;
  defaultRatePercent: number;
}

export interface FinanceSettings {
  id: string;
  legalName: string;
  tradeName: string;
  gstin: string;
  pan: string;
  registeredAddress: string;
  registeredState: string;
  registeredStateCode: string;
  invoicePrefix: string;
  financialYearLabel: string;
  nextInvoiceSeq: number;
  defaultTaxInclusive: boolean;
  defaultGstRatePercent: number | null;
  defaultHsnCode: string;
  taxCategories: TaxCategoryRule[];
  hsnSacCatalog: HsnSacEntry[];
  shippingTaxable: boolean;
  shippingSacCode: string;
  shippingGstRatePercent: number;
  standardShippingInr: number;
  freeShippingThresholdInr: number;
  invoiceFooterNotes: string;
  updatedAt?: string;
}

export interface GstInvoiceLineItem {
  productId: string | null;
  description: string;
  hsnSac: string;
  qty: number;
  unitPriceInr: number;
  discountInr: number;
  gstRatePercent: number;
  taxableValueInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  lineTotalInr: number;
}

export interface GstInvoiceRecord {
  id: string;
  invoiceNumber: string;
  invoiceType: 'tax_invoice' | 'credit_note' | 'debit_note';
  parentInvoiceId: string | null;
  orderId: string | null;
  orderNumber: string;
  financialYear: string;
  issueDate: string;
  sellerSnapshot: {
    legalName: string;
    tradeName: string;
    gstin: string;
    pan?: string;
    registeredAddress: string;
    registeredState: string;
    registeredStateCode: string;
  };
  customerName: string;
  customerEmail: string;
  customerGstin: string;
  billingAddress: string;
  placeOfSupplyState: string;
  placeOfSupplyCode: string;
  supplyType: 'intra_state' | 'inter_state';
  pricingMode: 'tax_inclusive' | 'tax_exclusive';
  lineItems: GstInvoiceLineItem[];
  shippingInr: number;
  shippingTaxable: boolean;
  shippingSacCode: string;
  shippingGstRatePercent: number;
  shippingTaxInr: number;
  taxableValueTotalInr: number;
  cgstTotalInr: number;
  sgstTotalInr: number;
  igstTotalInr: number;
  taxTotalInr: number;
  discountTotalInr: number;
  grandTotalInr: number;
  status: 'draft' | 'issued' | 'credited' | 'cancelled';
  notes: string;
  issuedAt: string | null;
  createdAt: string;
}

export interface InventoryMovementRecord {
  id: string;
  productId: string | null;
  variantId: string | null;
  quantityDelta: number;
  reason: 'restock' | 'sale' | 'return' | 'adjustment' | 'damage';
  referenceId: string;
  notes: string;
  createdAt: string;
}

export interface FinancialAuditLog {
  id: string;
  actorUserId: string | null;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}
