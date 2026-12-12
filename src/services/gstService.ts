import { getSupabaseClient } from '@/lib/supabase';
import type {
  FinanceSettings,
  GstInvoiceLineItem,
  GstInvoiceRecord,
  HsnSacEntry,
  TaxCategoryRule,
} from '@/types';
import {
  computeInvoiceTotals,
  computeLineGstBreakdown,
  deriveSupplyType,
  validateGstin,
  validatePan,
} from '@/utils/gstCalculator';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase client is not configured.');
  return supabase;
}

export const EMPTY_FINANCE_SETTINGS: FinanceSettings = {
  id: 'default',
  legalName: '',
  tradeName: '',
  gstin: '',
  pan: '',
  registeredAddress: '',
  registeredState: '',
  registeredStateCode: '',
  invoicePrefix: 'N7',
  financialYearLabel: '',
  nextInvoiceSeq: 1,
  defaultTaxInclusive: true,
  defaultGstRatePercent: null,
  defaultHsnCode: '',
  taxCategories: [],
  hsnSacCatalog: [],
  shippingTaxable: false,
  shippingSacCode: '996812',
  shippingGstRatePercent: 0,
  standardShippingInr: 0,
  freeShippingThresholdInr: 0,
  invoiceFooterNotes: 'Subject to company terms. Computer generated GST Tax Invoice.',
};

export function mapFinanceSettingsRow(row: Record<string, unknown> | null): FinanceSettings | null {
  if (!row) return null;
  const taxCategoriesRaw = Array.isArray(row.tax_categories) ? row.tax_categories : [];
  const hsnCatalogRaw = Array.isArray(row.hsn_sac_catalog) ? row.hsn_sac_catalog : [];

  return {
    id: (row.id as string) || 'default',
    legalName: (row.legal_name as string) ?? '',
    tradeName: (row.trade_name as string) ?? '',
    gstin: (row.gstin as string) ?? '',
    pan: (row.pan as string) ?? '',
    registeredAddress: (row.registered_address as string) ?? '',
    registeredState: (row.registered_state as string) ?? '',
    registeredStateCode: (row.registered_state_code as string) ?? '',
    invoicePrefix: (row.invoice_prefix as string) || 'N7',
    financialYearLabel: (row.financial_year_label as string) ?? '',
    nextInvoiceSeq: Number(row.next_invoice_seq ?? 1),
    defaultTaxInclusive: Boolean(row.default_tax_inclusive ?? true),
    defaultGstRatePercent:
      row.default_gst_rate_percent !== null && row.default_gst_rate_percent !== undefined
        ? Number(row.default_gst_rate_percent)
        : null,
    defaultHsnCode: (row.default_hsn_code as string) ?? '',
    taxCategories: taxCategoriesRaw as TaxCategoryRule[],
    hsnSacCatalog: hsnCatalogRaw as HsnSacEntry[],
    shippingTaxable: Boolean(row.shipping_taxable),
    shippingSacCode: (row.shipping_sac_code as string) ?? '996812',
    shippingGstRatePercent: Number(row.shipping_gst_rate_percent ?? 0),
    standardShippingInr: Number(row.standard_shipping_inr ?? 0),
    freeShippingThresholdInr: Number(row.free_shipping_threshold_inr ?? 0),
    invoiceFooterNotes: (row.invoice_footer_notes as string) ?? '',
    updatedAt: (row.updated_at as string) ?? undefined,
  };
}

