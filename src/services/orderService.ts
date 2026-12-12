import type { ValidatedCartItem } from '@/context/cartStore';
import { getSupabaseClient } from '@/lib/supabase';
import { triggerOrderConfirmationEmails } from '@/services/orderOperationsService';
import type { CheckoutPaymentMethod } from '@/services/paymentAdapter';
import type {
  Order,
  OrderAddressSnapshot,
  OrderCustomerDetails,
  OrderItem,
  OrderStatus,
} from '@/types';

const ORDERS_STORAGE_KEY = 'nine7even_orders_v1';

export type OrderPaymentStatus = 'pending' | 'cod_pending' | 'paid' | 'failed' | 'refunded';

export interface StoredTestOrder extends Order {
  discountInr: number;
  shippingInr: number;
  giftWrapFeeInr: number;
  totalInr: number;
  promoCode?: string;
  paymentAdapterId: string;
  paymentMethod: CheckoutPaymentMethod;
  paymentStatus: OrderPaymentStatus;
  gstInvoiceId?: string | null;
  shippingProvider?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  shipmentStatus?: string;
  shippedAt?: string | null;
  deliveredAt?: string | null;
}

interface DbOrderItemRow {
  product_id: string;
  variant_id: string;
  product_name: string;
  size: string;
  color_name: string;
  unit_price_inr: number;
  quantity: number;
}

interface DbOrderRow {
  id: string;
  order_number: string;
  customer_user_id?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  notes: string | null;
  same_as_billing?: boolean | null;
  billing_address?: Partial<OrderAddressSnapshot> | null;
  shipping_address?: Partial<OrderAddressSnapshot> | null;
  gift_wrap?: boolean | null;
  gift_wrap_fee_inr?: number | null;
  gift_message?: string | null;
  subtotal_inr: number;
  discount_inr: number;
  shipping_inr: number;
  total_inr: number;
  promo_code: string | null;
  payment_adapter_id: string;
  payment_method?: CheckoutPaymentMethod;
  payment_status?: OrderPaymentStatus;
  gst_invoice_id?: string | null;
  shipping_provider?: string;
  tracking_number?: string;
  tracking_url?: string;
  shipment_status?: string;
  shipped_at?: string | null;
  delivered_at?: string | null;
  status: OrderStatus;
  is_test_order: boolean;
  created_at: string;
  order_items?: DbOrderItemRow[];
}

function normalizeAddressSnapshot(
  raw: Partial<OrderAddressSnapshot> | null | undefined,
  fallback: OrderAddressSnapshot
): OrderAddressSnapshot {
  if (!raw || typeof raw !== 'object' || !raw.addressLine1) {
    return fallback;
  }
  return {
    fullName: String(raw.fullName ?? fallback.fullName),
    phone: String(raw.phone ?? fallback.phone),
    addressLine1: String(raw.addressLine1),
    addressLine2: typeof raw.addressLine2 === 'string' ? raw.addressLine2 : undefined,
    city: String(raw.city ?? fallback.city),
    state: String(raw.state ?? fallback.state),
    postalCode: String(raw.postalCode ?? fallback.postalCode),
    country: String(raw.country ?? fallback.country ?? 'India'),
  };
}

