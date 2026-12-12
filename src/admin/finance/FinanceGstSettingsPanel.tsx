import { AlertTriangle, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/common/Button';
import { EMPTY_FINANCE_SETTINGS, saveFinanceSettings } from '@/services/gstService';
import type { FinanceSettings, HsnSacEntry, TaxCategoryRule } from '@/types';
import { INDIAN_STATES, resolveIndianState } from '@/utils/gstCalculator';

interface FinanceGstSettingsPanelProps {
  initialSettings: FinanceSettings | null;
  gstMigrationPending: boolean;
  onRefresh: () => Promise<void>;
}

const INPUT_CLS =
  'w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none';
const LABEL_CLS = 'font-display mb-1 block text-[11px] font-bold uppercase tracking-wider';

export function FinanceGstSettingsPanel({
  initialSettings,
  gstMigrationPending,
  onRefresh,
}: FinanceGstSettingsPanelProps) {
  const [form, setForm] = useState<FinanceSettings>(
    () => initialSettings ?? EMPTY_FINANCE_SETTINGS
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleStateSelect = (stateCode: string) => {
    const found = INDIAN_STATES.find((s) => s.code === stateCode);
    setForm((prev) => ({
      ...prev,
      registeredStateCode: found?.code ?? '',
      registeredState: found?.name ?? '',
    }));
  };

  const addTaxCategory = () => {
    const next: TaxCategoryRule = {
      id: `cat-${Date.now()}`,
      name: '',
      hsnOrSac: form.defaultHsnCode ?? '',
      gstRatePercent: form.defaultGstRatePercent ?? 0,
      taxInclusive: form.defaultTaxInclusive,
    };
    setForm((prev) => ({ ...prev, taxCategories: [...prev.taxCategories, next] }));
  };

  const updateTaxCategory = <K extends keyof TaxCategoryRule>(
    idx: number,
    key: K,
    val: TaxCategoryRule[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      taxCategories: prev.taxCategories.map((c, i) => (i === idx ? { ...c, [key]: val } : c)),
    }));
  };

  const removeTaxCategory = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      taxCategories: prev.taxCategories.filter((_, i) => i !== idx),
    }));
  };

  const addHsnEntry = () => {
    const next: HsnSacEntry = {
      code: '',
      type: 'HSN',
      description: '',
      defaultRatePercent: form.defaultGstRatePercent ?? 0,
    };
    setForm((prev) => ({ ...prev, hsnSacCatalog: [...prev.hsnSacCatalog, next] }));
  };

  const updateHsnEntry = <K extends keyof HsnSacEntry>(
    idx: number,
    key: K,
    val: HsnSacEntry[K]
  ) => {
    setForm((prev) => ({
      ...prev,
      hsnSacCatalog: prev.hsnSacCatalog.map((h, i) => (i === idx ? { ...h, [key]: val } : h)),
    }));
  };

  const removeHsnEntry = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      hsnSacCatalog: prev.hsnSacCatalog.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const normalized = { ...form };
      if (normalized.registeredState && !normalized.registeredStateCode) {
        const resolved = resolveIndianState(normalized.registeredState);
        if (resolved) normalized.registeredStateCode = resolved.code;
      }
      await saveFinanceSettings(normalized);
      await onRefresh();
      setNotice('GST registration, tax categories, HSN/SAC catalog, and shipping rules saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save GST settings.');
    } finally {
      setSaving(false);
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
          <div className="space-y-1">
            <p className="font-bold uppercase">GST Database Migration Pending</p>
            <p>
              Execute <code>supabase/migrations_master_v3.sql</code> in Supabase SQL Editor to
              create <code>finance_settings</code> and <code>gst_invoices</code> before saving GST
              settings.
            </p>
          </div>
        </div>
      )}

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

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {/* 1. Legal & GST Registration Details */}
        <section className="space-y-4 border border-brand-border bg-brand-white p-6">
          <div className="border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              1. Business Legal Identity &amp; GST Registration
            </h2>
            <p className="text-xs text-brand-muted">
              Used as the immutable Seller Snapshot on all issued GST Tax Invoices and determines
              intra-state (CGST + SGST) vs inter-state (IGST) supply.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Legal Entity Name *</label>
              <input
                type="text"
                value={form.legalName}
                onChange={(e) => setForm((p) => ({ ...p, legalName: e.target.value }))}
                placeholder="e.g. NINE7EVEN Apparel Private Limited"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Brand / Trade Name</label>
              <input
                type="text"
                value={form.tradeName}
                onChange={(e) => setForm((p) => ({ ...p, tradeName: e.target.value }))}
                placeholder="NINE7EVEN®"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>GSTIN (15-Char) *</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                placeholder="27ABCDE1234F1Z5"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>PAN (10-Char)</label>
              <input
                type="text"
                maxLength={10}
                value={form.pan}
                onChange={(e) => setForm((p) => ({ ...p, pan: e.target.value.toUpperCase() }))}
                placeholder="ABCDE1234F"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={LABEL_CLS}>Registered Business State *</label>
              <select
                value={form.registeredStateCode}
                onChange={(e) => handleStateSelect(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="">Select Registered State...</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} (Code {st.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>State Code</label>
              <input
                type="text"
                readOnly
                value={form.registeredStateCode}
                placeholder="--"
                className={`${INPUT_CLS} bg-brand-surface font-mono`}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className={LABEL_CLS}>Registered Office Address</label>
              <textarea
                rows={2}
                value={form.registeredAddress}
                onChange={(e) => setForm((p) => ({ ...p, registeredAddress: e.target.value }))}
                placeholder="Building, Street, City, State, PIN Code"
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        {/* 2. Invoice Series & Default Pricing Mode */}
        <section className="space-y-4 border border-brand-border bg-brand-white p-6">
          <div className="border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              2. Invoice Numbering &amp; Default Tax Rules
            </h2>
            <p className="text-xs text-brand-muted">
              No hardcoded tax percentage or pricing assumptions: configure your business default or
              leave rate unset to mandate per-product slabs.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={LABEL_CLS}>Invoice Prefix</label>
              <input
                type="text"
                value={form.invoicePrefix}
                onChange={(e) =>
                  setForm((p) => ({ ...p, invoicePrefix: e.target.value.toUpperCase() }))
                }
                placeholder="N7"
                className={`${INPUT_CLS} uppercase`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Financial Year Label</label>
              <input
                type="text"
                value={form.financialYearLabel}
                onChange={(e) => setForm((p) => ({ ...p, financialYearLabel: e.target.value }))}
                placeholder="2026-27"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Next Invoice Sequence #</label>
              <input
                type="number"
                min={1}
                value={form.nextInvoiceSeq}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    nextInvoiceSeq: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Default Pricing Basis</label>
              <select
                value={form.defaultTaxInclusive ? 'inclusive' : 'exclusive'}
                onChange={(e) =>
                  setForm((p) => ({ ...p, defaultTaxInclusive: e.target.value === 'inclusive' }))
                }
                className={INPUT_CLS}
              >
                <option value="inclusive">Tax-Inclusive (Catalog MRP includes GST)</option>
                <option value="exclusive">Tax-Exclusive (Add GST on top of base price)</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLS}>Fallback Default GST Rate (%)</label>
              <input
                type="number"
                min={0}
                max={28}
                step={0.5}
                value={form.defaultGstRatePercent ?? ''}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    defaultGstRatePercent: e.target.value === '' ? null : Number(e.target.value),
                  }))
                }
                placeholder="Leave blank if strictly per-product"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Default HSN Code</label>
              <input
                type="text"
                value={form.defaultHsnCode}
                onChange={(e) => setForm((p) => ({ ...p, defaultHsnCode: e.target.value }))}
                placeholder="e.g. 6109"
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        {/* 3. Tax Categories */}
        <section className="space-y-4 border border-brand-border bg-brand-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
            <div>
              <h2 className="font-display text-sm font-extrabold uppercase">
                3. Configurable Tax Categories ({form.taxCategories.length})
              </h2>
              <p className="text-xs text-brand-muted">
                Define reusable apparel or merchandise slabs (e.g., Apparel ≤ ₹1,000, Apparel &gt;
                ₹1,000, Accessories).
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addTaxCategory}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Category</span>
            </Button>
          </div>

          {form.taxCategories.length === 0 ? (
            <p className="text-xs text-brand-muted">
              No custom tax categories yet. Add categories to classify product GST slabs cleanly.
            </p>
          ) : (
            <div className="space-y-2">
              {form.taxCategories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="grid grid-cols-1 gap-2 border border-brand-border bg-brand-offwhite p-3 sm:grid-cols-[1.5fr_0.9fr_0.7fr_1.1fr_auto]"
                >
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => updateTaxCategory(idx, 'name', e.target.value)}
                    placeholder="Category name"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={cat.hsnOrSac}
                    onChange={(e) => updateTaxCategory(idx, 'hsnOrSac', e.target.value)}
                    placeholder="HSN / SAC"
                    className={INPUT_CLS}
                  />
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step={0.5}
                    value={cat.gstRatePercent}
                    onChange={(e) =>
                      updateTaxCategory(
                        idx,
                        'gstRatePercent',
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    placeholder="Rate %"
                    className={INPUT_CLS}
                  />
                  <label className="flex cursor-pointer items-center gap-2 px-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={cat.taxInclusive}
                      onChange={(e) => updateTaxCategory(idx, 'taxInclusive', e.target.checked)}
                      className="accent-brand-black"
                    />
                    <span>Tax-Inclusive</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeTaxCategory(idx)}
                    aria-label="Remove tax category"
                    className="inline-flex cursor-pointer items-center justify-center px-2 text-brand-muted hover:text-brand-black"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 4. HSN / SAC Catalog */}
        <section className="space-y-4 border border-brand-border bg-brand-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
            <div>
              <h2 className="font-display text-sm font-extrabold uppercase">
                4. HSN &amp; SAC Catalog ({form.hsnSacCatalog.length})
              </h2>
              <p className="text-xs text-brand-muted">
                Maintain official HSN (goods) &amp; SAC (services) codes selectable across products
                and GST invoices.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addHsnEntry}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add HSN / SAC</span>
            </Button>
          </div>

          {form.hsnSacCatalog.length === 0 ? (
            <p className="text-xs text-brand-muted">
              No HSN/SAC codes registered yet. Click &ldquo;Add HSN / SAC&rdquo; to populate your
              tax catalog.
            </p>
          ) : (
            <div className="space-y-2">
              {form.hsnSacCatalog.map((entry, idx) => (
                <div
                  key={`${entry.code}-${idx}`}
                  className="grid grid-cols-1 gap-2 border border-brand-border bg-brand-offwhite p-3 sm:grid-cols-[1fr_0.7fr_0.7fr_2fr_auto]"
                >
                  <input
                    type="text"
                    value={entry.code}
                    onChange={(e) => updateHsnEntry(idx, 'code', e.target.value)}
                    placeholder="HSN/SAC Code (e.g. 6109)"
                    className={INPUT_CLS}
                  />
                  <select
                    value={entry.type}
                    onChange={(e) => updateHsnEntry(idx, 'type', e.target.value as 'HSN' | 'SAC')}
                    className={INPUT_CLS}
                  >
                    <option value="HSN">HSN</option>
                    <option value="SAC">SAC</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step={0.5}
                    value={entry.defaultRatePercent}
                    onChange={(e) =>
                      updateHsnEntry(
                        idx,
                        'defaultRatePercent',
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    placeholder="GST %"
                    className={INPUT_CLS}
                  />
                  <input
                    type="text"
                    value={entry.description}
                    onChange={(e) => updateHsnEntry(idx, 'description', e.target.value)}
                    placeholder="Description (e.g. Knitted cotton t-shirts)"
                    className={INPUT_CLS}
                  />
                  <button
                    type="button"
                    onClick={() => removeHsnEntry(idx)}
                    aria-label="Remove HSN/SAC code"
                    className="inline-flex cursor-pointer items-center justify-center px-2 text-brand-muted hover:text-brand-black"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Shipping Tax & Footer */}
        <section className="space-y-4 border border-brand-border bg-brand-white p-6">
          <div className="border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              5. Shipping GST Rules &amp; Invoice Notes
            </h2>
            <p className="text-xs text-brand-muted">
              Configure whether shipping is taxable, its SAC code, and its applicable GST rate.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold uppercase sm:col-span-2 lg:col-span-4">
              <input
                type="checkbox"
                checked={form.shippingTaxable}
                onChange={(e) => setForm((p) => ({ ...p, shippingTaxable: e.target.checked }))}
                className="accent-brand-black"
              />
              <span>Apply GST to Shipping / Delivery Charges</span>
            </label>

            <div>
              <label className={LABEL_CLS}>Shipping SAC Code</label>
              <input
                type="text"
                value={form.shippingSacCode}
                onChange={(e) => setForm((p) => ({ ...p, shippingSacCode: e.target.value }))}
                placeholder="996812"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Shipping GST Rate (%)</label>
              <input
                type="number"
                min={0}
                max={28}
                step={0.5}
                disabled={!form.shippingTaxable}
                value={form.shippingTaxable ? form.shippingGstRatePercent : 0}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    shippingGstRatePercent: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Standard Shipping Charge (₹)</label>
              <input
                type="number"
                min={0}
                value={form.standardShippingInr}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    standardShippingInr: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className={LABEL_CLS}>Free Shipping Over (₹)</label>
              <input
                type="number"
                min={0}
                value={form.freeShippingThresholdInr}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    freeShippingThresholdInr: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className={LABEL_CLS}>Invoice Footer Terms / Declaration</label>
              <textarea
                rows={2}
                value={form.invoiceFooterNotes}
                onChange={(e) => setForm((p) => ({ ...p, invoiceFooterNotes: e.target.value }))}
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" variant="primary" disabled={saving || gstMigrationPending}>
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving Settings...' : 'Save GST & Tax Configuration'}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
