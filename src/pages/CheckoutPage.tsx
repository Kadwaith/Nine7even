import { AlertCircle, Gift, Lock, MapPin, ShieldAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import type { CustomerProfileData } from '@/context/customerAuthStore';
import { useCart } from '@/hooks/useCart';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
  trackTestOrderCompleted,
  trackVerifiedPurchase,
} from '@/services/analytics';
import { saveCheckoutOrder } from '@/services/orderService';
import { PAYMENT_ADAPTERS, getPaymentAdapterById } from '@/services/paymentAdapter';
import type { AddressLabel, CustomerAddress, OrderAddressSnapshot } from '@/types';
import { cn } from '@/utils/cn';
import { formatCurrencyInr } from '@/utils/format';

type AddressFieldErrors = Partial<Record<keyof OrderAddressSnapshot | 'email', string>>;

const EMPTY_ADDRESS: OrderAddressSnapshot = {
  fullName: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
};

const SAVE_LABELS: AddressLabel[] = ['Home', 'Office', 'Family', 'Other'];

function toSnapshot(addr: CustomerAddress): OrderAddressSnapshot {
  return {
    fullName: addr.recipientName,
    phone: addr.recipientPhone,
    addressLine1: addr.addressLine1,
    addressLine2: addr.addressLine2 ?? '',
    city: addr.city,
    state: addr.state,
    postalCode: addr.postalCode,
    country: addr.country || 'India',
  };
}

