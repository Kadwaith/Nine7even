import { AlertTriangle, FileText, Plus, Printer, RotateCcw, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  deleteDraftGstInvoice,
  issueCreditNoteForInvoice,
  issueGstInvoice,
  saveGstInvoiceDraft,
} from '@/services/gstService';
import type { FinanceSettings, GstInvoiceRecord, Order, Product, ProductCostRecord } from '@/types';
import { formatCurrencyInr } from '@/utils/format';
import {
  INDIAN_STATES,
  computeInvoiceTotals,
  computeLineGstBreakdown,
  deriveSupplyType,
  resolveIndianState,
} from '@/utils/gstCalculator';
import { openGstInvoicePrintWindow } from '@/utils/gstInvoicePrint';

interface FinanceGstInvoicesPanelProps {
  financeSettings: FinanceSettings | null;
  gstMigrationPending: boolean;
  invoices: GstInvoiceRecord[];
  orders: Order[];
  products: Product[];
  productCosts: ProductCostRecord[];
  onRefresh: () => Promise<void>;
  onOpenSettings: () => void;
}

interface DraftLineState {
  productId: string | null;
  description: string;
  hsnSac: string;
  qty: number;
  unitPriceInr: number;
  discountInr: number;
  gstRatePercent: number;
}

interface InvoiceFormState {
  id?: string;
  orderId: string | null;
  orderNumber: string;
  issueDate: string;
  customerName: string;
  customerEmail: string;
  customerGstin: string;
  billingAddress: string;
  placeOfSupplyCode: string;
  placeOfSupplyState: string;
  pricingMode: 'tax_inclusive' | 'tax_exclusive';
  rawLines: DraftLineState[];
  shippingInr: number;
  shippingTaxable: boolean;
  shippingSacCode: string;
  shippingGstRatePercent: number;
  notes: string;
}

const INPUT_CLS =
  'w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none';
const LABEL_CLS = 'font-display mb-1 block text-[11px] font-bold uppercase tracking-wider';

