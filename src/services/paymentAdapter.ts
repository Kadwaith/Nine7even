import type { CartItem, OrderCustomerDetails } from '@/types';

export type CheckoutPaymentMethod = 'cod' | 'online' | 'demo';

export interface PaymentSessionPayload {
  orderNumber: string;
  amountInr: number;
  customer: OrderCustomerDetails;
  items: CartItem[];
}

export interface PaymentSessionResult {
  status: 'recorded_test_order' | 'cod_confirmed' | 'awaiting_payment_verification';
  paymentMethod: CheckoutPaymentMethod;
  referenceId: string;
}

export interface PaymentAdapter {
  id: string;
  paymentMethod: CheckoutPaymentMethod;
  label: string;
  description: string;
  isTestMode: boolean;
  initiateCheckout: (payload: PaymentSessionPayload) => Promise<PaymentSessionResult>;
}

export const codPaymentAdapter: PaymentAdapter = {
  id: 'cod',
  paymentMethod: 'cod',
  label: 'Cash on Delivery (COD)',
  description:
    'Pay via Cash or UPI at doorstep delivery. Order is confirmed immediately and GST invoice issues automatically.',
  isTestMode: false,
  async initiateCheckout(payload) {
    return {
      status: 'cod_confirmed',
      paymentMethod: 'cod',
      referenceId: `COD-${payload.orderNumber}`,
    };
  },
};

export const onlineGatewayAdapter: PaymentAdapter = {
  id: 'online-gateway',
  paymentMethod: 'online',
  label: 'Online Payment (UPI / Cards / NetBanking)',
  description:
    'Places order as Payment Pending until server-side webhook verifies payment settlement. Never marks paid client-side.',
  isTestMode: false,
  async initiateCheckout(payload) {
    return {
      status: 'awaiting_payment_verification',
      paymentMethod: 'online',
      referenceId: `PG-PENDING-${payload.orderNumber}`,
    };
  },
};

export const demoPaymentAdapter: PaymentAdapter = {
  id: 'demo-test',
  paymentMethod: 'demo',
  label: 'Demo / Test Mode (Sandbox Verification)',
  description:
    'Records a non-billable test order for storefront verification without affecting live inventory or GST books.',
  isTestMode: true,
  async initiateCheckout(payload) {
    return {
      status: 'recorded_test_order',
      paymentMethod: 'demo',
      referenceId: `DEMO-${payload.orderNumber}`,
    };
  },
};

export const PAYMENT_ADAPTERS: PaymentAdapter[] = [
  codPaymentAdapter,
  onlineGatewayAdapter,
  demoPaymentAdapter,
];

export function getPaymentAdapterById(id: string): PaymentAdapter {
  return PAYMENT_ADAPTERS.find((adapter) => adapter.id === id) ?? codPaymentAdapter;
}
