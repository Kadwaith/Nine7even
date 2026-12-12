import { getSupabaseClient } from '@/lib/supabase';
import { fetchAdminCatalog } from '@/services/catalogService';
import { listAdminOrders } from '@/services/orderService';
import { mapFinanceSettingsRow, mapGstInvoiceRow } from '@/services/gstService';
import type {
  CommunityProfile,
  CreatorAgreement,
  ExpenseCategory,
  ExpenseRecord,
  FinanceSettings,
  FinancialAuditLog,
  FinancialTransaction,
  GstInvoiceRecord,
  InventoryMovementRecord,
  Order,
  Product,
  ProductCostRecord,
  RoyaltyPayment,
  TransactionPaymentStatus,
} from '@/types';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Marketing and advertising',
  'Manufacturing and purchasing',
  'Packaging',
  'Shipping and logistics',
  'Software and subscriptions',
  'Operations',
  'Salaries and contractors',
  'Miscellaneous',
];

export type FinanceDatePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export interface FinanceDateRange {
  preset: FinanceDatePreset;
  startDate: string;
  endDate: string;
}

export interface FinanceSnapshot {
  isFinanceAdmin: boolean;
  migrationPending: boolean;
  gstMigrationPending: boolean;
  financeSettings: FinanceSettings | null;
  gstInvoices: GstInvoiceRecord[];
  orders: Order[];
  products: Product[];
  transactions: FinancialTransaction[];
  expenses: ExpenseRecord[];
  productCosts: ProductCostRecord[];
  inventoryMovements: InventoryMovementRecord[];
  agreements: CreatorAgreement[];
  royaltyPayments: RoyaltyPayment[];
  profiles: CommunityProfile[];
  auditLogs: FinancialAuditLog[];
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  grossSalesInr: number;
  netSalesExclGstInr: number;
  gstCollectedInr: number;
  cogsInr: number;
  expensesInr: number;
  netProfitInr: number;
}

export interface CreatorRoyaltyStanding {
  creatorUserId: string;
  creatorName: string;
  creatorHandle: string;
  agreementsCount: number;
  weightedRateLabel: string;
  eligibleUnitsSold: number;
  eligibleSalesInr: number;
  accruedRoyaltyInr: number;
  paidRoyaltyInr: number;
  outstandingRoyaltyInr: number;
}

export interface HsnTaxSummaryRow {
  hsnSac: string;
  gstRatePercent: number;
  taxableValueInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  taxTotalInr: number;
}

export interface InventoryValuationRow {
  productId: string;
  productName: string;
  sku: string;
  totalStock: number;
  costPriceInr: number;
  packagingCostInr: number;
  gstRatePercent: number;
  hsnCode: string;
  taxInclusive: boolean;
  taxCategory: string;
  retailPriceInr: number;
  inventoryCostValueInr: number;
  potentialRetailValueInr: number;
  estimatedMarginPercent: number;
  hasConfiguredCost: boolean;
}

export interface ComputedFinanceMetrics {
  grossSalesInr: number;
  discountsInr: number;
  refundsAndCancelledInr: number;
  gstCollectedInr: number;
  gstCreditedInr: number;
  gstPayableLiabilityInr: number;
  shippingCollectedInr: number;
  netSalesExclGstInr: number;
  collectedPaymentsInr: number;
  pendingPaymentsInr: number;
  cogsInr: number;
  grossProfitInr: number;
  operatingExpensesInr: number;
  gatewayFeesInr: number;
  shippingCostsInr: number;
  creatorRoyaltiesAccruedInr: number;
  creatorRoyaltiesPaidInr: number;
  creatorRoyaltiesOutstandingInr: number;
  netProfitInr: number;
  uncostedProductSalesCount: number;
  unconfiguredGstSalesCount: number;
  hsnSummary: HsnTaxSummaryRow[];
  expenseByCategory: Record<ExpenseCategory, number>;
  monthlyTrends: MonthlyTrendPoint[];
  creatorStandings: CreatorRoyaltyStanding[];
  inventoryValuation: InventoryValuationRow[];
  totalInventoryUnits: number;
  totalInventoryCostValueInr: number;
  totalPotentialRetailValueInr: number;
}

function isMissingRelation(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    (err.message ?? '').includes('does not exist')
  );
}

function getDateBounds(range: FinanceDateRange): { startMs: number | null; endMs: number | null } {
  const now = new Date();
  if (range.preset === 'all') return { startMs: null, endMs: null };

  if (range.preset === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }
  if (range.preset === 'week') {
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }
  if (range.preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }
  if (range.preset === 'year') {
    const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return { startMs: start.getTime(), endMs: end.getTime() };
  }

  const startMs = range.startDate ? new Date(`${range.startDate}T00:00:00`).getTime() : null;
  const endMs = range.endDate ? new Date(`${range.endDate}T23:59:59.999`).getTime() : null;
  return {
    startMs: startMs !== null && !Number.isNaN(startMs) ? startMs : null,
    endMs: endMs !== null && !Number.isNaN(endMs) ? endMs : null,
  };
}

