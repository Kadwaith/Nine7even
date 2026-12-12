import { Download, FileSpreadsheet, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  type ComputedFinanceMetrics,
  EXPENSE_CATEGORIES,
  type FinanceSnapshot,
  recordRoyaltyPayment,
} from '@/services/financeService';
import { downloadCsvReport, downloadExcelReport } from '@/utils/exportReports';
import { formatCurrencyInr as formatPrice } from '@/utils/format';

export function ProfitAndLossPanel({ metrics }: { metrics: ComputedFinanceMetrics }) {
  return (
    <div className="space-y-6">
      <div className="border border-brand-border bg-brand-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
          <div>
            <h2 className="font-display text-base font-black uppercase">
              Profit &amp; Loss Statement (GST Liability Separated)
            </h2>
            <p className="text-xs text-brand-muted">
              GST collected is tracked as a tax liability and excluded from revenue and net profit.
            </p>
          </div>
          <Badge tone={metrics.netProfitInr >= 0 ? 'dark' : 'outline'}>
            {metrics.netProfitInr >= 0 ? 'NET PROFITABLE' : 'NET LOSS'}
          </Badge>
        </div>

        <dl className="mt-4 divide-y divide-brand-border text-sm">
          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">Gross Billed Sales</dt>
            <dd className="font-semibold">{formatPrice(metrics.grossSalesInr)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">Less: Refunds &amp; Cancelled Orders</dt>
            <dd className="text-brand-muted">-{formatPrice(metrics.refundsAndCancelledInr)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="font-medium text-brand-black">
              GST Output Collected ({formatPrice(metrics.gstCollectedInr)}) Less Credit Notes (
              {formatPrice(metrics.gstCreditedInr)})
            </dt>
            <dd className="font-semibold text-amber-800">
              {formatPrice(metrics.gstPayableLiabilityInr)} Net Liability
            </dd>
          </div>
          <div className="flex justify-between bg-brand-offwhite px-2 py-3 font-bold">
            <dt>Net Sales Revenue (Excl. GST)</dt>
            <dd>{formatPrice(metrics.netSalesExclGstInr)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">
              Less: Cost of Goods Sold (Product + Packaging Cost)
            </dt>
            <dd className="text-brand-muted">-{formatPrice(metrics.cogsInr)}</dd>
          </div>
          <div className="flex justify-between bg-brand-offwhite px-2 py-3 font-bold">
            <dt>Gross Profit</dt>
            <dd>{formatPrice(metrics.grossProfitInr)}</dd>
          </div>

          {EXPENSE_CATEGORIES.map((category) => (
            <div key={category} className="flex justify-between py-2 text-xs">
              <dt className="pl-4 text-brand-muted">Expense — {category}</dt>
              <dd>-{formatPrice(metrics.expenseByCategory[category] ?? 0)}</dd>
            </div>
          ))}

          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">Less: Payment Gateway Fees</dt>
            <dd>-{formatPrice(metrics.gatewayFeesInr)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">Less: Shipping &amp; Fulfillment Charges</dt>
            <dd>-{formatPrice(metrics.shippingCostsInr)}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-brand-muted">Less: Creator Royalties Accrued (Per Agreement)</dt>
            <dd>-{formatPrice(metrics.creatorRoyaltiesAccruedInr)}</dd>
          </div>

          <div className="flex justify-between bg-brand-black px-4 py-4 font-display text-base font-black uppercase text-brand-white">
            <dt>Net Operating Profit / Loss</dt>
            <dd>{formatPrice(metrics.netProfitInr)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

export function RoyaltiesAccountingPanel({
  snapshot,
  metrics,
  onRefresh,
  onError,
  onNotice,
}: {
  snapshot: FinanceSnapshot;
  metrics: ComputedFinanceMetrics;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}) {
  const [creatorUserId, setCreatorUserId] = useState(
    metrics.creatorStandings[0]?.creatorUserId ?? ''
  );
  const [amountInr, setAmountInr] = useState(0);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer / NEFT');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCreator = creatorUserId || metrics.creatorStandings[0]?.creatorUserId;
    if (!targetCreator || amountInr <= 0) {
      onError('Select a creator and enter a positive payout amount.');
      return;
    }
    setIsBusy(true);
    try {
      await recordRoyaltyPayment({
        creatorUserId: targetCreator,
        amountInr,
        paymentDate,
        paymentMethod,
        referenceNumber,
        notes,
      });
      setAmountInr(0);
      setReferenceNumber('');
      setNotes('');
      onNotice('Recorded creator royalty payout and logged audit entry.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to record royalty payment.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto border border-brand-border bg-brand-white">
        <table className="w-full min-w-190 text-left text-xs">
          <thead className="border-b border-brand-border bg-brand-offwhite text-[11px] uppercase text-brand-muted">
            <tr>
              <th className="p-3">Creator</th>
              <th className="p-3">Agreement Rates</th>
              <th className="p-3">Eligible Units</th>
              <th className="p-3">Eligible Sales</th>
              <th className="p-3">Accrued</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Outstanding</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-border">
            {metrics.creatorStandings.map((row) => (
              <tr key={row.creatorUserId}>
                <td className="p-3">
                  <p className="font-bold">{row.creatorName}</p>
                  <p className="text-[11px] text-brand-muted">{row.creatorHandle}</p>
                </td>
                <td className="p-3">{row.weightedRateLabel}</td>
                <td className="p-3">{row.eligibleUnitsSold}</td>
                <td className="p-3">{formatPrice(row.eligibleSalesInr)}</td>
                <td className="p-3 font-semibold">{formatPrice(row.accruedRoyaltyInr)}</td>
                <td className="p-3 text-brand-muted">{formatPrice(row.paidRoyaltyInr)}</td>
                <td className="p-3 font-bold">{formatPrice(row.outstandingRoyaltyInr)}</td>
              </tr>
            ))}
            {metrics.creatorStandings.length === 0 && (
              <tr>
                <td colSpan={7} className="p-6 text-center text-brand-muted">
                  No active creator royalty agreements yet. Configure agreements per product in
                  Admin → Collective.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Record Payout */}
      <form
        onSubmit={(e) => void handleRecordPayout(e)}
        className="grid grid-cols-1 gap-3 border border-brand-border bg-brand-white p-5 sm:grid-cols-3"
      >
        <div className="sm:col-span-3">
          <h3 className="font-display text-xs font-extrabold uppercase">
            Record Creator Royalty Payout
          </h3>
        </div>
        <select
          value={creatorUserId || metrics.creatorStandings[0]?.creatorUserId || ''}
          onChange={(e) => setCreatorUserId(e.target.value)}
          aria-label="Creator for payout"
          className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
        >
          {metrics.creatorStandings.length === 0 ? (
            <option value="">No creators with agreements</option>
          ) : (
            metrics.creatorStandings.map((c) => (
              <option key={c.creatorUserId} value={c.creatorUserId}>
                {c.creatorName} (Due: {formatPrice(c.outstandingRoyaltyInr)})
              </option>
            ))
          )}
        </select>
        <input
          type="number"
          min={1}
          value={amountInr}
          onChange={(e) => setAmountInr(Number(e.target.value))}
          placeholder="Amount (INR)"
          className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
        />
        <input
          type="date"
          value={paymentDate}
          onChange={(e) => setPaymentDate(e.target.value)}
          className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
        />
        <input
          type="text"
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          placeholder="Method (NEFT / UPI)"
          className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
        />
        <input
          type="text"
          value={referenceNumber}
          onChange={(e) => setReferenceNumber(e.target.value)}
          placeholder="UTR / Reference ID"
          className="rounded-xs border border-brand-border px-2.5 py-1.5 text-xs"
        />
        <Button type="submit" variant="primary" size="sm" disabled={isBusy}>
          Record Payout
        </Button>
      </form>

      {/* Payout History */}
      <div className="border border-brand-border bg-brand-white p-5">
        <h3 className="font-display mb-3 text-xs font-extrabold uppercase">
          Payout History ({snapshot.royaltyPayments.length})
        </h3>
        <div className="divide-y divide-brand-border text-xs">
          {snapshot.royaltyPayments.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <p className="font-bold">{formatPrice(p.amountInr)}</p>
                <p className="text-[11px] text-brand-muted">
                  {p.paymentDate} · {p.paymentMethod}{' '}
                  {p.referenceNumber && `· Ref: ${p.referenceNumber}`}
                </p>
              </div>
              <span className="text-[11px] text-brand-muted">
                Creator {p.creatorUserId.slice(0, 8)}
              </span>
            </div>
          ))}
          {snapshot.royaltyPayments.length === 0 && (
            <p className="py-4 text-center text-brand-muted">No royalty payouts recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function FinanceReportsPanel({
  snapshot,
  metrics,
}: {
  snapshot: FinanceSnapshot;
  metrics: ComputedFinanceMetrics;
}) {
  const reports = [
    {
      id: 'monthly-sales',
      title: '1. Monthly Sales Report',
      description: 'Monthly gross sales, net revenue excl. GST, GST liability, COGS, and profit.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Month',
          'Gross Sales (INR)',
          'Net Sales Excl GST (INR)',
          'GST Collected (INR)',
          'COGS (INR)',
          'Operating Expenses (INR)',
          'Est Net Profit (INR)',
        ];
        const rows = metrics.monthlyTrends.map((m) => [
          m.monthKey,
          m.grossSalesInr,
          m.netSalesExclGstInr,
          m.gstCollectedInr,
          m.cogsInr,
          m.expensesInr,
          m.netProfitInr,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-monthly-sales', headers, rows);
        else downloadExcelReport('nine7even-monthly-sales', 'Monthly Sales', headers, rows);
      },
    },
    {
      id: 'expenses',
      title: '2. Expense Report',
      description: 'All categorized operating expenses with vendor, date, and method.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Date',
          'Title',
          'Category',
          'Amount (INR)',
          'Vendor',
          'Method',
          'Receipt',
        ];
        const rows = snapshot.expenses.map((e) => [
          e.expenseDate,
          e.title,
          e.category,
          e.amountInr,
          e.vendor,
          e.paymentMethod,
          e.receiptUrl,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-expenses', headers, rows);
        else downloadExcelReport('nine7even-expenses', 'Expenses', headers, rows);
      },
    },
    {
      id: 'pnl',
      title: '3. Profit & Loss Summary',
      description: 'Formal P&L line items with GST separated from operating revenue.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = ['Line Item', 'Amount (INR)'];
        const rows: [string, number][] = [
          ['Gross Sales', metrics.grossSalesInr],
          ['Refunds & Cancelled Orders', metrics.refundsAndCancelledInr],
          ['GST Collected (Liability)', metrics.gstPayableLiabilityInr],
          ['Net Sales Excl. GST', metrics.netSalesExclGstInr],
          ['Cost of Goods Sold (COGS)', metrics.cogsInr],
          ['Gross Profit', metrics.grossProfitInr],
          ['Operating Expenses', metrics.operatingExpensesInr],
          ['Gateway Fees', metrics.gatewayFeesInr],
          ['Shipping Costs', metrics.shippingCostsInr],
          ['Creator Royalties Accrued', metrics.creatorRoyaltiesAccruedInr],
          ['Net Operating Profit', metrics.netProfitInr],
        ];
        if (fmt === 'csv') downloadCsvReport('nine7even-profit-loss', headers, rows);
        else downloadExcelReport('nine7even-profit-loss', 'P&L Summary', headers, rows);
      },
    },
    {
      id: 'gst-tax',
      title: '4. GST / Tax Summary',
      description: 'Tax liability separated from revenue across months and SKUs.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Month',
          'Gross Sales (INR)',
          'Taxable Value Excl GST (INR)',
          'GST Payable (INR)',
        ];
        const rows = metrics.monthlyTrends.map((m) => [
          m.monthKey,
          m.grossSalesInr,
          m.netSalesExclGstInr,
          m.gstCollectedInr,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-gst-summary', headers, rows);
        else downloadExcelReport('nine7even-gst-summary', 'GST Summary', headers, rows);
      },
    },
    {
      id: 'inventory-valuation',
      title: '5. Inventory Valuation Report',
      description: 'Stock quantities, configured unit + packaging cost, retail value, and margin.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Product',
          'SKU',
          'Stock',
          'Cost (INR)',
          'Packaging (INR)',
          'GST %',
          'Stock Cost Value (INR)',
          'Potential Retail Value (INR)',
          'Margin %',
        ];
        const rows = metrics.inventoryValuation.map((r) => [
          r.productName,
          r.sku,
          r.totalStock,
          r.costPriceInr,
          r.packagingCostInr,
          r.gstRatePercent,
          r.inventoryCostValueInr,
          r.potentialRetailValueInr,
          r.estimatedMarginPercent,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-inventory-valuation', headers, rows);
        else
          downloadExcelReport(
            'nine7even-inventory-valuation',
            'Inventory Valuation',
            headers,
            rows
          );
      },
    },
    {
      id: 'creator-royalties',
      title: '6. Creator Royalty Report',
      description: 'Per-agreement rates, eligible units/sales, accrued, paid, and outstanding.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Creator',
          'Handle',
          'Agreement Rates',
          'Eligible Units',
          'Eligible Sales (INR)',
          'Accrued (INR)',
          'Paid (INR)',
          'Outstanding (INR)',
        ];
        const rows = metrics.creatorStandings.map((c) => [
          c.creatorName,
          c.creatorHandle,
          c.weightedRateLabel,
          c.eligibleUnitsSold,
          c.eligibleSalesInr,
          c.accruedRoyaltyInr,
          c.paidRoyaltyInr,
          c.outstandingRoyaltyInr,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-creator-royalties', headers, rows);
        else downloadExcelReport('nine7even-creator-royalties', 'Creator Royalties', headers, rows);
      },
    },
    {
      id: 'transactions',
      title: '7. Financial Transactions Ledger',
      description: 'Itemized order payments, GST, gateway fees, shipping, refunds, and status.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Date',
          'Order Number',
          'Customer',
          'Gross (INR)',
          'GST (INR)',
          'Net (INR)',
          'Gateway Fee (INR)',
          'Shipping (INR)',
          'Refund (INR)',
          'Status',
        ];
        const rows = snapshot.transactions.map((t) => [
          t.transactionDate,
          t.orderNumber,
          t.customerName,
          t.grossAmountInr,
          t.gstAmountInr,
          t.netAmountInr,
          t.gatewayFeeInr,
          t.shippingCostInr,
          t.refundAmountInr,
          t.paymentStatus,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-transactions', headers, rows);
        else downloadExcelReport('nine7even-transactions', 'Transactions', headers, rows);
      },
    },
    {
      id: 'audit-log',
      title: '8. Immutable Audit Log Report',
      description:
        'Tamper-resistant audit trail of every expense, cost, transaction, and payout edit.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = ['Timestamp', 'Actor', 'Action', 'Entity', 'Entity ID', 'Summary'];
        const rows = snapshot.auditLogs.map((a) => [
          a.createdAt,
          a.actorEmail,
          a.action,
          a.entityType,
          a.entityId,
          a.summary,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-audit-log', headers, rows);
        else downloadExcelReport('nine7even-audit-log', 'Audit Log', headers, rows);
      },
    },
    {
      id: 'gst-invoice-register',
      title: '9. GST Invoices & Credit Notes Register',
      description: 'Official tax invoices and credit notes with buyer GSTIN, CGST, SGST, and IGST.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'Invoice Number',
          'Type',
          'Issue Date',
          'Order Ref',
          'Buyer Name',
          'Buyer GSTIN',
          'Place of Supply',
          'Supply Type',
          'Taxable (INR)',
          'CGST (INR)',
          'SGST (INR)',
          'IGST (INR)',
          'Total Tax (INR)',
          'Grand Total (INR)',
          'Status',
        ];
        const rows = snapshot.gstInvoices.map((inv) => [
          inv.invoiceNumber,
          inv.invoiceType,
          inv.issueDate,
          inv.orderNumber,
          inv.customerName,
          inv.customerGstin,
          `${inv.placeOfSupplyState} (${inv.placeOfSupplyCode})`,
          inv.supplyType,
          inv.taxableValueTotalInr,
          inv.cgstTotalInr,
          inv.sgstTotalInr,
          inv.igstTotalInr,
          inv.taxTotalInr,
          inv.grandTotalInr,
          inv.status,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-gst-invoice-register', headers, rows);
        else
          downloadExcelReport(
            'nine7even-gst-invoice-register',
            'GST Invoice Register',
            headers,
            rows
          );
      },
    },
    {
      id: 'hsn-summary',
      title: '10. HSN / SAC Tax Summary',
      description: 'Net taxable value and CGST/SGST/IGST aggregated per HSN/SAC code and GST slab.',
      run: (fmt: 'csv' | 'xls') => {
        const headers = [
          'HSN / SAC',
          'GST Rate %',
          'Net Taxable Value (INR)',
          'CGST (INR)',
          'SGST (INR)',
          'IGST (INR)',
          'Total Tax (INR)',
        ];
        const rows = metrics.hsnSummary.map((h) => [
          h.hsnSac,
          h.gstRatePercent,
          h.taxableValueInr,
          h.cgstInr,
          h.sgstInr,
          h.igstInr,
          h.taxTotalInr,
        ]);
        if (fmt === 'csv') downloadCsvReport('nine7even-hsn-summary', headers, rows);
        else downloadExcelReport('nine7even-hsn-summary', 'HSN Tax Summary', headers, rows);
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {reports.map((report) => (
          <div
            key={report.id}
            className="flex flex-col justify-between gap-4 border border-brand-border bg-brand-white p-5"
          >
            <div className="space-y-1">
              <h3 className="font-display text-xs font-extrabold uppercase">{report.title}</h3>
              <p className="text-xs text-brand-muted">{report.description}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => report.run('csv')}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </Button>
              <Button variant="primary" size="sm" onClick={() => report.run('xls')}>
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export Excel (.xls)</span>
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Live HSN / SAC GST Liability Breakdown */}
      <div className="overflow-x-auto border border-brand-border bg-brand-white">
        <div className="border-b border-brand-border px-5 py-3">
          <h3 className="font-display text-xs font-extrabold uppercase">
            HSN / SAC GST Summary (Issued Invoices Net of Credit Notes)
          </h3>
        </div>
        {metrics.hsnSummary.length === 0 ? (
          <p className="p-5 text-xs text-brand-muted">
            No issued GST Tax Invoices in the selected range yet.
          </p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-brand-border bg-brand-offwhite font-display text-[10px] font-bold uppercase text-brand-muted">
                <th className="p-3">HSN / SAC</th>
                <th className="p-3 text-right">Rate %</th>
                <th className="p-3 text-right">Net Taxable</th>
                <th className="p-3 text-right">CGST</th>
                <th className="p-3 text-right">SGST</th>
                <th className="p-3 text-right">IGST</th>
                <th className="p-3 text-right">Net Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border tabular-nums">
              {metrics.hsnSummary.map((h) => (
                <tr key={`${h.hsnSac}-${h.gstRatePercent}`}>
                  <td className="p-3 font-mono font-bold">{h.hsnSac}</td>
                  <td className="p-3 text-right">{h.gstRatePercent}%</td>
                  <td className="p-3 text-right">{formatPrice(h.taxableValueInr)}</td>
                  <td className="p-3 text-right">{formatPrice(h.cgstInr)}</td>
                  <td className="p-3 text-right">{formatPrice(h.sgstInr)}</td>
                  <td className="p-3 text-right">{formatPrice(h.igstInr)}</td>
                  <td className="p-3 text-right font-bold">{formatPrice(h.taxTotalInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AuditLogViewerPanel({ snapshot }: { snapshot: FinanceSnapshot }) {
  return (
    <div className="border border-brand-border bg-brand-white">
      <div className="flex items-center gap-2 border-b border-brand-border bg-brand-offwhite px-4 py-3 text-xs">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <span className="font-display font-extrabold uppercase">
          Immutable Financial Audit Trail ({snapshot.auditLogs.length} events)
        </span>
      </div>
      <div className="divide-y divide-brand-border text-xs">
        {snapshot.auditLogs.map((log) => (
          <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Badge tone="outline">{log.action}</Badge>
                <span className="font-bold">{log.entityType}</span>
                <span className="text-[11px] text-brand-muted">{log.entityId}</span>
              </div>
              <p className="text-brand-muted">
                Actor: {log.actorEmail || log.actorUserId || 'System'} · {log.summary}
              </p>
            </div>
            <span className="text-[11px] text-brand-muted">
              {new Date(log.createdAt).toLocaleString('en-IN')}
            </span>
          </div>
        ))}
        {snapshot.auditLogs.length === 0 && (
          <p className="p-6 text-center text-brand-muted">
            No audit events recorded yet. Any insert, edit, or delete on finance tables records an
            immutable row here via PostgreSQL triggers.
          </p>
        )}
      </div>
    </div>
  );
}
