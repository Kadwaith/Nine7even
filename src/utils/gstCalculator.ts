import type { GstInvoiceLineItem } from '@/types';

export interface IndianStateOption {
  code: string;
  name: string;
}

export const INDIAN_STATES: IndianStateOption[] = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
];

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function validateGstin(value: string): boolean {
  const normalized = value.trim().toUpperCase();
  return GSTIN_REGEX.test(normalized);
}

export function validatePan(value: string): boolean {
  const normalized = value.trim().toUpperCase();
  return PAN_REGEX.test(normalized);
}

export function resolveIndianState(input: string): IndianStateOption | null {
  const normalized = input.trim().toLowerCase();
  if (!normalized) return null;
  const exactCode = INDIAN_STATES.find((s) => s.code === normalized);
  if (exactCode) return exactCode;
  const exactName = INDIAN_STATES.find((s) => s.name.toLowerCase() === normalized);
  if (exactName) return exactName;
  const fuzzy = INDIAN_STATES.find(
    (s) => s.name.toLowerCase().includes(normalized) || normalized.includes(s.name.toLowerCase())
  );
  return fuzzy ?? null;
}

export function deriveSupplyType(params: {
  sellerStateCode: string;
  sellerState: string;
  placeOfSupplyCode: string;
  placeOfSupplyState: string;
}): 'intra_state' | 'inter_state' | null {
  const sCode = params.sellerStateCode.trim();
  const bCode = params.placeOfSupplyCode.trim();
  if (sCode && bCode) {
    return sCode === bCode ? 'intra_state' : 'inter_state';
  }
  const sName = params.sellerState.trim().toLowerCase();
  const bName = params.placeOfSupplyState.trim().toLowerCase();
  if (sName && bName) {
    return sName === bName ? 'intra_state' : 'inter_state';
  }
  return null;
}

export function computeLineGstBreakdown(input: {
  productId: string | null;
  description: string;
  hsnSac: string;
  qty: number;
  unitPriceInr: number;
  discountInr: number;
  gstRatePercent: number;
  pricingMode: 'tax_inclusive' | 'tax_exclusive';
  supplyType: 'intra_state' | 'inter_state';
}): GstInvoiceLineItem {
  const qty = Math.max(0, input.qty);
  const unitPriceInr = Math.max(0, input.unitPriceInr);
  const discountInr = Math.max(0, input.discountInr);
  const rate = Math.max(0, input.gstRatePercent);

  const grossAfterDiscount = Math.max(0, qty * unitPriceInr - discountInr);

  let taxableValueInr: number;
  let totalTaxInr: number;
  let lineTotalInr: number;

  if (input.pricingMode === 'tax_inclusive') {
    taxableValueInr =
      rate > 0 ? round2(grossAfterDiscount / (1 + rate / 100)) : round2(grossAfterDiscount);
    totalTaxInr = round2(grossAfterDiscount - taxableValueInr);
    lineTotalInr = round2(grossAfterDiscount);
  } else {
    taxableValueInr = round2(grossAfterDiscount);
    totalTaxInr = round2(taxableValueInr * (rate / 100));
    lineTotalInr = round2(taxableValueInr + totalTaxInr);
  }

  let cgstInr = 0;
  let sgstInr = 0;
  let igstInr = 0;
  if (input.supplyType === 'intra_state') {
    cgstInr = round2(totalTaxInr / 2);
    sgstInr = round2(totalTaxInr - cgstInr);
  } else {
    igstInr = round2(totalTaxInr);
  }

  return {
    productId: input.productId,
    description: input.description,
    hsnSac: input.hsnSac,
    qty,
    unitPriceInr: round2(unitPriceInr),
    discountInr: round2(discountInr),
    gstRatePercent: rate,
    taxableValueInr,
    cgstInr,
    sgstInr,
    igstInr,
    lineTotalInr,
  };
}

export function computeInvoiceTotals(params: {
  lineItems: GstInvoiceLineItem[];
  shippingInr: number;
  shippingTaxable: boolean;
  shippingGstRatePercent: number;
  pricingMode: 'tax_inclusive' | 'tax_exclusive';
  supplyType: 'intra_state' | 'inter_state';
}) {
  const shippingAmt = Math.max(0, params.shippingInr);
  const shipRate = params.shippingTaxable ? Math.max(0, params.shippingGstRatePercent) : 0;

  let shippingTaxableInr = shippingAmt;
  let shippingTaxInr = 0;
  let shippingGrossInr = shippingAmt;

  if (shippingAmt > 0 && shipRate > 0) {
    if (params.pricingMode === 'tax_inclusive') {
      shippingTaxableInr = round2(shippingAmt / (1 + shipRate / 100));
      shippingTaxInr = round2(shippingAmt - shippingTaxableInr);
      shippingGrossInr = round2(shippingAmt);
    } else {
      shippingTaxableInr = round2(shippingAmt);
      shippingTaxInr = round2(shippingAmt * (shipRate / 100));
      shippingGrossInr = round2(shippingTaxableInr + shippingTaxInr);
    }
  }

  let shipCgst = 0;
  let shipSgst = 0;
  let shipIgst = 0;
  if (params.supplyType === 'intra_state') {
    shipCgst = round2(shippingTaxInr / 2);
    shipSgst = round2(shippingTaxInr - shipCgst);
  } else {
    shipIgst = round2(shippingTaxInr);
  }

  const itemTaxable = params.lineItems.reduce((s, l) => s + l.taxableValueInr, 0);
  const itemCgst = params.lineItems.reduce((s, l) => s + l.cgstInr, 0);
  const itemSgst = params.lineItems.reduce((s, l) => s + l.sgstInr, 0);
  const itemIgst = params.lineItems.reduce((s, l) => s + l.igstInr, 0);
  const itemDiscounts = params.lineItems.reduce((s, l) => s + l.discountInr, 0);
  const itemTotal = params.lineItems.reduce((s, l) => s + l.lineTotalInr, 0);

  const taxableValueTotalInr = round2(itemTaxable + shippingTaxableInr);
  const cgstTotalInr = round2(itemCgst + shipCgst);
  const sgstTotalInr = round2(itemSgst + shipSgst);
  const igstTotalInr = round2(itemIgst + shipIgst);
  const taxTotalInr = round2(cgstTotalInr + sgstTotalInr + igstTotalInr);
  const discountTotalInr = round2(itemDiscounts);
  const grandTotalInr = round2(itemTotal + shippingGrossInr);

  return {
    shippingTaxInr: round2(shippingTaxInr),
    taxableValueTotalInr,
    cgstTotalInr,
    sgstTotalInr,
    igstTotalInr,
    taxTotalInr,
    discountTotalInr,
    grandTotalInr,
  };
}