function isWithinBounds(isoOrDate: string, startMs: number | null, endMs: number | null): boolean {
  const normalized = isoOrDate.length === 10 ? `${isoOrDate}T12:00:00` : isoOrDate;
  const ms = new Date(normalized).getTime();
  if (Number.isNaN(ms)) return false;
  if (startMs !== null && ms < startMs) return false;
  if (endMs !== null && ms > endMs) return false;
  return true;
}

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase client is not configured.');
  return supabase;
}

export async function checkIsFinanceAdmin(): Promise<{
  isFinanceAdmin: boolean;
  migrationPending: boolean;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { isFinanceAdmin: false, migrationPending: false };

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return { isFinanceAdmin: false, migrationPending: false };

  const [financeRes, superRes] = await Promise.all([
    supabase.from('finance_admins').select('user_id').eq('user_id', session.user.id).maybeSingle(),
    supabase.from('super_admins').select('user_id').eq('user_id', session.user.id).maybeSingle(),
  ]);

  if (financeRes.error && isMissingRelation(financeRes.error)) {
    return { isFinanceAdmin: false, migrationPending: true };
  }

  const isFinanceAdmin =
    Boolean(!financeRes.error && financeRes.data) || Boolean(!superRes.error && superRes.data);
  return { isFinanceAdmin, migrationPending: false };
}

export async function fetchFinanceSnapshot(): Promise<FinanceSnapshot> {
  const supabase = getSupabaseClient();
  const access = await checkIsFinanceAdmin();
  if (!supabase || !access.isFinanceAdmin || access.migrationPending) {
    return {
      isFinanceAdmin: access.isFinanceAdmin,
      migrationPending: access.migrationPending,
      gstMigrationPending: access.migrationPending,
      financeSettings: null,
      gstInvoices: [],
      orders: [],
      products: [],
      transactions: [],
      expenses: [],
      productCosts: [],
      inventoryMovements: [],
      agreements: [],
      royaltyPayments: [],
      profiles: [],
      auditLogs: [],
    };
  }

  const [
    orders,
    catalog,
    txRes,
    expRes,
    costRes,
    moveRes,
    agreeRes,
    payoutRes,
    profRes,
    auditRes,
    gstSettingsRes,
    gstInvoicesRes,
  ] = await Promise.all([
    listAdminOrders(),
    fetchAdminCatalog(),
    supabase
      .from('financial_transactions')
      .select('*')
      .order('transaction_date', { ascending: false }),
    supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
    supabase.from('product_costs').select('*'),
    supabase
      .from('inventory_movements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('creator_agreements').select('*').order('created_at', { ascending: false }),
    supabase.from('royalty_payments').select('*').order('payment_date', { ascending: false }),
    supabase
      .from('community_profiles')
      .select(
        'user_id, handle, display_name, avatar_url, bio, portfolio_url, social_links, role, is_featured, is_suspended, created_at, updated_at'
      ),
    supabase
      .from('financial_audit_logs')
      .select('id, actor_user_id, actor_email, action, entity_type, entity_id, summary, created_at')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase.from('finance_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase
      .from('gst_invoices')
      .select('*')
      .order('issue_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  const migrationPending =
    isMissingRelation(txRes.error) ||
    isMissingRelation(expRes.error) ||
    isMissingRelation(costRes.error) ||
    isMissingRelation(auditRes.error);

  const gstMigrationPending =
    isMissingRelation(gstSettingsRes.error) || isMissingRelation(gstInvoicesRes.error);

  return {
    isFinanceAdmin: true,
    migrationPending,
    gstMigrationPending,
    financeSettings: !gstSettingsRes.error
      ? mapFinanceSettingsRow((gstSettingsRes.data as Record<string, unknown> | null) ?? null)
      : null,
    gstInvoices: !gstInvoicesRes.error
      ? (gstInvoicesRes.data ?? []).map((r) => mapGstInvoiceRow(r as Record<string, unknown>))
      : [],
    orders,
    products: catalog.products,
    transactions: (txRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      orderId: (row.order_id as string | null) ?? null,
      orderNumber: (row.order_number as string) ?? '',
      customerName: (row.customer_name as string) ?? '',
      grossAmountInr: Number(row.gross_amount_inr ?? 0),
      discountInr: Number(row.discount_inr ?? 0),
      gstAmountInr: Number(row.gst_amount_inr ?? 0),
      netAmountInr: Number(row.net_amount_inr ?? 0),
      shippingCostInr: Number(row.shipping_cost_inr ?? 0),
      gatewayFeeInr: Number(row.gateway_fee_inr ?? 0),
      refundAmountInr: Number(row.refund_amount_inr ?? 0),
      paymentMethod: (row.payment_method as string) ?? '',
      paymentGateway: (row.payment_gateway as string) ?? '',
      transactionId: (row.transaction_id as string) ?? '',
      paymentStatus: (row.payment_status as TransactionPaymentStatus) ?? 'pending',
      refundStatus: (row.refund_status as 'none' | 'partial' | 'full') ?? 'none',
      settledAt: (row.settled_at as string | null) ?? null,
      transactionDate: (row.transaction_date as string) ?? (row.created_at as string),
    })),
    expenses: (expRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      title: (row.title as string) ?? '',
      category: row.category as ExpenseCategory,
      amountInr: Number(row.amount_inr ?? 0),
      expenseDate: (row.expense_date as string) ?? '',
      vendor: (row.vendor as string) ?? '',
      description: (row.description as string) ?? '',
      paymentMethod: (row.payment_method as string) ?? '',
      receiptUrl: (row.receipt_url as string) ?? '',
      createdBy: (row.created_by as string | null) ?? null,
      createdAt: (row.created_at as string) ?? '',
    })),
    productCosts: (costRes.data ?? []).map((row: Record<string, unknown>) => ({
      productId: row.product_id as string,
      costPriceInr: Number(row.cost_price_inr ?? 0),
      packagingCostInr: Number(row.packaging_cost_inr ?? 0),
      gstRatePercent: Number(row.gst_rate_percent ?? 0),
      hsnCode: (row.hsn_code as string) ?? '',
      taxInclusive: row.tax_inclusive !== false,
      taxCategory: (row.tax_category as string) ?? '',
      updatedAt: (row.updated_at as string) ?? undefined,
    })),
    inventoryMovements: (moveRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      productId: (row.product_id as string | null) ?? null,
      variantId: (row.variant_id as string | null) ?? null,
      quantityDelta: Number(row.quantity_delta ?? 0),
      reason: row.reason as InventoryMovementRecord['reason'],
      referenceId: (row.reference_id as string) ?? '',
      notes: (row.notes as string) ?? '',
      createdAt: (row.created_at as string) ?? '',
    })),
    agreements: (agreeRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      creatorUserId: row.creator_user_id as string,
      designSubmissionId: (row.design_submission_id as string | null) ?? null,
      productId: row.product_id as string,
      royaltyRatePercent: Number(row.royalty_rate_percent ?? 0),
      effectiveFrom: (row.effective_from as string) ?? '',
      isActive: Boolean(row.is_active),
      notes: (row.notes as string) ?? '',
      createdAt: (row.created_at as string) ?? '',
    })),
    royaltyPayments: (payoutRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      creatorUserId: row.creator_user_id as string,
      agreementId: (row.agreement_id as string | null) ?? null,
      amountInr: Number(row.amount_inr ?? 0),
      paymentDate: (row.payment_date as string) ?? '',
      paymentMethod: (row.payment_method as string) ?? '',
      referenceNumber: (row.reference_number as string) ?? '',
      notes: (row.notes as string) ?? '',
      createdAt: (row.created_at as string) ?? '',
    })),
    profiles: (profRes.data ?? []).map((row: Record<string, unknown>) => ({
      userId: row.user_id as string,
      handle: row.handle as string,
      displayName: row.display_name as string,
      avatarUrl: (row.avatar_url as string) ?? '',
      bio: (row.bio as string) ?? '',
      portfolioUrl: (row.portfolio_url as string) ?? '',
      socialLinks: (row.social_links as CommunityProfile['socialLinks']) ?? {},
      role: (row.role as CommunityProfile['role']) ?? 'customer',
      isFeatured: Boolean(row.is_featured),
      isSuspended: Boolean(row.is_suspended),
      createdAt: (row.created_at as string) ?? '',
      updatedAt: (row.updated_at as string) ?? undefined,
    })),
    auditLogs: (auditRes.data ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      actorUserId: (row.actor_user_id as string | null) ?? null,
      actorEmail: (row.actor_email as string) ?? '',
      action: (row.action as string) ?? '',
      entityType: (row.entity_type as string) ?? '',
      entityId: (row.entity_id as string) ?? '',
      summary: (row.summary as string) ?? '',
      createdAt: (row.created_at as string) ?? '',
    })),
  };
}

