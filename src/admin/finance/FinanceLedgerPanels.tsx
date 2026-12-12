import { ExternalLink, Pencil, Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  EXPENSE_CATEGORIES,
  type FinanceSnapshot,
  type InventoryValuationRow,
  type SaveExpenseInput,
  type SaveTransactionInput,
  deleteExpense,
  getFinanceReceiptSignedUrl,
  recordInventoryMovement,
  saveExpense,
  saveFinancialTransaction,
  syncOrdersToTransactions,
  uploadFinanceReceipt,
  upsertProductCost,
} from '@/services/financeService';
import type {
  ExpenseCategory,
  ExpenseRecord,
  FinancialTransaction,
  InventoryMovementRecord,
  TransactionPaymentStatus,
} from '@/types';
import { formatCurrencyInr as formatPrice } from '@/utils/format';

interface PanelCommonProps {
  snapshot: FinanceSnapshot;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

const EMPTY_EXPENSE: SaveExpenseInput = {
  title: '',
  category: 'Manufacturing and purchasing',
  amountInr: 0,
  expenseDate: new Date().toISOString().slice(0, 10),
  vendor: '',
  description: '',
  paymentMethod: 'UPI / Bank',
  receiptUrl: '',
};

const EMPTY_TX: SaveTransactionInput = {
  orderNumber: '',
  customerName: '',
  grossAmountInr: 0,
  discountInr: 0,
  gstAmountInr: 0,
  netAmountInr: 0,
  shippingCostInr: 0,
  gatewayFeeInr: 0,
  refundAmountInr: 0,
  paymentMethod: 'Razorpay / UPI',
  paymentGateway: 'Razorpay',
  transactionId: '',
  paymentStatus: 'paid',
  refundStatus: 'none',
  transactionDate: new Date().toISOString().slice(0, 10),
};

export function TransactionsLedgerPanel({
  snapshot,
  onRefresh,
  onError,
  onNotice,
}: PanelCommonProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SaveTransactionInput>(EMPTY_TX);
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionPaymentStatus>('all');
  const [isBusy, setIsBusy] = useState(false);

  const visibleTx = snapshot.transactions.filter((tx) =>
    statusFilter === 'all' ? true : tx.paymentStatus === statusFilter
  );

  const handleSyncOrders = async () => {
    setIsBusy(true);
    try {
      const count = await syncOrdersToTransactions(snapshot);
      onNotice(
        count > 0
          ? `Synced ${count} storefront order(s) into Financial Transactions.`
          : 'All non-test orders are already tracked in Financial Transactions.'
      );
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to sync orders.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      await saveFinancialTransaction({
        ...form,
        transactionDate:
          form.transactionDate.length === 10
            ? new Date(`${form.transactionDate}T12:00:00`).toISOString()
            : form.transactionDate,
      });
      setFormOpen(false);
      setForm(EMPTY_TX);
      onNotice('Financial transaction saved to ledger.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setIsBusy(false);
    }
  };

  const openEdit = (tx: FinancialTransaction) => {
    setForm({
      id: tx.id,
      orderId: tx.orderId,
      orderNumber: tx.orderNumber,
      customerName: tx.customerName,
      grossAmountInr: tx.grossAmountInr,
      discountInr: tx.discountInr,
      gstAmountInr: tx.gstAmountInr,
      netAmountInr: tx.netAmountInr,
      shippingCostInr: tx.shippingCostInr,
      gatewayFeeInr: tx.gatewayFeeInr,
      refundAmountInr: tx.refundAmountInr,
      paymentMethod: tx.paymentMethod,
      paymentGateway: tx.paymentGateway,
      transactionId: tx.transactionId,
      paymentStatus: tx.paymentStatus,
      refundStatus: tx.refundStatus,
      transactionDate: tx.transactionDate.slice(0, 10),
    });
    setFormOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'paid', 'settled', 'refunded', 'failed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`font-display cursor-pointer rounded-xs border px-3 py-1.5 text-[11px] font-bold uppercase ${
                statusFilter === status
                  ? 'border-brand-black bg-brand-black text-brand-white'
                  : 'border-brand-border bg-brand-white text-brand-muted hover:text-brand-black'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleSyncOrders()}
            disabled={isBusy}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sync Orders</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setForm(EMPTY_TX);
              setFormOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Transaction</span>
          </Button>
        </div>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="grid grid-cols-1 gap-3 border border-brand-black bg-brand-white p-5 sm:grid-cols-3"
        >
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Order Number
            </label>
            <input
              type="text"
              value={form.orderNumber}
              onChange={(e) => setForm((p) => ({ ...p, orderNumber: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
              placeholder="N7-1024"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Customer
            </label>
            <input
              type="text"
              value={form.customerName}
              onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">Date</label>
            <input
              type="date"
              value={form.transactionDate}
              onChange={(e) => setForm((p) => ({ ...p, transactionDate: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Gross (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.grossAmountInr}
              onChange={(e) => setForm((p) => ({ ...p, grossAmountInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              GST Included (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.gstAmountInr}
              onChange={(e) => setForm((p) => ({ ...p, gstAmountInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Net Billed (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.netAmountInr}
              onChange={(e) => setForm((p) => ({ ...p, netAmountInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Gateway Fee (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.gatewayFeeInr}
              onChange={(e) => setForm((p) => ({ ...p, gatewayFeeInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Shipping Cost (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.shippingCostInr}
              onChange={(e) => setForm((p) => ({ ...p, shippingCostInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Refund Amount (INR)
            </label>
            <input
              type="number"
              min={0}
              value={form.refundAmountInr}
              onChange={(e) => setForm((p) => ({ ...p, refundAmountInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Payment Status
            </label>
            <select
              value={form.paymentStatus}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  paymentStatus: e.target.value as TransactionPaymentStatus,
                }))
              }
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            >
              <option value="pending">pending</option>
              <option value="paid">paid</option>
              <option value="settled">settled</option>
              <option value="refunded">refunded</option>
              <option value="failed">failed</option>
            </select>
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Method &amp; Gateway
            </label>
            <input
              type="text"
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Gateway Tx ID
            </label>
            <input
              type="text"
              value={form.transactionId}
              onChange={(e) => setForm((p) => ({ ...p, transactionId: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isBusy}>
              Save Transaction
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-brand-border bg-brand-white">
        <table className="w-full min-w-195 text-left text-xs">
          <thead className="border-b border-brand-border bg-brand-offwhite text-[11px] uppercase text-brand-muted">
            <tr>
              <th className="p-3">Order / Date</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Net Billed</th>
              <th className="p-3">GST Sep.</th>
              <th className="p-3">Gateway / Ship</th>
              <th className="p-3">Refund</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {visibleTx.map((tx) => (
              <tr key={tx.id} className="hover:bg-brand-offwhite/40">
                <td className="p-3">
                  <p className="font-bold">{tx.orderNumber || 'Manual Entry'}</p>
                  <p className="text-[11px] text-brand-muted">
                    {new Date(tx.transactionDate).toLocaleDateString('en-IN')}
                  </p>
                </td>
                <td className="p-3">{tx.customerName || '—'}</td>
                <td className="p-3 font-semibold">{formatPrice(tx.netAmountInr)}</td>
                <td className="p-3 text-brand-muted">{formatPrice(tx.gstAmountInr)}</td>
                <td className="p-3 text-brand-muted">
                  {formatPrice(tx.gatewayFeeInr)} / {formatPrice(tx.shippingCostInr)}
                </td>
                <td className="p-3">{formatPrice(tx.refundAmountInr)}</td>
                <td className="p-3">
                  <Badge tone={tx.paymentStatus === 'settled' ? 'dark' : 'outline'}>
                    {tx.paymentStatus}
                  </Badge>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => openEdit(tx)}
                    aria-label={`Edit transaction ${tx.orderNumber}`}
                    className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {visibleTx.length === 0 && (
              <tr>
                <td colSpan={8} className="p-6 text-center text-brand-muted">
                  No ledger entries yet. Click &ldquo;Sync Orders&rdquo; to populate storefront
                  orders or add a transaction manually.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ExpensesManagerPanel({ snapshot, onRefresh, onError, onNotice }: PanelCommonProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SaveExpenseInput>(EMPTY_EXPENSE);
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [isBusy, setIsBusy] = useState(false);

  const visibleExpenses = snapshot.expenses.filter((e) =>
    catFilter === 'all' ? true : e.category === catFilter
  );

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsBusy(true);
    try {
      const path = await uploadFinanceReceipt(file);
      setForm((p) => ({ ...p, receiptUrl: path }));
      onNotice('Receipt uploaded to private finance bucket.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setIsBusy(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      onError('Expense title is required.');
      return;
    }
    setIsBusy(true);
    try {
      await saveExpense(form);
      setFormOpen(false);
      setForm(EMPTY_EXPENSE);
      onNotice('Expense saved and audit-logged.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (exp: ExpenseRecord) => {
    if (!window.confirm(`Delete expense "${exp.title}"?`)) return;
    setIsBusy(true);
    try {
      await deleteExpense(exp.id);
      onNotice('Expense deleted (logged in immutable audit trail).');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete expense.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenReceipt = async (pathOrUrl: string) => {
    try {
      const signed = await getFinanceReceiptSignedUrl(pathOrUrl);
      window.open(signed, '_blank', 'noopener,noreferrer');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open receipt.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | ExpenseCategory)}
          aria-label="Filter expenses by category"
          className="rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-xs font-medium"
        >
          <option value="all">All 8 Expense Categories</option>
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setForm(EMPTY_EXPENSE);
            setFormOpen(true);
          }}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Record Expense</span>
        </Button>
      </div>

      {formOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="grid grid-cols-1 gap-3 border border-brand-black bg-brand-white p-5 sm:grid-cols-2"
        >
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Expense Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              required
              placeholder="Meta Drop 09 Ad Campaign"
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm((p) => ({ ...p, category: e.target.value as ExpenseCategory }))
              }
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Amount (INR) *
            </label>
            <input
              type="number"
              min={0}
              value={form.amountInr}
              onChange={(e) => setForm((p) => ({ ...p, amountInr: Number(e.target.value) }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Date *
            </label>
            <input
              type="date"
              value={form.expenseDate}
              onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Vendor
            </label>
            <input
              type="text"
              value={form.vendor}
              onChange={(e) => setForm((p) => ({ ...p, vendor: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Payment Method
            </label>
            <input
              type="text"
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Description / Notes
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Private Receipt Attachment (Upload to finance-receipts or paste URL)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-brand-black px-3 py-1.5 text-[11px] font-bold uppercase hover:bg-brand-offwhite">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isBusy ? 'Uploading...' : 'Upload Receipt'}</span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => void handleReceiptUpload(e)}
                  className="sr-only"
                />
              </label>
              <input
                type="text"
                value={form.receiptUrl}
                onChange={(e) => setForm((p) => ({ ...p, receiptUrl: e.target.value }))}
                placeholder="receipts/... or https://..."
                className="min-w-0 flex-1 rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isBusy}>
              Save Expense
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-brand-border bg-brand-white">
        <table className="w-full min-w-180 text-left text-xs">
          <thead className="border-b border-brand-border bg-brand-offwhite text-[11px] uppercase text-brand-muted">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Expense &amp; Vendor</th>
              <th className="p-3">Category</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Receipt</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {visibleExpenses.map((exp) => (
              <tr key={exp.id}>
                <td className="p-3 text-brand-muted">{exp.expenseDate}</td>
                <td className="p-3">
                  <p className="font-bold">{exp.title}</p>
                  {exp.vendor && <p className="text-[11px] text-brand-muted">{exp.vendor}</p>}
                </td>
                <td className="p-3">
                  <Badge tone="outline">{exp.category}</Badge>
                </td>
                <td className="p-3 font-bold">{formatPrice(exp.amountInr)}</td>
                <td className="p-3">
                  {exp.receiptUrl ? (
                    <button
                      type="button"
                      onClick={() => void handleOpenReceipt(exp.receiptUrl)}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold underline"
                    >
                      <span>View</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-brand-muted">—</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Edit ${exp.title}`}
                      onClick={() => {
                        setForm({
                          id: exp.id,
                          title: exp.title,
                          category: exp.category,
                          amountInr: exp.amountInr,
                          expenseDate: exp.expenseDate,
                          vendor: exp.vendor,
                          description: exp.description,
                          paymentMethod: exp.paymentMethod,
                          receiptUrl: exp.receiptUrl,
                        });
                        setFormOpen(true);
                      }}
                      className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${exp.title}`}
                      onClick={() => void handleDelete(exp)}
                      className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {visibleExpenses.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-brand-muted">
                  No expenses recorded for this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InventoryValuationPanel({
  snapshot,
  rows,
  onRefresh,
  onError,
  onNotice,
}: PanelCommonProps & { rows: InventoryValuationRow[] }) {
  const [editingRow, setEditingRow] = useState<InventoryValuationRow | null>(null);
  const [costPrice, setCostPrice] = useState(0);
  const [packagingCost, setPackagingCost] = useState(0);
  const [gstRate, setGstRate] = useState(0);
  const [hsnCode, setHsnCode] = useState('');
  const [taxCategory, setTaxCategory] = useState('');
  const [taxInclusive, setTaxInclusive] = useState(true);
  const [movementProductId, setMovementProductId] = useState(snapshot.products[0]?.id ?? '');
  const [movementDelta, setMovementDelta] = useState(0);
  const [movementReason, setMovementReason] =
    useState<InventoryMovementRecord['reason']>('restock');
  const [movementNotes, setMovementNotes] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const openCostEditor = (row: InventoryValuationRow) => {
    setEditingRow(row);
    setCostPrice(row.costPriceInr);
    setPackagingCost(row.packagingCostInr);
    setGstRate(row.gstRatePercent);
    setHsnCode(row.hsnCode);
    setTaxCategory(row.taxCategory);
    setTaxInclusive(row.taxInclusive);
  };

  const handleSaveCost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setIsBusy(true);
    try {
      await upsertProductCost({
        productId: editingRow.productId,
        costPriceInr: costPrice,
        packagingCostInr: packagingCost,
        gstRatePercent: gstRate,
        hsnCode,
        taxCategory,
        taxInclusive,
      });
      setEditingRow(null);
      onNotice(`Saved cost, HSN & GST basis for ${editingRow.productName}.`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update product cost.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementProductId || movementDelta === 0) {
      onError('Select a product and non-zero quantity change.');
      return;
    }
    setIsBusy(true);
    try {
      await recordInventoryMovement({
        productId: movementProductId,
        variantId: null,
        quantityDelta: movementDelta,
        reason: movementReason,
        referenceId: '',
        notes: movementNotes,
      });
      setMovementDelta(0);
      setMovementNotes('');
      onNotice('Recorded stock movement in ledger.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to record movement.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {editingRow && (
        <form
          onSubmit={(e) => void handleSaveCost(e)}
          className="grid grid-cols-1 gap-3 border border-brand-black bg-brand-white p-5 sm:grid-cols-4"
        >
          <div className="sm:col-span-4">
            <h3 className="font-display text-xs font-extrabold uppercase">
              Edit Cost Basis — {editingRow.productName}
            </h3>
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Manufacturing Cost (INR)
            </label>
            <input
              type="number"
              min={0}
              value={costPrice}
              onChange={(e) => setCostPrice(Number(e.target.value))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Packaging Cost (INR)
            </label>
            <input
              type="number"
              min={0}
              value={packagingCost}
              onChange={(e) => setPackagingCost(Number(e.target.value))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              GST Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={28}
              step="0.5"
              value={gstRate}
              onChange={(e) => setGstRate(Number(e.target.value))}
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              HSN / SAC Code
            </label>
            <input
              type="text"
              value={hsnCode}
              onChange={(e) => setHsnCode(e.target.value)}
              placeholder="e.g. 6109"
              className="w-full rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="font-display mb-1 block text-[11px] font-bold uppercase">
              Tax Category
            </label>
            <select
              value={taxCategory}
              onChange={(e) => {
                const chosen = e.target.value;
                setTaxCategory(chosen);
                const catRule = snapshot.financeSettings?.taxCategories.find(
                  (c) => c.name === chosen
                );
                if (catRule) {
                  setGstRate(catRule.gstRatePercent);
                  if (catRule.hsnOrSac) setHsnCode(catRule.hsnOrSac);
                  setTaxInclusive(catRule.taxInclusive);
                }
              }}
              className="w-full rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            >
              <option value="">Manual / Default</option>
              {(snapshot.financeSettings?.taxCategories ?? []).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.gstRatePercent}%)
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 pb-1.5 text-xs font-semibold">
              <input
                type="checkbox"
                checked={taxInclusive}
                onChange={(e) => setTaxInclusive(e.target.checked)}
                className="accent-brand-black"
              />
              <span>Catalog Price Includes GST</span>
            </label>
          </div>
          <div className="flex items-end justify-end gap-2 sm:col-span-2">
            <Button variant="outline" size="sm" onClick={() => setEditingRow(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isBusy}>
              Save Cost
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-brand-border bg-brand-white">
        <table className="w-full min-w-195 text-left text-xs">
          <thead className="border-b border-brand-border bg-brand-offwhite text-[11px] uppercase text-brand-muted">
            <tr>
              <th className="p-3">Product / SKU</th>
              <th className="p-3">Stock</th>
              <th className="p-3">Unit Cost + Pkg</th>
              <th className="p-3">HSN / Tax</th>
              <th className="p-3">Stock Cost Value</th>
              <th className="p-3">Retail Value</th>
              <th className="p-3">Est. Margin</th>
              <th className="p-3 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {rows.map((row) => (
              <tr key={row.productId}>
                <td className="p-3">
                  <p className="font-bold">{row.productName}</p>
                  <p className="text-[11px] text-brand-muted">{row.sku}</p>
                </td>
                <td className="p-3">{row.totalStock}</td>
                <td className="p-3">
                  {row.hasConfiguredCost ? (
                    `${formatPrice(row.costPriceInr)} + ${formatPrice(row.packagingCostInr)}`
                  ) : (
                    <span className="text-amber-700">Cost not configured</span>
                  )}
                </td>
                <td className="p-3">
                  <div>
                    {row.gstRatePercent}% ({row.taxInclusive ? 'Incl.' : 'Excl.'})
                  </div>
                  {row.hsnCode && (
                    <div className="font-mono text-[10px] text-brand-muted">HSN {row.hsnCode}</div>
                  )}
                </td>
                <td className="p-3 font-semibold">{formatPrice(row.inventoryCostValueInr)}</td>
                <td className="p-3">{formatPrice(row.potentialRetailValueInr)}</td>
                <td className="p-3">
                  {row.hasConfiguredCost ? `${row.estimatedMarginPercent}%` : '—'}
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => openCostEditor(row)}
                    className="font-display cursor-pointer text-[11px] font-bold uppercase underline"
                  >
                    Configure
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Inventory Movement Log */}
      <section className="space-y-4 border border-brand-border bg-brand-white p-5">
        <h3 className="font-display text-xs font-extrabold uppercase">
          Stock Movement Log ({snapshot.inventoryMovements.length})
        </h3>
        <form
          onSubmit={(e) => void handleAddMovement(e)}
          className="grid grid-cols-1 gap-3 border border-brand-border bg-brand-offwhite p-4 sm:grid-cols-4"
        >
          <select
            value={movementProductId}
            onChange={(e) => setMovementProductId(e.target.value)}
            aria-label="Product for stock movement"
            className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          >
            {snapshot.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={movementReason}
            onChange={(e) => setMovementReason(e.target.value as InventoryMovementRecord['reason'])}
            aria-label="Movement reason"
            className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          >
            <option value="restock">restock</option>
            <option value="sale">sale</option>
            <option value="return">return</option>
            <option value="adjustment">adjustment</option>
            <option value="damage">damage</option>
          </select>
          <input
            type="number"
            value={movementDelta}
            onChange={(e) => setMovementDelta(Number(e.target.value))}
            placeholder="Qty delta (+20 / -2)"
            className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={movementNotes}
              onChange={(e) => setMovementNotes(e.target.value)}
              placeholder="Notes"
              className="min-w-0 flex-1 rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
            />
            <Button type="submit" variant="primary" size="sm" disabled={isBusy}>
              Log
            </Button>
          </div>
        </form>

        <div className="max-h-64 overflow-y-auto divide-y divide-brand-border text-xs">
          {snapshot.inventoryMovements.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-2">
              <div>
                <span className="font-bold uppercase">{m.reason}</span>{' '}
                <span className="text-brand-muted">
                  ({m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} units)
                </span>
                {m.notes && <p className="text-[11px] text-brand-muted">{m.notes}</p>}
              </div>
              <span className="text-[11px] text-brand-muted">
                {new Date(m.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
          {snapshot.inventoryMovements.length === 0 && (
            <p className="py-4 text-center text-brand-muted">No inventory movements logged yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