export function FinanceGstInvoicesPanel({
  financeSettings,
  gstMigrationPending,
  invoices,
  orders,
  products,
  productCosts,
  onRefresh,
  onOpenSettings,
}: FinanceGstInvoicesPanelProps) {
  const settingsReady = Boolean(
    financeSettings?.legalName.trim() &&
    financeSettings?.registeredState.trim() &&
    financeSettings?.registeredStateCode.trim()
  );

  const costMap = useMemo(() => new Map(productCosts.map((c) => [c.productId, c])), [productCosts]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [previewInvoice, setPreviewInvoice] = useState<GstInvoiceRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const createEmptyForm = (): InvoiceFormState => ({
    orderId: null,
    orderNumber: '',
    issueDate: new Date().toISOString().slice(0, 10),
    customerName: '',
    customerEmail: '',
    customerGstin: '',
    billingAddress: '',
    placeOfSupplyCode: '',
    placeOfSupplyState: '',
    pricingMode: financeSettings?.defaultTaxInclusive === false ? 'tax_exclusive' : 'tax_inclusive',
    rawLines: [
      {
        productId: null,
        description: '',
        hsnSac: financeSettings?.defaultHsnCode ?? '',
        qty: 1,
        unitPriceInr: 0,
        discountInr: 0,
        gstRatePercent: financeSettings?.defaultGstRatePercent ?? 0,
      },
    ],
    shippingInr: 0,
    shippingTaxable: Boolean(financeSettings?.shippingTaxable),
    shippingSacCode: financeSettings?.shippingSacCode ?? '996812',
    shippingGstRatePercent: financeSettings?.shippingGstRatePercent ?? 0,
    notes: financeSettings?.invoiceFooterNotes ?? '',
  });

  const [form, setForm] = useState<InvoiceFormState>(() => createEmptyForm());

  const openBlankInvoice = () => {
    setError(null);
    setNotice(null);
    setForm(createEmptyForm());
    setFormOpen(true);
  };

  const openFromOrder = () => {
    const order = orders.find((o) => o.id === selectedOrderId);
    if (!order) {
      setError('Select an order first.');
      return;
    }
    const resolvedState = resolveIndianState(order.customer.state || '');
    const defaultRate = financeSettings?.defaultGstRatePercent ?? 0;
    const defaultHsn = financeSettings?.defaultHsnCode ?? '';
    const billingAddress = [
      order.customer.addressLine1,
      order.customer.addressLine2,
      order.customer.city,
      order.customer.state,
      order.customer.postalCode,
      order.customer.country,
    ]
      .filter(Boolean)
      .join(', ');

    setForm({
      orderId: order.id,
      orderNumber: order.orderNumber,
      issueDate: order.createdAt.slice(0, 10),
      customerName: order.customer.fullName,
      customerEmail: order.customer.email,
      customerGstin: '',
      billingAddress,
      placeOfSupplyCode: resolvedState?.code ?? '',
      placeOfSupplyState: resolvedState?.name ?? order.customer.state,
      pricingMode:
        financeSettings?.defaultTaxInclusive === false ? 'tax_exclusive' : 'tax_inclusive',
      rawLines: order.items.map((item) => {
        const cost = costMap.get(item.productId);
        return {
          productId: item.productId,
          description: `${item.name} (${item.size} / ${item.colorName})`,
          hsnSac: cost?.hsnCode || defaultHsn,
          qty: item.quantity,
          unitPriceInr: item.unitPriceInr,
          discountInr: 0,
          gstRatePercent: cost ? cost.gstRatePercent : defaultRate,
        };
      }),
      shippingInr: 0,
      shippingTaxable: Boolean(financeSettings?.shippingTaxable),
      shippingSacCode: financeSettings?.shippingSacCode ?? '996812',
      shippingGstRatePercent: financeSettings?.shippingGstRatePercent ?? 0,
      notes: financeSettings?.invoiceFooterNotes ?? '',
    });
    setError(null);
    setFormOpen(true);
  };

  const openEditDraft = (inv: GstInvoiceRecord) => {
    setError(null);
    setNotice(null);
    setForm({
      id: inv.id,
      orderId: inv.orderId,
      orderNumber: inv.orderNumber,
      issueDate: inv.issueDate,
      customerName: inv.customerName,
      customerEmail: inv.customerEmail,
      customerGstin: inv.customerGstin,
      billingAddress: inv.billingAddress,
      placeOfSupplyCode: inv.placeOfSupplyCode,
      placeOfSupplyState: inv.placeOfSupplyState,
      pricingMode: inv.pricingMode,
      rawLines: inv.lineItems.map((l) => ({
        productId: l.productId,
        description: l.description,
        hsnSac: l.hsnSac,
        qty: l.qty,
        unitPriceInr: l.unitPriceInr,
        discountInr: l.discountInr,
        gstRatePercent: l.gstRatePercent,
      })),
      shippingInr: inv.shippingInr,
      shippingTaxable: inv.shippingTaxable,
      shippingSacCode: inv.shippingSacCode,
      shippingGstRatePercent: inv.shippingGstRatePercent,
      notes: inv.notes,
    });
    setFormOpen(true);
  };

  const livePreview = useMemo(() => {
    if (!financeSettings || !form.placeOfSupplyCode) return null;
    const supplyType = deriveSupplyType({
      sellerStateCode: financeSettings.registeredStateCode,
      sellerState: financeSettings.registeredState,
      placeOfSupplyCode: form.placeOfSupplyCode,
      placeOfSupplyState: form.placeOfSupplyState,
    });
    if (!supplyType) return null;

    const lines = form.rawLines.map((line) =>
      computeLineGstBreakdown({
        productId: line.productId,
        description: line.description || 'Item',
        hsnSac: line.hsnSac,
        qty: line.qty,
        unitPriceInr: line.unitPriceInr,
        discountInr: line.discountInr,
        gstRatePercent: line.gstRatePercent,
        pricingMode: form.pricingMode,
        supplyType,
      })
    );
    const totals = computeInvoiceTotals({
      lineItems: lines,
      shippingInr: form.shippingInr,
      shippingTaxable: form.shippingTaxable,
      shippingGstRatePercent: form.shippingGstRatePercent,
      pricingMode: form.pricingMode,
      supplyType,
    });
    return { supplyType, lines, totals };
  }, [financeSettings, form]);

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveGstInvoiceDraft(form, financeSettings);
      await onRefresh();
      setFormOpen(false);
      setNotice('Draft GST Invoice saved cleanly.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save draft invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleIssue = async (inv: GstInvoiceRecord) => {
    if (
      !window.confirm(
        'Issue official GST Tax Invoice? Issued invoices lock seller details and line items permanently (adjustments require a Credit Note).'
      )
    ) {
      return;
    }
    setBusyId(inv.id);
    setError(null);
    setNotice(null);
    try {
      const issued = await issueGstInvoice(inv, financeSettings);
      await onRefresh();
      setNotice(`Official GST Invoice ${issued.invoiceNumber} issued.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue invoice.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreditNote = async (inv: GstInvoiceRecord) => {
    const reason = window.prompt(
      `Create GST Credit Note reversing ${inv.invoiceNumber}? Enter refund/return note:`,
      'Customer refund / order return'
    );
    if (reason === null) return;
    setBusyId(inv.id);
    setError(null);
    setNotice(null);
    try {
      const cn = await issueCreditNoteForInvoice(inv, reason, financeSettings);
      await onRefresh();
      setNotice(`Credit Note ${cn.invoiceNumber} issued against ${inv.invoiceNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create credit note.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteDraft = async (inv: GstInvoiceRecord) => {
    if (!window.confirm(`Delete draft ${inv.invoiceNumber}?`)) return;
    setBusyId(inv.id);
    setError(null);
    try {
      await deleteDraftGstInvoice(inv.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete draft.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrintInvoice = (inv: GstInvoiceRecord) => {
    const ok = openGstInvoicePrintWindow(inv);
    if (!ok) {
      setError('Allow pop-ups to print or save GST invoice PDF.');
    }
  };

  return (
    <div className="space-y-6">
      {gstMigrationPending && (
        <div
          role="status"
          className="flex items-start gap-3 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Run <code>supabase/migrations_master_v3.sql</code> in Supabase SQL Editor to enable the
            GST Invoice &amp; Credit Note ledger.
          </p>
        </div>
      )}

      {!gstMigrationPending && !settingsReady && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <div>
            <p className="font-bold uppercase">GST Business Profile Incomplete</p>
            <p>
              Enter your Legal Entity Name, GSTIN, and Registered State in GST Settings before
              creating or issuing official GST Tax Invoices.
            </p>
          </div>
          <Button type="button" variant="primary" size="sm" onClick={onOpenSettings}>
            Configure GST Settings
          </Button>
        </div>
      )}

      {/* Action Bar */}
      <section className="flex flex-wrap items-end justify-between gap-4 border border-brand-border bg-brand-white p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className={LABEL_CLS}>Generate from Storefront Order</label>
            <select
              value={selectedOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
              className="rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-xs focus:border-brand-black focus:outline-none"
            >
              <option value="">Select an order...</option>
              {orders
                .filter((o) => !o.isTestOrder)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.customer.fullName} ({formatCurrencyInr(o.subtotalInr)})
                  </option>
                ))}
            </select>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!settingsReady || gstMigrationPending}
            onClick={openFromOrder}
          >
            Load Order into Invoice
          </Button>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!settingsReady || gstMigrationPending}
          onClick={openBlankInvoice}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Custom GST Invoice</span>
        </Button>
      </section>

      {error && (
        <div role="alert" className="border border-red-700 bg-red-50 p-3 text-xs text-red-900">
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="border border-brand-black bg-brand-offwhite p-3 text-xs font-medium"
        >
          {notice}
        </div>
      )}

      {/* Invoice Builder Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSaveDraft(e)}
          className="space-y-5 border border-brand-black bg-brand-white p-6"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h3 className="font-display text-sm font-extrabold uppercase">
              {form.id ? 'Edit Draft GST Invoice' : 'Draft GST Tax Invoice'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
              aria-label="Close invoice builder"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={LABEL_CLS}>Customer / Buyer Name *</label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Customer GSTIN (Optional B2B)</label>
              <input
                type="text"
                maxLength={15}
                value={form.customerGstin}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customerGstin: e.target.value.toUpperCase() }))
                }
                placeholder="Leave blank for B2C"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Place of Supply State *</label>
              <select
                value={form.placeOfSupplyCode}
                onChange={(e) => {
                  const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                  setForm((p) => ({
                    ...p,
                    placeOfSupplyCode: st?.code ?? '',
                    placeOfSupplyState: st?.name ?? '',
                  }));
                }}
                className={INPUT_CLS}
              >
                <option value="">Select Buyer State...</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Pricing Mode</label>
              <select
                value={form.pricingMode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    pricingMode: e.target.value as 'tax_inclusive' | 'tax_exclusive',
                  }))
                }
                className={INPUT_CLS}
              >
                <option value="tax_inclusive">Tax-Inclusive (MRP includes GST)</option>
                <option value="tax_exclusive">Tax-Exclusive (GST added on top)</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Issue Date</label>
              <input
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm((p) => ({ ...p, issueDate: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Customer Email</label>
              <input
                type="email"
                value={form.customerEmail}
                onChange={(e) => setForm((p) => ({ ...p, customerEmail: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Billing Address</label>
              <input
                type="text"
                value={form.billingAddress}
                onChange={(e) => setForm((p) => ({ ...p, billingAddress: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-3 border-t border-brand-border pt-4">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-xs font-extrabold uppercase">Line Items</h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm((p) => ({
                    ...p,
                    rawLines: [
                      ...p.rawLines,
                      {
                        productId: null,
                        description: '',
                        hsnSac: financeSettings?.defaultHsnCode ?? '',
                        qty: 1,
                        unitPriceInr: 0,
                        discountInr: 0,
                        gstRatePercent: financeSettings?.defaultGstRatePercent ?? 0,
                      },
                    ],
                  }))
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Line</span>
              </Button>
            </div>

            {form.rawLines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 border border-brand-border bg-brand-offwhite p-3 lg:grid-cols-[1.4fr_2fr_1fr_0.7fr_1fr_0.9fr_0.8fr_auto]"
              >
                <select
                  value={line.productId ?? ''}
                  onChange={(e) => {
                    const pid = e.target.value || null;
                    const prod = products.find((pr) => pr.id === pid);
                    const cost = pid ? costMap.get(pid) : undefined;
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx
                          ? {
                              ...row,
                              productId: pid,
                              description: prod ? prod.name : row.description,
                              unitPriceInr: prod ? prod.priceInr : row.unitPriceInr,
                              hsnSac: cost?.hsnCode || row.hsnSac,
                              gstRatePercent: cost ? cost.gstRatePercent : row.gstRatePercent,
                            }
                          : row
                      ),
                    }));
                  }}
                  aria-label="Pick catalog product"
                  className={INPUT_CLS}
                >
                  <option value="">Custom Item</option>
                  {products.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={line.description}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, description: e.target.value } : row
                      ),
                    }))
                  }
                  placeholder="Item description"
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  list="n7-hsn-list"
                  value={line.hsnSac}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, hsnSac: e.target.value } : row
                      ),
                    }))
                  }
                  placeholder="HSN/SAC"
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) } : row
                      ),
                    }))
                  }
                  placeholder="Qty"
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={line.unitPriceInr}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, unitPriceInr: Number(e.target.value) || 0 } : row
                      ),
                    }))
                  }
                  placeholder="Unit ₹"
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={line.discountInr}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, discountInr: Number(e.target.value) || 0 } : row
                      ),
                    }))
                  }
                  placeholder="Disc ₹"
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  min={0}
                  max={28}
                  step={0.5}
                  value={line.gstRatePercent}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.map((row, i) =>
                        i === idx ? { ...row, gstRatePercent: Number(e.target.value) || 0 } : row
                      ),
                    }))
                  }
                  placeholder="GST %"
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  disabled={form.rawLines.length <= 1}
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      rawLines: p.rawLines.filter((_, i) => i !== idx),
                    }))
                  }
                  className="inline-flex cursor-pointer items-center justify-center px-2 text-brand-muted hover:text-brand-black disabled:opacity-40"
                  aria-label="Remove invoice line"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}

            <datalist id="n7-hsn-list">
              {(financeSettings?.hsnSacCatalog ?? []).map((h) => (
                <option key={h.code} value={h.code}>
                  {h.description} ({h.defaultRatePercent}%)
                </option>
              ))}
            </datalist>
          </div>

          {/* Shipping & Live Tax Preview */}
          <div className="grid grid-cols-1 gap-4 border-t border-brand-border pt-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={LABEL_CLS}>Shipping ₹</label>
                  <input
                    type="number"
                    min={0}
                    value={form.shippingInr}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        shippingInr: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Shipping SAC</label>
                  <input
                    type="text"
                    value={form.shippingSacCode}
                    onChange={(e) => setForm((p) => ({ ...p, shippingSacCode: e.target.value }))}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLS}>Ship GST %</label>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    disabled={!form.shippingTaxable}
                    value={form.shippingTaxable ? form.shippingGstRatePercent : 0}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        shippingGstRatePercent: Number(e.target.value) || 0,
                      }))
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.shippingTaxable}
                  onChange={(e) => setForm((p) => ({ ...p, shippingTaxable: e.target.checked }))}
                  className="accent-brand-black"
                />
                <span>Tax shipping charge separately under SAC</span>
              </label>
              <div>
                <label className={LABEL_CLS}>Invoice Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="border border-brand-border bg-brand-offwhite p-4 text-xs">
              <p className="font-display mb-2 text-[11px] font-extrabold uppercase">
                Live Tax Breakdown Preview
              </p>
              {!livePreview ? (
                <p className="text-brand-muted">
                  Select Place of Supply State above to compute CGST + SGST vs IGST.
                </p>
              ) : (
                <dl className="space-y-1.5 tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Supply Type</dt>
                    <dd className="font-bold">
                      {livePreview.supplyType === 'intra_state'
                        ? 'Intra-State (CGST + SGST)'
                        : 'Inter-State (IGST)'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Taxable Value Total</dt>
                    <dd>{formatCurrencyInr(livePreview.totals.taxableValueTotalInr)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">CGST</dt>
                    <dd>{formatCurrencyInr(livePreview.totals.cgstTotalInr)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">SGST</dt>
                    <dd>{formatCurrencyInr(livePreview.totals.sgstTotalInr)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">IGST</dt>
                    <dd>{formatCurrencyInr(livePreview.totals.igstTotalInr)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-brand-border pt-1.5 font-bold">
                    <dt>Grand Total (Incl. Tax &amp; Shipping)</dt>
                    <dd>{formatCurrencyInr(livePreview.totals.grandTotalInr)}</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={saving}>
              {saving ? 'Saving Draft...' : 'Save GST Draft'}
            </Button>
          </div>
        </form>
      )}

      {/* GST Invoices Register Table */}
      <section className="overflow-x-auto border border-brand-border bg-brand-white">
        <div className="border-b border-brand-border px-5 py-4">
          <h3 className="font-display text-sm font-extrabold uppercase">
            GST Tax Invoices &amp; Credit Notes ({invoices.length})
          </h3>
        </div>
        {invoices.length === 0 ? (
          <p className="p-6 text-xs text-brand-muted">
            No GST invoices recorded yet. Load a customer order or create a custom invoice above.
          </p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-border bg-brand-surface font-display text-[10px] font-extrabold uppercase">
                <th className="p-3">Invoice #</th>
                <th className="p-3">Type</th>
                <th className="p-3">Date</th>
                <th className="p-3">Buyer</th>
                <th className="p-3">Supply</th>
                <th className="p-3 text-right">Taxable</th>
                <th className="p-3 text-right">GST Tax</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border tabular-nums">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="p-3 font-mono font-bold">
                    {inv.invoiceNumber}
                    {inv.orderNumber && (
                      <div className="text-[10px] font-normal text-brand-muted">
                        Order: {inv.orderNumber}
                      </div>
                    )}
                  </td>
                  <td className="p-3 uppercase">
                    {inv.invoiceType === 'credit_note' ? 'Credit Note' : 'Tax Invoice'}
                  </td>
                  <td className="p-3">{inv.issueDate}</td>
                  <td className="p-3">
                    {inv.customerName}
                    {inv.customerGstin && (
                      <div className="font-mono text-[10px] text-brand-muted">
                        GSTIN: {inv.customerGstin}
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    {inv.placeOfSupplyState} ({inv.placeOfSupplyCode})
                    <div className="text-[10px] text-brand-muted">
                      {inv.supplyType === 'intra_state' ? 'CGST+SGST' : 'IGST'}
                    </div>
                  </td>
                  <td className="p-3 text-right">{formatCurrencyInr(inv.taxableValueTotalInr)}</td>
                  <td className="p-3 text-right">{formatCurrencyInr(inv.taxTotalInr)}</td>
                  <td className="p-3 text-right font-bold">
                    {formatCurrencyInr(inv.grandTotalInr)}
                  </td>
                  <td className="p-3">
                    <Badge tone={inv.status === 'issued' ? 'dark' : 'outline'}>{inv.status}</Badge>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewInvoice(inv)}
                        title="Preview invoice"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-brand-border px-2 py-1 text-[10px] font-bold uppercase hover:border-brand-black"
                      >
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintInvoice(inv)}
                        title="Print / Save PDF"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-brand-border px-2 py-1 text-[10px] font-bold uppercase hover:border-brand-black"
                      >
                        <Printer className="h-3 w-3" aria-hidden="true" />
                        Print
                      </button>
                      {inv.status === 'draft' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditDraft(inv)}
                            className="cursor-pointer rounded-xs border border-brand-border px-2 py-1 text-[10px] font-bold uppercase hover:border-brand-black"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyId === inv.id}
                            onClick={() => void handleIssue(inv)}
                            className="cursor-pointer rounded-xs bg-brand-black px-2 py-1 text-[10px] font-bold uppercase text-brand-white hover:bg-brand-charcoal disabled:opacity-50"
                          >
                            Issue
                          </button>
                          <button
                            type="button"
                            disabled={busyId === inv.id}
                            onClick={() => void handleDeleteDraft(inv)}
                            aria-label="Delete draft"
                            className="inline-flex cursor-pointer items-center rounded-xs border border-brand-border px-1.5 py-1 text-brand-muted hover:text-brand-black"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {inv.invoiceType === 'tax_invoice' && inv.status === 'issued' && (
                        <button
                          type="button"
                          disabled={busyId === inv.id}
                          onClick={() => void handleCreditNote(inv)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-brand-black px-2 py-1 text-[10px] font-bold uppercase hover:bg-brand-offwhite disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Credit Note
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Quick In-Page Preview Drawer */}
      {previewInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="GST Invoice Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-brand-black bg-brand-white p-6">
            <div className="flex items-start justify-between border-b border-brand-border pb-4">
              <div>
                <p className="font-display text-[11px] font-bold uppercase text-brand-muted">
                  {previewInvoice.invoiceType === 'credit_note'
                    ? 'GST Credit Note'
                    : 'GST Tax Invoice'}
                </p>
                <h3 className="font-display text-xl font-black uppercase">
                  {previewInvoice.invoiceNumber}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handlePrintInvoice(previewInvoice)}
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print / PDF</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setPreviewInvoice(null)}
                  className="cursor-pointer p-1.5 text-brand-muted hover:text-brand-black"
                  aria-label="Close preview"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="border border-brand-border p-3">
                <p className="font-bold uppercase">Seller</p>
                <p className="font-medium">
                  {previewInvoice.sellerSnapshot.tradeName ||
                    previewInvoice.sellerSnapshot.legalName}
                </p>
                <p>{previewInvoice.sellerSnapshot.legalName}</p>
                <p className="font-mono">GSTIN: {previewInvoice.sellerSnapshot.gstin || '—'}</p>
                <p>
                  {previewInvoice.sellerSnapshot.registeredState} (
                  {previewInvoice.sellerSnapshot.registeredStateCode})
                </p>
              </div>
              <div className="border border-brand-border p-3">
                <p className="font-bold uppercase">Buyer &amp; Supply</p>
                <p className="font-medium">{previewInvoice.customerName}</p>
                {previewInvoice.customerGstin && (
                  <p className="font-mono">GSTIN: {previewInvoice.customerGstin}</p>
                )}
                <p>{previewInvoice.billingAddress}</p>
                <p>
                  Place of Supply: {previewInvoice.placeOfSupplyState} (
                  {previewInvoice.placeOfSupplyCode}) ·{' '}
                  {previewInvoice.supplyType === 'intra_state' ? 'CGST + SGST' : 'IGST'}
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto border border-brand-border">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-border bg-brand-surface font-display text-[10px] font-bold uppercase">
                    <th className="p-2">Item</th>
                    <th className="p-2">HSN/SAC</th>
                    <th className="p-2 text-right">Qty</th>
                    <th className="p-2 text-right">Taxable</th>
                    <th className="p-2 text-right">CGST</th>
                    <th className="p-2 text-right">SGST</th>
                    <th className="p-2 text-right">IGST</th>
                    <th className="p-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-border tabular-nums">
                  {previewInvoice.lineItems.map((line, i) => (
                    <tr key={i}>
                      <td className="p-2">{line.description}</td>
                      <td className="p-2 font-mono">{line.hsnSac || '—'}</td>
                      <td className="p-2 text-right">{line.qty}</td>
                      <td className="p-2 text-right">{formatCurrencyInr(line.taxableValueInr)}</td>
                      <td className="p-2 text-right">{formatCurrencyInr(line.cgstInr)}</td>
                      <td className="p-2 text-right">{formatCurrencyInr(line.sgstInr)}</td>
                      <td className="p-2 text-right">{formatCurrencyInr(line.igstInr)}</td>
                      <td className="p-2 text-right font-bold">
                        {formatCurrencyInr(line.lineTotalInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-col items-end gap-1 text-xs tabular-nums">
              <div>Taxable Total: {formatCurrencyInr(previewInvoice.taxableValueTotalInr)}</div>
              <div>
                CGST: {formatCurrencyInr(previewInvoice.cgstTotalInr)} · SGST:{' '}
                {formatCurrencyInr(previewInvoice.sgstTotalInr)} · IGST:{' '}
                {formatCurrencyInr(previewInvoice.igstTotalInr)}
              </div>
              <div className="text-sm font-black">
                Grand Total: {formatCurrencyInr(previewInvoice.grandTotalInr)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