function computeOrderItemTax(
  itemTotal: number,
  gstRatePercent: number,
  taxInclusive: boolean
): number {
  if (gstRatePercent <= 0 || itemTotal <= 0) return 0;
  return taxInclusive
    ? Math.round((itemTotal * gstRatePercent) / (100 + gstRatePercent))
    : Math.round((itemTotal * gstRatePercent) / 100);
}

export function computeFinanceMetrics(
  snapshot: FinanceSnapshot,
  dateRange: FinanceDateRange
): ComputedFinanceMetrics {
  const { startMs, endMs } = getDateBounds(dateRange);
  const costMap = new Map(snapshot.productCosts.map((c) => [c.productId, c]));
  const profileMap = new Map(snapshot.profiles.map((p) => [p.userId, p]));
  const configuredDefaultRate = snapshot.financeSettings?.defaultGstRatePercent ?? null;
  const defaultTaxInclusive = snapshot.financeSettings?.defaultTaxInclusive ?? true;

  const filteredTx = snapshot.transactions.filter((tx) =>
    isWithinBounds(tx.transactionDate, startMs, endMs)
  );
  const txOrderIds = new Set(
    snapshot.transactions.map((t) => t.orderId).filter((id): id is string => Boolean(id))
  );

  // Orders within range that don't yet have a dedicated ledger entry still count accurately via orders fallback
  const filteredOrders = snapshot.orders.filter(
    (order) => !order.isTestOrder && isWithinBounds(order.createdAt, startMs, endMs)
  );
  const filteredExpenses = snapshot.expenses.filter((exp) =>
    isWithinBounds(exp.expenseDate, startMs, endMs)
  );
  const filteredPayouts = snapshot.royaltyPayments.filter((p) =>
    isWithinBounds(p.paymentDate, startMs, endMs)
  );

  let grossSalesInr = 0;
  let discountsInr = 0;
  let refundsAndCancelledInr = 0;
  let gstCollectedInr = 0;
  let netSalesExclGstInr = 0;
  let collectedPaymentsInr = 0;
  let pendingPaymentsInr = 0;
  let gatewayFeesInr = 0;
  let shippingCostsInr = 0;

  for (const tx of filteredTx) {
    if (tx.paymentStatus === 'refunded' || tx.paymentStatus === 'failed') {
      refundsAndCancelledInr += tx.refundAmountInr || tx.grossAmountInr;
      continue;
    }
    grossSalesInr += tx.grossAmountInr;
    discountsInr += tx.discountInr;
    refundsAndCancelledInr += tx.refundAmountInr;
    gstCollectedInr += tx.gstAmountInr;
    const txNetExclGst = Math.max(0, tx.netAmountInr - tx.gstAmountInr - tx.refundAmountInr);
    netSalesExclGstInr += txNetExclGst;
    gatewayFeesInr += tx.gatewayFeeInr;
    shippingCostsInr += tx.shippingCostInr;

    if (tx.paymentStatus === 'paid' || tx.paymentStatus === 'settled') {
      collectedPaymentsInr += Math.max(0, tx.netAmountInr - tx.refundAmountInr);
    } else if (tx.paymentStatus === 'pending') {
      pendingPaymentsInr += tx.netAmountInr;
    }
  }

  let unconfiguredGstSalesCount = 0;
  const unconfiguredGstSeen = new Set<string>();

  for (const order of filteredOrders) {
    if (txOrderIds.has(order.id)) continue;
    if (order.status === 'cancelled') {
      refundsAndCancelledInr += order.subtotalInr;
      continue;
    }
    grossSalesInr += order.subtotalInr;
    // Derive GST from configured per-product cost slab or configured finance_settings default (0 if unconfigured)
    let orderGst = 0;
    for (const item of order.items) {
      const cost = costMap.get(item.productId);
      const gstRate = cost ? cost.gstRatePercent : (configuredDefaultRate ?? 0);
      const isInclusive = cost ? (cost.taxInclusive ?? defaultTaxInclusive) : defaultTaxInclusive;
      if (!cost && configuredDefaultRate === null && !unconfiguredGstSeen.has(item.productId)) {
        unconfiguredGstSeen.add(item.productId);
        unconfiguredGstSalesCount += 1;
      }
      orderGst += computeOrderItemTax(item.unitPriceInr * item.quantity, gstRate, isInclusive);
    }
    gstCollectedInr += orderGst;
    netSalesExclGstInr += Math.max(0, order.subtotalInr - orderGst);

    if (
      order.status === 'delivered' ||
      order.status === 'shipped' ||
      order.status === 'confirmed'
    ) {
      collectedPaymentsInr += order.subtotalInr;
    } else {
      pendingPaymentsInr += order.subtotalInr;
    }
  }

  // COGS from eligible (non-cancelled) order items in range
  let cogsInr = 0;
  let uncostedProductSalesCount = 0;
  const uncostedSeen = new Set<string>();
  const txByOrderId = new Map(
    snapshot.transactions.filter((t) => t.orderId).map((t) => [t.orderId!, t])
  );

  for (const order of filteredOrders) {
    if (order.status === 'cancelled') continue;
    const tx = txByOrderId.get(order.id);
    if (tx && (tx.paymentStatus === 'refunded' || tx.paymentStatus === 'failed')) continue;

    for (const item of order.items) {
      const cost = costMap.get(item.productId);
      if (!cost) {
        if (!uncostedSeen.has(item.productId)) {
          uncostedSeen.add(item.productId);
          uncostedProductSalesCount += 1;
        }
        continue;
      }
      cogsInr += (cost.costPriceInr + cost.packagingCostInr) * item.quantity;
    }
  }

  const grossProfitInr = netSalesExclGstInr - cogsInr;

  const expenseByCategory = EXPENSE_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = 0;
      return acc;
    },
    {} as Record<ExpenseCategory, number>
  );

  let operatingExpensesInr = 0;
  for (const exp of filteredExpenses) {
    operatingExpensesInr += exp.amountInr;
    expenseByCategory[exp.category] = (expenseByCategory[exp.category] ?? 0) + exp.amountInr;
  }

  // Per-agreement Creator Royalties over eligible (non-cancelled, non-refunded) orders
  const creatorAccrualMap = new Map<
    string,
    {
      units: number;
      salesInr: number;
      accruedInr: number;
      rates: Set<number>;
      agreements: number;
    }
  >();

  for (const agreement of snapshot.agreements) {
    const bucket = creatorAccrualMap.get(agreement.creatorUserId) ?? {
      units: 0,
      salesInr: 0,
      accruedInr: 0,
      rates: new Set<number>(),
      agreements: 0,
    };
    bucket.agreements += 1;
    bucket.rates.add(agreement.royaltyRatePercent);

    if (agreement.isActive) {
      for (const order of filteredOrders) {
        if (order.status === 'cancelled') continue;
        const tx = txByOrderId.get(order.id);
        if (tx && (tx.paymentStatus === 'refunded' || tx.paymentStatus === 'failed')) continue;

        const orderDateStr = order.createdAt.slice(0, 10);
        if (agreement.effectiveFrom && orderDateStr < agreement.effectiveFrom) continue;

        for (const item of order.items) {
          if (item.productId === agreement.productId) {
            const lineSales = item.unitPriceInr * item.quantity;
            bucket.units += item.quantity;
            bucket.salesInr += lineSales;
            bucket.accruedInr += Math.round((lineSales * agreement.royaltyRatePercent) / 100);
          }
        }
      }
    }
    creatorAccrualMap.set(agreement.creatorUserId, bucket);
  }

  const paidByCreator = new Map<string, number>();
  let creatorRoyaltiesPaidInr = 0;
  for (const payout of filteredPayouts) {
    creatorRoyaltiesPaidInr += payout.amountInr;
    paidByCreator.set(
      payout.creatorUserId,
      (paidByCreator.get(payout.creatorUserId) ?? 0) + payout.amountInr
    );
  }

  let creatorRoyaltiesAccruedInr = 0;
  const creatorStandings: CreatorRoyaltyStanding[] = [];
  const creatorIds = new Set([...creatorAccrualMap.keys(), ...paidByCreator.keys()]);

  for (const creatorUserId of creatorIds) {
    const acc = creatorAccrualMap.get(creatorUserId) ?? {
      units: 0,
      salesInr: 0,
      accruedInr: 0,
      rates: new Set<number>(),
      agreements: 0,
    };
    const paid = paidByCreator.get(creatorUserId) ?? 0;
    creatorRoyaltiesAccruedInr += acc.accruedInr;
    const profile = profileMap.get(creatorUserId);
    const ratesList = [...acc.rates];
    creatorStandings.push({
      creatorUserId,
      creatorName: profile?.displayName || creatorUserId.slice(0, 8),
      creatorHandle: profile?.handle ? `@${profile.handle}` : '',
      agreementsCount: acc.agreements,
      weightedRateLabel: ratesList.length === 0 ? '—' : ratesList.map((r) => `${r}%`).join(' / '),
      eligibleUnitsSold: acc.units,
      eligibleSalesInr: acc.salesInr,
      accruedRoyaltyInr: acc.accruedInr,
      paidRoyaltyInr: paid,
      outstandingRoyaltyInr: Math.max(0, acc.accruedInr - paid),
    });
  }

  const creatorRoyaltiesOutstandingInr = Math.max(
    0,
    creatorRoyaltiesAccruedInr - creatorRoyaltiesPaidInr
  );

  // Strict Net Profit: Gross Profit (Net Sales Excl. GST - COGS) minus Expenses, Gateway Fees, Shipping, Creator Royalties
  const netProfitInr =
    grossProfitInr -
    operatingExpensesInr -
    gatewayFeesInr -
    shippingCostsInr -
    creatorRoyaltiesAccruedInr;

  // Monthly Trends across filtered set
  const monthBuckets = new Map<
    string,
    {
      grossSalesInr: number;
      netSalesExclGstInr: number;
      gstCollectedInr: number;
      cogsInr: number;
      expensesInr: number;
    }
  >();

  const touchMonth = (monthKey: string) => {
    if (!monthBuckets.has(monthKey)) {
      monthBuckets.set(monthKey, {
        grossSalesInr: 0,
        netSalesExclGstInr: 0,
        gstCollectedInr: 0,
        cogsInr: 0,
        expensesInr: 0,
      });
    }
    return monthBuckets.get(monthKey)!;
  };

  for (const tx of filteredTx) {
    if (tx.paymentStatus === 'refunded' || tx.paymentStatus === 'failed') continue;
    const key = tx.transactionDate.slice(0, 7);
    const b = touchMonth(key);
    b.grossSalesInr += tx.grossAmountInr;
    b.gstCollectedInr += tx.gstAmountInr;
    b.netSalesExclGstInr += Math.max(0, tx.netAmountInr - tx.gstAmountInr - tx.refundAmountInr);
  }
  for (const order of filteredOrders) {
    if (order.status === 'cancelled') continue;
    const key = order.createdAt.slice(0, 7);
    const b = touchMonth(key);
    if (!txOrderIds.has(order.id)) {
      b.grossSalesInr += order.subtotalInr;
      let orderGst = 0;
      for (const item of order.items) {
        const cost = costMap.get(item.productId);
        const gstRate = cost ? cost.gstRatePercent : (configuredDefaultRate ?? 0);
        const isInclusive = cost ? (cost.taxInclusive ?? defaultTaxInclusive) : defaultTaxInclusive;
        orderGst += computeOrderItemTax(item.unitPriceInr * item.quantity, gstRate, isInclusive);
      }
      b.gstCollectedInr += orderGst;
      b.netSalesExclGstInr += Math.max(0, order.subtotalInr - orderGst);
    }
    for (const item of order.items) {
      const c = costMap.get(item.productId);
      if (c) b.cogsInr += (c.costPriceInr + c.packagingCostInr) * item.quantity;
    }
  }
  for (const exp of filteredExpenses) {
    const key = exp.expenseDate.slice(0, 7);
    touchMonth(key).expensesInr += exp.amountInr;
  }

  const monthlyTrends: MonthlyTrendPoint[] = [...monthBuckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-12)
    .map(([monthKey, data]) => {
      const [y, m] = monthKey.split('-').map(Number);
      const label =
        y && m
          ? new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
          : monthKey;
      return {
        monthKey,
        label,
        grossSalesInr: data.grossSalesInr,
        netSalesExclGstInr: data.netSalesExclGstInr,
        gstCollectedInr: data.gstCollectedInr,
        cogsInr: data.cogsInr,
        expensesInr: data.expensesInr,
        netProfitInr: data.netSalesExclGstInr - data.cogsInr - data.expensesInr,
      };
    });

  // Inventory Valuation
  let totalInventoryUnits = 0;
  let totalInventoryCostValueInr = 0;
  let totalPotentialRetailValueInr = 0;

  const inventoryValuation: InventoryValuationRow[] = snapshot.products.map((product) => {
    const totalStock = product.variants.reduce((sum, v) => sum + v.stockQuantity, 0);
    const sku = product.variants[0]?.sku || product.slug.toUpperCase();
    const cost = costMap.get(product.id);
    const costPriceInr = cost?.costPriceInr ?? 0;
    const packagingCostInr = cost?.packagingCostInr ?? 0;
    const gstRatePercent = cost ? cost.gstRatePercent : (configuredDefaultRate ?? 0);
    const hsnCode = cost?.hsnCode ?? snapshot.financeSettings?.defaultHsnCode ?? '';
    const taxInclusive = cost?.taxInclusive ?? defaultTaxInclusive;
    const taxCategory = cost?.taxCategory ?? '';
    const unitTotalCost = costPriceInr + packagingCostInr;
    const inventoryCostValueInr = totalStock * unitTotalCost;
    const potentialRetailValueInr = totalStock * product.priceInr;
    const preTaxRetail = taxInclusive
      ? product.priceInr / (1 + gstRatePercent / 100)
      : product.priceInr;
    const estimatedMarginPercent =
      preTaxRetail > 0 && cost
        ? Math.round(((preTaxRetail - unitTotalCost) / preTaxRetail) * 1000) / 10
        : 0;

    totalInventoryUnits += totalStock;
    totalInventoryCostValueInr += inventoryCostValueInr;
    totalPotentialRetailValueInr += potentialRetailValueInr;

    return {
      productId: product.id,
      productName: product.name,
      sku,
      totalStock,
      costPriceInr,
      packagingCostInr,
      gstRatePercent,
      hsnCode,
      taxInclusive,
      taxCategory,
      retailPriceInr: product.priceInr,
      inventoryCostValueInr,
      potentialRetailValueInr,
      estimatedMarginPercent,
      hasConfiguredCost: Boolean(cost),
    };
  });

  // GST Invoice & Credit Note Reconciliation + HSN Summary + Shipping Collected
  const filteredInvoices = snapshot.gstInvoices.filter(
    (inv) =>
      inv.status !== 'draft' &&
      inv.status !== 'cancelled' &&
      isWithinBounds(inv.issueDate, startMs, endMs)
  );
  let gstCreditedInr = 0;
  let shippingCollectedInr = 0;
  const hsnMap = new Map<string, HsnTaxSummaryRow>();

  for (const inv of filteredInvoices) {
    const sign = inv.invoiceType === 'credit_note' ? -1 : 1;
    if (inv.invoiceType === 'credit_note') {
      gstCreditedInr += inv.taxTotalInr;
    } else {
      shippingCollectedInr += inv.shippingInr;
      // Add standalone (non-order) GST invoice revenue/tax so custom B2B invoices reflect cleanly
      if (!inv.orderId) {
        gstCollectedInr += inv.taxTotalInr;
        grossSalesInr += inv.grandTotalInr;
        netSalesExclGstInr += inv.taxableValueTotalInr;
      }
    }

    for (const line of inv.lineItems) {
      const key = `${line.hsnSac || 'UNSPECIFIED'}::${line.gstRatePercent}`;
      const existing = hsnMap.get(key) ?? {
        hsnSac: line.hsnSac || 'UNSPECIFIED',
        gstRatePercent: line.gstRatePercent,
        taxableValueInr: 0,
        cgstInr: 0,
        sgstInr: 0,
        igstInr: 0,
        taxTotalInr: 0,
      };
      existing.taxableValueInr += sign * line.taxableValueInr;
      existing.cgstInr += sign * line.cgstInr;
      existing.sgstInr += sign * line.sgstInr;
      existing.igstInr += sign * line.igstInr;
      existing.taxTotalInr += sign * (line.cgstInr + line.sgstInr + line.igstInr);
      hsnMap.set(key, existing);
    }

    if (inv.shippingInr > 0 && inv.shippingTaxable && inv.shippingTaxInr > 0) {
      const shipKey = `${inv.shippingSacCode || '996812'}::${inv.shippingGstRatePercent}`;
      const existing = hsnMap.get(shipKey) ?? {
        hsnSac: inv.shippingSacCode || '996812',
        gstRatePercent: inv.shippingGstRatePercent,
        taxableValueInr: 0,
        cgstInr: 0,
        sgstInr: 0,
        igstInr: 0,
        taxTotalInr: 0,
      };
      const shipTaxable =
        inv.pricingMode === 'tax_inclusive'
          ? Math.max(0, inv.shippingInr - inv.shippingTaxInr)
          : inv.shippingInr;
      existing.taxableValueInr += sign * shipTaxable;
      existing.taxTotalInr += sign * inv.shippingTaxInr;
      if (inv.supplyType === 'intra_state') {
        const half = Math.round(inv.shippingTaxInr * 50) / 100;
        existing.cgstInr += sign * half;
        existing.sgstInr += sign * (inv.shippingTaxInr - half);
      } else {
        existing.igstInr += sign * inv.shippingTaxInr;
      }
      hsnMap.set(shipKey, existing);
    }
  }

  const gstPayableLiabilityInr = Math.max(0, gstCollectedInr - gstCreditedInr);
  const hsnSummary = [...hsnMap.values()].sort((a, b) => a.hsnSac.localeCompare(b.hsnSac));

  return {
    grossSalesInr,
    discountsInr,
    refundsAndCancelledInr,
    gstCollectedInr,
    gstCreditedInr,
    gstPayableLiabilityInr,
    shippingCollectedInr,
    netSalesExclGstInr,
    collectedPaymentsInr,
    pendingPaymentsInr,
    cogsInr,
    grossProfitInr,
    operatingExpensesInr,
    gatewayFeesInr,
    shippingCostsInr,
    creatorRoyaltiesAccruedInr,
    creatorRoyaltiesPaidInr,
    creatorRoyaltiesOutstandingInr,
    netProfitInr,
    uncostedProductSalesCount,
    unconfiguredGstSalesCount,
    hsnSummary,
    expenseByCategory,
    monthlyTrends,
    creatorStandings,
    inventoryValuation,
    totalInventoryUnits,
    totalInventoryCostValueInr,
    totalPotentialRetailValueInr,
  };
}