function validateAddressSnapshot(
  addr: OrderAddressSnapshot,
  requireEmail?: string
): AddressFieldErrors {
  const errors: AddressFieldErrors = {};
  if (addr.fullName.trim().length < 2) {
    errors.fullName = 'Please enter a full name.';
  }
  if (requireEmail !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requireEmail.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (addr.phone.replace(/\D/g, '').length < 10) {
    errors.phone = 'Please enter a valid phone number (at least 10 digits).';
  }
  if (addr.addressLine1.trim().length < 5) {
    errors.addressLine1 = 'Please enter the street address or building number.';
  }
  if (addr.city.trim().length < 2) {
    errors.city = 'Please enter a city.';
  }
  if (addr.state.trim().length < 2) {
    errors.state = 'Please enter a state.';
  }
  if (!/^[A-Za-z0-9\-\s]{4,10}$/.test(addr.postalCode.trim())) {
    errors.postalCode = 'Please enter a valid postal / PIN code.';
  }
  if (addr.country.trim().length < 2) {
    errors.country = 'Please enter a country.';
  }
  return errors;
}

export function CheckoutPage() {
  const { user, profile, addresses, addressesLoading, addAddress } = useCustomerAuth();
  // Re-initialize once addresses finish loading for signed-in users without wiping manual typing
  const initKey = user ? `${user.id}:${addressesLoading ? 'loading' : 'ready'}` : 'guest';
  return (
    <CheckoutPageContent
      key={initKey}
      isAuthenticated={Boolean(user)}
      profile={profile}
      addresses={addresses}
      onSaveNewAddress={addAddress}
    />
  );
}

function CheckoutPageContent({
  isAuthenticated,
  profile,
  addresses,
  onSaveNewAddress,
}: {
  isAuthenticated: boolean;
  profile: CustomerProfileData | null;
  addresses: CustomerAddress[];
  onSaveNewAddress: (input: {
    label: AddressLabel;
    recipientName: string;
    recipientPhone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    isDefaultBilling?: boolean;
    isDefaultDelivery?: boolean;
  }) => Promise<CustomerAddress[]>;
}) {
  const {
    items,
    itemCount,
    subtotalInr,
    promoCode,
    discountInr,
    shippingInr,
    giftWrap,
    giftWrapFeeInr,
    giftWrapConfiguredFeeInr,
    giftWrapAvailable,
    giftMessage,
    totalInr,
    hasUnavailableItems,
    setGiftWrap,
    setGiftMessage,
    clearCart,
  } = useCart();
  const navigate = useNavigate();

  const defaultBillingAddr = addresses.find((a) => a.isDefaultBilling) ?? addresses[0] ?? null;
  const defaultDeliveryAddr = addresses.find((a) => a.isDefaultDelivery) ?? defaultBillingAddr;
  const hasDistinctSavedDefaults = Boolean(
    defaultBillingAddr && defaultDeliveryAddr && defaultBillingAddr.id !== defaultDeliveryAddr.id
  );

  const [email, setEmail] = useState(() => profile?.email ?? '');
  const [billing, setBilling] = useState<OrderAddressSnapshot>(() => {
    if (defaultBillingAddr) return toSnapshot(defaultBillingAddr);
    return {
      ...EMPTY_ADDRESS,
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
      addressLine1: profile?.addressLine1 ?? '',
      addressLine2: profile?.addressLine2 ?? '',
      city: profile?.city ?? '',
      state: profile?.state ?? '',
      postalCode: profile?.postalCode ?? '',
      country: profile?.country || 'India',
    };
  });
  const [selectedBillingId, setSelectedBillingId] = useState<string>(defaultBillingAddr?.id ?? '');

  const [sameAsBilling, setSameAsBilling] = useState<boolean>(() => !hasDistinctSavedDefaults);
  const [delivery, setDelivery] = useState<OrderAddressSnapshot>(() =>
    defaultDeliveryAddr ? toSnapshot(defaultDeliveryAddr) : { ...EMPTY_ADDRESS }
  );
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string>(
    defaultDeliveryAddr?.id ?? ''
  );
  const [saveDeliveryToAccount, setSaveDeliveryToAccount] = useState(false);
  const [saveDeliveryLabel, setSaveDeliveryLabel] = useState<AddressLabel>('Family');
  const [notes, setNotes] = useState('');

  const [billingErrors, setBillingErrors] = useState<AddressFieldErrors>({});
  const [deliveryErrors, setDeliveryErrors] = useState<AddressFieldErrors>({});
  const [selectedAdapterId, setSelectedAdapterId] = useState(PAYMENT_ADAPTERS[0].id);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const trackedBeginRef = useRef(false);
  const trackedShippingTierRef = useRef<string | null>(null);
  const trackedPaymentAdapterRef = useRef<string | null>(null);

  const shippingTierLabel = shippingInr === 0 ? 'Free Studio Shipping' : 'Standard Courier';

  const getAnalyticsItems = () =>
    items.map((item) => ({
      productId: item.productId,
      name: item.name,
      variant: `${item.colorName} / ${item.size}`,
      priceInr: item.priceInr,
      quantity: item.quantity,
    }));

  const emitShippingInfoOnce = () => {
    if (trackedShippingTierRef.current === shippingTierLabel) return;
    trackedShippingTierRef.current = shippingTierLabel;
    trackAddShippingInfo({
      valueInr: totalInr,
      shippingTier: shippingTierLabel,
      coupon: promoCode ?? undefined,
      items: getAnalyticsItems(),
    });
  };

  const emitPaymentInfo = (adapterId: string) => {
    if (trackedPaymentAdapterRef.current === adapterId) return;
    trackedPaymentAdapterRef.current = adapterId;
    const adapter = getPaymentAdapterById(adapterId);
    trackAddPaymentInfo({
      valueInr: totalInr,
      paymentType: adapter.label,
      coupon: promoCode ?? undefined,
      items: getAnalyticsItems(),
    });
  };

  useEffect(() => {
    if (trackedBeginRef.current || items.length === 0 || hasUnavailableItems) return;
    trackedBeginRef.current = true;
    trackBeginCheckout({
      valueInr: totalInr,
      coupon: promoCode ?? undefined,
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        variant: `${item.colorName} / ${item.size}`,
        priceInr: item.priceInr,
        quantity: item.quantity,
      })),
    });
  }, [items, hasUnavailableItems, totalInr, promoCode]);

  const effectiveDelivery = sameAsBilling ? billing : delivery;

  useEffect(() => {
    if (items.length === 0 || hasUnavailableItems) return;
    const target = sameAsBilling ? billing : delivery;
    if (Object.keys(validateAddressSnapshot(target)).length === 0) {
      if (trackedShippingTierRef.current !== shippingTierLabel) {
        trackedShippingTierRef.current = shippingTierLabel;
        trackAddShippingInfo({
          valueInr: totalInr,
          shippingTier: shippingTierLabel,
          coupon: promoCode ?? undefined,
          items: items.map((item) => ({
            productId: item.productId,
            name: item.name,
            variant: `${item.colorName} / ${item.size}`,
            priceInr: item.priceInr,
            quantity: item.quantity,
          })),
        });
      }
    }
  }, [
    billing,
    delivery,
    sameAsBilling,
    items,
    hasUnavailableItems,
    shippingTierLabel,
    totalInr,
    promoCode,
  ]);

  if (items.length === 0 || hasUnavailableItems) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-14 lg:px-16 lg:py-20">
        <div className="space-y-4 border border-brand-border bg-brand-surface p-8">
          <h1 className="font-display text-2xl font-black uppercase text-brand-black">
            {hasUnavailableItems ? 'Cart Needs Attention' : 'Your Bag Is Empty'}
          </h1>
          <p className="text-sm text-brand-muted">
            {hasUnavailableItems
              ? 'One or more items in your bag are out of stock or unavailable. Return to your bag to review them before checkout.'
              : 'Add at least one item to your shopping bag before proceeding to checkout.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to={hasUnavailableItems ? '/cart' : '/shop'}>
              <Button variant="primary">
                {hasUnavailableItems ? 'Review Bag' : 'Explore Shop'}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const updateBillingField = <K extends keyof OrderAddressSnapshot>(
    field: K,
    value: OrderAddressSnapshot[K]
  ) => {
    setSelectedBillingId('');
    setBilling((prev) => ({ ...prev, [field]: value }));
    if (billingErrors[field]) {
      setBillingErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const updateDeliveryField = <K extends keyof OrderAddressSnapshot>(
    field: K,
    value: OrderAddressSnapshot[K]
  ) => {
    setSelectedDeliveryId('');
    setDelivery((prev) => ({ ...prev, [field]: value }));
    if (deliveryErrors[field]) {
      setDeliveryErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const bErrors = validateAddressSnapshot(billing, email);
    const dErrors = sameAsBilling ? {} : validateAddressSnapshot(delivery);
    setBillingErrors(bErrors);
    setDeliveryErrors(dErrors);

    if (Object.keys(bErrors).length > 0 || Object.keys(dErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const adapter = getPaymentAdapterById(selectedAdapterId);
      emitShippingInfoOnce();
      emitPaymentInfo(adapter.id);

      const cleanBilling: OrderAddressSnapshot = {
        fullName: billing.fullName.trim(),
        phone: billing.phone.trim(),
        addressLine1: billing.addressLine1.trim(),
        addressLine2: billing.addressLine2?.trim() || undefined,
        city: billing.city.trim(),
        state: billing.state.trim(),
        postalCode: billing.postalCode.trim(),
        country: billing.country.trim() || 'India',
      };

      const cleanDelivery: OrderAddressSnapshot = sameAsBilling
        ? { ...cleanBilling }
        : {
            fullName: delivery.fullName.trim(),
            phone: delivery.phone.trim(),
            addressLine1: delivery.addressLine1.trim(),
            addressLine2: delivery.addressLine2?.trim() || undefined,
            city: delivery.city.trim(),
            state: delivery.state.trim(),
            postalCode: delivery.postalCode.trim(),
            country: delivery.country.trim() || 'India',
          };

      // Optionally save new delivery address to member Address Book without altering billing/profile
      if (isAuthenticated && !sameAsBilling && saveDeliveryToAccount && !selectedDeliveryId) {
        await onSaveNewAddress({
          label: saveDeliveryLabel,
          recipientName: cleanDelivery.fullName,
          recipientPhone: cleanDelivery.phone,
          addressLine1: cleanDelivery.addressLine1,
          addressLine2: cleanDelivery.addressLine2,
          city: cleanDelivery.city,
          state: cleanDelivery.state,
          postalCode: cleanDelivery.postalCode,
          country: cleanDelivery.country,
          isDefaultBilling: false,
          isDefaultDelivery: false,
        }).catch(() => undefined);
      }

      const savedOrder = await saveCheckoutOrder({
        customerEmail: email.trim(),
        billingAddress: cleanBilling,
        shippingAddress: cleanDelivery,
        sameAsBilling,
        notes: notes.trim() || undefined,
        giftWrap,
        giftWrapFeeInr,
        giftMessage: giftWrap ? giftMessage.trim() || undefined : undefined,
        items,
        subtotalInr,
        discountInr,
        shippingInr,
        totalInr,
        promoCode,
        paymentAdapterId: adapter.id,
        paymentMethod: adapter.paymentMethod,
      });

      await adapter.initiateCheckout({
        orderNumber: savedOrder.orderNumber,
        amountInr: savedOrder.totalInr,
        customer: savedOrder.customer,
        items,
      });

      if (savedOrder.isTestOrder) {
        trackTestOrderCompleted({
          orderNumber: savedOrder.orderNumber,
          valueInr: savedOrder.totalInr,
          itemCount,
        });
      } else if (savedOrder.paymentMethod === 'cod') {
        trackVerifiedPurchase({
          transactionId: savedOrder.orderNumber,
          valueInr: savedOrder.totalInr,
          taxInr: 0,
          shippingInr: savedOrder.shippingInr,
          coupon: savedOrder.promoCode,
          isTestOrder: false,
          paymentStatus: savedOrder.paymentStatus,
          items: getAnalyticsItems(),
        });
      }

      clearCart();
      navigate(`/order-confirmation/${savedOrder.orderNumber}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not place your order. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-360 px-6 py-8 lg:px-16 lg:py-12">
      <SeoHead
        title="Checkout"
        description="Complete your NINE7EVEN® order with separate billing and delivery options and gift wrapping."
        canonicalPath="/checkout"
        noIndex
      />
      <div className="mb-6 space-y-2">
        <Breadcrumb
          items={[
            { label: 'HOME', to: '/' },
            { label: 'CART', to: '/cart' },
            { label: 'CHECKOUT' },
          ]}
        />
        <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black">
          CHECKOUT
        </h1>
      </div>

      {getPaymentAdapterById(selectedAdapterId).isTestMode ? (
        <div
          role="note"
          className="mb-8 flex items-start gap-3 rounded-xs border border-brand-black bg-brand-offwhite p-4 text-sm text-brand-black"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-display text-xs font-extrabold uppercase tracking-wider">
              TEST / DEMO CHECKOUT MODE SELECTED
            </p>
            <p className="mt-1 text-xs leading-relaxed text-brand-charcoal">
              Submitting in demo mode records a clearly labelled <strong>test order</strong> without
              charging a card or modifying live stock. Switch to Cash on Delivery (COD) or Online
              Payment below for production order flows.
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_420px] lg:gap-14"
      >
        <div className="space-y-10">
          {/* 01. Purchaser & Billing Address */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-brand-border pb-3">
              <h2 className="font-display text-sm font-extrabold uppercase tracking-[0.08em] text-brand-black">
                01. BILLING ADDRESS &amp; PURCHASER DETAILS
              </h2>
              {isAuthenticated && (
                <Link
                  to="/account"
                  className="text-xs font-medium text-brand-muted underline underline-offset-4 hover:text-brand-black"
                >
                  Manage Address Book
                </Link>
              )}
            </div>

            {isAuthenticated && addresses.length > 0 && (
              <SavedAddressSelector
                title="Select Saved Billing Address"
                addresses={addresses}
                selectedId={selectedBillingId}
                onSelect={(addr) => {
                  setSelectedBillingId(addr.id);
                  setBilling(toSnapshot(addr));
                  setBillingErrors({});
                }}
              />
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="billing-email"
                  className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
                >
                  Order Confirmation Email *
                </label>
                <input
                  id="billing-email"
                  name="billingEmail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (billingErrors.email) {
                      setBillingErrors((p) => ({ ...p, email: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(billingErrors.email)}
                  placeholder="you@example.com"
                  className={cn(
                    'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
                    billingErrors.email
                      ? 'border-brand-black bg-brand-offwhite'
                      : 'border-brand-border focus:border-brand-black'
                  )}
                />
                {billingErrors.email && (
                  <p className="mt-1 text-xs font-medium text-brand-black">{billingErrors.email}</p>
                )}
              </div>
            </div>

            <AddressFieldsGrid
              prefix="billing"
              values={billing}
              errors={billingErrors}
              onChange={updateBillingField}
            />

            <label className="flex cursor-pointer items-center gap-3 border border-brand-border bg-brand-white px-4 py-3 text-xs font-medium text-brand-black">
              <input
                type="checkbox"
                checked={sameAsBilling}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSameAsBilling(checked);
                  if (!checked) {
                    setDeliveryErrors({});
                  }
                }}
                className="h-4 w-4 accent-brand-black"
              />
              <span>Billing address is the same as delivery address.</span>
            </label>
          </section>

          {/* 02. Separate Delivery Address (when sending to a different recipient/location) */}
          {!sameAsBilling && (
            <section className="space-y-5 border border-brand-black bg-brand-white p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-brand-border pb-3">
                <div>
                  <h2 className="font-display text-sm font-extrabold uppercase tracking-[0.08em] text-brand-black">
                    02. DELIVERY ADDRESS (RECIPIENT)
                  </h2>
                  <p className="mt-1 text-xs text-brand-muted">
                    Delivering a gift or parcel elsewhere? Enter the recipient&apos;s details
                    without altering your billing information.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeliveryId('');
                    setDelivery({ ...EMPTY_ADDRESS });
                    setDeliveryErrors({});
                  }}
                  className="font-display cursor-pointer text-[11px] font-bold uppercase text-brand-muted underline underline-offset-4 hover:text-brand-black"
                >
                  + Enter New Address
                </button>
              </div>

              {isAuthenticated && addresses.length > 0 && (
                <SavedAddressSelector
                  title="Select Saved Delivery Address"
                  addresses={addresses}
                  selectedId={selectedDeliveryId}
                  onSelect={(addr) => {
                    setSelectedDeliveryId(addr.id);
                    setDelivery(toSnapshot(addr));
                    setDeliveryErrors({});
                    setSaveDeliveryToAccount(false);
                  }}
                />
              )}

              <AddressFieldsGrid
                prefix="delivery"
                values={delivery}
                errors={deliveryErrors}
                onChange={updateDeliveryField}
                namePlaceholder="Recipient full name (e.g. Rohan Sharma)"
                cityPlaceholder="e.g. Shivamogga"
              />

              {isAuthenticated && !selectedDeliveryId && (
                <div className="flex flex-wrap items-center justify-between gap-3 border border-brand-border bg-brand-offwhite px-4 py-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 font-medium text-brand-black">
                    <input
                      type="checkbox"
                      checked={saveDeliveryToAccount}
                      onChange={(e) => setSaveDeliveryToAccount(e.target.checked)}
                      className="h-4 w-4 accent-brand-black"
                    />
                    <span>Save this delivery address to my Address Book</span>
                  </label>
                  {saveDeliveryToAccount && (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="save-delivery-label"
                        className="font-display text-[10px] font-bold uppercase text-brand-muted"
                      >
                        Label
                      </label>
                      <select
                        id="save-delivery-label"
                        value={saveDeliveryLabel}
                        onChange={(e) => setSaveDeliveryLabel(e.target.value as AddressLabel)}
                        className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1 text-xs font-medium"
                      >
                        {SAVE_LABELS.map((lbl) => (
                          <option key={lbl} value={lbl}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Delivery Notes + Optional Gift Wrapping */}
          <section className="space-y-4">
            <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase tracking-[0.08em] text-brand-black">
              {sameAsBilling ? '02.' : '03.'} DELIVERY NOTES &amp; GIFT WRAPPING
            </h2>

            <div>
              <label
                htmlFor="checkout-notes"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Delivery Instructions (Optional)
              </label>
              <textarea
                id="checkout-notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Leave with security desk, call recipient on arrival, etc."
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            {giftWrapAvailable && (
              <div className="border border-brand-border bg-brand-white p-4">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={giftWrap}
                    onChange={(e) => setGiftWrap(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-brand-black"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-brand-black">
                        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>This is a gift — Add gift wrapping.</span>
                      </span>
                      <span className="font-mono-tech text-xs font-bold text-brand-black">
                        {giftWrapConfiguredFeeInr === 0
                          ? 'Complimentary'
                          : `+${formatCurrencyInr(giftWrapConfiguredFeeInr)}`}
                      </span>
                    </div>
                    <p className="text-xs text-brand-muted">
                      Hand-wrapped in NINE7EVEN® signature sleeve packaging with an optional message
                      card.
                    </p>
                  </div>
                </label>

                {giftWrap && (
                  <div className="mt-3 border-t border-brand-border pt-3">
                    <label
                      htmlFor="checkout-gift-message"
                      className="font-display mb-1 block text-[11px] font-bold uppercase text-brand-black"
                    >
                      Gift Message (Optional)
                    </label>
                    <input
                      id="checkout-gift-message"
                      name="giftMessage"
                      type="text"
                      maxLength={240}
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      placeholder="Write a personal note for the recipient..."
                      className="w-full rounded-xs border border-brand-border bg-brand-offwhite px-3 py-2 text-xs focus:border-brand-black focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Payment & Order Placement */}
          <section className="space-y-4">
            <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase tracking-[0.08em] text-brand-black">
              {sameAsBilling ? '03.' : '04.'} PAYMENT &amp; ORDER PLACEMENT
            </h2>

            <div className="space-y-3">
              {PAYMENT_ADAPTERS.map((adapter) => {
                const selected = adapter.id === selectedAdapterId;
                return (
                  <label
                    key={adapter.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xs border p-4 transition-colors',
                      selected
                        ? 'border-brand-black bg-brand-surface'
                        : 'border-brand-border hover:border-brand-grey'
                    )}
                  >
                    <input
                      type="radio"
                      name="paymentAdapter"
                      value={adapter.id}
                      checked={selected}
                      onChange={() => {
                        setSelectedAdapterId(adapter.id);
                        emitPaymentInfo(adapter.id);
                      }}
                      className="mt-1 accent-brand-black"
                    />
                    <div className="space-y-1">
                      <span className="font-display block text-xs font-extrabold uppercase text-brand-black">
                        {adapter.label}
                      </span>
                      <span className="block text-xs leading-relaxed text-brand-muted">
                        {adapter.description}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Order Summary */}
        <aside className="h-fit space-y-6 rounded-xs bg-brand-surface p-6 lg:sticky lg:top-28">
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-brand-black">
              ORDER SUMMARY ({itemCount})
            </h2>
            <Link to="/cart" className="text-xs text-brand-muted underline hover:text-brand-black">
              Edit Bag
            </Link>
          </div>

          <ul className="divide-y divide-brand-border">
            {items.map((item) => (
              <li key={item.variantId} className="flex items-center gap-3 py-3">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="h-16 w-12 shrink-0 rounded-xs object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-xs font-bold text-brand-black">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-brand-muted">
                    {item.size} · {item.colorName} × {item.quantity}
                  </p>
                </div>
                <span className="font-display text-xs font-extrabold text-brand-black">
                  {formatCurrencyInr(item.priceInr * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {effectiveDelivery.city.trim() && (
            <div className="border-t border-brand-border pt-3 text-xs text-brand-muted">
              <span className="font-display font-bold uppercase text-brand-black">
                Delivering to:{' '}
              </span>
              {effectiveDelivery.fullName || 'Recipient'}, {effectiveDelivery.city}
              {effectiveDelivery.state ? `, ${effectiveDelivery.state}` : ''}
            </div>
          )}

          <div className="space-y-2.5 border-t border-brand-border pt-4 text-sm">
            <div className="flex justify-between text-brand-muted">
              <span>Subtotal</span>
              <span className="font-display font-bold text-brand-black">
                {formatCurrencyInr(subtotalInr)}
              </span>
            </div>
            {discountInr > 0 && (
              <div className="flex justify-between text-brand-charcoal">
                <span>Promo ({promoCode})</span>
                <span className="font-display font-bold">-{formatCurrencyInr(discountInr)}</span>
              </div>
            )}
            <div className="flex justify-between text-brand-muted">
              <span>Shipping</span>
              <span className="font-display font-bold text-brand-black">
                {shippingInr === 0 ? 'FREE' : formatCurrencyInr(shippingInr)}
              </span>
            </div>
            {giftWrap && (
              <div className="flex justify-between text-brand-muted">
                <span>Gift Wrapping</span>
                <span className="font-display font-bold text-brand-black">
                  {giftWrapFeeInr === 0 ? 'Complimentary' : formatCurrencyInr(giftWrapFeeInr)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-brand-border pt-3">
              <span className="font-display text-base font-bold text-brand-black">Total</span>
              <span className="font-display text-xl font-black text-brand-black">
                {formatCurrencyInr(totalInr)}
              </span>
            </div>
          </div>

          {submitError && (
            <div role="alert" className="flex items-center gap-2 text-xs text-brand-black">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="w-full"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>
              {isSubmitting
                ? 'Submitting Order...'
                : getPaymentAdapterById(selectedAdapterId).isTestMode
                  ? 'Place Test Order'
                  : getPaymentAdapterById(selectedAdapterId).paymentMethod === 'cod'
                    ? 'Confirm COD Order'
                    : 'Place Order (Verify Payment)'}
            </span>
          </Button>
        </aside>
      </form>
    </div>
  );
}

function SavedAddressSelector({
  title,
  addresses,
  selectedId,
  onSelect,
}: {
  title: string;
  addresses: CustomerAddress[];
  selectedId: string;
  onSelect: (addr: CustomerAddress) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="font-display flex items-center gap-1.5 text-[11px] font-bold uppercase text-brand-muted">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{title}</span>
      </p>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {addresses.map((addr) => {
          const active = selectedId === addr.id;
          return (
            <button
              key={addr.id}
              type="button"
              onClick={() => onSelect(addr)}
              className={cn(
                'cursor-pointer border p-3 text-left text-xs transition-colors',
                active
                  ? 'border-brand-black bg-brand-offwhite'
                  : 'border-brand-border bg-brand-white hover:border-brand-black'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-extrabold uppercase text-brand-black">
                  {addr.label}
                </span>
                <span className="font-mono-tech text-[10px] text-brand-muted">{addr.city}</span>
              </div>
              <p className="mt-1 truncate font-medium text-brand-black">{addr.recipientName}</p>
              <p className="truncate text-brand-muted">
                {addr.addressLine1}, {addr.city} {addr.postalCode}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AddressFieldsGrid({
  prefix,
  values,
  errors,
  onChange,
  namePlaceholder = 'Aarav Kapoor',
  cityPlaceholder = 'Belagavi',
}: {
  prefix: 'billing' | 'delivery';
  values: OrderAddressSnapshot;
  errors: AddressFieldErrors;
  onChange: <K extends keyof OrderAddressSnapshot>(
    field: K,
    value: OrderAddressSnapshot[K]
  ) => void;
  namePlaceholder?: string;
  cityPlaceholder?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div>
        <label
          htmlFor={`${prefix}-fullName`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          Full Name *
        </label>
        <input
          id={`${prefix}-fullName`}
          name={`${prefix}FullName`}
          type="text"
          value={values.fullName}
          onChange={(e) => onChange('fullName', e.target.value)}
          aria-invalid={Boolean(errors.fullName)}
          placeholder={namePlaceholder}
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.fullName
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.fullName && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.fullName}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-phone`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          Phone / WhatsApp *
        </label>
        <input
          id={`${prefix}-phone`}
          name={`${prefix}Phone`}
          type="tel"
          value={values.phone}
          onChange={(e) => onChange('phone', e.target.value)}
          aria-invalid={Boolean(errors.phone)}
          placeholder="+91 98765 43210"
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.phone
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.phone && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.phone}</p>
        )}
      </div>

      <div className="sm:col-span-2">
        <label
          htmlFor={`${prefix}-address1`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          Address Line 1 *
        </label>
        <input
          id={`${prefix}-address1`}
          name={`${prefix}Address1`}
          type="text"
          value={values.addressLine1}
          onChange={(e) => onChange('addressLine1', e.target.value)}
          aria-invalid={Boolean(errors.addressLine1)}
          placeholder="Apartment, house number, street, locality"
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.addressLine1
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.addressLine1 && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.addressLine1}</p>
        )}
      </div>

      <div className="sm:col-span-2">
        <label
          htmlFor={`${prefix}-address2`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          Address Line 2 (Optional)
        </label>
        <input
          id={`${prefix}-address2`}
          name={`${prefix}Address2`}
          type="text"
          value={values.addressLine2 ?? ''}
          onChange={(e) => onChange('addressLine2', e.target.value)}
          placeholder="Landmark, floor, suite"
          className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm text-brand-black focus:border-brand-black focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor={`${prefix}-city`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          City *
        </label>
        <input
          id={`${prefix}-city`}
          name={`${prefix}City`}
          type="text"
          value={values.city}
          onChange={(e) => onChange('city', e.target.value)}
          aria-invalid={Boolean(errors.city)}
          placeholder={cityPlaceholder}
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.city
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.city && <p className="mt-1 text-xs font-medium text-brand-black">{errors.city}</p>}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-state`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          State *
        </label>
        <input
          id={`${prefix}-state`}
          name={`${prefix}State`}
          type="text"
          value={values.state}
          onChange={(e) => onChange('state', e.target.value)}
          aria-invalid={Boolean(errors.state)}
          placeholder="Karnataka"
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.state
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.state && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.state}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-postalCode`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          PIN / Postal Code *
        </label>
        <input
          id={`${prefix}-postalCode`}
          name={`${prefix}PostalCode`}
          type="text"
          value={values.postalCode}
          onChange={(e) => onChange('postalCode', e.target.value)}
          aria-invalid={Boolean(errors.postalCode)}
          placeholder="590001"
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.postalCode
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.postalCode && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.postalCode}</p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${prefix}-country`}
          className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
        >
          Country *
        </label>
        <input
          id={`${prefix}-country`}
          name={`${prefix}Country`}
          type="text"
          value={values.country}
          onChange={(e) => onChange('country', e.target.value)}
          aria-invalid={Boolean(errors.country)}
          className={cn(
            'w-full rounded-xs border bg-brand-white px-4 py-3 text-sm text-brand-black focus:outline-none',
            errors.country
              ? 'border-brand-black bg-brand-offwhite'
              : 'border-brand-border focus:border-brand-black'
          )}
        />
        {errors.country && (
          <p className="mt-1 text-xs font-medium text-brand-black">{errors.country}</p>
        )}
      </div>
    </div>
  );
}