function parseFallbackOrderNotes(
  rawNotes: string | null,
  deliveryFallback: OrderAddressSnapshot
): {
  billingAddress?: OrderAddressSnapshot;
  sameAsBilling?: boolean;
  giftWrap?: boolean;
  giftWrapFeeInr?: number;
  giftMessage?: string;
  cleanNotes?: string;
} {
  if (!rawNotes) return {};
  const parts = rawNotes.split(' | ');
  const remaining: string[] = [];
  let billingAddress: OrderAddressSnapshot | undefined;
  let sameAsBilling: boolean | undefined;
  let giftWrap: boolean | undefined;
  let giftWrapFeeInr: number | undefined;
  let giftMessage: string | undefined;

  for (const part of parts) {
    if (part.startsWith('[Billing:') && part.endsWith(']')) {
      const inner = part.slice('[Billing:'.length, -1).trim();
      const segs = inner.split(',').map((s) => s.trim());
      if (segs.length >= 5) {
        const statePin = segs[segs.length - 1];
        const pinMatch = statePin.match(/^(.*)\s+([A-Za-z0-9-]{4,10})$/);
        const city = segs[segs.length - 2];
        const line1 = segs[2];
        const line2 = segs.length > 5 ? segs.slice(3, segs.length - 2).join(', ') : undefined;
        billingAddress = {
          fullName: segs[0] || deliveryFallback.fullName,
          phone: segs[1] || deliveryFallback.phone,
          addressLine1: line1 || deliveryFallback.addressLine1,
          addressLine2: line2 || undefined,
          city: city || deliveryFallback.city,
          state: pinMatch ? pinMatch[1].trim() : statePin || deliveryFallback.state,
          postalCode: pinMatch ? pinMatch[2].trim() : deliveryFallback.postalCode,
          country: deliveryFallback.country || 'India',
        };
        sameAsBilling = false;
        continue;
      }
    }
    if (part.startsWith('[Gift Wrap:') && part.endsWith(']')) {
      giftWrap = true;
      const feeMatch = part.match(/Rs\.(\d+)/i);
      giftWrapFeeInr = feeMatch ? Number(feeMatch[1]) : 0;
      const noteMatch = part.match(/Note:\s*"([^"]*)"/);
      if (noteMatch?.[1]) {
        giftMessage = noteMatch[1];
      }
      continue;
    }
    remaining.push(part);
  }

  return {
    billingAddress,
    sameAsBilling,
    giftWrap,
    giftWrapFeeInr,
    giftMessage,
    cleanNotes: remaining.length > 0 ? remaining.join(' | ') : undefined,
  };
}

function mapDbOrder(row: DbOrderRow): StoredTestOrder {
  const fallbackMethod: CheckoutPaymentMethod =
    row.payment_method ??
    (row.payment_adapter_id === 'cod'
      ? 'cod'
      : row.payment_adapter_id === 'online-gateway'
        ? 'online'
        : 'demo');

  const deliveryFallback: OrderAddressSnapshot = {
    fullName: row.customer_name,
    phone: row.customer_phone,
    addressLine1: row.address_line1,
    addressLine2: row.address_line2 ?? undefined,
    city: row.city,
    state: row.state,
    postalCode: row.postal_code,
    country: row.country,
  };

  const parsedFallback = parseFallbackOrderNotes(row.notes, deliveryFallback);
  const shippingAddress = normalizeAddressSnapshot(row.shipping_address, deliveryFallback);
  const billingAddress = normalizeAddressSnapshot(
    row.billing_address,
    parsedFallback.billingAddress ?? deliveryFallback
  );
  const sameAsBilling =
    typeof row.same_as_billing === 'boolean'
      ? row.same_as_billing
      : (parsedFallback.sameAsBilling ?? true);
  const giftWrap =
    typeof row.gift_wrap === 'boolean' ? row.gift_wrap : Boolean(parsedFallback.giftWrap);

  return {
    id: row.id,
    orderNumber: row.order_number,
    customerUserId: row.customer_user_id ?? undefined,
    customer: {
      ...deliveryFallback,
      email: row.customer_email,
      notes: parsedFallback.cleanNotes ?? undefined,
    },
    sameAsBilling,
    billingAddress,
    shippingAddress,
    giftWrap,
    giftWrapFeeInr: Math.max(
      0,
      Number(row.gift_wrap_fee_inr ?? parsedFallback.giftWrapFeeInr ?? 0)
    ),
    giftMessage: row.gift_message ?? parsedFallback.giftMessage,
    items: (row.order_items ?? []).map((item) => ({
      productId: item.product_id,
      variantId: item.variant_id,
      name: item.product_name,
      size: item.size,
      colorName: item.color_name,
      unitPriceInr: item.unit_price_inr,
      quantity: item.quantity,
    })),
    subtotalInr: row.subtotal_inr,
    discountInr: row.discount_inr,
    shippingInr: row.shipping_inr,
    totalInr: row.total_inr,
    promoCode: row.promo_code ?? undefined,
    paymentAdapterId: row.payment_adapter_id,
    paymentMethod: fallbackMethod,
    paymentStatus: row.payment_status ?? (fallbackMethod === 'cod' ? 'cod_pending' : 'pending'),
    gstInvoiceId: row.gst_invoice_id ?? null,
    shippingProvider: row.shipping_provider ?? '',
    trackingNumber: row.tracking_number ?? '',
    trackingUrl: row.tracking_url ?? '',
    shipmentStatus: row.shipment_status ?? 'unfulfilled',
    shippedAt: row.shipped_at ?? null,
    deliveredAt: row.delivered_at ?? null,
    status: row.status,
    isTestOrder: row.is_test_order,
    createdAt: row.created_at,
  };
}