export async function uploadFinanceReceipt(file: File): Promise<string> {
  const supabase = requireClient();
  const safeExt = (file.name.split('.').pop() || 'pdf').replace(/[^a-zA-Z0-9]/g, '');
  const path = `receipts/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
  const { error } = await supabase.storage
    .from('finance-receipts')
    .upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

export async function getFinanceReceiptSignedUrl(pathOrUrl: string): Promise<string> {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const supabase = requireClient();
  const { data, error } = await supabase.storage
    .from('finance-receipts')
    .createSignedUrl(pathOrUrl, 300);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate temporary receipt URL.');
  }
  return data.signedUrl;
}

export interface SaveExpenseInput {
  id?: string;
  title: string;
  category: ExpenseCategory;
  amountInr: number;
  expenseDate: string;
  vendor: string;
  description: string;
  paymentMethod: string;
  receiptUrl: string;
}

export async function saveExpense(input: SaveExpenseInput): Promise<void> {
  const supabase = requireClient();
  const payload = {
    title: input.title.trim(),
    category: input.category,
    amount_inr: Math.max(0, Math.round(input.amountInr)),
    expense_date: input.expenseDate,
    vendor: input.vendor.trim(),
    description: input.description.trim(),
    payment_method: input.paymentMethod.trim() || 'UPI / Bank',
    receipt_url: input.receiptUrl.trim(),
  };

  if (input.id) {
    const { error } = await supabase.from('expenses').update(payload).eq('id', input.id);
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await supabase.from('expenses').insert(payload);
  if (error) throw new Error(error.message);
}

export async function deleteExpense(id: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export interface SaveTransactionInput {
  id?: string;
  orderId?: string | null;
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
  transactionDate: string;
}

export async function saveFinancialTransaction(input: SaveTransactionInput): Promise<void> {
  const supabase = requireClient();
  const payload = {
    order_id: input.orderId ?? null,
    order_number: input.orderNumber.trim(),
    customer_name: input.customerName.trim(),
    gross_amount_inr: Math.max(0, Math.round(input.grossAmountInr)),
    discount_inr: Math.max(0, Math.round(input.discountInr)),
    gst_amount_inr: Math.max(0, Math.round(input.gstAmountInr)),
    net_amount_inr: Math.max(0, Math.round(input.netAmountInr)),
    shipping_cost_inr: Math.max(0, Math.round(input.shippingCostInr)),
    gateway_fee_inr: Math.max(0, Math.round(input.gatewayFeeInr)),
    refund_amount_inr: Math.max(0, Math.round(input.refundAmountInr)),
    payment_method: input.paymentMethod.trim() || 'UPI',
    payment_gateway: input.paymentGateway.trim() || 'Manual',
    transaction_id: input.transactionId.trim(),
    payment_status: input.paymentStatus,
    refund_status: input.refundStatus,
    settled_at: input.paymentStatus === 'settled' ? new Date().toISOString() : null,
    transaction_date: input.transactionDate || new Date().toISOString(),
  };

  if (input.id) {
    const { error } = await supabase
      .from('financial_transactions')
      .update(payload)
      .eq('id', input.id);
    if (error) throw new Error(error.message);
    return;
  }

  const { error } = await supabase.from('financial_transactions').insert(payload);
  if (error) throw new Error(error.message);
}

export async function syncOrdersToTransactions(snapshot: FinanceSnapshot): Promise<number> {
  const existingOrderIds = new Set(
    snapshot.transactions.map((t) => t.orderId).filter((id): id is string => Boolean(id))
  );
  const costMap = new Map(snapshot.productCosts.map((c) => [c.productId, c]));

  const rowsToInsert = snapshot.orders
    .filter((o) => !o.isTestOrder && !existingOrderIds.has(o.id))
    .map((order) => {
      let gst = 0;
      const defaultRate = snapshot.financeSettings?.defaultGstRatePercent ?? 0;
      const defaultInclusive = snapshot.financeSettings?.defaultTaxInclusive ?? true;
      for (const item of order.items) {
        const cost = costMap.get(item.productId);
        const rate = cost ? cost.gstRatePercent : defaultRate;
        const inc = cost ? (cost.taxInclusive ?? defaultInclusive) : defaultInclusive;
        gst += computeOrderItemTax(item.unitPriceInr * item.quantity, rate, inc);
      }
      const paymentStatus: TransactionPaymentStatus =
        order.status === 'cancelled'
          ? 'refunded'
          : order.status === 'delivered'
            ? 'settled'
            : order.status === 'confirmed' || order.status === 'shipped'
              ? 'paid'
              : 'pending';

      return {
        order_id: order.id,
        order_number: order.orderNumber,
        customer_name: order.customer.fullName,
        gross_amount_inr: order.subtotalInr,
        discount_inr: 0,
        gst_amount_inr: gst,
        net_amount_inr: order.subtotalInr,
        shipping_cost_inr: 0,
        gateway_fee_inr: 0,
        refund_amount_inr: order.status === 'cancelled' ? order.subtotalInr : 0,
        payment_method: 'Online / COD',
        payment_gateway: 'Storefront Checkout',
        transaction_id: `SYNC-${order.orderNumber}`,
        payment_status: paymentStatus,
        refund_status: order.status === 'cancelled' ? ('full' as const) : ('none' as const),
        settled_at: paymentStatus === 'settled' ? order.createdAt : null,
        transaction_date: order.createdAt,
      };
    });

  if (rowsToInsert.length === 0) return 0;
  const supabase = requireClient();
  const { error } = await supabase.from('financial_transactions').insert(rowsToInsert);
  if (error) throw new Error(error.message);
  return rowsToInsert.length;
}

export async function upsertProductCost(input: ProductCostRecord): Promise<void> {
  const supabase = requireClient();
  const basePayload = {
    product_id: input.productId,
    cost_price_inr: Math.max(0, Math.round(input.costPriceInr)),
    packaging_cost_inr: Math.max(0, Math.round(input.packagingCostInr)),
    gst_rate_percent: Math.min(28, Math.max(0, Number(input.gstRatePercent))),
  };
  const v3Payload = {
    ...basePayload,
    hsn_code: (input.hsnCode ?? '').trim(),
    tax_inclusive: input.taxInclusive !== false,
    tax_category: (input.taxCategory ?? '').trim(),
  };

  const { error } = await supabase
    .from('product_costs')
    .upsert(v3Payload, { onConflict: 'product_id' });
  if (error) {
    if (
      error.message.includes('hsn_code') ||
      error.message.includes('tax_inclusive') ||
      error.message.includes('tax_category')
    ) {
      const { error: fallbackErr } = await supabase
        .from('product_costs')
        .upsert(basePayload, { onConflict: 'product_id' });
      if (fallbackErr) throw new Error(fallbackErr.message);
      return;
    }
    throw new Error(error.message);
  }
}

export async function recordInventoryMovement(input: {
  productId: string | null;
  variantId: string | null;
  quantityDelta: number;
  reason: InventoryMovementRecord['reason'];
  referenceId: string;
  notes: string;
}): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('inventory_movements').insert({
    product_id: input.productId,
    variant_id: input.variantId,
    quantity_delta: Math.round(input.quantityDelta),
    reason: input.reason,
    reference_id: input.referenceId.trim(),
    notes: input.notes.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function recordRoyaltyPayment(input: {
  creatorUserId: string;
  agreementId?: string | null;
  amountInr: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
}): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('royalty_payments').insert({
    creator_user_id: input.creatorUserId,
    agreement_id: input.agreementId || null,
    amount_inr: Math.max(1, Math.round(input.amountInr)),
    payment_date: input.paymentDate,
    payment_method: input.paymentMethod.trim() || 'Bank Transfer',
    reference_number: input.referenceNumber.trim(),
    notes: input.notes.trim(),
  });
  if (error) throw new Error(error.message);
}
