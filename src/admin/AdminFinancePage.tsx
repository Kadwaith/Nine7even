import { AlertTriangle, IndianRupee, Lock, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  type FinanceDatePreset,
  type FinanceDateRange,
  type FinanceSnapshot,
  EXPENSE_CATEGORIES,
  computeFinanceMetrics,
  fetchFinanceSnapshot,
} from '@/services/financeService';
import { formatCurrencyInr as formatPrice } from '@/utils/format';
import {
  ExpensesManagerPanel,
  InventoryValuationPanel,
  TransactionsLedgerPanel,
} from './finance/FinanceLedgerPanels';
import {
  AuditLogViewerPanel,
  FinanceReportsPanel,
  ProfitAndLossPanel,
  RoyaltiesAccountingPanel,
} from './finance/FinanceRoyaltiesAndReports';
import { FinanceGstInvoicesPanel } from './finance/FinanceGstInvoicesPanel';
import { FinanceGstSettingsPanel } from './finance/FinanceGstSettingsPanel';

type FinanceTab =
  | 'overview'
  | 'pnl'
  | 'transactions'
  | 'expenses'
  | 'inventory'
  | 'royalties'
  | 'gst-invoices'
  | 'gst-settings'
  | 'reports'
  | 'audit';

export function AdminFinancePage() {
  const { user, refreshCommunityProfile } = useCustomerAuth();
  const [snapshot, setSnapshot] = useState<FinanceSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<FinanceTab>('overview');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<FinanceDateRange>({
    preset: 'month',
    startDate: '',
    endDate: '',
  });

  const loadFinance = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchFinanceSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load finance data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchFinanceSnapshot()
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load finance data.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const metrics = useMemo(
    () => (snapshot ? computeFinanceMetrics(snapshot, dateRange) : null),
    [snapshot, dateRange]
  );

  if (isLoading && !snapshot) {
    return (
      <div className="border border-brand-border bg-brand-white p-10 text-center text-xs uppercase tracking-[0.16em] text-brand-muted">
        Verifying Finance Admin Permissions &amp; Ledger...
      </div>
    );
  }

  if (snapshot?.migrationPending) {
    return (
      <div className="space-y-4 border border-amber-400 bg-amber-50 p-6 text-xs text-amber-950">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <h1 className="font-display text-sm font-black uppercase">
              Finance Schema Migration Required
            </h1>
            <p>
              Run <code>supabase/migrations_master_v2.sql</code> in the Supabase SQL Editor to
              create <code>finance_admins</code>, <code>expenses</code>,{' '}
              <code>financial_transactions</code>, <code>product_costs</code>,{' '}
              <code>creator_royalties</code>, and <code>financial_audit_logs</code>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (snapshot && !snapshot.isFinanceAdmin) {
    return (
      <div className="mx-auto max-w-2xl space-y-5 border border-brand-black bg-brand-white p-8">
        <div className="flex items-center gap-3">
          <Lock className="h-6 w-6" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-brand-muted">
              Strict Finance RBAC Guard
            </p>
            <h1 className="font-display text-xl font-black uppercase">
              Finance Admin Authorization Required
            </h1>
          </div>
        </div>

        <p className="text-sm text-brand-muted">
          Finance access is intentionally isolated from general storefront content administration.
          To authorize your current admin account for Finance &amp; Accounting, run this SQL once in
          the Supabase SQL Editor:
        </p>

        <pre className="overflow-x-auto border border-brand-border bg-brand-offwhite p-4 text-xs">
          {`INSERT INTO public.finance_admins (user_id, email)
VALUES ('${user?.id ?? '<YOUR_AUTH_USER_UUID>'}', '${user?.email ?? 'owner@nine7even.in'}')
ON CONFLICT (user_id) DO NOTHING;`}
        </pre>

        <div className="flex gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              void refreshCommunityProfile();
              void loadFinance();
            }}
          >
            Re-check Finance Permission
          </Button>
        </div>
      </div>
    );
  }

  if (!snapshot || !metrics) return null;

  const maxTrendSale = Math.max(
    1,
    ...metrics.monthlyTrends.map((m) => Math.max(m.grossSalesInr, m.expensesInr))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-brand-muted">
            Accounting &amp; Treasury
          </p>
          <h1 className="font-display flex items-center gap-2 text-2xl font-black uppercase tracking-tight">
            <IndianRupee className="h-6 w-6" aria-hidden="true" />
            <span>Finance &amp; Royalties CMS</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['today', 'week', 'month', 'year', 'all', 'custom'] as FinanceDatePreset[]).map(
            (preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDateRange((prev) => ({ ...prev, preset }))}
                className={`font-display cursor-pointer rounded-xs border px-2.5 py-1.5 text-[11px] font-bold uppercase ${
                  dateRange.preset === preset
                    ? 'border-brand-black bg-brand-black text-brand-white'
                    : 'border-brand-border bg-brand-white text-brand-muted hover:text-brand-black'
                }`}
              >
                {preset}
              </button>
            )
          )}
          <Button variant="outline" size="sm" onClick={() => void loadFinance()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {dateRange.preset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 border border-brand-border bg-brand-white p-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="font-bold uppercase">From</span>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange((p) => ({ ...p, startDate: e.target.value }))}
              className="rounded-xs border border-brand-border px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="font-bold uppercase">To</span>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange((p) => ({ ...p, endDate: e.target.value }))}
              className="rounded-xs border border-brand-border px-2 py-1"
            />
          </label>
        </div>
      )}

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-3 text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="border border-emerald-500 bg-emerald-50 p-3 text-xs text-emerald-950"
        >
          {notice}
        </div>
      )}

      {/* Tab Bar */}
      <nav aria-label="Finance module sections" className="no-scrollbar flex gap-2 overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'gst-invoices', label: `GST Invoices (${snapshot.gstInvoices.length})` },
            { id: 'gst-settings', label: 'GST Settings' },
            { id: 'transactions', label: `Transactions (${snapshot.transactions.length})` },
            { id: 'expenses', label: `Expenses (${snapshot.expenses.length})` },
            { id: 'inventory', label: 'Inventory & HSN' },
            { id: 'royalties', label: 'Creator Royalties' },
            { id: 'reports', label: '10 Export Reports' },
            { id: 'audit', label: `Audit Log (${snapshot.auditLogs.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`font-display shrink-0 cursor-pointer rounded-xs border px-3 py-2 text-xs font-bold uppercase ${
              activeTab === tab.id
                ? 'border-brand-black bg-brand-black text-brand-white'
                : 'border-brand-border bg-brand-white text-brand-muted hover:text-brand-black'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {metrics.uncostedProductSalesCount > 0 && (
            <div className="flex items-start gap-2 border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {metrics.uncostedProductSalesCount} sold product(s) do not have a manufacturing cost
                configured yet. Configure unit costs in &ldquo;Inventory &amp; HSN&rdquo; for
                accurate COGS &amp; Net Profit.
              </span>
            </div>
          )}

          {metrics.unconfiguredGstSalesCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
              <span>
                {metrics.unconfiguredGstSalesCount} sold product(s) have no GST slab or business
                fallback rate configured (computed as 0% until configured).
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('gst-settings')}
                className="font-display cursor-pointer font-bold uppercase underline"
              >
                Configure GST Settings
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-brand-border bg-brand-white p-5">
              <p className="text-[11px] font-bold uppercase text-brand-muted">
                Gross Sales / Net Excl. GST
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatPrice(metrics.grossSalesInr)}
              </p>
              <p className="mt-1 text-xs text-brand-muted">
                Net Revenue: {formatPrice(metrics.netSalesExclGstInr)}
              </p>
            </div>

            <div className="border border-brand-border bg-brand-white p-5">
              <p className="text-[11px] font-bold uppercase text-brand-muted">
                Net Profit (After COGS &amp; Exp)
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatPrice(metrics.netProfitInr)}
              </p>
              <p className="mt-1 text-xs text-brand-muted">
                Gross Profit: {formatPrice(metrics.grossProfitInr)} · COGS:{' '}
                {formatPrice(metrics.cogsInr)}
              </p>
            </div>

            <div className="border border-amber-300 bg-amber-50/70 p-5">
              <p className="text-[11px] font-bold uppercase text-amber-900">
                Net GST Liability (Output − Credit Notes)
              </p>
              <p className="font-display mt-2 text-2xl font-black text-amber-950">
                {formatPrice(metrics.gstPayableLiabilityInr)}
              </p>
              <p className="mt-1 text-xs text-amber-900">
                Output: {formatPrice(metrics.gstCollectedInr)} · Credited:{' '}
                {formatPrice(metrics.gstCreditedInr)}
              </p>
            </div>

            <div className="border border-brand-border bg-brand-white p-5">
              <p className="text-[11px] font-bold uppercase text-brand-muted">
                Royalties Owed &amp; Inventory Cost
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatPrice(metrics.creatorRoyaltiesOutstandingInr)}
              </p>
              <p className="mt-1 text-xs text-brand-muted">
                Stock Cost Value: {formatPrice(metrics.totalInventoryCostValueInr)}
              </p>
            </div>
          </div>

          {/* Secondary Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="border border-brand-border bg-brand-white p-4 text-xs">
              <span className="text-brand-muted uppercase">Collected Payments</span>
              <p className="mt-1 text-base font-bold">
                {formatPrice(metrics.collectedPaymentsInr)}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-4 text-xs">
              <span className="text-brand-muted uppercase">Pending Payments</span>
              <p className="mt-1 text-base font-bold">{formatPrice(metrics.pendingPaymentsInr)}</p>
            </div>
            <div className="border border-brand-border bg-brand-white p-4 text-xs">
              <span className="text-brand-muted uppercase">Shipping Billed</span>
              <p className="mt-1 text-base font-bold">
                {formatPrice(metrics.shippingCollectedInr)}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-4 text-xs">
              <span className="text-brand-muted uppercase">Operating Expenses</span>
              <p className="mt-1 text-base font-bold">
                {formatPrice(metrics.operatingExpensesInr)}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-4 text-xs">
              <span className="text-brand-muted uppercase">Refunds &amp; Cancelled</span>
              <p className="mt-1 text-base font-bold">
                {formatPrice(metrics.refundsAndCancelledInr)}
              </p>
            </div>
          </div>

          {/* Monthly Trend Visual + Category Spend */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="border border-brand-border bg-brand-white p-5">
              <h2 className="font-display mb-4 text-xs font-extrabold uppercase">
                Monthly Revenue vs Expenses Trend
              </h2>
              {metrics.monthlyTrends.length === 0 ? (
                <p className="py-8 text-center text-xs text-brand-muted">
                  No revenue or expense entries inside the selected date filter.
                </p>
              ) : (
                <div className="space-y-3">
                  {metrics.monthlyTrends.map((m) => (
                    <div key={m.monthKey} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold">{m.label}</span>
                        <span className="text-brand-muted">
                          Sales {formatPrice(m.grossSalesInr)} · Exp {formatPrice(m.expensesInr)}
                        </span>
                      </div>
                      <div className="flex h-3 w-full gap-1 bg-brand-offwhite">
                        <div
                          className="h-full bg-brand-black"
                          style={{
                            width: `${Math.max(2, Math.round((m.grossSalesInr / maxTrendSale) * 100))}%`,
                          }}
                          title={`Gross Sales ${formatPrice(m.grossSalesInr)}`}
                        />
                        <div
                          className="h-full bg-brand-muted"
                          style={{
                            width: `${Math.round((m.expensesInr / maxTrendSale) * 100)}%`,
                          }}
                          title={`Expenses ${formatPrice(m.expensesInr)}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="border border-brand-border bg-brand-white p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-xs font-extrabold uppercase">
                  Expenses by Category
                </h2>
                <Badge tone="outline">{formatPrice(metrics.operatingExpensesInr)}</Badge>
              </div>
              <div className="divide-y divide-brand-border text-xs">
                {EXPENSE_CATEGORIES.map((category) => (
                  <div key={category} className="flex justify-between py-2">
                    <span className="text-brand-muted">{category}</span>
                    <span className="font-semibold">
                      {formatPrice(metrics.expenseByCategory[category] ?? 0)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'pnl' && <ProfitAndLossPanel metrics={metrics} />}
      {activeTab === 'transactions' && (
        <TransactionsLedgerPanel
          snapshot={snapshot}
          onRefresh={loadFinance}
          onError={setError}
          onNotice={setNotice}
        />
      )}
      {activeTab === 'expenses' && (
        <ExpensesManagerPanel
          snapshot={snapshot}
          onRefresh={loadFinance}
          onError={setError}
          onNotice={setNotice}
        />
      )}
      {activeTab === 'inventory' && (
        <InventoryValuationPanel
          snapshot={snapshot}
          rows={metrics.inventoryValuation}
          onRefresh={loadFinance}
          onError={setError}
          onNotice={setNotice}
        />
      )}
      {activeTab === 'royalties' && (
        <RoyaltiesAccountingPanel
          snapshot={snapshot}
          metrics={metrics}
          onRefresh={loadFinance}
          onError={setError}
          onNotice={setNotice}
        />
      )}
      {activeTab === 'gst-invoices' && (
        <FinanceGstInvoicesPanel
          financeSettings={snapshot.financeSettings}
          gstMigrationPending={snapshot.gstMigrationPending}
          invoices={snapshot.gstInvoices}
          orders={snapshot.orders}
          products={snapshot.products}
          productCosts={snapshot.productCosts}
          onRefresh={loadFinance}
          onOpenSettings={() => setActiveTab('gst-settings')}
        />
      )}
      {activeTab === 'gst-settings' && (
        <FinanceGstSettingsPanel
          initialSettings={snapshot.financeSettings}
          gstMigrationPending={snapshot.gstMigrationPending}
          onRefresh={loadFinance}
        />
      )}
      {activeTab === 'reports' && <FinanceReportsPanel snapshot={snapshot} metrics={metrics} />}
      {activeTab === 'audit' && <AuditLogViewerPanel snapshot={snapshot} />}
    </div>
  );
}