function generateOrderNumber(method: CheckoutPaymentMethod): string {
  const randomSuffix = Math.floor(100000 + Math.random() * 900000);
  if (method === 'demo') return `N7-TEST-${randomSuffix}`;
  return `N7-${randomSuffix}`;
}

export function listLocalOrders(): StoredTestOrder[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredTestOrder[]) : [];
  } catch {
    return [];
  }
}

export function getOrderByNumber(orderNumber: string): StoredTestOrder | undefined {
  const normalized = orderNumber.trim().toUpperCase();
  if (!normalized) return undefined;
  return listLocalOrders().find((order) => order.orderNumber.toUpperCase() === normalized);
}

function buildCompactOrderNotes(params: {
  customerNotes?: string;
  sameAsBilling: boolean;
  billing: OrderAddressSnapshot;
  delivery: OrderAddressSnapshot;
  giftWrap: boolean;
  giftWrapFeeInr: number;
  giftMessage?: string;
}): string | null {
  const parts: string[] = [];
  if (params.customerNotes?.trim()) {
    parts.push(params.customerNotes.trim());
  }
  if (!params.sameAsBilling) {
    parts.push(
      `[Billing: ${params.billing.fullName}, ${params.billing.phone}, ${params.billing.addressLine1}${
        params.billing.addressLine2 ? `, ${params.billing.addressLine2}` : ''
      }, ${params.billing.city}, ${params.billing.state} ${params.billing.postalCode}]`
    );
  }
  if (params.giftWrap) {
    parts.push(
      `[Gift Wrap: Yes (${params.giftWrapFeeInr > 0 ? `Rs.${params.giftWrapFeeInr}` : 'Complimentary'})${
        params.giftMessage?.trim() ? ` · Note: "${params.giftMessage.trim()}"` : ''
      }]`
    );
  }
  return parts.length > 0 ? parts.join(' | ') : null;
}