export function mapGstInvoiceRow(row: Record<string, unknown>): GstInvoiceRecord {
  const seller = (row.seller_snapshot ?? {}) as GstInvoiceRecord['sellerSnapshot'];
  const items = Array.isArray(row.line_items) ? (row.line_items as GstInvoiceLineItem[]) : [];

  return {
    id: row.id as string,
    invoiceNumber: (row.invoice_number as string) ?? '',
    invoiceType: (row.invoice_type as GstInvoiceRecord['invoiceType']) ?? 'tax_invoice',
    parentInvoiceId: (row.parent_invoice_id as string | null) ?? null,
    orderId: (row.order_id as string | null) ?? null,
    orderNumber: (row.order_number as string) ?? '',
    financialYear: (row.financial_year as string) ?? '',
    issueDate: (row.issue_date as string) ?? '',
    sellerSnapshot: {
      legalName: seller.legalName ?? '',
      tradeName: seller.tradeName ?? '',
      gstin: seller.gstin ?? '',
      pan: seller.pan ?? '',
      registeredAddress: seller.registeredAddress ?? '',
      registeredState: seller.registeredState ?? '',
      registeredStateCode: seller.registeredStateCode ?? '',
    },
    customerName: (row.customer_name as string) ?? '',
    customerEmail: (row.customer_email as string) ?? '',
    customerGstin: (row.customer_gstin as string) ?? '',
    billingAddress: (row.billing_address as string) ?? '',
    placeOfSupplyState: (row.place_of_supply_state as string) ?? '',
    placeOfSupplyCode: (row.place_of_supply_code as string) ?? '',
    supplyType: (row.supply_type as 'intra_state' | 'inter_state') ?? 'inter_state',
    pricingMode: (row.pricing_mode as 'tax_inclusive' | 'tax_exclusive') ?? 'tax_inclusive',
    lineItems: items,
    shippingInr: Number(row.shipping_inr ?? 0),
    shippingTaxable: Boolean(row.shipping_taxable),
    shippingSacCode: (row.shipping_sac_code as string) ?? '',
    shippingGstRatePercent: Number(row.shipping_gst_rate_percent ?? 0),
    shippingTaxInr: Number(row.shipping_tax_inr ?? 0),
    taxableValueTotalInr: Number(row.taxable_value_total_inr ?? 0),
    cgstTotalInr: Number(row.cgst_total_inr ?? 0),
    sgstTotalInr: Number(row.sgst_total_inr ?? 0),
    igstTotalInr: Number(row.igst_total_inr ?? 0),
    taxTotalInr: Number(row.tax_total_inr ?? 0),
    discountTotalInr: Number(row.discount_total_inr ?? 0),
    grandTotalInr: Number(row.grand_total_inr ?? 0),
    status: (row.status as GstInvoiceRecord['status']) ?? 'draft',
    notes: (row.notes as string) ?? '',
    issuedAt: (row.issued_at as string | null) ?? null,
    createdAt: (row.created_at as string) ?? '',
  };
}

export async function saveFinanceSettings(input: FinanceSettings): Promise<void> {
  const supabase = requireClient();
  const gstin = input.gstin.trim().toUpperCase();
  const pan = input.pan.trim().toUpperCase();

  if (gstin && !validateGstin(gstin)) {
    throw new Error(
      'GSTIN format must be valid 15-character Indian GSTIN (e.g., 27ABCDE1234F1Z5).'
    );
  }
  if (pan && !validatePan(pan)) {
    throw new Error('PAN format must be 10 characters (e.g., ABCDE1234F).');
  }
  if (
    (input.registeredState.trim() && !input.registeredStateCode.trim()) ||
    (!input.registeredState.trim() && input.registeredStateCode.trim())
  ) {
    throw new Error('Both Registered State and 2-digit State Code are required.');
  }
  if (
    input.defaultGstRatePercent !== null &&
    (input.defaultGstRatePercent < 0 || input.defaultGstRatePercent > 28)
  ) {
    throw new Error('Default GST rate must be between 0% and 28%.');
  }

  const payload = {
    id: 'default',
    legal_name: input.legalName.trim(),
    trade_name: input.tradeName.trim(),
    gstin,
    pan,
    registered_address: input.registeredAddress.trim(),
    registered_state: input.registeredState.trim(),
    registered_state_code: input.registeredStateCode.trim(),
    invoice_prefix: input.invoicePrefix.trim().toUpperCase() || 'N7',
    financial_year_label: input.financialYearLabel.trim(),
    next_invoice_seq: Math.max(1, Math.floor(input.nextInvoiceSeq || 1)),
    default_tax_inclusive: input.defaultTaxInclusive,
    default_gst_rate_percent:
      input.defaultGstRatePercent === null
        ? null
        : Math.min(28, Math.max(0, Number(input.defaultGstRatePercent))),
    default_hsn_code: input.defaultHsnCode.trim(),
    tax_categories: input.taxCategories,
    hsn_sac_catalog: input.hsnSacCatalog,
    shipping_taxable: input.shippingTaxable,
    shipping_sac_code: input.shippingSacCode.trim() || '996812',
    shipping_gst_rate_percent: input.shippingTaxable
      ? Math.min(28, Math.max(0, Number(input.shippingGstRatePercent)))
      : 0,
    standard_shipping_inr: Math.max(0, Number(input.standardShippingInr) || 0),
    free_shipping_threshold_inr: Math.max(0, Number(input.freeShippingThresholdInr) || 0),
    invoice_footer_notes: input.invoiceFooterNotes.trim(),
  };

  const { error } = await supabase.from('finance_settings').upsert(payload, { onConflict: 'id' });
  if (error) throw new Error(error.message);
}

