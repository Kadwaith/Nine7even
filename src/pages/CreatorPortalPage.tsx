import { Coins, Download, FileCheck2, Palette, Sparkles, UserCheck } from 'lucide-react';
import { ImageUploadField } from '@/components/common/ImageUploadField';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProtectedCustomerRoute } from '@/components/auth/ProtectedCustomerRoute';
import { Badge } from '@/components/common/Badge';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import type { CommunityProfile } from '@/types';
import { useCatalog } from '@/hooks/useCatalog';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  type CreatorPortalData,
  applyAsCreator,
  fetchMyCreatorPortalData,
  submitDesign,
  updateMyCommunityProfile,
  uploadCommunityMedia,
} from '@/services/communityService';
import { formatCurrencyInr } from '@/utils/format';

type PortalTab = 'profile' | 'submissions' | 'royalties';

export function CreatorPortalPage() {
  return (
    <ProtectedCustomerRoute>
      <CreatorPortalContent />
    </ProtectedCustomerRoute>
  );
}

function CreatorPortalContent() {
  const { user, communityProfile, role, refreshCommunityProfile } = useCustomerAuth();
  const { products } = useCatalog();
  const [tab, setTab] = useState<PortalTab>(
    role === 'creator' || role === 'admin' ? 'submissions' : 'profile'
  );
  const [portalData, setPortalData] = useState<CreatorPortalData>({
    applications: [],
    submissions: [],
    agreements: [],
    royalties: [],
    payments: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [specialty, setSpecialty] = useState('');
  const [appPortfolio, setAppPortfolio] = useState(communityProfile?.portfolioUrl ?? '');
  const [pitch, setPitch] = useState('');
  const [appBusy, setAppBusy] = useState(false);

  const [designTitle, setDesignTitle] = useState('');
  const [designCategory, setDesignCategory] = useState('T-Shirts');
  const [designNotes, setDesignNotes] = useState('');
  const [mockupUrl, setMockupUrl] = useState('');
  const [submittingDesign, setSubmittingDesign] = useState(false);

  const refreshData = useCallback(async () => {
    const data = await fetchMyCreatorPortalData();
    setPortalData(data);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchMyCreatorPortalData()
      .then((data) => {
        if (active) setPortalData(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load creator portal.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const isCreatorOrAdmin = role === 'creator' || role === 'admin';
  const totalAccruedInr = portalData.royalties
    .filter((r) => r.status !== 'void')
    .reduce((s, r) => s + r.royaltyAmountInr, 0);
  const totalPaidInr = portalData.payments.reduce((s, p) => s + p.amountInr, 0);
  const outstandingInr = Math.max(0, totalAccruedInr - totalPaidInr);

  const exportRoyaltyStatementCsv = () => {
    const header = [
      'Date',
      'Product',
      'Units Sold',
      'Eligible Sales (INR)',
      'Rate %',
      'Royalty (INR)',
      'Status',
    ];
    const rows = portalData.royalties.map((r) => {
      const prod = products.find((p) => p.id === r.productId);
      return [
        r.createdAt.slice(0, 10),
        `"${(prod?.name ?? r.productId ?? 'Unknown').replace(/"/g, '""')}"`,
        String(r.unitsSold),
        String(r.eligibleSalesInr),
        String(r.royaltyRatePercent),
        String(r.royaltyAmountInr),
        r.status,
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nine7even-creator-royalty-statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppBusy(true);
    setError(null);
    setNotice(null);
    try {
      await applyAsCreator({
        specialty,
        portfolioUrl: appPortfolio,
        pitch,
        sampleWorkUrls: [],
      });
      setSpecialty('');
      setPitch('');
      setNotice('Creator application submitted for Admin review.');
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit application.');
    } finally {
      setAppBusy(false);
    }
  };

  const handleDesignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDesign(true);
    setError(null);
    setNotice(null);
    try {
      await submitDesign({
        title: designTitle,
        category: designCategory,
        conceptNotes: designNotes,
        mockupUrls: mockupUrl.trim() ? [mockupUrl.trim()] : [],
      });
      setDesignTitle('');
      setDesignNotes('');
      setMockupUrl('');
      setNotice('Design submitted and entered Pending Review.');
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit design.');
    } finally {
      setSubmittingDesign(false);
    }
  };

  return (
    <div className="mx-auto max-w-360 space-y-8 px-6 pt-8 pb-20 lg:px-16">
      <SeoHead
        title="Creator Portal — NINE7EVEN® Collective"
        description="Manage your creator profile, submit designs, track approvals, and review royalty agreements & payouts."
        canonicalPath="/collective/creator"
        noIndex
      />

      <Breadcrumb
        items={[
          { label: 'HOME', to: '/' },
          { label: 'COLLECTIVE', to: '/collective' },
          { label: 'CREATOR PORTAL' },
        ]}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-black uppercase tracking-tight text-brand-black">
              CREATOR PORTAL
            </h1>
            <Badge tone={isCreatorOrAdmin ? 'dark' : 'muted'}>{role}</Badge>
          </div>
          <p className="text-xs text-brand-muted">
            {communityProfile
              ? `@${communityProfile.handle} · Configure profile, track design submissions & review per-agreement royalties.`
              : 'Complete your community profile or apply to join as an independent creator.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {communityProfile && (
            <Link
              to={`/collective/creators/${communityProfile.handle}`}
              className="font-display inline-flex h-10 items-center rounded-xs border border-brand-black px-4 text-xs font-bold uppercase text-brand-black hover:bg-brand-offwhite"
            >
              Public Profile
            </Link>
          )}
          <Button variant="outline" size="sm" onClick={() => void refreshData()}>
            Refresh
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'profile', label: 'Profile & Application', icon: UserCheck },
            { key: 'submissions', label: 'Design Submissions', icon: Palette },
            { key: 'royalties', label: 'Royalties & Payouts', icon: Coins },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`font-display inline-flex cursor-pointer items-center gap-2 rounded-xs border px-4 py-2 text-xs font-bold uppercase transition-colors ${
                tab === t.key
                  ? 'border-brand-black bg-brand-black text-brand-white'
                  : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="border border-brand-black bg-brand-offwhite p-4 text-xs font-medium"
        >
          {notice}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <CommunityProfileForm
            key={communityProfile?.userId ?? 'new'}
            profile={communityProfile}
            onSaved={async () => {
              await refreshCommunityProfile();
              setNotice('Community profile updated.');
            }}
            onError={setError}
          />

          <div className="space-y-6">
            {!isCreatorOrAdmin ? (
              <form
                onSubmit={handleApplySubmit}
                className="space-y-4 border border-brand-black bg-brand-surface p-6"
              >
                <div className="flex items-center gap-2 border-b border-brand-border pb-3">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <h2 className="font-display text-sm font-extrabold uppercase">
                    Apply for Independent Creator Access
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-brand-muted">
                  Only approved Creators can submit product designs into the royalty pipeline. Role
                  promotions are reviewed solely by NINE7EVEN® Admins.
                </p>

                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Specialty *
                  </label>
                  <input
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Graphic Apparel, Streetwear Cut & Sew, Textile Prints"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Portfolio URL
                  </label>
                  <input
                    type="url"
                    value={appPortfolio}
                    onChange={(e) => setAppPortfolio(e.target.value)}
                    placeholder="https://behance.net/yourhandle"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Pitch &amp; Collaboration Concept *
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="Describe your aesthetic direction and what pieces you want to design..."
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <Button type="submit" size="sm" disabled={appBusy}>
                  {appBusy ? 'Submitting...' : 'Submit Creator Application'}
                </Button>
              </form>
            ) : (
              <div className="border border-brand-black bg-brand-offwhite p-6 text-sm">
                <h2 className="font-display font-extrabold uppercase text-brand-black">
                  Verified Creator Access Active
                </h2>
                <p className="mt-1 text-xs text-brand-muted">
                  You can submit original designs under the Design Submissions tab and monitor your
                  configured royalty agreements.
                </p>
              </div>
            )}

            {portalData.applications.length > 0 && (
              <div className="space-y-3 border border-brand-border bg-brand-white p-6">
                <h3 className="font-display text-xs font-extrabold uppercase">
                  Application History
                </h3>
                {portalData.applications.map((app) => (
                  <div key={app.id} className="border border-brand-border p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{app.specialty}</span>
                      <Badge tone={app.status === 'approved' ? 'dark' : 'muted'}>
                        {app.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-brand-muted">{app.pitch}</p>
                    {app.adminNotes && (
                      <p className="mt-1 font-medium text-brand-black">Admin: {app.adminNotes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'submissions' && (
        <div className="space-y-8">
          {!isCreatorOrAdmin ? (
            <div className="border border-brand-border bg-brand-surface p-8 text-sm text-brand-muted">
              Creator role approval is required before submitting garment designs. Apply under{' '}
              <button
                type="button"
                onClick={() => setTab('profile')}
                className="cursor-pointer font-bold text-brand-black underline"
              >
                Profile &amp; Application
              </button>
              .
            </div>
          ) : (
            <form
              onSubmit={handleDesignSubmit}
              className="space-y-4 border border-brand-black bg-brand-white p-6"
            >
              <div className="flex items-center gap-2 border-b border-brand-border pb-3">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-display text-sm font-extrabold uppercase">
                  Submit Original Design for Review
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Design Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={designTitle}
                    onChange={(e) => setDesignTitle(e.target.value)}
                    placeholder="Monolith Heavyweight Graphic Tee"
                    className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Garment Category
                  </label>
                  <select
                    value={designCategory}
                    onChange={(e) => setDesignCategory(e.target.value)}
                    className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  >
                    <option value="T-Shirts">T-Shirts</option>
                    <option value="Oversized">Oversized</option>
                    <option value="Hoodies">Hoodies</option>
                    <option value="Polos">Polos</option>
                    <option value="Pants">Pants</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="font-display mb-1 block text-xs font-bold uppercase">
                    Concept &amp; Print Specifications
                  </label>
                  <textarea
                    rows={3}
                    value={designNotes}
                    onChange={(e) => setDesignNotes(e.target.value)}
                    placeholder="Fabric GSM, puff-print placement, Pantone notes..."
                    className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <ImageUploadField
                    label="Mockup Artwork"
                    value={mockupUrl}
                    onChange={setMockupUrl}
                    onUpload={(file) => uploadCommunityMedia(file, 'designs')}
                    placeholder="Or paste mockup image URL"
                    helperText="Upload design artwork (PNG, JPG, WebP). Saved directly to Collective Media storage."
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={submittingDesign}>
                  {submittingDesign ? 'Submitting...' : 'Submit Design'}
                </Button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            <h3 className="font-display text-sm font-extrabold uppercase">
              Your Design Submissions ({portalData.submissions.length})
            </h3>
            {isLoading ? (
              <p className="text-xs text-brand-muted">Loading submissions...</p>
            ) : portalData.submissions.length === 0 ? (
              <p className="border border-brand-border bg-brand-surface p-6 text-xs text-brand-muted">
                No design submissions recorded yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {portalData.submissions.map((sub) => {
                  const linkedProd = sub.assignedProductId
                    ? products.find((p) => p.id === sub.assignedProductId)
                    : undefined;
                  return (
                    <div key={sub.id} className="space-y-3 border border-brand-border p-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display text-sm font-black uppercase">{sub.title}</p>
                          <p className="text-brand-muted">{sub.category}</p>
                        </div>
                        <Badge tone={sub.status === 'approved' ? 'dark' : 'muted'}>
                          {sub.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      {sub.mockupUrls[0] && (
                        <img
                          src={sub.mockupUrls[0]}
                          alt={sub.title}
                          className="h-36 w-full rounded-xs bg-brand-surface object-cover"
                        />
                      )}
                      {sub.conceptNotes && <p className="text-brand-muted">{sub.conceptNotes}</p>}
                      {sub.adminFeedback && (
                        <p className="border-t border-brand-border pt-2 font-medium text-brand-black">
                          Review Feedback: {sub.adminFeedback}
                        </p>
                      )}
                      {linkedProd && (
                        <Link
                          to={`/products/${linkedProd.slug}`}
                          className="font-display inline-block font-bold uppercase underline"
                        >
                          Published Storefront Product: {linkedProd.name}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'royalties' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-brand-border bg-brand-white p-5">
              <p className="font-display text-xs font-bold uppercase text-brand-muted">
                Active Agreements
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {portalData.agreements.filter((a) => a.isActive).length}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-5">
              <p className="font-display text-xs font-bold uppercase text-brand-muted">
                Royalty Earned (Accrued)
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatCurrencyInr(totalAccruedInr)}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-5">
              <p className="font-display text-xs font-bold uppercase text-brand-muted">
                Recorded Payouts ({portalData.payments.length})
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatCurrencyInr(totalPaidInr)}
              </p>
            </div>
            <div className="border border-brand-border bg-brand-white p-5">
              <p className="font-display text-xs font-bold uppercase text-brand-muted">
                Payable Balance
              </p>
              <p className="font-display mt-2 text-2xl font-black">
                {formatCurrencyInr(outstandingInr)}
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-extrabold uppercase">
                Sales &amp; Royalty Accrual Statement
              </h2>
              {portalData.royalties.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={exportRoyaltyStatementCsv}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export CSV Statement</span>
                </Button>
              )}
            </div>
            {portalData.royalties.length === 0 ? (
              <p className="border border-brand-border bg-brand-surface p-6 text-xs text-brand-muted">
                No verified order royalties accrued yet. Once orders containing your attributed
                products are settled, earnings calculate automatically from your agreed rate.
              </p>
            ) : (
              <div className="overflow-x-auto border border-brand-border bg-brand-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-border bg-brand-surface font-display uppercase">
                      <th className="p-3">Date</th>
                      <th className="p-3">Product</th>
                      <th className="p-3">Units</th>
                      <th className="p-3">Eligible Net Sales</th>
                      <th className="p-3">Rate</th>
                      <th className="p-3">Royalty</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {portalData.royalties.map((r) => {
                      const prod = products.find((p) => p.id === r.productId);
                      return (
                        <tr key={r.id} className="border-b border-brand-border/60">
                          <td className="p-3">{r.createdAt.slice(0, 10)}</td>
                          <td className="p-3 font-medium">{prod?.name ?? r.productId ?? '—'}</td>
                          <td className="p-3">{r.unitsSold}</td>
                          <td className="p-3">{formatCurrencyInr(r.eligibleSalesInr)}</td>
                          <td className="p-3">{r.royaltyRatePercent}%</td>
                          <td className="p-3 font-display font-bold">
                            {formatCurrencyInr(r.royaltyAmountInr)}
                          </td>
                          <td className="p-3">
                            <Badge
                              tone={
                                r.status === 'paid'
                                  ? 'dark'
                                  : r.status === 'void'
                                    ? 'muted'
                                    : 'outline'
                              }
                            >
                              {r.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              Agreed Royalty Contracts (Configured Per Design / Product)
            </h2>
            {portalData.agreements.length === 0 ? (
              <p className="border border-brand-border bg-brand-surface p-6 text-xs text-brand-muted">
                No creator royalty agreements configured for your account yet. Rates are agreed and
                assigned individually by NINE7EVEN® Admin/Finance.
              </p>
            ) : (
              <div className="overflow-x-auto border border-brand-border bg-brand-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-border bg-brand-surface font-display uppercase">
                      <th className="p-3">Assigned Product</th>
                      <th className="p-3">Agreed Rate</th>
                      <th className="p-3">Effective From</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {portalData.agreements.map((ag) => {
                      const prod = products.find((p) => p.id === ag.productId);
                      return (
                        <tr key={ag.id} className="border-b border-brand-border/60">
                          <td className="p-3 font-medium">{prod?.name ?? ag.productId}</td>
                          <td className="p-3 font-display font-bold">{ag.royaltyRatePercent}%</td>
                          <td className="p-3 text-brand-muted">{ag.effectiveFrom}</td>
                          <td className="p-3">
                            <Badge tone={ag.isActive ? 'dark' : 'muted'}>
                              {ag.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-sm font-extrabold uppercase">
              Royalty Payment History
            </h2>
            {portalData.payments.length === 0 ? (
              <p className="border border-brand-border bg-brand-surface p-6 text-xs text-brand-muted">
                No royalty disbursements recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto border border-brand-border bg-brand-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-border bg-brand-surface font-display uppercase">
                      <th className="p-3">Date</th>
                      <th className="p-3">Method</th>
                      <th className="p-3">Reference</th>
                      <th className="p-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {portalData.payments.map((pay) => (
                      <tr key={pay.id} className="border-b border-brand-border/60">
                        <td className="p-3">{pay.paymentDate}</td>
                        <td className="p-3">{pay.paymentMethod}</td>
                        <td className="p-3 text-brand-muted">{pay.referenceNumber || '—'}</td>
                        <td className="p-3 font-display font-bold">
                          {formatCurrencyInr(pay.amountInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function CommunityProfileForm({
  profile,
  onSaved,
  onError,
}: {
  profile: CommunityProfile | null;
  onSaved: () => Promise<void>;
  onError: (msg: string | null) => void;
}) {
  const [handle, setHandle] = useState(profile?.handle ?? '');
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl ?? '');
  const [instagram, setInstagram] = useState(profile?.socialLinks.instagram ?? '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    onError(null);
    try {
      await updateMyCommunityProfile({
        handle,
        displayName,
        avatarUrl,
        bio,
        portfolioUrl,
        socialLinks: { instagram: instagram.trim() || undefined },
      });
      await onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save community profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 border border-brand-border bg-brand-white p-6"
    >
      <h2 className="font-display border-b border-brand-border pb-3 text-sm font-extrabold uppercase">
        Community Profile Details
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="font-display mb-1 block text-xs font-bold uppercase">Handle *</label>
          <input
            type="text"
            required
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase())}
            placeholder="studio-artist"
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>
        <div>
          <label className="font-display mb-1 block text-xs font-bold uppercase">
            Display Name *
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Aarav Kapoor"
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <ImageUploadField
            label="Profile Photo"
            value={avatarUrl}
            onChange={setAvatarUrl}
            onUpload={(file) => uploadCommunityMedia(file, 'avatars')}
            helperText="Upload a profile photo (square portrait recommended). Preview updates immediately."
          />
        </div>
        <div className="sm:col-span-2">
          <label className="font-display mb-1 block text-xs font-bold uppercase">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>
        <div>
          <label className="font-display mb-1 block text-xs font-bold uppercase">
            Portfolio URL
          </label>
          <input
            type="text"
            value={portfolioUrl}
            onChange={(e) => setPortfolioUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>
        <div>
          <label className="font-display mb-1 block text-xs font-bold uppercase">Instagram</label>
          <input
            type="text"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="@handle"
            className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? 'Saving...' : 'Save Community Profile'}
        </Button>
      </div>
    </form>
  );
}