export async function saveCheckoutOrder(params: {
  customerEmail: string;
  billingAddress: OrderAddressSnapshot;
  shippingAddress: OrderAddressSnapshot;
  sameAsBilling: boolean;
  notes?: string;
  giftWrap?: boolean;
  giftWrapFeeInr?: number;
  giftMessage?: string;
  items: ValidatedCartItem[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  promoCode?: string | null;
  paymentAdapterId: string;
  paymentMethod?: CheckoutPaymentMethod;
}): Promise<StoredTestOrder> {
  const paymentMethod: CheckoutPaymentMethod =
    params.paymentMethod ??
    (params.paymentAdapterId === 'cod'
      ? 'cod'
      : params.paymentAdapterId === 'online-gateway'
        ? 'online'
        : 'demo');

  const isTestOrder = paymentMethod === 'demo';
  const orderNumber = generateOrderNumber(paymentMethod);
  const giftWrap = Boolean(params.giftWrap);
  const giftWrapFeeInr = giftWrap ? Math.max(0, Math.floor(params.giftWrapFeeInr ?? 0)) : 0;
  const giftMessage = giftWrap ? params.giftMessage?.trim() || undefined : undefined;
  const delivery = params.shippingAddress;
  const billing = params.billingAddress;

  const customerSnapshot: OrderCustomerDetails = {
    fullName: delivery.fullName,
    email: params.customerEmail.trim().toLowerCase(),
    phone: delivery.phone,
    addressLine1: delivery.addressLine1,
    addressLine2: delivery.addressLine2,
    city: delivery.city,
    state: delivery.state,
    postalCode: delivery.postalCode,
    country: delivery.country,
    notes: params.notes?.trim() || undefined,
  };

  const orderItems: OrderItem[] = params.items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId,
    name: item.name,
    size: item.size,
    colorName: item.colorName,
    unitPriceInr: item.priceInr,
    quantity: item.quantity,
  }));

  let createdId: string = crypto.randomUUID();
  let createdAt = new Date().toISOString();
  let finalStatus: OrderStatus = paymentMethod === 'cod' ? 'confirmed' : 'pending';
  let finalPayStatus: OrderPaymentStatus = paymentMethod === 'cod' ? 'cod_pending' : 'pending';
  let currentUserId: string | undefined;

  const supabase = getSupabaseClient();
  if (supabase) {
    const { data: userRes } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    currentUserId = userRes?.user?.id ?? undefined;

    const baseRpcArgs = {
      p_order_number: orderNumber,
      p_customer_name: delivery.fullName,
      p_customer_email: customerSnapshot.email,
      p_customer_phone: delivery.phone,
      p_address_line1: delivery.addressLine1,
      p_address_line2: delivery.addressLine2 ?? '',
      p_city: delivery.city,
      p_state: delivery.state,
      p_postal_code: delivery.postalCode,
      p_country: delivery.country,
      p_notes:
        buildCompactOrderNotes({
          customerNotes: params.notes,
          sameAsBilling: params.sameAsBilling,
          billing,
          delivery,
          giftWrap,
          giftWrapFeeInr,
          giftMessage,
        }) ?? '',
      p_subtotal_inr: params.subtotalInr,
      p_discount_inr: params.discountInr,
      p_shipping_inr: params.shippingInr,
      p_total_inr: params.totalInr,
      p_promo_code: params.promoCode ?? '',
      p_payment_method: paymentMethod,
      p_payment_adapter_id: params.paymentAdapterId,
      p_items: orderItems.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        productName: i.name,
        size: i.size,
        colorName: i.colorName,
        unitPriceInr: i.unitPriceInr,
        quantity: i.quantity,
      })),
    };

    // Try v5 extended signature first (billing/shipping/gift_wrap), fall back to v4 RPC
    let rpcRes = await supabase.rpc('create_storefront_order', {
      ...baseRpcArgs,
      p_same_as_billing: params.sameAsBilling,
      p_billing_address: billing,
      p_shipping_address: delivery,
      p_gift_wrap: giftWrap,
      p_gift_wrap_fee_inr: giftWrapFeeInr,
      p_gift_message: giftMessage ?? '',
    });

    if (rpcRes.error && rpcRes.error.message.includes('create_storefront_order')) {
      rpcRes = await supabase.rpc('create_storefront_order', baseRpcArgs);
    }

    const rpcRow = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
    if (!rpcRes.error && rpcRow && typeof rpcRow === 'object') {
      const rec = rpcRow as Record<string, unknown>;
      createdId = String(rec.order_id ?? createdId);
      createdAt = String(rec.created_at ?? createdAt);
      finalStatus = (rec.status as OrderStatus) ?? finalStatus;
      finalPayStatus = (rec.payment_status as OrderPaymentStatus) ?? finalPayStatus;
    } else if (isTestOrder) {
      const archivedNotes = buildCompactOrderNotes({
        customerNotes: params.notes,
        sameAsBilling: params.sameAsBilling,
        billing,
        delivery,
        giftWrap,
        giftWrapFeeInr,
        giftMessage,
      });

      const baseInsert = {
        id: createdId,
        order_number: orderNumber,
        customer_name: delivery.fullName,
        customer_email: customerSnapshot.email,
        customer_phone: delivery.phone,
        address_line1: delivery.addressLine1,
        address_line2: delivery.addressLine2 ?? null,
        city: delivery.city,
        state: delivery.state,
        postal_code: delivery.postalCode,
        country: delivery.country,
        notes: archivedNotes,
        subtotal_inr: params.subtotalInr,
        discount_inr: params.discountInr,
        shipping_inr: params.shippingInr,
        total_inr: params.totalInr,
        promo_code: params.promoCode ?? null,
        payment_adapter_id: params.paymentAdapterId,
        status: 'pending' as const,
        is_test_order: true,
      };

      // Try saving v5 extended columns on orders first; fallback to base v3 columns if unmigrated
      let insertRes = await supabase.from('orders').insert({
        ...baseInsert,
        customer_user_id: currentUserId ?? null,
        same_as_billing: params.sameAsBilling,
        billing_address: billing,
        shipping_address: delivery,
        gift_wrap: giftWrap,
        gift_wrap_fee_inr: giftWrapFeeInr,
        gift_message: giftMessage ?? null,
      });

      if (insertRes.error) {
        insertRes = await supabase.from('orders').insert(baseInsert);
      }

      if (!insertRes.error && orderItems.length > 0) {
        await supabase.from('order_items').insert(
          orderItems.map((item) => ({
            order_id: createdId,
            product_id: item.productId,
            variant_id: item.variantId,
            product_name: item.name,
            size: item.size,
            color_name: item.colorName,
            unit_price_inr: item.unitPriceInr,
            quantity: item.quantity,
          }))
        );
      }
    } else {
      throw new Error(
        rpcRes.error?.message ||
          'Live checkout requires running supabase/migrations_master_v4.sql and v5.sql in your Supabase SQL Editor.'
      );
    }

    // Non-blocking confirmation notification
    void triggerOrderConfirmationEmails(createdId);
  }

  const newOrder: StoredTestOrder = {
    id: createdId,
    orderNumber,
    customerUserId: currentUserId,
    customer: customerSnapshot,
    sameAsBilling: params.sameAsBilling,
    billingAddress: billing,
    shippingAddress: delivery,
    giftWrap,
    giftWrapFeeInr,
    giftMessage,
    items: orderItems,
    subtotalInr: params.subtotalInr,
    discountInr: params.discountInr,
    shippingInr: params.shippingInr,
    totalInr: params.totalInr,
    promoCode: params.promoCode ?? undefined,
    paymentAdapterId: params.paymentAdapterId,
    paymentMethod,
    paymentStatus: finalPayStatus,
    status: finalStatus,
    isTestOrder,
    createdAt,
  };

  try {
    const existing = listLocalOrders();
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify([newOrder, ...existing]));
  } catch {
    // Ignore storage quota errors
  }

  return newOrder;
}

export async function listCustomerOrders(userId: string): Promise<StoredTestOrder[]> {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from('orders')
    .select(
      '*, order_items(product_id, variant_id, product_name, size, color_name, unit_price_inr, quantity)'
    )
    .eq('customer_user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error || !Array.isArray(data)) return [];
  return (data as DbOrderRow[]).map(mapDbOrder);
}

export async function listAdminOrders(): Promise<StoredTestOrder[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('orders')
    .select(
      '*, order_items(product_id, variant_id, product_name, size, color_name, unit_price_inr, quantity)'
    )
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as DbOrderRow[]).map(mapDbOrder);
}

export async function updateAdminOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  if (error) {
    throw new Error(error.message);
  }
}