export interface SaveGstInvoiceDraftInput {
  id?: string;
  invoiceType?: 'tax_invoice' | 'credit_note' | 'debit_note';
  parentInvoiceId?: string | null;
  orderId?: string | null;
  orderNumber?: string;
  issueDate: string;
  customerName: string;
  customerEmail?: string;
  customerGstin?: string;
  billingAddress: string;
  placeOfSupplyState: string;
  placeOfSupplyCode: string;
  pricingMode: 'tax_inclusive' | 'tax_exclusive';
  rawLines: Array<{
    productId: string | null;
    description: string;
    hsnSac: string;
    qty: number;
    unitPriceInr: number;
    discountInr: number;
    gstRatePercent: number;
  }>;
  shippingInr: number;
  shippingTaxable: boolean;
  shippingSacCode: string;
  shippingGstRatePercent: number;
  notes: string;
}

function buildValidatedInvoicePayload(
  input: SaveGstInvoiceDraftInput,
  settings: FinanceSettings | null
) {
  if (
    !settings ||
    !settings.legalName.trim() ||
    !settings.registeredState.trim() ||
    !settings.registeredStateCode.trim()
  ) {
    throw new Error(
      'Configure Business Legal Name, Registered State, and State Code in Admin → Finance → GST Settings before creating GST invoices.'
    );
  }
  const supplyType = deriveSupplyType({
    sellerStateCode: settings.registeredStateCode,
    sellerState: settings.registeredState,
    placeOfSupplyCode: input.placeOfSupplyCode,
    placeOfSupplyState: input.placeOfSupplyState,
  });
  if (!supplyType) {
    throw new Error('Select a valid Place of Supply State & Code to determine CGST/SGST vs IGST.');
  }
  const customerGstin = (input.customerGstin ?? '').trim().toUpperCase();
  if (customerGstin && !validateGstin(customerGstin)) {
    throw new Error(
      'Customer GSTIN is invalid. Leave blank for B2C or enter a valid 15-character GSTIN.'
    );
  }
  if (!input.customerName.trim()) {
    throw new Error('Customer or buyer name is required.');
  }
  if (input.rawLines.length === 0) {
    throw new Error('Add at least one line item before saving the invoice.');
  }

  const computedLines = input.rawLines.map((line) =>
    computeLineGstBreakdown({
      productId: line.productId,
      description: line.description.trim() || 'Item',
      hsnSac: line.hsnSac.trim(),
      qty: line.qty,
      unitPriceInr: line.unitPriceInr,
      discountInr: line.discountInr,
      gstRatePercent: line.gstRatePercent,
      pricingMode: input.pricingMode,
      supplyType,
    })
  );

  const totals = computeInvoiceTotals({
    lineItems: computedLines,
    shippingInr: input.shippingInr,
    shippingTaxable: input.shippingTaxable,
    shippingGstRatePercent: input.shippingGstRatePercent,
    pricingMode: input.pricingMode,
    supplyType,
  });

  return {
    sellerSnapshot: {
      legalName: settings.legalName.trim(),
      tradeName: settings.tradeName.trim(),
      gstin: settings.gstin.trim(),
      pan: settings.pan.trim(),
      registeredAddress: settings.registeredAddress.trim(),
      registeredState: settings.registeredState.trim(),
      registeredStateCode: settings.registeredStateCode.trim(),
    },
    supplyType,
    customerGstin,
    computedLines,
    totals,
  };
}

