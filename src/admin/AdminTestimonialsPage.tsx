import { Check, EyeOff, Pencil, Star, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  deleteAdminTestimonial,
  fetchAdminTestimonials,
  updateAdminTestimonial,
} from '@/services/testimonialService';
import type { BrandTestimonial } from '@/types';
import { cn } from '@/utils/cn';

type FilterTab = 'all' | 'pending' | 'approved';

export function AdminTestimonialsPage() {
  const [items, setItems] = useState<BrandTestimonial[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAuthor, setEditAuthor] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editRating, setEditRating] = useState(5);
  const [editQuote, setEditQuote] = useState('');
  const [editApproved, setEditApproved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminTestimonials();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load testimonials.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchAdminTestimonials()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load testimonials.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const startEdit = (item: BrandTestimonial) => {
    setEditingId(item.id);
    setEditAuthor(item.authorName);
    setEditLocation(item.location);
    setEditRating(item.rating);
    setEditQuote(item.quote);
    setEditApproved(item.isApproved);
  };

  const handleToggleApproval = async (item: BrandTestimonial) => {
    setError(null);
    try {
      await updateAdminTestimonial(item.id, { isApproved: !item.isApproved });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update approval status.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setIsSaving(true);
    setError(null);
    try {
      await updateAdminTestimonial(editingId, {
        authorName: editAuthor,
        location: editLocation,
        rating: editRating,
        quote: editQuote,
        isApproved: editApproved,
      });
      setEditingId(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save testimonial changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: BrandTestimonial) => {
    if (!window.confirm(`Delete testimonial by "${item.authorName}"?`)) return;
    setError(null);
    try {
      await deleteAdminTestimonial(item.id);
      if (editingId === item.id) setEditingId(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete testimonial.');
    }
  };

  const pendingCount = items.filter((i) => !i.isApproved).length;
  const approvedCount = items.filter((i) => i.isApproved).length;
  const filteredItems = items.filter((item) => {
    if (filter === 'pending') return !item.isApproved;
    if (filter === 'approved') return item.isApproved;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-brand-border pb-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-brand-muted">
            Homepage Community Voice
          </p>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight">
            Brand Testimonials ({items.length})
          </h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()}>
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'all', label: `All (${items.length})` },
            { key: 'pending', label: `Pending / Hidden (${pendingCount})` },
            { key: 'approved', label: `Approved (${approvedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={cn(
              'font-display cursor-pointer rounded-xs border px-3.5 py-2 text-xs font-bold uppercase transition-colors',
              filter === tab.key
                ? 'border-brand-black bg-brand-black text-brand-white'
                : 'border-brand-border bg-brand-white text-brand-black hover:border-brand-black'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="border border-brand-black bg-brand-white p-4 text-xs">
          {error}
        </div>
      )}

      {editingId && (
        <form
          onSubmit={handleSaveEdit}
          className="space-y-4 border border-brand-black bg-brand-white p-6"
        >
          <div className="flex items-center justify-between border-b border-brand-border pb-3">
            <h2 className="font-display text-sm font-extrabold uppercase">Edit Testimonial</h2>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              aria-label="Close edit form"
              className="cursor-pointer p-1 text-brand-muted hover:text-brand-black"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Author Name *
              </label>
              <input
                type="text"
                required
                value={editAuthor}
                onChange={(e) => setEditAuthor(e.target.value)}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                City / Location
              </label>
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label className="font-display mb-1 block text-xs font-bold uppercase">
                Rating (1–5)
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={editRating}
                onChange={(e) => setEditRating(Number(e.target.value) || 5)}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="font-display mb-1 block text-xs font-bold uppercase">Quote *</label>
              <textarea
                rows={3}
                required
                value={editQuote}
                onChange={(e) => setEditQuote(e.target.value)}
                className="w-full rounded-xs border border-brand-border px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold uppercase sm:col-span-3">
              <input
                type="checkbox"
                checked={editApproved}
                onChange={(e) => setEditApproved(e.target.checked)}
                className="accent-brand-black"
              />
              <span>Approved &amp; Visible on Homepage</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditingId(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-sm text-brand-muted">Loading brand testimonials...</p>
      ) : filteredItems.length === 0 ? (
        <div className="border border-brand-border bg-brand-white p-8 text-sm text-brand-muted">
          No testimonials in this view yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between gap-4 border border-brand-border bg-brand-white p-5"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-extrabold uppercase text-brand-black">
                      {item.authorName}
                    </h2>
                    {item.location && (
                      <p className="text-[11px] uppercase text-brand-grey">{item.location}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={item.isApproved ? 'dark' : 'muted'}>
                      {item.isApproved ? 'Approved' : 'Hidden / Pending'}
                    </Badge>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold">
                      <Star className="h-3.5 w-3.5 fill-brand-black" aria-hidden="true" />
                      {item.rating}
                    </span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-brand-charcoal">
                  &ldquo;{item.quote}&rdquo;
                </p>

                <p className="text-[11px] text-brand-grey">
                  Submitted{' '}
                  {new Date(item.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-brand-border pt-3">
                <Button
                  variant={item.isApproved ? 'outline' : 'primary'}
                  size="sm"
                  onClick={() => void handleToggleApproval(item)}
                >
                  {item.isApproved ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </>
                  )}
                </Button>

                <Button variant="outline" size="sm" onClick={() => startEdit(item)}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>

                <Button variant="ghost" size="sm" onClick={() => void handleDelete(item)}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
