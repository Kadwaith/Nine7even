import { AlertTriangle, Check, EyeOff, ShieldBan, Sparkles, Star, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useCatalog } from '@/hooks/useCatalog';
import {
  type AdminCommunitySnapshot,
  adminModeratePost,
  adminResolveReport,
  adminReviewCreatorApplication,
  adminReviewDesignSubmission,
  adminSaveCreatorAgreement,
  adminUpdateProfileFlags,
  fetchAdminCommunitySnapshot,
} from '@/services/communityService';
import type { DesignSubmission, DesignSubmissionStatus } from '@/types';
import { cn } from '@/utils/cn';

type Tab = 'applications' | 'designs' | 'agreements' | 'members' | 'moderation';

export function AdminCommunityPage() {
  const { products } = useCatalog();
  const [tab, setTab] = useState<Tab>('applications');
  const [snapshot, setSnapshot] = useState<AdminCommunitySnapshot>({
    migrationPending: false,
    profiles: [],
    applications: [],
    submissions: [],
    agreements: [],
    posts: [],
    reports: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reviewingSubmission, setReviewingSubmission] = useState<DesignSubmission | null>(null);
  const [reviewStatus, setReviewStatus] = useState<DesignSubmissionStatus>('approved');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [assignedProductId, setAssignedProductId] = useState('');

  const [agCreatorId, setAgCreatorId] = useState('');
  const [agDesignId, setAgDesignId] = useState('');
  const [agProductId, setAgProductId] = useState('');
  const [agRate, setAgRate] = useState<number>(10);
  const [agNotes, setAgNotes] = useState('');

  const reload = useCallback(async () => {
    setError(null);
    const next = await fetchAdminCommunitySnapshot();
    setSnapshot(next);
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAdminCommunitySnapshot()
      .then((data) => {
        if (active) setSnapshot(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load community data.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openDesignReview = (sub: DesignSubmission) => {
    setReviewingSubmission(sub);
    setReviewStatus(sub.status === 'pending' ? 'approved' : sub.status);
    setReviewFeedback(sub.adminFeedback);
    setAssignedProductId(sub.assignedProductId ?? '');
  };

  const handleSaveDesignReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingSubmission) return;
    setError(null);
    try {
      await adminReviewDesignSubmission(reviewingSubmission.id, {
        status: reviewStatus,
        adminFeedback: reviewFeedback,
        assignedProductId: assignedProductId || null,
      });
      setReviewingSubmission(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update design review.');
    }
  };

  const handleSaveAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agCreatorId || !agProductId) {
      setError('Select both a creator and a product.');
      return;
    }
    setError(null);
    try {
      await adminSaveCreatorAgreement({
        creatorUserId: agCreatorId,
        designSubmissionId: agDesignId || null,
        productId: agProductId,
        royaltyRatePercent: agRate,
        isActive: true,
        notes: agNotes,
      });
      setAgNotes('');
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save royalty agreement.');
    }
  };

  const creatorProfiles = snapshot.profiles.filter((p) => p.role === 'creator');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-brand-muted">
            NINE7EVEN® Collective CMS
          </p>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight">
            Community &amp; Creator Moderation
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()}>
          Refresh
        </Button>
      </div>

      {snapshot.migrationPending && (
        <div
          role="status"
          className="flex items-start gap-3 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Collective tables are not present yet. Execute{' '}
            <code>supabase/migrations_master_v2.sql</code> in Supabase SQL Editor first.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'applications', label: `Applications (${snapshot.applications.length})` },
            {
              key: 'designs',
              label: `Design Submissions & Showcases (${snapshot.submissions.length})`,
            },
            { key: 'agreements', label: `Royalties (${snapshot.agreements.length})` },
            { key: 'members', label: `Members (${snapshot.profiles.length})` },
            {
              key: 'moderation',
              label: `Posts & Reports (${snapshot.posts.length} / ${snapshot.reports.filter((r) => r.status === 'open').length})`,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'font-display cursor-pointer rounded-xs border px-3.5 py-2 text-xs font-bold uppercase transition-colors',
              tab === item.key
                ? 'border-brand-black bg-brand-black text-brand-white'
                : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-brand-muted">Loading community workspace...</p>
      ) : (
        <>
          {tab === 'applications' && (
            <div className="space-y-3">
              {snapshot.applications.length === 0 ? (
                <p className="border border-brand-border bg-brand-white p-6 text-xs text-brand-muted">
                  No creator applications submitted yet.
                </p>
              ) : (
                snapshot.applications.map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-col justify-between gap-4 border border-brand-border bg-brand-white p-5 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-black uppercase">
                          {app.applicant?.displayName ?? 'Member'} (@{app.applicant?.handle ?? '—'})
                        </span>
                        <Badge tone={app.status === 'approved' ? 'dark' : 'muted'}>
                          {app.status}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-brand-charcoal">{app.specialty}</p>
                      <p className="text-xs text-brand-muted">{app.pitch}</p>
                      {app.portfolioUrl && (
                        <a
                          href={app.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs underline"
                        >
                          {app.portfolioUrl}
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          void adminReviewCreatorApplication(
                            app.id,
                            app.userId,
                            'approved',
                            'Approved by NINE7EVEN Studio'
                          ).then(reload)
                        }
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Approve Creator</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void adminReviewCreatorApplication(
                            app.id,
                            app.userId,
                            'rejected',
                            'Thank you for applying — keep sharing on the feed.'
                          ).then(reload)
                        }
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'designs' && (
            <div className="space-y-6">
              {reviewingSubmission && (
                <form
                  onSubmit={handleSaveDesignReview}
                  className="space-y-4 border border-brand-black bg-brand-white p-6"
                >
                  <div className="flex items-center justify-between border-b border-brand-border pb-2">
                    <h2 className="font-display text-sm font-extrabold uppercase">
                      Review Design: {reviewingSubmission.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setReviewingSubmission(null)}
                      className="cursor-pointer p-1"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="font-display mb-1 block text-xs font-bold uppercase">
                        Status
                      </label>
                      <select
                        value={reviewStatus}
                        onChange={(e) => setReviewStatus(e.target.value as DesignSubmissionStatus)}
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                      >
                        <option value="pending">Pending</option>
                        <option value="changes_requested">Changes Requested</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-display mb-1 block text-xs font-bold uppercase">
                        Assign to Storefront Product
                      </label>
                      <select
                        value={assignedProductId}
                        onChange={(e) => setAssignedProductId(e.target.value)}
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                      >
                        <option value="">None assigned</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="font-display mb-1 block text-xs font-bold uppercase">
                        Feedback to Designer
                      </label>
                      <textarea
                        rows={2}
                        value={reviewFeedback}
                        onChange={(e) => setReviewFeedback(e.target.value)}
                        className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setReviewingSubmission(null)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm">
                      Save Decision
                    </Button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {snapshot.submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="space-y-3 border border-brand-border bg-brand-white p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-black uppercase">{sub.title}</h3>
                        <p className="text-xs text-brand-muted">
                          by @{sub.creator?.handle ?? 'creator'} · {sub.category}
                        </p>
                      </div>
                      <Badge tone={sub.status === 'approved' ? 'dark' : 'muted'}>
                        {sub.status}
                      </Badge>
                    </div>
                    {sub.mockupUrls[0] && (
                      <img
                        src={sub.mockupUrls[0]}
                        alt={sub.title}
                        className="h-32 w-full rounded-xs bg-brand-surface object-cover"
                      />
                    )}
                    <p className="text-xs text-brand-muted">{sub.conceptNotes}</p>
                    <Button variant="outline" size="sm" onClick={() => openDesignReview(sub)}>
                      Review &amp; Assign Product
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'agreements' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveAgreement}
                className="space-y-4 border border-brand-black bg-brand-white p-6"
              >
                <h2 className="font-display text-sm font-extrabold uppercase">
                  Create Per-Agreement Royalty Contract
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="font-display mb-1 block text-xs font-bold uppercase">
                      Creator *
                    </label>
                    <select
                      required
                      value={agCreatorId}
                      onChange={(e) => setAgCreatorId(e.target.value)}
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                    >
                      <option value="">Select creator...</option>
                      {creatorProfiles.map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {c.displayName} (@{c.handle})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-display mb-1 block text-xs font-bold uppercase">
                      Product *
                    </label>
                    <select
                      required
                      value={agProductId}
                      onChange={(e) => setAgProductId(e.target.value)}
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                    >
                      <option value="">Select product...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-display mb-1 block text-xs font-bold uppercase">
                      Design (Optional)
                    </label>
                    <select
                      value={agDesignId}
                      onChange={(e) => {
                        const nextDesignId = e.target.value;
                        setAgDesignId(nextDesignId);
                        const match = snapshot.submissions.find((s) => s.id === nextDesignId);
                        if (match) {
                          setAgCreatorId(match.creatorUserId);
                          if (match.assignedProductId) {
                            setAgProductId(match.assignedProductId);
                          }
                        }
                      }}
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                    >
                      <option value="">Any approved design</option>
                      {snapshot.submissions
                        .filter((s) => s.status === 'approved')
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-display mb-1 block text-xs font-bold uppercase">
                      Agreed Royalty % *
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min={0}
                      max={100}
                      required
                      value={agRate}
                      onChange={(e) => setAgRate(Number(e.target.value))}
                      className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <input
                    type="text"
                    value={agNotes}
                    onChange={(e) => setAgNotes(e.target.value)}
                    placeholder="Agreement terms note..."
                    className="min-w-0 flex-1 rounded-xs border border-brand-border px-3 py-2 text-xs"
                  />
                  <Button type="submit" size="sm">
                    Save Agreement
                  </Button>
                </div>
              </form>

              <div className="space-y-2">
                {snapshot.agreements.map((ag) => {
                  const creator = snapshot.profiles.find((p) => p.userId === ag.creatorUserId);
                  const prod = products.find((p) => p.id === ag.productId);
                  return (
                    <div
                      key={ag.id}
                      className="flex flex-wrap items-center justify-between gap-3 border border-brand-border bg-brand-white p-4 text-xs"
                    >
                      <div>
                        <p className="font-display font-bold uppercase">
                          @{creator?.handle ?? ag.creatorUserId} → {prod?.name ?? ag.productId}
                        </p>
                        <p className="text-brand-muted">
                          Agreed Rate: <strong>{ag.royaltyRatePercent}%</strong> · Effective{' '}
                          {ag.effectiveFrom}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void adminSaveCreatorAgreement({
                            id: ag.id,
                            creatorUserId: ag.creatorUserId,
                            designSubmissionId: ag.designSubmissionId,
                            productId: ag.productId,
                            royaltyRatePercent: ag.royaltyRatePercent,
                            isActive: !ag.isActive,
                            notes: ag.notes,
                          }).then(reload)
                        }
                      >
                        {ag.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'members' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {snapshot.profiles.map((p) => (
                <div
                  key={p.userId}
                  className="flex items-center justify-between gap-3 border border-brand-border bg-brand-white p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-extrabold uppercase">{p.displayName}</span>
                      <Badge tone={p.role === 'creator' ? 'dark' : 'muted'}>{p.role}</Badge>
                      {p.isFeatured && <Badge tone="outline">Featured</Badge>}
                      {p.isSuspended && <Badge tone="muted">Suspended</Badge>}
                    </div>
                    <p className="text-brand-muted">@{p.handle}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void adminUpdateProfileFlags(p.userId, {
                          isFeatured: !p.isFeatured,
                        }).then(reload)
                      }
                    >
                      <Star className="h-3 w-3" aria-hidden="true" />
                      <span>{p.isFeatured ? 'Unfeature' : 'Feature'}</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void adminUpdateProfileFlags(p.userId, {
                          role: p.role === 'creator' ? 'customer' : 'creator',
                        }).then(reload)
                      }
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      <span>{p.role === 'creator' ? 'Demote' : 'Make Creator'}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void adminUpdateProfileFlags(p.userId, {
                          isSuspended: !p.isSuspended,
                        }).then(reload)
                      }
                    >
                      <ShieldBan className="h-3 w-3" aria-hidden="true" />
                      <span>{p.isSuspended ? 'Unsuspend' : 'Suspend'}</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'moderation' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h2 className="font-display text-sm font-extrabold uppercase">Community Posts</h2>
                {snapshot.posts.map((post) => (
                  <div
                    key={post.id}
                    className="flex items-center justify-between gap-3 border border-brand-border bg-brand-white p-4 text-xs"
                  >
                    <div>
                      <p className="font-bold uppercase">{post.title}</p>
                      <p className="text-brand-muted">
                        @{post.author?.handle ?? 'member'} · {post.status}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void adminModeratePost(post.id, {
                            status: post.status === 'published' ? 'hidden' : 'published',
                          }).then(reload)
                        }
                      >
                        <EyeOff className="h-3 w-3" aria-hidden="true" />
                        <span>{post.status === 'published' ? 'Hide' : 'Restore'}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-sm font-extrabold uppercase">Open Reports</h2>
                {snapshot.reports.length === 0 ? (
                  <p className="border border-brand-border bg-brand-white p-4 text-xs text-brand-muted">
                    No reports filed.
                  </p>
                ) : (
                  snapshot.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="space-y-2 border border-brand-border bg-brand-white p-4 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase">
                          {rep.targetType} ({rep.status})
                        </span>
                      </div>
                      <p className="text-brand-charcoal">{rep.reason}</p>
                      {rep.status === 'open' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              void adminResolveReport(rep.id, 'reviewed', 'Actioned by Admin').then(
                                reload
                              )
                            }
                          >
                            Mark Reviewed
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              void adminResolveReport(rep.id, 'dismissed', 'Dismissed').then(reload)
                            }
                          >
                            Dismiss
                          </Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