export async function saveGstInvoiceDraft(
  input: SaveGstInvoiceDraftInput,
  settings: FinanceSettings | null
): Promise<GstInvoiceRecord> {
  const supabase = requireClient();
  const built = buildValidatedInvoicePayload(input, settings);

  const payload = {
    invoice_type: input.invoiceType ?? 'tax_invoice',
    parent_invoice_id: input.parentInvoiceId ?? null,
    order_id: input.orderId ?? null,
    order_number: (input.orderNumber ?? '').trim(),
    financial_year: settings?.financialYearLabel.trim() || '',
    issue_date: input.issueDate,
    seller_snapshot: built.sellerSnapshot,
    customer_name: input.customerName.trim(),
    customer_email: (input.customerEmail ?? '').trim(),
    customer_gstin: built.customerGstin,
    billing_address: input.billingAddress.trim(),
    place_of_supply_state: input.placeOfSupplyState.trim(),
    place_of_supply_code: input.placeOfSupplyCode.trim(),
    supply_type: built.supplyType,
    pricing_mode: input.pricingMode,
    line_items: built.computedLines,
    shipping_inr: Math.max(0, input.shippingInr),
    shipping_taxable: input.shippingTaxable,
    shipping_sac_code: input.shippingSacCode.trim(),
    shipping_gst_rate_percent: input.shippingTaxable
      ? Math.max(0, input.shippingGstRatePercent)
      : 0,
    shipping_tax_inr: built.totals.shippingTaxInr,
    taxable_value_total_inr: built.totals.taxableValueTotalInr,
    cgst_total_inr: built.totals.cgstTotalInr,
    sgst_total_inr: built.totals.sgstTotalInr,
    igst_total_inr: built.totals.igstTotalInr,
    tax_total_inr: built.totals.taxTotalInr,
    discount_total_inr: built.totals.discountTotalInr,
    grand_total_inr: built.totals.grandTotalInr,
    status: 'draft' as const,
    notes: input.notes.trim(),
  };

  if (input.id) {
    const { data, error } = await supabase
      .from('gst_invoices')
      .update(payload)
      .eq('id', input.id)
      .select('*')
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to update draft invoice.');
    return mapGstInvoiceRow(data as Record<string, unknown>);
  }

  const draftNumber = `DRAFT-${Date.now().toString(36).toUpperCase()}`;
  const { data, error } = await supabase
    .from('gst_invoices')
    .insert({ ...payload, invoice_number: draftNumber })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Failed to create draft invoice.');
  return mapGstInvoiceRow(data as Record<string, unknown>);
}

async function allocateOfficialInvoiceNumber(
  invoiceType: 'tax_invoice' | 'credit_note' | 'debit_note' = 'tax_invoice'
): Promise<string> {
  const supabase = requireClient();
  const { data, error } = await supabase.rpc('allocate_next_invoice_number', {
    p_invoice_type: invoiceType,
  });
  if (!error && typeof data === 'string' && data.trim()) {
    return data.trim();
  }
  const fallbackTag =
    invoiceType === 'credit_note' ? 'CN' : invoiceType === 'debit_note' ? 'DN' : 'N7';
  return `${fallbackTag}/${Date.now().toString().slice(-6)}`;
}

export async function issueGstInvoice(
  invoice: GstInvoiceRecord,
  settings: FinanceSettings | null
): Promise<GstInvoiceRecord> {
  const supabase = requireClient();
  if (
    !settings ||
    !settings.legalName.trim() ||
    !settings.gstin.trim() ||
    !settings.registeredState.trim()
  ) {
    throw new Error(
      'Cannot issue official GST Tax Invoice without Seller Legal Name, valid GSTIN, and Registered State configured in GST Settings.'
    );
  }
  if (invoice.status !== 'draft') {
    throw new Error('Only draft invoices can be finalized and issued.');
  }

  const officialNumber = invoice.invoiceNumber.startsWith('DRAFT-')
    ? await allocateOfficialInvoiceNumber(invoice.invoiceType)
    : invoice.invoiceNumber;

  const { data, error } = await supabase
    .from('gst_invoices')
    .update({
      invoice_number: officialNumber,
      seller_snapshot: {
        legalName: settings.legalName.trim(),
        tradeName: settings.tradeName.trim(),
        gstin: settings.gstin.trim().toUpperCase(),
        pan: settings.pan.trim().toUpperCase(),
        registeredAddress: settings.registeredAddress.trim(),
        registeredState: settings.registeredState.trim(),
        registeredStateCode: settings.registeredStateCode.trim(),
      },
      status: 'issued',
      issued_at: new Date().toISOString(),
    })
    .eq('id', invoice.id)
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to issue GST invoice.');
  return mapGstInvoiceRow(data as Record<string, unknown>);
}

