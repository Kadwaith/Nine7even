import { createContext } from 'react';
import type { CartItem, Product, ProductVariant } from '@/types';

export interface ValidatedCartItem extends CartItem {
  isAvailable: boolean;
  maxStock: number;
  availabilityIssue?: string;
}

export interface CartContextValue {
  items: ValidatedCartItem[];
  itemCount: number;
  subtotalInr: number;
  promoCode: string | null;
  discountInr: number;
  shippingInr: number;
  giftWrap: boolean;
  giftWrapFeeInr: number;
  giftWrapConfiguredFeeInr: number;
  giftWrapAvailable: boolean;
  giftMessage: string;
  totalInr: number;
  hasUnavailableItems: boolean;
  isDrawerOpen: boolean;
  lastAddedNotice: string | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, variant: ProductVariant, quantity?: number) => void;
  quickAddProduct: (product: Product) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  applyPromoCode: (code: string) => { ok: boolean; message: string };
  removePromoCode: () => void;
  setGiftWrap: (enabled: boolean) => void;
  setGiftMessage: (message: string) => void;
  clearCart: () => void;
  dismissNotice: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
