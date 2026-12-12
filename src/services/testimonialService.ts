import { getSupabaseClient } from '@/lib/supabase';
import type { BrandTestimonial } from '@/types';

interface DbPublicTestimonialRow {
  id: string;
  author_name: string;
  location: string | null;
  rating: number;
  quote: string;
  created_at: string;
}

interface DbTestimonialRow extends DbPublicTestimonialRow {
  is_approved: boolean;
  updated_at?: string;
}

function mapPublicRow(row: DbPublicTestimonialRow): BrandTestimonial {
  return {
    id: row.id,
    authorName: row.author_name,
    location: row.location ?? '',
    rating: row.rating,
    quote: row.quote,
    isApproved: true,
    createdAt: row.created_at,
  };
}

function mapAdminRow(row: DbTestimonialRow): BrandTestimonial {
  return {
    id: row.id,
    authorName: row.author_name,
    location: row.location ?? '',
    rating: row.rating,
    quote: row.quote,
    isApproved: Boolean(row.is_approved),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Loads approved testimonials from the privacy-safe public view (never exposes user_id).
 */
export async function fetchPublicTestimonials(): Promise<BrandTestimonial[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from('public_brand_testimonials')
    .select('id, author_name, location, rating, quote, created_at')
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as DbPublicTestimonialRow[]).map(mapPublicRow);
}

/**
 * Loads the signed-in customer's own testimonials (including pending approval),
 * omitting user_id from the SELECT list to respect column-level privacy grants.
 */
export async function fetchMyTestimonials(): Promise<BrandTestimonial[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return [];

  const { data, error } = await supabase
    .from('brand_testimonials')
    .select('id, author_name, location, rating, quote, is_approved, created_at')
    .eq('is_approved', false)
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as DbTestimonialRow[]).map(mapAdminRow);
}

/**
 * Submits a general brand testimonial for an authenticated registered customer.
 * Always defaults is_approved = false for Admin moderation. No purchase required.
 */
export async function submitBrandTestimonial(input: {
  authorName: string;
  location: string;
  rating: number;
  quote: string;
}): Promise<BrandTestimonial> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData.user) {
    throw new Error('Please sign in with your NINE7EVEN account to submit a testimonial.');
  }

  const authorName = input.authorName.trim();
  const location = input.location.trim();
  const quote = input.quote.trim();
  const rating = Math.min(5, Math.max(1, Math.round(input.rating)));

  if (authorName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (quote.length < 8) {
    throw new Error('Please share a short testimonial (at least 8 characters).');
  }

  const { data, error } = await supabase
    .from('brand_testimonials')
    .insert({
      user_id: userData.user.id,
      author_name: authorName,
      location,
      rating,
      quote,
      is_approved: false,
    })
    .select('id, author_name, location, rating, quote, is_approved, created_at')
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return mapAdminRow(data as DbTestimonialRow);
}

/**
 * Admin CMS: fetches all testimonials (pending, approved, hidden) without exposing user_id.
 */
export async function fetchAdminTestimonials(): Promise<BrandTestimonial[]> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  const { data, error } = await supabase
    .from('brand_testimonials')
    .select('id, author_name, location, rating, quote, is_approved, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as DbTestimonialRow[]).map(mapAdminRow);
}

/**
 * Admin CMS: approve, hide, or edit a testimonial's copy/author/location/rating.
 */
export async function updateAdminTestimonial(
  id: string,
  updates: {
    authorName?: string;
    location?: string;
    rating?: number;
    quote?: string;
    isApproved?: boolean;
  }
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const payload: Record<string, unknown> = {};
  if (updates.authorName !== undefined) {
    const clean = updates.authorName.trim();
    if (clean.length < 2) throw new Error('Author name must be at least 2 characters.');
    payload.author_name = clean;
  }
  if (updates.location !== undefined) {
    payload.location = updates.location.trim();
  }
  if (updates.rating !== undefined) {
    payload.rating = Math.min(5, Math.max(1, Math.round(updates.rating)));
  }
  if (updates.quote !== undefined) {
    const clean = updates.quote.trim();
    if (clean.length < 8) throw new Error('Testimonial quote must be at least 8 characters.');
    payload.quote = clean;
  }
  if (updates.isApproved !== undefined) {
    payload.is_approved = updates.isApproved;
  }

  const { error } = await supabase.from('brand_testimonials').update(payload).eq('id', id);
  if (error) throw new Error(error.message);
}

/**
 * Admin CMS: permanently delete a testimonial.
 */
export async function deleteAdminTestimonial(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase is not configured.');

  const { error } = await supabase.from('brand_testimonials').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