export async function issueCreditNoteForInvoice(
  parentInvoice: GstInvoiceRecord,
  notes: string,
  settings: FinanceSettings | null
): Promise<GstInvoiceRecord> {
  const supabase = requireClient();
  if (parentInvoice.invoiceType !== 'tax_invoice' || parentInvoice.status !== 'issued') {
    throw new Error('Credit Notes can only be created for issued Tax Invoices.');
  }
  const creditNumber = await allocateOfficialInvoiceNumber('credit_note');
  const { data, error } = await supabase
    .from('gst_invoices')
    .insert({
      invoice_number: creditNumber,
      invoice_type: 'credit_note',
      parent_invoice_id: parentInvoice.id,
      order_id: parentInvoice.orderId,
      order_number: parentInvoice.orderNumber,
      financial_year: settings?.financialYearLabel.trim() || parentInvoice.financialYear,
      issue_date: new Date().toISOString().slice(0, 10),
      seller_snapshot: parentInvoice.sellerSnapshot,
      customer_name: parentInvoice.customerName,
      customer_email: parentInvoice.customerEmail,
      customer_gstin: parentInvoice.customerGstin,
      billing_address: parentInvoice.billingAddress,
      place_of_supply_state: parentInvoice.placeOfSupplyState,
      place_of_supply_code: parentInvoice.placeOfSupplyCode,
      supply_type: parentInvoice.supplyType,
      pricing_mode: parentInvoice.pricingMode,
      line_items: parentInvoice.lineItems,
      shipping_inr: parentInvoice.shippingInr,
      shipping_taxable: parentInvoice.shippingTaxable,
      shipping_sac_code: parentInvoice.shippingSacCode,
      shipping_gst_rate_percent: parentInvoice.shippingGstRatePercent,
      shipping_tax_inr: parentInvoice.shippingTaxInr,
      taxable_value_total_inr: parentInvoice.taxableValueTotalInr,
      cgst_total_inr: parentInvoice.cgstTotalInr,
      sgst_total_inr: parentInvoice.sgstTotalInr,
      igst_total_inr: parentInvoice.igstTotalInr,
      tax_total_inr: parentInvoice.taxTotalInr,
      discount_total_inr: parentInvoice.discountTotalInr,
      grand_total_inr: parentInvoice.grandTotalInr,
      status: 'issued',
      notes:
        notes.trim() || `Full credit note reversing Tax Invoice ${parentInvoice.invoiceNumber}`,
      issued_at: new Date().toISOString(),
    })
    .select('*')
    .single();

  if (error || !data) throw new Error(error?.message || 'Failed to issue GST credit note.');

  const { error: parentErr } = await supabase
    .from('gst_invoices')
    .update({ status: 'credited' })
    .eq('id', parentInvoice.id);
  if (parentErr) throw new Error(parentErr.message);

  return mapGstInvoiceRow(data as Record<string, unknown>);
}

export async function getGstInvoiceById(invoiceId: string): Promise<GstInvoiceRecord | null> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('gst_invoices')
    .select('*')
    .eq('id', invoiceId)
    .maybeSingle();
  if (error || !data) return null;
  return mapGstInvoiceRow(data as Record<string, unknown>);
}

export async function deleteDraftGstInvoice(invoiceId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('gst_invoices')
    .delete()
    .eq('id', invoiceId)
    .eq('status', 'draft');
  if (error) throw new Error(error.message);
}
